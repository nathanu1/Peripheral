# Fixtures

`shelf.mjpeg` is the fake camera for the browser tests: a 720×720 clip of three photographs
on a plain grey wall (a bottle at the top, a cat in the middle, a person seen from behind at
the bottom). Chromium plays it as the camera through `--use-file-for-fake-video-capture`.

The photographs are from Open Images V7, each licensed CC BY 2.0:

| Subject | Open Images id     | Title                         | Author          |
| ------- | ------------------ | ----------------------------- | --------------- |
| Bottle  | `50c0057044d205ff` | Black Velvet Trio             | Paul VanDerWerf |
| Cat     | `446924d9efea3ada` | i swear this wasn't posed     | beth h          |
| Person  | `d65d7e3d4d350b82` | take the redheads bowling! #1 | Tim Pierce      |

They were scaled, stacked in one column on a grey 720×720 canvas, and encoded with
`ffmpeg -loop 1 -i shelf.png -frames:v 4 -c:v mjpeg -q:v 4 -f mjpeg shelf.mjpeg`.

The tests also need the detector weights: run `pnpm models` once (CI does this itself).

Never commit recorded camera frames from a real session.
