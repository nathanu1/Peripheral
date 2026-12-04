# Peripheral

A calm perception overlay for phone cameras. You point the camera at the world and the
screen stays clear until you ask. Then it shows the least it can: one label, anchored to
the object you meant. Give it a list and it dims everything that isn't on it.

**Status: Glance, Focus, Moments and a glasses view work on a live camera.** The app
recognizes everyday objects on the device, names one when you press and hold it, dims
everything not on your list in Focus mode, and remembers the things you tell it to. Glasses
view is a first draft of the same thing on a simulated right-eye display driven by a tap
and a D-pad. Ask (a question to Claude about one object), open-vocabulary matching and the
benchmark page are not built yet.

## Try it in a browser

The app is published from `main` to GitHub Pages:

**https://nathanu1.github.io/Peripheral/**

Open it on a phone (rear camera) or a laptop (webcam) and allow the camera. The first visit
downloads the recognition model, about 10 MB, checks it, and keeps it on the device.

Every merge to `main` that touches `v1/` redeploys it (`.github/workflows/pages.yml`; the
repository's Pages source is set to GitHub Actions). Opening a deep link such as `/settings`
directly is served through the 404 fallback page, which is the app itself.

## Run it

Needs Node 22+ and pnpm 10. Run everything from this `v1/` folder. The earlier
single-file prototype lives at the repository root and is independent of it.

```bash
pnpm install
```

```bash
pnpm dev
```

This starts the web app on `https://localhost:5173` and the API server on
`http://localhost:8787`. The terminal also prints a **Network** URL such as
`https://192.168.1.20:5173/`, with a QR code for it. Scan that, or open the URL, on a phone on the same Wi-Fi. The certificate is
self-signed, so the browser warns once; choose to continue. HTTPS is required because
phones only expose the camera to secure pages.

For Ask (milestone 4), copy `apps/server/.env.example` to `apps/server/.env` and add an
Anthropic API key. The key stays on the server.

| Command          | What it does                                                      |
| ---------------- | ----------------------------------------------------------------- |
| `pnpm dev`       | Web app (HTTPS, LAN) and API server, both with reload             |
| `pnpm test`      | Vitest unit tests in every package, then the legacy suite         |
| `pnpm e2e`       | Playwright in Chromium with a fake camera, plus axe on each route |
| `pnpm lint`      | ESLint                                                            |
| `pnpm typecheck` | `tsc` in every package (`strict: true`)                           |
| `pnpm build`     | Production build of the PWA                                       |
| `pnpm models`    | Download the pinned detector weights (hash-checked) for local use |

## What you can try now

- **Glance**: point the camera at something and press and hold on it (a tap works too). A ring
  shows the press was felt, then one label appears beside the object with a thin leader line,
  and follows it as it moves. Ask about something else and the label moves there; there is
  never more than one. Tap elsewhere, swipe down, or wait 8 seconds and it goes.
- **Focus**: tap Focus, type or say a short list ("bottle, cup, keys"), then Start. The picture
  dims except for what is on the list; matches get an outline and up to three get a label.
  People are never dimmed and never labelled.
- **Moments**: while a label is up, tap **Remember this**. The app saves that one object: its
  name, the place you typed, the time, and a small picture. The bookmark button opens the
  log, where you can ask "where is my bottle?", rename, delete, or tap the find icon to have
  the camera box the thing when it is back in view.
- **Glasses view** (draft): the glasses button turns the screen into a stand-in for smart
  glasses. The dashed square is the right-eye display; it stays empty until you tap. **Tap**
  names whatever is at the centre dot, a second tap remembers it, and the D-pad moves to
  **Find something…** to recall a saved thing and box it when it is in view. Touching the
  picture does nothing here. Keyboard: Enter taps, arrows move, Escape goes back.
- **Idle**: after 4 seconds without a touch the controls fade and only the green dot is left.
- **Pause**: tap the green dot. The camera is released and no frame reaches the model.
- **Diagnostics**: press and hold the green dot (or Settings → Testing) to see detector boxes,
  timings and frame rates over the picture.
- **Error states**: add `?error=noCamera`, `denied`, `busy`, `tooDark`, `modelFailed` or
  `offline` to the URL to see each one without having to cause it.
- **Detector**: Settings switches between the two models. `?backend=wasm` or `?backend=webgpu`
  forces a backend.

### Limits to know about

- It knows the 80 everyday object classes the detectors were trained on (bottle, cup, laptop,
  chair, cat…). A Focus item outside those is kept on the list, marked `~`, and the sheet says
  it cannot be recognized yet.
- Moments find things again by kind, not by the exact item: looking for a saved cup boxes any
  cup in view. Telling two cups apart needs appearance matching, which is not built.
- A Moment's place is whatever you typed on the Moments page. The app does not use location.
- Glasses view is a simulation on the phone screen. Nothing has run on real glasses or a real
  wrist band; the on-screen buttons and the keyboard stand in for the band.
- Ask needs the API server, so it is not available on the Pages site.
- Not yet tried on a real phone, and the WebGPU path has not run anywhere: this sandbox has no
  GPU. Timings below are from software rendering in headless Chromium.

## Layout

```
apps/web/          Vite + React 19 PWA
  src/app/         routes: / (camera), /bench, /about, /settings
  src/design/      tokens.css (Tailwind v4 @theme), motion.ts (spring presets)
  src/camera/      getUserMedia, error mapping, the frame pump
  src/perception/  detectors behind one interface, run in a Web Worker
  src/tracking/    IoU tracker and 1€ filter: stable ids, steady boxes
  src/policy/      the reveal state machine and Focus matching
  src/overlay/     labels, leader lines, outlines, the dim shader
  src/moments/     what the user chose to remember: storage, crop, recall
  src/hud/         glasses view: the display, the tap-and-D-pad state machine
  src/voice/       spoken list entry, tick sounds
scripts/           models.mjs: fetch pinned weights
apps/server/       Hono: POST /api/ask (validated stub until M4)
packages/shared/   zod schemas and types shared by web and server
e2e/               Playwright tests and fixtures
```

Perception, policy and rendering stay separate so the overlay can move to smart glasses
later. ESLint enforces one part of this: nothing in `overlay/` may import from `perception/`.

## Design rules

**Reveal policy**

1. Looking or hovering never reveals anything. Only press-and-hold or a tap does.
2. At most 3 labels and 1 open card. Extra matches get an outline only.
3. A label is placed once and moves only if a better spot holds for 500 ms.
4. A label never covers another object. With no room, it sits outside with a leader line.
5. Labels sit beside the object, at least 24 px clear of it on a phone.
6. Tap outside, swipe down, or 8 s of no interaction dismisses, in 0.2 s.
7. Low confidence always reads "Possibly …", never a bare claim.
8. People and faces are never labelled, matched, sent, dimmed or remembered.
9. Nothing from the camera is stored, with one exception the user asked for: a **Moment**.
   A Moment is saved only by an explicit Remember action, lives only on the device, is
   listed on the Moments page and can be deleted there. A person cannot be saved, and if a
   person is anywhere in the shot the Moment is kept without a picture.

**Design system** (`apps/web/src/design/`)

- Legibility comes from the dark label plate, not from text color. Color appears only on
  small dots, glyphs and whole plates, and never carries meaning alone.
- Glass is for floating controls only. Never on labels, never glass on glass.
- Labels are 17 px semibold; nothing is smaller than 11 px; all sizes are in `rem`.
- Motion uses springs. A label materializes in place and its text never moves while it is
  being read. Reduced Motion swaps everything for 150 ms cross-fades.
- Touch targets are at least 44 px.

## Numbers

Measured in headless Chromium on a cloud machine with no GPU (single-thread WASM, software
rendering). Treat them as a floor; phone numbers are still to be measured.

| Metric              | Target            | Measured                                                 |
| ------------------- | ----------------- | -------------------------------------------------------- |
| Idle app pixels     | 0 besides the dot | 0 (e2e pixel count, camera picture hidden)               |
| Label text on plate | at least 4.5:1    | 12.1:1 over a white frame                                |
| Detector inference  |                   | YOLO26n about 230 ms per frame; D-FINE nano about 350 ms |
| Detection rate      |                   | about 4 Hz (YOLO26n)                                     |
| Overlay frame rate  | 60 fps            | 60 fps, independent of the detector                      |
| Initial JS, gzipped | under 250 KB      | about 180 KB; the inference runtime loads in the worker  |

**Detectors.** Both take a 640 px frame and return up to 300 boxes, so they share one decoder.
On the test scenes YOLO26n gave clean, confident boxes (0.9+); D-FINE nano gave weaker scores
(0.3 to 0.6) and duplicate boxes. YOLO26n is the default; D-FINE nano is selectable.

## Licenses

The code in this repository is MIT licensed. The default detector, YOLO26n, is AGPL-3.0; the
alternative, D-FINE nano, is Apache-2.0. Neither model's weights are committed. The Pages
build hosts only the Apache-2.0 weights; YOLO26n is fetched by the browser from its pinned
upstream URL and hash-checked. **Open decision for the owner:** shipping YOLO26n as the
default in a product means meeting AGPL-3.0's terms (or buying a licence from Ultralytics).
If that is not wanted, switch the default to D-FINE nano in `store/settings.ts`.

The test camera fixture uses three CC BY 2.0 photographs; see `e2e/fixtures/README.md`.
