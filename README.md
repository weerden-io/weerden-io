# weerden.io

The weerden.io website — a dependency-free static HTML/CSS/JS site served by a zero-dependency Node.js server.

[![test](https://github.com/jimenezweerden/weerden-io/workflows/test/badge.svg)](https://github.com/jimenezweerden/weerden-io/actions)

## Requirements

- Node.js >= 22.0.0 (no install or build step required)

## Development

- `npm run start-dev` runs the static server on port 4300 with automatic reload
- `npm start` (or `node server/index.mjs`) serves `./public` on `PORT` (defaults to 4300)
- `npm test` runs the built-in `node:test` verification suite

## Structure

- `./public` — static HTML, CSS, vanilla JS, and image assets (can also be deployed directly to any static host)
- `./server/index.mjs` — zero-dependency Node.js HTTP server with security headers, compression, rate limiting, and HTTPS enforcement in production
- `./test/server.test.mjs` — server, security, and content tests using Node's built-in test runner
