# Peripheral
Pre-Alpha
**Perception Overlay for cameras, aimed at smart glasses.**
The view stays clear until gestures, (for now click) on desktop. Then it shows the least it can: one label, anchored to the object you meant.

[![Deploy](TODO-actions-badge)](TODO) [![License: MIT](https://img.shields.io/badge/code-MIT-blue)](LICENSE) [![Model: AGPL-3.0](https://img.shields.io/badge/default%20model-AGPL--3.0-orange)](#license)

### ▶ [Test](https://nathanu1.github.io/Peripheral/)

![Glance: tapping a cup shows one label that follows it](TODO-docs/glance.gif)

---

## Doc

Most AR and visual-assistant demos label everything they can see. On glasses, that means a constant layer of text between you and the world. Peripheral starts from the opposite default: **nothing is shown until you ask**, and anything shown is tied to one object and goes away on its own.

It also runs entirely on your device. No camera frame leaves it.

## What you can do

| Mode | How | What happens |
| --- | --- | --- |
| **Glance** | Tap or press and hold an object | One label appears beside it with a thin leader line and follows it as it moves. It disappears when you tap elsewhere, swipe down, or after 8 s. |
| **Focus** | Tap **Focus**, type or say a list ("bottle, cup, keys"), then **Start** | Everything except matches dims. Matches get an outline, and up to three get a label. |
| **Pause** | Tap the green dot | The camera is released. |
| **Diagnostics** | Press and hold the green dot | Shows detector boxes and timings. |

Works on a phone (rear camera) or a laptop (webcam). It recognizes 80 everyday object classes, such as bottle, cup, laptop, chair and cat.

## Privacy

- Recognition runs **on the device**. Frames are never uploaded, recorded or stored.
- **People are never identified or labelled.**
- The only network traffic is a one-time model download (about 10 MB), which is then kept on the device. You can confirm this in your browser's network tab after the first load.

## How it works

```
camera → on-device detector (YOLO26n) → tracker → reveal policy → overlay
```

1. **Detect:** a small object detector runs in the browser on each analysed frame.
2. **Track:** detections become stable tracks, so a label stays attached to its object between detections.
3. **Reveal:** nothing is drawn unless you summon it (Glance) or ask for it (Focus), and every label expires.
4. **Draw:** a minimal label and leader line, anchored to the tracked object.

## Status

| Area | State |
| --- | --- |
| Glance, Focus, Pause, Diagnostics | Working in desktop Chromium |
| Testing | Automated, desktop Chromium with a fake camera |
| Real phones | **Not yet measured:** behaviour and speed unknown |
| Smart glasses | Not yet: this is a phone/laptop preview of the interaction |

See [Limitations](#limitations) for the full list.

## Run it locally

```sh
cd v1
npm install
npm run dev      # TODO: confirm against v1/README.md
```

Testing, measurement and build details are in [`v1/README.md`](v1/README.md). Every merge to `main` is published to GitHub Pages.

## Design principles

- Process perception on device, and keep frames off servers.
- Reveal information only for an explicit request, dwell, a safety event, or a scheduled request.
- Anchor information to the world, and let every reveal expire.
- Label what is measured, inferred and scripted honestly.
- Keep social memory limited to enrolled contacts, with revocation and a bystander veto.
- Distinguish emitted light from physical dimming.

## Limitations

- Tested only in desktop Chromium with a fake camera. Real-device performance is unknown.
- Recognizes 80 fixed classes. No OCR, scene understanding, or object state ("the stove is on").
- No metric depth. Labels are positioned on screen, not in 3D space.
- The first visit needs a network connection to download the model.

## Roadmap

- [ ] Measure on real phones (iOS Safari, Android Chrome)
- [ ] TODO: your next milestones

## Research prototype

Before the app, this repository held a single-file research prototype for the glasses system (`index.html`, `tests/`). It covers display geometry in degrees, gaze and dwell selection, point-and-pinch, appearance-based re-identification, and a glasses preview. Selected results:

- The EfficientDet-Lite0 detector found the expected class in 28 of 30 licensed Open Images photos, with 25 of 30 boxes at IoU ≥ 0.5.
- Native CPU latency was 20.7 ms median and 25.2 ms p95 (prerecorded evaluation, not live throughput).
- Object re-identification passed 6 licensed crops with brightness changes and same-class distractors.

Full documentation: [`docs/prototype.md`](docs/prototype.md).

## License

The code in this repository is [MIT](LICENSE).

**Important:** the app's default detector, YOLO26n, is licensed under **AGPL-3.0**, which has different obligations from MIT, including for software served over a network. Read the Licenses section of [`v1/README.md`](v1/README.md) before using Peripheral in a product, or swap in a permissively licensed model.
