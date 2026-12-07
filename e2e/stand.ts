import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';

export const API_PORT = 3100;
export const WEB_PORT = 5174;
export const WEB_URL = `http://localhost:${WEB_PORT}`;
/** Owner the API creates on the empty e2e database. */
export const E2E_OWNER = { login: 'owner', password: 'e2e-owner-pass' };
const API_URL = `http://localhost:${API_PORT}`;

const ROOT_DIR = fileURLToPath(new URL('..', import.meta.url));
const API_DIR = `${ROOT_DIR}apps/api`;

let container: StartedPostgreSqlContainer | undefined;
const servers: ChildProcess[] = [];

const waitFor = async (url: string, timeoutMs: number) => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // server is not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`${url} did not respond within ${timeoutMs} ms`);
};

const startServer = (command: string, args: string[], cwd: string, env: NodeJS.ProcessEnv) => {
  const child = spawn(command, args, { cwd, env: { ...process.env, ...env }, stdio: 'inherit' });
  servers.push(child);
};

/** Starts a throwaway PostgreSQL 16, migrates it, then runs the built API and the Vite dev server against it. */
export const startStand = async () => {
  container = await new PostgreSqlContainer('postgres:16-alpine').start();
  const databaseUrl = container.getConnectionUri();

  // dotenv never overrides a variable that is already set, so the dev DB from .env is not used.
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    cwd: API_DIR,
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: 'inherit',
  });
  execFileSync('npm', ['run', 'build', '-w', 'api'], { cwd: ROOT_DIR, stdio: 'inherit' });

  const apiEnv = {
    DATABASE_URL: databaseUrl,
    PORT: String(API_PORT),
    CHECKBOX_LICENSE_KEY: '',
    CHECKBOX_PIN: '',
    // The API creates the first owner from these on an empty DB (AC-30).
    OWNER_LOGIN: E2E_OWNER.login,
    OWNER_PASSWORD: E2E_OWNER.password,
    MCP_API_TOKEN: '',
    // Empty on purpose: otherwise the API would pick up a real key from the local .env.
    GEMINI_API_KEY: '',
    // Empty on purpose: the stand must never reach a real GlitchTip or Telegram from the local .env.
    ERROR_TRACKING_DSN: '',
    ERROR_TRACKING_URL: '',
    ERROR_ALERT_SECRET: '',
    TELEGRAM_BOT_TOKEN: '',
    TELEGRAM_CHAT_ID: '',
  };
  startServer('node', ['dist/main.js'], API_DIR, apiEnv);
  startServer('npx', ['vite', '--port', String(WEB_PORT), '--strictPort'], `${ROOT_DIR}apps/web`, {
    VITE_API_PROXY_TARGET: API_URL,
  });

  await waitFor(`${API_URL}/api/health`, 60_000);
  await waitFor(WEB_URL, 60_000);
};

export const stopStand = async () => {
  for (const server of servers) {
    server.kill('SIGTERM');
  }
  servers.length = 0;
  await container?.stop();
  container = undefined;
};
