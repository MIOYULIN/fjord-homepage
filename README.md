# fjord-homepage

[简体中文](README.zh-CN.md)

fjord-homepage is a personal website built with Three.js where a full-screen fjord landscape doubles as the interface.

![The fjord landscape at the entrance to the site](docs/screenshot.webp)

## Features

- Choose one of five viewpoints and travel through the mist to its page: Coast, Meadow, Canyon, Woodland, or Glacial Lake.
- The landscape gets its surface texture from geometry, without image-based texture maps.
- Switch between day and night, toggle the sound of wind, pause the scene, or enter full screen.
- Navigate with a keyboard or touch gestures.
- A fallback page keeps the site accessible when JavaScript or WebGL 2 is unavailable.
- Multiple rendering quality levels balance detail and performance across devices.

## Quick start

With Node.js 24 installed, run these commands from the project root:

```sh
npm ci
npm run build
npm run preview
```

Open the local URL printed by the preview server. To run the tests, use a second terminal or stop the preview with `Ctrl+C` first:

```sh
npm test
```

## Make it yours

Edit [src/config/site.js](src/config/site.js). Replace the sample name and bio with your own, then update the placeholder email address and website URLs. Rebuild and preview the site to check the text and links before publishing.

## Deployment

Run `npm run build` and upload the contents of `dist/` to the document root of your static host. Keep the directory structure intact. If your host builds from source, use Node.js 24, run `npm ci` followed by `npm run build`, and set the publish directory to `dist/`.

## Project structure

| Path | Purpose |
| --- | --- |
| `src/` | Source code for the scene and site interface |
| `src/config/site.js` | Profile, contact details, and links |
| `docs/screenshot.webp` | Screenshot used by both READMEs |
| `dist/` | Built site ready for static hosting |

## License

fjord-homepage is licensed under **AGPL-3.0-only**. Third-party components retain their own licenses:

- Three.js (`three`): MIT
- Lucide icons (`lucide`): ISC
- Noto fonts: SIL Open Font License (OFL)
