import 'dotenv/config';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const cliPortIdx = process.argv.indexOf('--port');
const cliPort = cliPortIdx !== -1 ? Number(process.argv[cliPortIdx + 1]) : NaN;
const PORT = (Number.isFinite(cliPort) && cliPort > 0 ? cliPort : 0) || Number(process.env.PORT) || 3000;
const FLASK_HOST = '127.0.0.1';
const FLASK_PORT = Number(process.env.FLASK_PORT || 5001);

let flaskProcess: ChildProcess | null = null;
let flaskReady = false;

interface PythonCommand {
  command: string;
  prefixArgs: string[];
}

function isRunnablePython(command: string, prefixArgs: string[] = []): boolean {
  try {
    const res = spawnSync(command, [...prefixArgs, '--version'], {
      cwd: __dirname,
      stdio: 'ignore',
      windowsHide: true,
      timeout: 3000,
    });
    return res.status === 0;
  } catch {
    return false;
  }
}

function resolvePythonCommand(): PythonCommand {
  const configured = (process.env.PYTHON_EXECUTABLE || '').trim();
  if (configured) {
    const hasPathSep = configured.includes('/') || configured.includes('\\');
    if (hasPathSep && !path.isAbsolute(configured)) {
      const resolved = path.resolve(__dirname, configured);
      if (fs.existsSync(resolved)) {
        return { command: resolved, prefixArgs: [] };
      }
    }
    return { command: configured, prefixArgs: [] };
  }

  const isWindows = process.platform === 'win32';
  const venvCandidates = isWindows
    ? [
        path.join(__dirname, '.venv', 'Scripts', 'python.exe'),
        path.join(__dirname, 'venv', 'Scripts', 'python.exe'),
      ]
    : [
        path.join(__dirname, '.venv', 'bin', 'python3'),
        path.join(__dirname, '.venv', 'bin', 'python'),
        path.join(__dirname, 'venv', 'bin', 'python3'),
        path.join(__dirname, 'venv', 'bin', 'python'),
      ];

  for (const candidate of venvCandidates) {
    if (fs.existsSync(candidate)) {
      return { command: candidate, prefixArgs: [] };
    }
  }

  const systemCandidates: PythonCommand[] = isWindows
    ? [
        { command: 'python', prefixArgs: [] },
        { command: 'py', prefixArgs: ['-3'] },
        { command: 'python3', prefixArgs: [] },
      ]
    : [
        { command: 'python3', prefixArgs: [] },
        { command: 'python', prefixArgs: [] },
      ];

  for (const candidate of systemCandidates) {
    if (isRunnablePython(candidate.command, candidate.prefixArgs)) {
      return candidate;
    }
  }

  return isWindows ? { command: 'python', prefixArgs: [] } : { command: 'python3', prefixArgs: [] };
}

function startFlaskBackend(): ChildProcess {
  const py = resolvePythonCommand();
  console.log(`[techietroop] Starting Python backend via "${py.command}"...`);

  const child = spawn(py.command, [...py.prefixArgs, '-m', 'backend.app'], {
    cwd: __dirname,
    env: {
      ...process.env,
      FLASK_PORT: String(FLASK_PORT),
      PYTHONUNBUFFERED: '1',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });

  child.on('error', (err) => {
    console.error(
      `[python-backend] Failed to launch "${py.command}": ${err.message}. ` +
        'Set PYTHON_EXECUTABLE in .env if Python is installed at a custom path.',
    );
  });
  child.stdout?.on('data', (chunk: Buffer) => {
    process.stdout.write(`[backend] ${chunk.toString()}`);
  });
  child.stderr?.on('data', (chunk: Buffer) => {
    process.stderr.write(`[backend] ${chunk.toString()}`);
  });
  child.on('exit', (code) => {
    flaskReady = false;
    console.log(`[backend] exited with code ${code}`);
  });
  return child;
}

async function waitForFlask(timeoutMs = 15000): Promise<boolean> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const ok = await new Promise<boolean>((resolve) => {
        const req = http.get(
          { host: FLASK_HOST, port: FLASK_PORT, path: '/api/health', timeout: 1000 },
          (res) => {
            res.resume();
            resolve(res.statusCode === 200);
          },
        );
        req.on('error', () => resolve(false));
        req.on('timeout', () => {
          req.destroy();
          resolve(false);
        });
      });
      if (ok) {
        flaskReady = true;
        return true;
      }
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  return false;
}

function proxyToFlask(req: Request, res: Response): void {
  const options: http.RequestOptions = {
    hostname: FLASK_HOST,
    port: FLASK_PORT,
    path: req.originalUrl,
    method: req.method,
    headers: {
      ...req.headers,
      host: `${FLASK_HOST}:${FLASK_PORT}`,
    },
  };

  const proxyReq = http.request(options, (proxyRes) => {
    res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
    proxyRes.pipe(res, { end: true });
  });

  proxyReq.on('error', (err) => {
    console.error('[proxy error]', err.message);
    if (!res.headersSent) {
      res.status(502).json({ error: 'Backend service temporarily unavailable.' });
    }
  });

  req.pipe(proxyReq, { end: true });
}

async function bootstrap() {
  flaskProcess = startFlaskBackend();
  const flaskReadyPromise = waitForFlask(15000).then((backendUp) => {
    if (backendUp) {
      console.log(`[techietroop] Python DSA backend ready on http://${FLASK_HOST}:${FLASK_PORT}`);
    } else {
      console.warn(`[techietroop] Warning: Python DSA backend not yet reachable on port ${FLASK_PORT}`);
    }
    return backendUp;
  });

  const app = express();

  app.get('/healthz', (_req, res) => {
    res.status(200).json({ ok: true, backendReady: flaskReady });
  });

  // Proxy all /api/* traffic directly to the Python backend
  app.use('/api', proxyToFlask);

  const distDir = path.resolve(__dirname, 'dist');
  const isDevCommand = process.env.npm_lifecycle_event === 'dev' || process.env.DISABLE_HMR === 'true';
  const isProd = process.env.NODE_ENV === 'production' || (fs.existsSync(distDir) && !isDevCommand);

  if (isProd && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[techietroop] Full-stack server running on http://0.0.0.0:${PORT} (mode=${isProd ? 'prod' : 'dev'})`);
  });
  await flaskReadyPromise;

  const cleanup = () => {
    server.close();
    if (flaskProcess && !flaskProcess.killed) {
      flaskProcess.kill();
    }
    process.exit(0);
  };

  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
  if (process.platform === 'win32') {
    process.on('SIGBREAK', cleanup);
  }
}

bootstrap().catch((err) => {
  console.error('Failed to start TECHIETROOP server:', err);
  if (flaskProcess && !flaskProcess.killed) {
    flaskProcess.kill();
  }
  process.exit(1);
});
