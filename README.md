# Photo Gallery 3D

A 3D art gallery you explore with an avatar: an atrium and three rooms, 46 frames, your photos on the walls.
It runs in the browser on Mac, iPhone, iPad, Android, Windows and Linux. Built with [Three.js](https://threejs.org).

## Getting started

You need [Node.js](https://nodejs.org) 22 or later.

```bash
npm install
npm run dev
```

On Linux and macOS you can also use `./start.sh`, which opens the browser for you. To see the gallery from a phone
or another computer on the same Wi-Fi network:

```bash
./start.sh phone
```

then open the `Network` address it prints. Only do this on networks you trust.

## Controls

| | Computer | Phone and tablet |
|---|---|---|
| Walk | WASD or arrow keys (Shift to run) | Stick at the bottom left |
| Look around | Drag with the mouse | Drag with a finger |
| Zoom | Mouse wheel | Pinch |
| See a painting | Click it, or press E or Enter when close | Tap it |

## Two ways to add photos

1. **The "Add photos" button** (or drop files onto the page). Photos stay in that device's browser: they aren't sent
   to anyone, but they don't show up on other devices. Keep the originals, because clearing the browser data deletes
   them.
2. **The `photos` folder**. These photos become part of the site, and anyone who opens it can see them on any device.
   The file name becomes the title, and a number at the start sets the order (`01 - Sunset.jpg`). Formats: JPG, PNG,
   WebP, AVIF, GIF, TIFF. Convert iPhone HEIC photos to JPG first.

Photos in the folder are shrunk to 2048 pixels and lose their metadata, including the GPS position.

## Making a personal version, for example as a gift

```bash
cp personal.example.js personal.js
```

Set the gallery name and language (`en` or `it`) in `personal.js`, put the pictures in `photos`, then run:

```bash
npm run build
```

The `dist` folder is the finished site, ready for any static hosting service. Git ignores `personal.js`, `photos` and
`dist`, so they don't end up in the repository. Keep in mind that anyone with the address of the published site can see
the photos; the site only asks search engines not to index it.

Default settings are in `src/config.base.js`; rooms, doors and furniture are in `src/layout.js`. To add a language,
create a file in `src/locales` and register it in `src/i18n.js`.

## License

MIT, see [LICENSE](LICENSE).
