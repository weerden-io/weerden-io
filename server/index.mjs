import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pipeline } from 'node:stream';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

try {
  process.loadEnvFile?.();
} catch {
  // .env file is optional
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
};

const COMPRESSIBLE_EXTENSIONS = new Set(['.html', '.css', '.js', '.svg', '.json', '.txt']);
const DEFAULT_ALLOWED_HOSTS = ['weerden.io', 'www.weerden.io'];
const RENDER_HOST_PATTERN = /^[a-z0-9-]+\.onrender\.com$/;

function isAllowedHost(host, extraHosts = []) {
  if (typeof host !== 'string') {
    return false;
  }
  const normalized = host.toLowerCase();
  if (DEFAULT_ALLOWED_HOSTS.includes(normalized) || extraHosts.includes(normalized)) {
    return true;
  }
  return RENDER_HOST_PATTERN.test(normalized);
}

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 100;
const RATE_LIMIT_MAX_KEYS = 10_000;

function buildCsp(isProd) {
  const directives = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self'",
    'frame-src https://www.youtube.com',
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'"
  ];

  if (isProd) {
    directives.push('upgrade-insecure-requests');
  }

  return directives.join('; ');
}

function setSecurityHeaders(res, isProd) {
  res.setHeader('Content-Security-Policy', buildCsp(isProd));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');

  if (isProd) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
}

function createRateLimiter({ windowMs = RATE_LIMIT_WINDOW_MS, max = RATE_LIMIT_MAX } = {}) {
  const hits = new Map();

  function isRateLimited(key, now = Date.now()) {
    const existing = hits.get(key);
    if (!existing || existing.resetAt <= now) {
      if (hits.size >= RATE_LIMIT_MAX_KEYS) {
        for (const [k, v] of hits) {
          if (v.resetAt <= now) {
            hits.delete(k);
          }
        }
        if (hits.size >= RATE_LIMIT_MAX_KEYS) {
          const oldestKey = hits.keys().next().value;
          if (oldestKey !== undefined) {
            hits.delete(oldestKey);
          }
        }
      }
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return { limited: false, remaining: max - 1, resetAt: now + windowMs };
    }

    existing.count += 1;
    const remaining = Math.max(0, max - existing.count);
    return {
      limited: existing.count > max,
      remaining,
      resetAt: existing.resetAt
    };
  }

  return { isRateLimited };
}

function getClientIp(req, trustProxy) {
  if (trustProxy) {
    const cfIp = req.headers['cf-connecting-ip'] || req.headers['true-client-ip'];
    if (typeof cfIp === 'string' && cfIp.trim().length > 0) {
      return cfIp.trim();
    }
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.length > 0) {
      return forwarded.split(',')[0].trim();
    }
  }
  return req.socket.remoteAddress || 'unknown';
}

function resolveStaticFile(requestPathname, publicDir) {
  let decoded;
  try {
    decoded = decodeURIComponent(requestPathname);
  } catch {
    return null;
  }

  if (decoded.includes('\0')) {
    return null;
  }

  const relativePath = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  const resolved = path.resolve(publicDir, relativePath);

  if (resolved !== publicDir && !resolved.startsWith(publicDir + path.sep)) {
    return null;
  }

  return resolved;
}

function sendStaticFile(req, res, filePath, isHead) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  res.setHeader('Content-Type', contentType);
  res.setHeader(
    'Cache-Control',
    ext === '.html' ? 'no-cache' : 'public, max-age=86400'
  );

  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  const shouldCompress = COMPRESSIBLE_EXTENSIONS.has(ext);
  let encoding = null;

  if (shouldCompress && /\bbr\b/.test(acceptEncoding)) {
    encoding = 'br';
  } else if (shouldCompress && /\bgzip\b/.test(acceptEncoding)) {
    encoding = 'gzip';
  }

  if (encoding) {
    res.setHeader('Content-Encoding', encoding);
    res.setHeader('Vary', 'Accept-Encoding');
  }

  res.statusCode = 200;
  if (isHead) {
    res.end();
    return;
  }

  const fileStream = fs.createReadStream(filePath);
  const onPipelineDone = (err) => {
    if (!err) {
      return;
    }
    if (!res.headersSent) {
      res.removeHeader('Content-Encoding');
      res.statusCode = 500;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end('Internal Server Error');
    } else if (!res.writableEnded) {
      res.destroy();
    }
  };

  if (encoding === 'br') {
    pipeline(fileStream, zlib.createBrotliCompress(), res, onPipelineDone);
  } else if (encoding === 'gzip') {
    pipeline(fileStream, zlib.createGzip(), res, onPipelineDone);
  } else {
    pipeline(fileStream, res, onPipelineDone);
  }
}

export function createServer({
  publicDir = PUBLIC_DIR,
  isProd = process.env.NODE_ENV === 'production',
  rateLimitMax = RATE_LIMIT_MAX,
  allowedHosts = (process.env.ALLOWED_HOSTS || '')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean)
} = {}) {
  const limiter = createRateLimiter({ max: rateLimitMax });
  const indexFile = path.join(publicDir, 'index.html');

  const server = http.createServer((req, res) => {
    setSecurityHeaders(res, isProd);

    const ip = getClientIp(req, isProd);
    const rate = limiter.isRateLimited(ip);
    const resetSeconds = Math.max(0, Math.ceil((rate.resetAt - Date.now()) / 1000));
    res.setHeader('RateLimit-Limit', String(rateLimitMax));
    res.setHeader('RateLimit-Remaining', String(rate.remaining));
    res.setHeader('RateLimit-Reset', String(resetSeconds));

    if (rate.limited) {
      res.statusCode = 429;
      res.setHeader('Retry-After', String(Math.max(1, resetSeconds)));
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end('Too Many Requests');
      return;
    }

    if (isProd) {
      const proto = String(req.headers['x-forwarded-proto'] || '')
        .split(',')[0]
        .trim()
        .toLowerCase();
      if (proto !== 'https') {
        const host = req.headers.host;
        if (isAllowedHost(host, allowedHosts)) {
          const safeUrl = req.url && req.url.startsWith('/') && !req.url.startsWith('//') ? req.url : '/';
          res.statusCode = 301;
          res.setHeader('Location', `https://${host}${safeUrl}`);
          res.end();
          return;
        }
        res.statusCode = 400;
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.end('Bad Request');
        return;
      }
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.statusCode = 405;
      res.setHeader('Allow', 'GET, HEAD');
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end('Method Not Allowed');
      return;
    }

    const isHead = req.method === 'HEAD';
    let parsedUrl;
    try {
      parsedUrl = new URL(req.url || '/', 'http://localhost');
    } catch {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end('Bad Request');
      return;
    }

    const filePath = resolveStaticFile(parsedUrl.pathname, publicDir);
    if (!filePath) {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end('Bad Request');
      return;
    }

    fs.lstat(filePath, (err, stats) => {
      if (!err && stats.isFile()) {
        sendStaticFile(req, res, filePath, isHead);
        return;
      }

      // Serve index.html for unknown routes without a file extension (SPA-like fallback)
      if (!path.extname(parsedUrl.pathname)) {
        sendStaticFile(req, res, indexFile, isHead);
        return;
      }

      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end(isHead ? undefined : 'Not Found');
    });
  });

  // Match Render reverse proxy keep-alive timeouts
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;

  return server;
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  const port = Number(process.env.PORT) || 4300;
  const server = createServer();
  server.listen(port, () => {
    console.log(`Server listening on port ${port} (${process.env.NODE_ENV || 'development'})`);
  });
}
