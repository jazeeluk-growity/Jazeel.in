'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { buildSite, readContent, CONTENT_PATH, PUBLIC_DIR } = require('./build');
const { markdownToHtml, readingTime, slugify } = require('./src/markdown');

const ROOT = __dirname;
const ENV_PATH = path.join(ROOT, '.env');
const MESSAGES_PATH = path.join(ROOT, 'data', 'messages.json');
const ADMIN_HTML_PATH = path.join(ROOT, 'src', 'admin.html');
const UPLOADS_DIR = path.join(PUBLIC_DIR, 'assets', 'images', 'uploads');

function loadEnv() {
  if (!fs.existsSync(ENV_PATH)) return;
  const lines = fs.readFileSync(ENV_PATH, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    let val = trimmed.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnv();

const PORT = Number(process.env.PORT || 3000);
const DEFAULT_PW = 'jazeel-admin-2026';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || DEFAULT_PW;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.createHash('sha256').update('jazeel-cms:' + ADMIN_PASSWORD).digest('hex');
const COOKIE_NAME = 'jazeel_cms_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.ico': 'image/x-icon'
};

// Simple in-memory rate limit for contact form & login
const rateBuckets = new Map();
function isRateLimited(key, limit, windowMs) {
  const now = Date.now();
  const list = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
  if (list.length >= limit) {
    rateBuckets.set(key, list);
    return true;
  }
  list.push(now);
  rateBuckets.set(key, list);
  return false;
}

function sha256(str) {
  return crypto.createHash('sha256').update(String(str)).digest();
}

function signToken(payloadObj) {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.exp || Date.now() > data.exp) return null;
    return data;
  } catch (_) {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  header.split(';').forEach((pair) => {
    const idx = pair.indexOf('=');
    if (idx === -1) return;
    const k = pair.slice(0, idx).trim();
    const v = pair.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  });
  return out;
}

function isAuthenticated(req) {
  const cookies = parseCookies(req);
  return !!verifyToken(cookies[COOKIE_NAME]);
}

function sendJson(res, status, obj, extraHeaders = {}) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 6 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (_) {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

function readMessages() {
  if (!fs.existsSync(MESSAGES_PATH)) return [];
  try {
    return JSON.parse(fs.readFileSync(MESSAGES_PATH, 'utf8')) || [];
  } catch (_) {
    return [];
  }
}

function writeMessages(list) {
  const tmp = MESSAGES_PATH + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(list, null, 2), 'utf8');
  fs.renameSync(tmp, MESSAGES_PATH);
}

function writeContentAtomic(data) {
  const tmp = CONTENT_PATH + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, CONTENT_PATH);
}

function listMediaFiles() {
  const baseDir = path.join(PUBLIC_DIR, 'assets', 'images');
  const results = [];
  function walk(dir, urlPrefix) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full, `${urlPrefix}/${entry.name}`);
      } else if (/\.(png|jpe?g|webp|svg|gif)$/i.test(entry.name)) {
        const stat = fs.statSync(full);
        results.push({
          name: entry.name,
          url: `${urlPrefix}/${entry.name}`,
          size: stat.size,
          uploaded: full.startsWith(UPLOADS_DIR + path.sep),
          modifiedAt: stat.mtime.toISOString()
        });
      }
    }
  }
  walk(baseDir, '/assets/images');
  return results.sort((a, b) => (b.uploaded - a.uploaded) || b.modifiedAt.localeCompare(a.modifiedAt));
}

function serveStatic(req, res, pathname) {
  let cleanPath;
  try {
    cleanPath = decodeURIComponent(pathname);
  } catch (_) {
    res.writeHead(400);
    return res.end('Bad Request');
  }

  // Prevent path traversal
  const resolvedBase = path.resolve(PUBLIC_DIR);
  let target = path.resolve(PUBLIC_DIR, '.' + cleanPath);
  if (target !== resolvedBase && !target.startsWith(resolvedBase + path.sep)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
    // Redirect /insights to /insights/ for clean canonical URLs
    if (!cleanPath.endsWith('/')) {
      res.writeHead(301, { Location: cleanPath + '/' });
      return res.end();
    }
    target = path.join(target, 'index.html');
  } else if (!fs.existsSync(target) && !path.extname(target)) {
    const withIndex = path.join(target, 'index.html');
    if (fs.existsSync(withIndex)) {
      res.writeHead(301, { Location: cleanPath + '/' });
      return res.end();
    }
  }

  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>404 — Not Found</title><link rel="stylesheet" href="/assets/styles.css"></head><body><main class="w" style="padding:120px 20px;text-align:center"><h1>404</h1><p class="mu">Page not found.</p><p style="margin-top:20px"><a class="b p" href="/">Back to Home</a></p></main></body></html>');
  }

  const ext = path.extname(target).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const cacheControl = ext === '.html' ? 'public, max-age=60, must-revalidate' : 'public, max-age=86400';

  res.writeHead(200, {
    'Content-Type': mime,
    'Cache-Control': cacheControl,
    'X-Content-Type-Options': 'nosniff'
  });
  fs.createReadStream(target).pipe(res);
}

