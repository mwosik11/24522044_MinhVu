// [LAB5][Ex 1.1] Shared fetch helpers — throw errors with a message, support AbortSignal and Bearer token
async function parse(res) {
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? `HTTP ${res.status}`);
  return data;
}

export async function getJSON(url, { signal } = {}) {
  return parse(await fetch(url, { signal }));
}

export async function sendJSON(url, { method = 'POST', body, token, signal } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });
  return parse(res);
}