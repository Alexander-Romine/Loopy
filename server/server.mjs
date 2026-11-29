import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = Number(process.env.PORT || 8787);
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const PROXY_API_KEY = process.env.PROXY_API_KEY || '';
const YT_DLP_BIN = process.env.YT_DLP_BIN || 'yt-dlp';
const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

const CONTENT_TYPES = {
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  webm: 'audio/webm',
  opus: 'audio/ogg',
  ogg: 'audio/ogg',
  mp3: 'audio/mpeg',
  aac: 'audio/aac',
  wav: 'audio/wav',
  flac: 'audio/flac',
};

function getCookiesFile() {
  const raw = process.env.YOUTUBE_COOKIES;
  if (!raw) return null;

  const cookiesPath = path.join(os.tmpdir(), 'loopy-yt-cookies.txt');
  const content = raw.includes('youtube.com')
    ? raw
    : Buffer.from(raw, 'base64').toString('utf8');
  fs.writeFileSync(cookiesPath, content, { mode: 0o600 });
  return cookiesPath;
}

const cookiesFile = getCookiesFile();

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', CORS_ORIGIN);
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, X-Proxy-Key'
  );
  res.setHeader(
    'Access-Control-Expose-Headers',
    'Content-Type, Content-Length, X-Track-Title, X-Track-Artist'
  );
}

function sendJson(res, status, payload) {
  setCorsHeaders(res);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function isAuthorized(req, url) {
  if (!PROXY_API_KEY) return true;
  const authHeader = req.headers.authorization || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  const keyHeader = req.headers['x-proxy-key'] || '';
  const keyQuery = url.searchParams.get('key') || '';
  return bearer === PROXY_API_KEY || keyHeader === PROXY_API_KEY || keyQuery === PROXY_API_KEY;
}

function baseYtDlpArgs() {
  const args = ['--no-playlist', '--no-warnings'];
  if (cookiesFile) {
    args.push('--cookies', cookiesFile);
  }
  if (process.env.YT_DLP_EXTRA_ARGS) {
    args.push(...process.env.YT_DLP_EXTRA_ARGS.split(' ').filter(Boolean));
  }
  return args;
}

function fetchMetadata(videoUrl) {
  return new Promise((resolve, reject) => {
    const args = [
      ...baseYtDlpArgs(),
      '--dump-single-json',
      '-f',
      'bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio',
      videoUrl,
    ];
    const child = spawn(YT_DLP_BIN, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    child.on('error', (err) => reject(err));
    child.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(stderr.trim() || `yt-dlp exited with code ${code}`));
        return;
      }
      try {
        resolve(JSON.parse(stdout));
      } catch (err) {
        reject(err);
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  setCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  if (url.pathname === '/health') {
    const probe = spawnSync(YT_DLP_BIN, ['--version'], { encoding: 'utf8' });
    sendJson(res, 200, {
      ok: probe.status === 0,
      ytdlp: probe.status === 0 ? probe.stdout.trim() : null,
    });
    return;
  }

  if (url.pathname !== '/api/audio') {
    sendJson(res, 404, { error: 'Not found' });
    return;
  }

  if (!isAuthorized(req, url)) {
    sendJson(res, 401, { error: 'Unauthorized' });
    return;
  }

  const id = (url.searchParams.get('id') || '').trim();
  if (!YOUTUBE_ID_RE.test(id)) {
    sendJson(res, 400, { error: 'Invalid YouTube video ID' });
    return;
  }

  const videoUrl = `https://www.youtube.com/watch?v=${id}`;

  try {
    const meta = await fetchMetadata(videoUrl);
    if (meta.is_live) {
      sendJson(res, 422, { error: 'Live streams cannot be cached locally.' });
      return;
    }

    const ext = (meta.ext || 'm4a').toLowerCase();
    const contentType = CONTENT_TYPES[ext] || 'audio/mp4';
    const title = meta.title || 'YouTube Track';
    const artist = meta.channel || meta.uploader || 'YouTube';
    const contentLength = meta.filesize || meta.filesize_approx;

    const headers = {
      'Content-Type': contentType,
      'Cache-Control': 'no-store',
      'X-Track-Title': encodeURIComponent(title),
      'X-Track-Artist': encodeURIComponent(artist),
    };
    if (typeof contentLength === 'number' && contentLength > 0) {
      headers['Content-Length'] = String(contentLength);
    }

    res.writeHead(200, headers);

    const streamArgs = [
      ...baseYtDlpArgs(),
      '-f',
      'bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio',
      '--no-part',
      '-o',
      '-',
      videoUrl,
    ];
    const ytdlp = spawn(YT_DLP_BIN, streamArgs, { stdio: ['ignore', 'pipe', 'pipe'] });

    ytdlp.stdout.pipe(res);

    let stderr = '';
    ytdlp.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    req.on('close', () => {
      if (!ytdlp.killed) {
        ytdlp.kill('SIGTERM');
      }
    });

    ytdlp.on('close', (code) => {
      if (code !== 0 && !res.writableEnded) {
        console.error(`[yt-dlp ${id}] exited ${code}: ${stderr.trim()}`);
        res.end();
      }
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch YouTube audio';
    console.error(`[audio ${id}]`, message);
    if (!res.headersSent) {
      sendJson(res, 502, { error: message });
    } else if (!res.writableEnded) {
      res.end();
    }
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Loopy audio proxy listening on http://0.0.0.0:${PORT}`);
});