// Ensure site is built at boot
if (!fs.existsSync(path.join(PUBLIC_DIR, 'index.html'))) {
  buildSite();
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = reqUrl.pathname;
  const method = (req.method || 'GET').toUpperCase();
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'local').split(',')[0].trim();

  try {
    // Admin HTML
    if ((pathname === '/admin' || pathname === '/admin/') && method === 'GET') {
      const html = fs.readFileSync(ADMIN_HTML_PATH, 'utf8');
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Frame-Options': 'SAMEORIGIN',
        'X-Content-Type-Options': 'nosniff'
      });
      return res.end(html);
    }

    // Auth endpoints
    if (pathname === '/api/session' && method === 'GET') {
      return sendJson(res, 200, {
        authenticated: isAuthenticated(req),
        usingDefaultPassword: ADMIN_PASSWORD === DEFAULT_PW
      });
    }

    if (pathname === '/api/login' && method === 'POST') {
      if (isRateLimited('login:' + ip, 12, 5 * 60 * 1000)) {
        return sendJson(res, 429, { error: 'Too many login attempts. Please wait a few minutes.' });
      }
      const body = await readJsonBody(req, 16 * 1024);
      const pw = String(body.password || '');
      const ok = crypto.timingSafeEqual(sha256(pw), sha256(ADMIN_PASSWORD));
      if (!ok) {
        return sendJson(res, 401, { error: 'Incorrect password.' });
      }
      const token = signToken({ sub: 'admin', exp: Date.now() + SESSION_TTL_MS });
      const cookie = `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`;
      return sendJson(res, 200, { ok: true }, { 'Set-Cookie': cookie });
    }

    if (pathname === '/api/logout' && method === 'POST') {
      return sendJson(
        res,
        200,
        { ok: true },
        { 'Set-Cookie': `${COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0` }
      );
    }

    // Public Contact Form endpoint
    if (pathname === '/api/contact' && method === 'POST') {
      if (isRateLimited('contact:' + ip, 8, 10 * 60 * 1000)) {
        return sendJson(res, 429, { error: 'Too many submissions. Please try again later.' });
      }
      const body = await readJsonBody(req, 32 * 1024);
      if (body.website) {
        // Honeypot tripped
        return sendJson(res, 200, { ok: true });
      }
      const name = String(body.name || '').trim().slice(0, 120);
      const email = String(body.email || '').trim().slice(0, 160);
      const topic = String(body.topic || 'General').trim().slice(0, 120);
      const message = String(body.message || '').trim().slice(0, 4000);

      if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 10) {
        return sendJson(res, 400, { error: 'Please provide a valid name, email, and message.' });
      }

      const list = readMessages();
      const entry = {
        id: crypto.randomUUID(),
        name,
        email,
        topic,
        message,
        status: 'unread',
        createdAt: new Date().toISOString()
      };
      list.unshift(entry);
      writeMessages(list);
      return sendJson(res, 201, { ok: true, id: entry.id });
    }

    // Protected CMS endpoints
    if (pathname.startsWith('/api/cms/')) {
      if (!isAuthenticated(req)) {
        return sendJson(res, 401, { error: 'Authentication required.' });
      }

      if (pathname === '/api/cms/content' && method === 'GET') {
        return sendJson(res, 200, readContent());
      }

      if (pathname === '/api/cms/content' && method === 'PUT') {
        const body = await readJsonBody(req, 4 * 1024 * 1024);
        if (!body || typeof body !== 'object' || !body.hero || !body.seo) {
          return sendJson(res, 400, { error: 'Invalid content payload.' });
        }
        // Normalize article slugs & dates
        if (body.insights && Array.isArray(body.insights.articles)) {
          const seen = new Set();
          body.insights.articles = body.insights.articles.map((a) => {
            let base = slugify(a.slug || a.title || 'post');
            let slug = base;
            let idx = 2;
            while (seen.has(slug)) {
              slug = `${base}-${idx++}`;
            }
            seen.add(slug);
            return {
              ...a,
              id: a.id || slug,
              slug,
              updatedAt: a.updatedAt || new Date().toISOString().slice(0, 10)
            };
          });
        }
        writeContentAtomic(body);
        const build = buildSite(body);
        return sendJson(res, 200, { ok: true, build, content: body });
      }

      if (pathname === '/api/cms/rebuild' && method === 'POST') {
        const build = buildSite();
        return sendJson(res, 200, { ok: true, build });
      }

      if (pathname === '/api/cms/preview-markdown' && method === 'POST') {
        const body = await readJsonBody(req, 512 * 1024);
        const md = String(body.markdown || '');
        return sendJson(res, 200, {
          html: markdownToHtml(md),
          readingTime: readingTime(md)
        });
      }

      if (pathname === '/api/cms/media' && method === 'GET') {
        return sendJson(res, 200, { files: listMediaFiles() });
      }

      if (pathname === '/api/cms/upload' && method === 'POST') {
        const body = await readJsonBody(req, 6 * 1024 * 1024);
        const filename = String(body.filename || 'image.png');
        const mime = String(body.mimeType || '').toLowerCase();
        const b64 = String(body.dataBase64 || '');

        const extMap = {
          'image/png': '.png',
          'image/jpeg': '.jpg',
          'image/jpg': '.jpg',
          'image/webp': '.webp',
          'image/svg+xml': '.svg'
        };
        const ext = extMap[mime];
        if (!ext) {
          return sendJson(res, 400, { error: 'Only PNG, JPG, WebP, and SVG images are allowed.' });
        }
        const buf = Buffer.from(b64, 'base64');
        if (!buf.length || buf.length > 4 * 1024 * 1024) {
          return sendJson(res, 400, { error: 'Image must be between 1 byte and 4 MB.' });
        }

        fs.mkdirSync(UPLOADS_DIR, { recursive: true });
        const stem = slugify(path.basename(filename, path.extname(filename))).slice(0, 48);
        const finalName = `${stem}-${Date.now()}${ext}`;
        fs.writeFileSync(path.join(UPLOADS_DIR, finalName), buf);
        return sendJson(res, 201, { ok: true, url: `/assets/images/uploads/${finalName}`, name: finalName });
      }

      if (pathname === '/api/cms/media' && method === 'DELETE') {
        const body = await readJsonBody(req, 16 * 1024);
        const fileUrl = String(body.url || '');
        if (!fileUrl.startsWith('/assets/images/uploads/')) {
          return sendJson(res, 400, { error: 'Only uploaded images can be deleted.' });
        }
        const relName = path.basename(fileUrl);
        const fullPath = path.resolve(UPLOADS_DIR, relName);
        if (!fullPath.startsWith(path.resolve(UPLOADS_DIR) + path.sep)) {
          return sendJson(res, 403, { error: 'Forbidden.' });
        }
        if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
        return sendJson(res, 200, { ok: true });
      }

      if (pathname === '/api/cms/messages' && method === 'GET') {
        return sendJson(res, 200, { messages: readMessages() });
      }

      if (pathname === '/api/cms/messages' && method === 'PATCH') {
        const body = await readJsonBody(req, 16 * 1024);
        const id = String(body.id || '');
        const status = ['unread', 'read', 'archived'].includes(body.status) ? body.status : null;
        if (!id || !status) return sendJson(res, 400, { error: 'Invalid update.' });
        const list = readMessages().map((m) => (m.id === id ? { ...m, status } : m));
        writeMessages(list);
        return sendJson(res, 200, { ok: true, messages: list });
      }

      if (pathname === '/api/cms/messages' && method === 'DELETE') {
        const body = await readJsonBody(req, 16 * 1024);
        const id = String(body.id || '');
        const list = readMessages().filter((m) => m.id !== id);
        writeMessages(list);
        return sendJson(res, 200, { ok: true, messages: list });
      }

      return sendJson(res, 404, { error: 'Not found' });
    }

    if (method !== 'GET' && method !== 'HEAD') {
      res.writeHead(405);
      return res.end('Method Not Allowed');
    }

    return serveStatic(req, res, pathname);
  } catch (err) {
    if (err && err.message === 'PAYLOAD_TOO_LARGE') {
      return sendJson(res, 413, { error: 'Payload too large.' });
    }
    if (err && err.message === 'INVALID_JSON') {
      return sendJson(res, 400, { error: 'Invalid JSON body.' });
    }
    console.error('Server error:', err);
    return sendJson(res, 500, { error: 'Internal server error.' });
  }
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`Portfolio & CMS running at http://localhost:${PORT}`);
    console.log(`Admin dashboard at       http://localhost:${PORT}/admin`);
  });
}

module.exports = { server };
