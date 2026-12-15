import type { Browser } from 'playwright';
import type { Logger } from '../lib/logger.js';
import type { Workspace } from '../lib/workspace.js';

export interface ToolDeps {
  workspace: Workspace;
  logger: Logger;
  allowedHosts: string[];
  chromiumExecutablePath?: string | undefined;
  /** Injectable browser launcher for tests */
  launchBrowser?: () => Promise<Browser>;
}