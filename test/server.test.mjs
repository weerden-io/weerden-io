import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import zlib from 'node:zlib';

import { createServer, PUBLIC_DIR } from '../server/index.mjs';

function request(port, urlPath, { method = 'GET', headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { hostname: '127.0.0.1', port, path: urlPath, method, headers },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks)
          });
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

describe('weerden.io static site & zero-dependency server', () => {
  let server;
  let port;

  before(async () => {
    server = createServer({ isProd: false, rateLimitMax: 500 });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    port = server.address().port;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('serves index.html with expected portfolio sections and no exposed email', async () => {
    const res = await request(port, '/');
    assert.equal(res.statusCode, 200);
    assert.match(res.headers['content-type'], /^text\/html/);

    const html = res.body.toString('utf8');
    assert.match(html, /Jimenez Weerden/);
    assert.match(html, /About Me/);
    assert.match(html, /Latest Projects/);
    assert.match(html, /Amsterdam, NL/);
    assert.match(html, /Languages/);
    assert.match(html, /Dutch:/);
    assert.match(html, /English:/);
    assert.match(html, /A man is humble/);

    // Verify all 5 projects are present
    for (const slug of ['fedex', 'vattenfall', 'rabobank', 'growth-keeper', 'tippiq']) {
      assert.match(html, new RegExp(`data-project="${slug}"`));
    }

    // Should not expose an email address
    assert.doesNotMatch(html, /mailto:/i);
  });

  it('sets strict security headers', async () => {
    const res = await request(port, '/');
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.equal(res.headers['x-frame-options'], 'DENY');
    assert.equal(res.headers['referrer-policy'], 'strict-origin-when-cross-origin');
    assert.equal(res.headers['cross-origin-opener-policy'], 'same-origin');
    assert.match(res.headers['content-security-policy'], /default-src 'self'/);
    assert.match(res.headers['content-security-policy'], /script-src 'self'/);
    assert.match(res.headers['content-security-policy'], /frame-src https:\/\/www\.youtube\.com/);
    assert.equal(res.headers['x-powered-by'], undefined);
  });

  it('serves static assets with proper MIME types and compression', async () => {
    const css = await request(port, '/styles.css', {
      headers: { 'accept-encoding': 'gzip' }
    });
    assert.equal(css.statusCode, 200);
    assert.match(css.headers['content-type'], /^text\/css/);
    assert.equal(css.headers['content-encoding'], 'gzip');
    const unzipped = zlib.gunzipSync(css.body).toString('utf8');
    assert.match(unzipped, /--color:/);

    const js = await request(port, '/app.js');
    assert.equal(js.statusCode, 200);
    assert.match(js.headers['content-type'], /^text\/javascript/);

    const img = await request(port, '/assets/images/profile.png');
    assert.equal(img.statusCode, 200);
    assert.equal(img.headers['content-type'], 'image/png');
    assert.ok(img.body.length > 0);
  });

  it('supports HEAD requests and rejects unsupported methods', async () => {
    const head = await request(port, '/', { method: 'HEAD' });
    assert.equal(head.statusCode, 200);
    assert.equal(head.body.length, 0);

    const post = await request(port, '/', { method: 'POST' });
    assert.equal(post.statusCode, 405);
    assert.equal(post.headers.allow, 'GET, HEAD');
  });

  it('blocks path traversal attempts and returns 404 for missing files', async () => {
    const traversal = await request(port, '/..%2Fpackage.json');
    assert.equal(traversal.statusCode, 400);

    const missing = await request(port, '/does-not-exist.png');
    assert.equal(missing.statusCode, 404);
  });

  it('enforces HTTPS redirect and HSTS in production mode', async () => {
    const prodServer = createServer({ isProd: true, rateLimitMax: 500 });
    await new Promise((resolve) => prodServer.listen(0, '127.0.0.1', resolve));
    const prodPort = prodServer.address().port;

    try {
      const insecure = await request(prodPort, '/?project=fedex', {
        headers: { host: 'weerden.io' }
      });
      assert.equal(insecure.statusCode, 301);
      assert.equal(insecure.headers.location, 'https://weerden.io/?project=fedex');
      assert.match(insecure.headers['strict-transport-security'], /max-age=31536000/);

      const untrustedHost = await request(prodPort, '/', {
        headers: { host: 'evil.example.com' }
      });
      assert.equal(untrustedHost.statusCode, 400);

      const renderHost = await request(prodPort, '/', {
        headers: { host: 'weerden-io.onrender.com' }
      });
      assert.equal(renderHost.statusCode, 301);
      assert.equal(renderHost.headers.location, 'https://weerden-io.onrender.com/');

      const secure = await request(prodPort, '/', {
        headers: { host: 'weerden.io', 'x-forwarded-proto': 'https, http' }
      });
      assert.equal(secure.statusCode, 200);
      assert.match(secure.headers['content-security-policy'], /upgrade-insecure-requests/);
    } finally {
      await new Promise((resolve) => prodServer.close(resolve));
    }
  });

  it('enforces rate limiting', async () => {
    const limitedServer = createServer({ isProd: false, rateLimitMax: 2 });
    await new Promise((resolve) => limitedServer.listen(0, '127.0.0.1', resolve));
    const limitedPort = limitedServer.address().port;

    try {
      assert.equal((await request(limitedPort, '/')).statusCode, 200);
      assert.equal((await request(limitedPort, '/')).statusCode, 200);
      const limited = await request(limitedPort, '/');
      assert.equal(limited.statusCode, 429);
      assert.ok(Number(limited.headers['retry-after']) >= 1);
    } finally {
      await new Promise((resolve) => limitedServer.close(resolve));
    }
  });

  it('has zero npm dependencies and all referenced images exist', () => {
    const pkg = JSON.parse(
      fs.readFileSync(path.resolve(PUBLIC_DIR, '..', 'package.json'), 'utf8')
    );
    assert.equal(pkg.dependencies, undefined);
    assert.equal(pkg.devDependencies, undefined);

    const html = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
    const js = fs.readFileSync(path.join(PUBLIC_DIR, 'app.js'), 'utf8');
    const assetMatches = [...html.matchAll(/assets\/images\/[^"']+/g), ...js.matchAll(/assets\/images\/[^"']+/g)];

    assert.ok(assetMatches.length > 0);
    for (const [assetPath] of assetMatches) {
      assert.ok(
        fs.existsSync(path.join(PUBLIC_DIR, assetPath)),
        `Expected asset to exist: ${assetPath}`
      );
    }
  });
});
