/* =====================================================
   MIZO ACADEMY — CAMERA.JS
   Webcam + MediaPipe Holistic for the practice panel.
   Draws the landmark overlay and hands one keypoint
   vector per frame to the caller.

   Depends on: config.js, model.js
   ===================================================== */

const POSE_LINKS = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [24, 26], [26, 28],
];

const HAND_LINKS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

const Camera = {
  stream: null,
  raf: 0,
  running: false,
  holistic: null,
  lastResults: null,
  onKeypoints: null,

  /**
   * Start the webcam and the per-frame loop.
   * @param {object} opts
   * @param {HTMLVideoElement} opts.video
   * @param {HTMLCanvasElement} opts.canvas
   * @param {(kp:number[])=>void} opts.onKeypoints
   * @param {(msg:string)=>void} [opts.onStatus]
   */
  async start({ video, canvas, onKeypoints, onStatus }) {
    this.stop();
    this.onKeypoints = onKeypoints;

    this.stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
    });

    video.srcObject = this.stream;
    video.muted = true;
    await video.play().catch(() => {});

    this.holistic = this._createHolistic(onStatus);
    this.running = true;
    this._loop(video, canvas);
  },

  _createHolistic(onStatus) {
    if (typeof Holistic === 'undefined') {
      console.warn('[Mizo Academy] MediaPipe Holistic missing — no landmarks.');
      return null;
    }

    // Keep this version pinned and in sync with the <script> tag (and its SRI hash)
    // in index.html — MediaPipe loads extra WASM/asset files from this base URL.
    const instance = new Holistic({
      locateFile: f => `https://cdn.jsdelivr.net/npm/@mediapipe/holistic@0.5.1675471629/${f}`,
    });

    instance.setOptions({
      modelComplexity: 1,
      smoothLandmarks: true,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });

    instance.onResults(results => {
      this.lastResults = results;

      if (onStatus) {
        const parts = [];
        if (results.poseLandmarks) parts.push('POSE');
        if (results.leftHandLandmarks) parts.push('LH');
        if (results.rightHandLandmarks) parts.push('RH');
        onStatus(parts.length ? 'TRACKING ' + parts.join(' + ') : 'LOOKING FOR YOU');
      }
    });

    return instance;
  },

  async _loop(video, canvas) {
    if (!this.running) return;

    if (video.readyState >= 2 && video.videoWidth) {
      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }

      if (this.holistic) {
        try {
          await this.holistic.send({ image: video });
        } catch (e) {
          console.warn('[Mizo Academy] Holistic frame failed.', e);
        }
      }

      this._draw(canvas);

      if (this.onKeypoints) {
        this.onKeypoints(Mizo.extract(this.lastResults || {}));
      }
    }

    this.raf = requestAnimationFrame(() => this._loop(video, canvas));
  },

  _draw(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const r = this.lastResults;
    if (!r) return;

    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(26,63,255,0.75)';
    ctx.fillStyle = '#1A3FFF';

    const point = (l) => ({ x: l.x * canvas.width, y: l.y * canvas.height });

    if (r.poseLandmarks) {
      ctx.strokeStyle = 'rgba(18,183,106,0.8)';
      POSE_LINKS.forEach(([a, b]) => {
        const p = r.poseLandmarks[a];
        const q = r.poseLandmarks[b];
        if (!p || !q) return;
        ctx.beginPath();
        ctx.moveTo(p.x * canvas.width, p.y * canvas.height);
        ctx.lineTo(q.x * canvas.width, q.y * canvas.height);
        ctx.stroke();
      });
    }

    ctx.strokeStyle = 'rgba(26,63,255,0.85)';
    [r.leftHandLandmarks, r.rightHandLandmarks].forEach(hand => {
      if (!hand) return;
      HAND_LINKS.forEach(([a, b]) => {
        const p = hand[a];
        const q = hand[b];
        if (!p || !q) return;
        ctx.beginPath();
        ctx.moveTo(p.x * canvas.width, p.y * canvas.height);
        ctx.lineTo(q.x * canvas.width, q.y * canvas.height);
        ctx.stroke();
      });
      ctx.fillStyle = '#1A3FFF';
      hand.forEach(l => {
        const { x, y } = point(l);
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      });
    });
  },

  stop() {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.onKeypoints = null;

    if (this.stream) {
      this.stream.getTracks().forEach(t => t.stop());
      this.stream = null;
    }

    if (this.holistic) {
      try { this.holistic.close(); } catch (e) { /* already closed */ }
      this.holistic = null;
    }

    this.lastResults = null;

    const video = document.getElementById('camVideo');
    if (video) { video.srcObject = null; }

    const canvas = document.getElementById('camCanvas');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  },
};
