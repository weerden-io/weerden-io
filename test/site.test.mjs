import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

describe('weerden.io static site', () => {
  it('renders expected portfolio sections and exposes no email', () => {
    const html = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');

    assert.match(html, /Jimenez Weerden/);
    assert.match(html, /About Me/);
    assert.match(html, /Latest Projects/);
    assert.match(html, /Amsterdam, NL/);
    assert.match(html, /Languages/);
    assert.match(html, /Dutch:/);
    assert.match(html, /English:/);
    assert.match(html, /A man is humble/);

    for (const slug of ['fedex', 'vattenfall', 'rabobank', 'growth-keeper', 'tippiq']) {
      assert.match(html, new RegExp(`data-project="${slug}"`));
    }

    assert.doesNotMatch(html, /mailto:/i);
  });

  it('includes CSP and referrer meta tags', () => {
    const html = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
    assert.match(html, /http-equiv="Content-Security-Policy"/);
    assert.match(html, /script-src 'self'/);
    assert.match(html, /name="referrer" content="strict-origin-when-cross-origin"/);
  });

  it('includes CNAME for weerden.io', () => {
    const cname = fs.readFileSync(path.join(PUBLIC_DIR, 'CNAME'), 'utf8').trim();
    assert.equal(cname, 'weerden.io');
  });

  it('has all referenced static assets present and no package.json', () => {
    assert.equal(fs.existsSync(path.join(ROOT_DIR, 'package.json')), false);
    assert.equal(fs.existsSync(path.join(ROOT_DIR, 'yarn.lock')), false);

    const html = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
    const js = fs.readFileSync(path.join(PUBLIC_DIR, 'app.js'), 'utf8');

    const assetPaths = [
      ...[...html.matchAll(/(?:href|src)="(\/(?:assets\/[^"]+|styles\.css|app\.js|favicon\.ico))"/g)].map((m) => m[1]),
      ...[...js.matchAll(/(\/assets\/images\/[^"']+)/g)].map((m) => m[1])
    ];

    assert.ok(assetPaths.length > 0);
    for (const assetPath of assetPaths) {
      const fullPath = path.join(PUBLIC_DIR, assetPath.replace(/^\/+/, ''));
      assert.ok(fs.existsSync(fullPath), `Expected asset to exist: ${assetPath}`);
    }
  });
});
