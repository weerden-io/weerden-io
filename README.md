# weerden.io

The weerden.io website — a pure static HTML/CSS/JS site with zero dependencies, hosted on GitHub Pages.

[![Deploy to GitHub Pages](https://github.com/weerden-io/weerden-io/actions/workflows/pages.yml/badge.svg)](https://github.com/weerden-io/weerden-io/actions/workflows/pages.yml)

## Local preview

No install or build step is required. Open `public/index.html` or run any local static server, e.g.:

```sh
python3 -m http.server 4300 --directory public
```

## Verification

```sh
node --test test/site.test.mjs
```

## Structure

- `./public` — static HTML, CSS, vanilla JS, images, and `CNAME` (`weerden.io`)
- `./.github/workflows/pages.yml` — verifies and deploys `./public` to GitHub Pages on pushes to `master`
- `./test/site.test.mjs` — zero-dependency static site verification tests
