# Mizo Academy

**A four-lesson Irish Sign Language taster that runs in a browser tab.**

Watch a sign, copy it, and let the Mizo recognition model tell you the moment it
recognises what your hands are doing. No install, no account, no video ever leaving
the machine.

<p align="center">
  <img alt="Unit 1: hello, thanks, yes, no" src="https://img.shields.io/badge/Unit%201-hello%20%C2%B7%20thanks%20%C2%B7%20yes%20%C2%B7%20no-1A3FFF" />
  <img alt="Runs client-side" src="https://img.shields.io/badge/inference-in%20the%20browser-12B76A" />
  <img alt="No backend" src="https://img.shields.io/badge/backend-none-lightgrey" />
</p>

---

## The idea in one paragraph

Most sign language demos stop at a label on screen — *HELLO, 94%* — and leave you
guessing whether your handshape actually looked like the one in the picture. This
project flips that around: the label is the *reward*, not the point. Each lesson asks
you to hold a sign steady until the model sits above 70% confidence for about a
second. Your own camera feed becomes the feedback loop, and progress is saved so you
can come back to the sign that is still giving you trouble.

---

## Quick start

The model weights and the scaler are fetched with `fetch`, and the webcam needs a
secure context — so serving the folder is not optional. Opening `index.html` from
disk (`file://`) blocks both.

```bash
cd Mizo-Education
node serve.js           # → http://localhost:5500
```

Point a browser at that URL and allow the camera when asked.
`node serve.js 8080` picks a different port.

