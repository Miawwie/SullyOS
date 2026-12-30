import { spawn } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, request as httpRequest } from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(ROOT, 'dist');
const API_DIST = path.join(ROOT, 'dist-server', 'api');
const PORT = Number.parseInt(process.env.PORT || '8080', 10) || 8080;
const BODY_LIMIT = 50 * 1024 * 1024;
const RAW_BODY_ROUTES = new Set([
  '/api/elevenlabs/stt',
  '/api/fishaudio/stt',
  '/api/minimax/stt',
]);

const routeFiles = {
  '/api/elevenlabs/stt': 'elevenlabs/stt.mjs',
  '/api/elevenlabs/tts': 'elevenlabs/tts.mjs',
  '/api/fishaudio/stt': 'fishaudio/stt.mjs',
  '/api/fishaudio/tts': 'fishaudio/tts.mjs',
  '/api/minimax/bake-voice': 'minimax/bake-voice.mjs',
  '/api/minimax/get-voice': 'minimax/get-voice.mjs',
  '/api/minimax/stt': 'minimax/stt.mjs',
  '/api/minimax/t2a': 'minimax/t2a.mjs',
  '/api/tokomi/pinterest': 'tokomi/pinterest.mjs',
  '/api/tokomi/product-image': 'tokomi/product-image.mjs',
};

const handlers = new Map();
for (const [route, file] of Object.entries(routeFiles)) {
  const moduleUrl = pathToFileURL(path.join(API_DIST, file)).href;
  const imported = await import(moduleUrl);
  if (typeof imported.default !== 'function') {
    throw new Error(`Railway API route has no default handler: ${route}`);
  }
  handlers.set(route, imported.default);
}

const soundcloud = spawn(path.join(ROOT, 'soundcloud-server'), [], {
  env: { ...process.env, SOUNDCLOUD_LISTEN_ADDR: '127.0.0.1:8081' },
  stdio: 'inherit',
});

let shuttingDown = false;
soundcloud.on('error', (error) => {
  console.error('[railway] Failed to start SoundCloud API process:', error);
  process.exit(1);
});
soundcloud.on('exit', (code, signal) => {
  if (!shuttingDown) {
    console.error('[railway] SoundCloud API process exited unexpectedly', { code, signal });
    process.exit(1);
  }
});

function sendJson(res, status, value) {
  if (res.headersSent) return;
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(value));
}

function addVercelResponseHelpers(res) {
  res.status = function status(code) {
    this.statusCode = code;
    return this;
  };
  res.json = function json(value) {
    if (!this.headersSent) {
      this.setHeader('Content-Type', 'application/json; charset=utf-8');
    }
    this.end(JSON.stringify(value));
    return this;
  };
  res.send = function send(value) {
    if (value !== undefined && value !== null && !Buffer.isBuffer(value)
      && typeof value !== 'string' && !(value instanceof Uint8Array)) {
      if (!this.headersSent) {
        this.setHeader('Content-Type', 'application/json; charset=utf-8');
      }
      this.end(JSON.stringify(value));
    } else {
      this.end(value);
    }
    return this;
  };
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > BODY_LIMIT) {
      const error = new Error('Request body exceeds the 50 MB limit');
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function handleApi(req, res, url) {
  const handler = handlers.get(url.pathname);
  if (!handler) {
    sendJson(res, 404, { error: 'API route not found' });
    return;
  }

  try {
    const rawBody = await readBody(req);
    req.query = Object.fromEntries(url.searchParams.entries());

    if (RAW_BODY_ROUTES.has(url.pathname)) {
      req.body = rawBody;
    } else if (rawBody.length === 0) {
      req.body = {};
    } else if ((req.headers['content-type'] || '').includes('application/json')) {
      try {
        req.body = JSON.parse(rawBody.toString('utf8'));
      } catch {
        sendJson(res, 400, { error: 'Invalid JSON request body' });
        return;
      }
    } else {
      req.body = rawBody;
    }

    addVercelResponseHelpers(res);
    await handler(req, res);
    if (!res.writableEnded && !res.headersSent) {
      sendJson(res, 204, {});
    }
  } catch (error) {
    console.error('[railway] API handler failed:', url.pathname, error);
    sendJson(res, error.statusCode || 500, {
      error: error.statusCode === 413 ? error.message : 'API request failed',
    });
  }
}

function proxySoundCloud(req, res) {
  const upstream = httpRequest({
    hostname: '127.0.0.1',
    port: 8081,
    path: req.url,
    method: req.method,
    headers: { ...req.headers, host: '127.0.0.1:8081' },
  }, (upstreamRes) => {
    res.writeHead(upstreamRes.statusCode || 502, upstreamRes.headers);
    upstreamRes.pipe(res);
  });

  upstream.on('error', (error) => {
    console.error('[railway] SoundCloud API proxy failed:', error);
    sendJson(res, 502, { error: 'SoundCloud API is temporarily unavailable' });
  });
  req.pipe(upstream);
}

const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function serveStatic(req, res, url) {
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    sendJson(res, 400, { error: 'Invalid URL path' });
    return;
  }

  const relative = pathname.replace(/^\/+/, '');
  let filePath = path.resolve(DIST, relative || 'index.html');
  if (filePath !== DIST && !filePath.startsWith(DIST + path.sep)) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }

  let isFallback = false;
  if (existsSync(filePath) && statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }
  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    if (path.extname(pathname)) {
      res.statusCode = 404;
      res.end('Not Found');
      return;
    }
    filePath = path.join(DIST, 'index.html');
    isFallback = true;
  }

  const extension = path.extname(filePath).toLowerCase();
  const headers = {
    'Content-Type': contentTypes[extension] || 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff',
  };
  if (pathname.startsWith('/assets/build/')) {
    headers['Cache-Control'] = 'public, max-age=31536000, immutable';
  } else if (extension === '.html' || isFallback || pathname === '/') {
    headers['Cache-Control'] = 'no-cache';
  } else {
    headers['Cache-Control'] = 'public, max-age=3600';
  }

  res.writeHead(200, headers);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  createReadStream(filePath).on('error', (error) => {
    console.error('[railway] Static file read failed:', error);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }).pipe(res);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  if (url.pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('ok');
    return;
  }
  if (url.pathname === '/api/soundcloud') {
    proxySoundCloud(req, res);
    return;
  }
  if (url.pathname.startsWith('/api/')) {
    await handleApi(req, res, url);
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    res.end('Method Not Allowed');
    return;
  }
  serveStatic(req, res, url);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`SullyOS Railway server listening on port ${PORT}`);
});

function shutdown() {
  shuttingDown = true;
  server.close();
  soundcloud.kill('SIGTERM');
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
