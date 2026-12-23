export interface PullRequestSummary {
  number: number;
  title: string;
  body: string | null;
  bodyTruncated: boolean;
  state: string;
  draft: boolean;
  baseRef: string;
  headRef: string;
  headSha: string;
  author: string;
  htmlUrl: string;
}
export interface PullRequestFile {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  changes: number;
  patch?: string;
  patchTruncated?: boolean;
  patchUnavailable?: boolean;
}

export interface CheckRunSummary { name: string; status: string; conclusion: string | null; detailsUrl: string | null }

/** Everything the MCP tools need — read-only by construction (only GET requests exist). */
export interface GitHubReader {
  getPullRequest(owner: string, repo: string, pullNumber: number): Promise<PullRequestSummary>;
  getPullRequestFiles(owner: string, repo: string, pullNumber: number): Promise<PullRequestFile[]>;
  getCheckRuns(owner: string, repo: string, sha: string): Promise<CheckRunSummary[]>;
  getPullRequestContext(owner: string, repo: string, pullNumber: number): Promise<{ pullRequest: PullRequestSummary; files: PullRequestFile[]; totalChangedFiles: number }>;
}

export class GitHubApiError extends Error {
  constructor(message: string, public readonly status: number) { super(message); this.name = 'GitHubApiError'; }
}

export class GitHubClient implements GitHubReader {
  constructor(
    private readonly token: string,
    private readonly apiBaseUrl = 'https://api.github.com',
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}
  private async getJson<T>(path: string): Promise<T> {
    const response = await this.fetchImpl(new URL(path, `${this.apiBaseUrl.replace(/\/$/, '')}/`), {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${this.token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'uit-s3t-bonus3-pr-reviewer'
      },
      signal: AbortSignal.timeout(15_000)
    });
    if (!response.ok) throw new GitHubApiError(`GitHub API ${response.status} for ${path}`, response.status);
    return response.json() as Promise<T>;
  }
  async getPullRequest(owner: string, repo: string, pullNumber: number): Promise<PullRequestSummary> {
    const raw = await this.getJson<any>(`repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${pullNumber}`);
    return {
      number: raw.number,
      title: String(raw.title ?? '').slice(0, 500),
      body: typeof raw.body === 'string' ? raw.body.slice(0, 12_000) : null,
      bodyTruncated: typeof raw.body === 'string' && raw.body.length > 12_000,
      state: String(raw.state ?? 'unknown'),
      draft: Boolean(raw.draft),
      baseRef: String(raw.base?.ref ?? '').slice(0, 300),
      headRef: String(raw.head?.ref ?? '').slice(0, 300),
      headSha: String(raw.head?.sha ?? '').slice(0, 100),
      author: String(raw.user?.login ?? 'unknown').slice(0, 100),
      htmlUrl: String(raw.html_url ?? '').slice(0, 2_048)
    };
  }
  async getPullRequestFiles(owner: string, repo: string, pullNumber: number): Promise<PullRequestFile[]> {
    const all: any[] = [];
    // GitHub's pull-request files endpoint is capped at 300 files per PR.
    for (let page = 1; page <= 3; page += 1) {
      const batch = await this.getJson<any[]>(`repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${pullNumber}/files?per_page=100&page=${page}`);
      all.push(...batch);
      if (batch.length < 100) break;
    }

    // Bound the tool payload so a very large PR cannot flood the model context.
    let remainingPatchChars = 120_000;
    return all.map((file) => {
      const metadata = {
        filename: String(file.filename), status: String(file.status),
        additions: Number(file.additions) || 0, deletions: Number(file.deletions) || 0,
        changes: Number(file.changes) || 0
      };
      if (typeof file.patch !== 'string') return { ...metadata, patchUnavailable: true };
      const allowance = Math.max(0, Math.min(8_000, remainingPatchChars));
      const patch = file.patch.slice(0, allowance);
      remainingPatchChars -= patch.length;
      return {
        ...metadata,
        ...(patch ? { patch } : {}),
        ...(patch.length < file.patch.length ? { patchTruncated: true } : {})
      };
    });
  }
  async getCheckRuns(owner: string, repo: string, sha: string): Promise<CheckRunSummary[]> {
    const checkRuns: Array<CheckRunSummary & { id: number }> = [];
    for (let page = 1; page <= 5; page += 1) {
      const raw = await this.getJson<any>(`repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits/${encodeURIComponent(sha)}/check-runs?per_page=100&page=${page}`);
      const batch = raw.check_runs ?? [];
      checkRuns.push(...batch.map((run: any) => ({
        id: typeof run.id === 'number' ? run.id : 0,
        name: String(run.name ?? 'unknown').slice(0, 300), status: String(run.status ?? 'unknown').slice(0, 100),
        conclusion: typeof run.conclusion === 'string' ? run.conclusion.slice(0, 100) : null,
        detailsUrl: typeof run.details_url === 'string' ? run.details_url.slice(0, 2_048) : null
      })));
      if (batch.length < 100) break;
    }
    // A re-run or a second workflow run on the same commit (e.g. PR reopened) repeats the name:
    // keep only the newest run per name (check-run ids increase monotonically).
    const latest = new Map<string, CheckRunSummary & { id: number }>();
    for (const run of checkRuns) {
      const seen = latest.get(run.name);
      if (!seen || run.id > seen.id) latest.set(run.name, run);
    }
    return [...latest.values()].map(({ id: _id, ...run }) => run);
  }
  async getPullRequestContext(owner: string, repo: string, pullNumber: number) {
    const [pullRequest, files] = await Promise.all([
      this.getPullRequest(owner, repo, pullNumber),
      this.getPullRequestFiles(owner, repo, pullNumber)
    ]);
    return { pullRequest, files, totalChangedFiles: files.length };
  }
}