`serve.js` is a dependency-free Node script (no `npm install`). It is deliberately
preferred over `python -m http.server` because it sets the security headers described
[below](#privacy-and-security) and refuses anything that resolves outside the folder.

**Requirements:** a modern Chrome, Edge, Firefox or Safari build, and a webcam.
TensorFlow.js 4.22.0 and MediaPipe Holistic 0.5.1675471629 are pulled from jsDelivr.

The app lives in [`Mizo-Education/`](Mizo-Education/); every file path in this
document is relative to that folder.

---

## What is in the unit

| # | Sign | As Gaeilge | Shape in one line |
|---|------|------------|-------------------|
| 1 | Hello | *Dia dhuit* | Open palm, small wave from the wrist |
| 2 | Thank you | *Go raibh maith agat* | Fingertips leave the chin, move forward |
| 3 | Yes | *Tá* | Relaxed fist nodding forward |
| 4 | No | *Níl* | Short, crisp wag of the fingers |

Content lives in `js/lessons.js` — summary, four coaching tips, and a demo clip for
each sign. The `label` field on a lesson is the wire between the course and the
model: it must match an entry in `ACTION_LABELS` (`js/config.js`), because that is how
a live prediction is matched to the lesson you are on.

---

## A lesson, from the learner's side

**1 · Watch.** The demo clip plays next to four written cues. Hands are easy to
misread from a video alone, so the tips describe the part that carries the meaning —
head height for *hello*, chin contact for *thank you*, wrist movement rather than
arm movement for *yes*.

**2 · Sign it back.** Pressing **Enable camera** starts the webcam, the MediaPipe
landmark overlay, and the scoring loop. The target class appears on a badge, the ring
stays empty while you are off-sign, and the per-class score bars show what the model
thinks you are doing — including when it thinks you are signing *yes* during the
*hello* lesson.

**3 · Hold it.** When the target class is the top prediction at ≥ 70% confidence, the
ring fills. It drains at 1.6× speed the moment the sign drops, so a flicker of correct
handshape does not count. Holding for 1.2 s completes the lesson.

**4 · Keep it.** Learned signs are stored in `localStorage`, ticked in the sidebar and
counted in the header meter. **Reset progress** clears them; the settings panel has
its own reset for preferences only.

If the detector cannot load — no network, a blocked CDN, a model file that will not
parse — the header chip flips to **DETECTOR OFFLINE** and a **Mark as learned** button
appears. The course stays walkable; only the scoring is missing.

---

## Under the hood

Everything below runs on the visitor's machine. The browser does the inference and
nothing is sent anywhere.

```
 webcam frame
      │
      ▼
 MediaPipe Holistic ──► pose 33×4 + face 468×3 + hand 21×3 + hand 21×3
      │                         = 1,662 numbers per frame
      ▼
 StandardScaler  z = (x − mean) / std   ← values shipped in Model/scaler.json
      │
      ▼
 rolling 60-frame window
      │
      ▼
 TensorFlow.js LSTM (softmax over 4 classes)
      │
      ▼
 prediction every 6th frame (~10 Hz)  ──►  ring, live label, score bars
```

- `js/model.js` — loads `Model/model.json` + `Model/scaler.json`, validates that both
  scaler arrays really are 1,662 finite numbers, warms the graph up with a zero tensor
  so the first real prediction does not stall, and runs the forward pass inside
  `tf.tidy()`.
- `js/camera.js` — `getUserMedia` at 640×480, MediaPipe Holistic, the canvas overlay,
  and one keypoint vector per frame handed to the app.
- `js/app.js` — hash routing (`#/lesson/<id>`), rendering, and the scoring loop that
  turns a prediction into a completed lesson.
- `js/config.js` — the single place to change model paths, class order, the 70%
  threshold, the 60-frame window, the 1.2 s hold and the decay rate.

Missing body parts are zero-filled rather than skipped, so the vector shape never
drifts — the model always sees exactly 1,662 values.

---

## Settings and accessibility

The gear in the bottom-right corner opens a panel that works in both themes and is
itself keyboard-reachable:

- **Appearance** — Light, Dark, or System (follows the OS and updates live).
- **Text size** — Normal, Large, X-Large.
- **High contrast** — heavier text and borders.
- **Reduce motion** — no animations, no smooth scrolling.
- **Readable font** — wider letter and line spacing, plainer letterforms.
- **Strong focus ring** — an obvious keyboard position indicator.

Preferences persist under `mizo-academy.settings.v1`. A small inline script in
`<head>` replays them before first paint, so the page never flashes white on a dark
setup. Escape or a click elsewhere closes the panel.

The page is built to be scanned rather than read: headings are real headings, the
practice ring has a percentage in text, the live region announces state changes, and
the model status chip carries a `data-state` for colour-blind-safe wording.

---

## Privacy and security

There is no backend, no login and no upload, so the usual server-side risks have no
surface here. What *is* left, and what has been done about it:

- **The camera is opt-in.** `getUserMedia` is only called on a click, the stream is
  stopped on "Stop camera", on navigation and on unload, and frames never leave the
  tab. Only a four-number softmax result exists outside the model.
- **Dependencies are pinned and integrity-checked.** TF.js and MediaPipe carry exact
  versions plus SRI `integrity` hashes, so a swapped CDN file is refused instead of
  executed. `js/camera.js` pins the same MediaPipe version for its WASM assets.
  Recompute a hash with
  `curl -s <url> | openssl dgst -sha384 -binary | openssl base64 -A`.
- **CSP** — `<meta http-equiv="Content-Security-Policy">` in `index.html` limits scripts,
  styles, fonts and `connect` to this origin plus the two allowlisted CDNs, and blocks
  `object-src`, `<base>` hijacking and third-party form posts.
  `'unsafe-inline'` / `'unsafe-eval'` are unavoidable (pre-paint theme script, MediaPipe
  WASM), so treat the policy as defence in depth, not as XSS immunity.
- **Response headers** from `serve.js`: `nosniff`, `X-Frame-Options: DENY` with
  `frame-ancestors 'none'`, `strict-origin-when-cross-origin` referrer policy,
  `Permissions-Policy: camera=(self)` with microphone and everything else denied,
  `Cross-Origin-Opener-Policy: same-origin`, and `no-store`.
- **Path traversal** is blocked: URLs are percent-decoded, NUL-checked, normalised, and
  anything resolving outside the folder gets a 403.
- **Stored data is untrusted.** Both the pre-paint script and `js/settings.js` allowlist
  theme and text-size values, so hand-edited storage can only select known options.
  Progress is filtered against the current curriculum on load.
- **No HTML injection path.** All markup is built from the static `LESSONS` /
  `ACTION_LABELS` data; the lesson route is regex-constrained (`[a-z]+`) and resolved
  against the curriculum. Nothing from the URL, the camera or the model reaches
  `innerHTML`.

Honest limits: this is a client-side demo, so progress is advisory — a learner can edit
their own `localStorage`. And `serve.js` is a development server; put it behind a real
host that serves the same headers over HTTPS.

---

## Project layout

```
Mizo-Education/
├── index.html            # single page: header, sidebar, stage, settings, toasts
├── serve.js              # local static server with security headers and no deps
├── css/styles.css        # theme tokens, layout, every data-* accessibility state
├── js/
│   ├── config.js         # model paths, class order, thresholds, hold timing
│   ├── lessons.js        # Unit 1 content + curriculum lookups
│   ├── progress.js       # localStorage progress
│   ├── model.js          # TF.js model, scaler, keypoints, rolling window
│   ├── camera.js         # webcam, MediaPipe Holistic, landmark overlay
│   ├── app.js            # routing, rendering, practice scoring
│   └── settings.js       # theme + accessibility preferences
├── Model/                # model.json, weight shard, scaler.json
└── gifs/                 # demo clip per sign
```

Script order in `index.html` matters: `config → lessons → progress → model → camera → app → settings`.

---

## Teaching it another sign

1. Collect data and retrain — see the [Mizo model README on `main`](https://github.com/DandarGaming/Mizo/blob/main/README.md)
   for the notebook, the 150 × 60-frame collection step and the TF.js export.
2. Append the class to `ACTION_LABELS` in `js/config.js`, in training order. The index
   is what the model's softmax position means.
3. Add a lesson object to `LESSONS` in `js/lessons.js`; its `label` must equal the new
   class name, `number` sets the order, `tips` wants four concrete observations.
4. Drop a clip into `gifs/` and point the lesson's `gif` at it.
5. Export again and replace `Model/model.json`, the weight shard and `scaler.json`
   together — a model with an old scaler will silently predict nonsense.

The rest of the app is data-driven, so no other file needs to change.

---

## What this is not

Being clear about this is more useful than a longer feature list:

- **It knows four signs.** Anything outside *hello, thanks, yes, no* is either one of
  those or noise. The score bars will happily top out at 99% on the wrong class.
- **Confidence is not correctness.** A high softmax value means the model is sure of
  itself, not that the sign was made well.
- **Signing varies.** Regional preference, handedness, signing speed and body type all
  shift what a sign looks like. This was trained on a small number of signers in one
  region.
- **It is not a tutor.** It scores shapes in a 60-frame window; it cannot tell you that
  your handshape is right in a dialect it has never seen. The clips are a guide, and a
  Deaf tutor is the reference.
- **It is a demo, by one developer,** built as a starting point rather than a product.

---

## Credit

Recognition is the [Mizo](https://github.com/DandarGaming/Mizo/blob/main/README.md)
model: MediaPipe Holistic keypoints, a StandardScaler fitted on the training split, and
a stacked LSTM trained in Keras and exported to TensorFlow.js. `Mizo-Education/` is the
teaching layer on top of it — lesson content, practice scoring, accessibility and
persistence. Model training, the notebooks and the exported weights also live in this
repository under [`Models/`](Models/) and the two `.ipynb` files.
