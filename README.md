# Tip Calculator (PWA)

A small installable, offline-capable tip calculator. No build step, no dependencies.

## Run it locally

Service workers need `https://` or `localhost`, so don't open `index.html` by double-clicking.

    cd tip-calculator-pwa
    python3 -m http.server 8000

Open http://localhost:8000.

## Deploy

Upload the folder contents to any static host over HTTPS (Netlify, Cloudflare Pages, GitHub Pages, or a folder on your own hosting). All paths are relative, so it also works from a subfolder such as `/tip/`.

## What makes it a PWA

- `manifest.webmanifest` – name, colors, standalone display, 192/512 and maskable icons
- `sw.js` – precaches every file and serves them cache-first, so it works with no connection
- `index.html` + `app.js` – splash screen (once per app launch), Install button, offline indicator

## Updating

Change any file, then bump `VERSION` in `sw.js` (for example `v1` to `v2`). Installed copies pick up the new version the next time they are opened online.

## Customizing

- Currency: change `'en-US'` / `'USD'` in `app.js` and the `$` in `index.html`
- Tip presets: edit the radio chips in `index.html`
- Splash length: `setTimeout(dismiss, ...)` in `app.js`
- Colors: CSS variables at the top of `styles.css`; icon source files are in `icons/*.svg`
