#!/usr/bin/env node
/* =====================================================
   MIZO ACADEMY — LOCAL DEV SERVER (serve.js)

   Static file server for the education demo. Run this
   instead of `python -m http.server` because it adds the
   security headers a browser can actually enforce, and it
   refuses path traversal outside this folder.

   Node only, no dependencies:

     node serve.js          # http://localhost:5500
     node serve.js 8080     # different port

   The page is served over http://localhost, which browsers
   treat as a secure context, so the webcam is allowed.
   ===================================================== */

const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const HOST = '127.0.0.1';
const PORT = Number(process.argv[2]) || 5500;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.bin': 'application/octet-stream',
  '.gif': 'image/gif',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
};

/** Response headers applied to every reply, including errors. */
const SECURITY_HEADERS = {
  // Never let the browser guess a content type (blocks sniffing a .bin as HTML/JS).
  'X-Content-Type-Options': 'nosniff',
  // This page is never meant to be framed.
  'X-Frame-Options': 'DENY',
  "Content-Security-Policy": "frame-ancestors 'none'",
  // Don't send the local URL to fonts.googleapis.com / cdn.jsdelivr.net.
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  // The webcam is the only powerful feature this page needs.
  'Permissions-Policy': 'camera=(self), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  // Development server: never serve a stale stylesheet or model.
  'Cache-Control': 'no-store',
};

/**
 * Map a request URL to a file inside ROOT, or null when the path
 * escapes the folder (../, encoded traversal, NUL bytes).
 */
function resolveSafe(rawUrl) {
  const cleanPath = String(rawUrl || '/').split('?')[0].split('#')[0];

  let decoded;
  try {
    decoded = decodeURIComponent(cleanPath);
  } catch (e) {
    return null; // malformed percent-encoding
  }

  if (decoded.includes('\0')) return null;

  const relative = decoded.replace(/^[/\\]+/, '');
  const target = path.normalize(path.join(ROOT, relative || 'index.html'));

  const inside = target === ROOT || target.startsWith(ROOT + path.sep);
  return inside ? target : null;
}

function sendText(res, status, message, method, extra) {
  res.writeHead(status, Object.assign({
    'Content-Type': 'text/plain; charset=utf-8',
  }, SECURITY_HEADERS, extra || {}));
  res.end(method === 'HEAD' ? undefined : message);
}

function sendFile(file, req, res) {
  fs.readFile(file, (err, data) => {
    if (err) return sendText(res, 404, 'Not found', req.method);
    res.writeHead(200, Object.assign({
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
    }, SECURITY_HEADERS));
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendText(res, 405, 'Method Not Allowed', req.method, { Allow: 'GET, HEAD' });
  }

  const file = resolveSafe(req.url);
  if (!file) return sendText(res, 403, 'Forbidden', req.method);

  fs.stat(file, (err, stat) => {
    if (!err && stat.isDirectory()) return sendFile(path.join(file, 'index.html'), req, res);
    sendFile(file, req, res);
  });
});

server.on('error', (err) => {
  console.error('Could not start the server:', err.message);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log('Mizo Academy → http://localhost:' + PORT);
  console.log('Serving ' + ROOT + ' with security headers. Ctrl+C to stop.');
});
