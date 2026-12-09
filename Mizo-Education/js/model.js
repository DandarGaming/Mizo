/* =====================================================
   MIZO ACADEMY — MODEL.JS
   Loads the exported Mizo TF.js model + StandardScaler,
   extracts the 1,662 keypoints and runs inference over a
   rolling 60-frame window.

   Pipeline (mirrors the notebook):
     pose(132) + face(1404) + left hand(63) + right hand(63)
     → StandardScaler → LSTM(60, 1662) → 4-class softmax
   ===================================================== */

const Mizo = {
  model: null,
  mean: null,
  std: null,
  status: 'loading',   // 'loading' | 'ready' | 'unavailable'

  buffer: [],
  cooldown: 0,

  /**
   * Load the model and scaler. Resolves to true when the detector
   * is usable, false when it is not (the lessons still run, they
   * just fall back to a manual "mark as learned").
   */
  async load() {
    try {
      if (typeof tf === 'undefined') throw new Error('TensorFlow.js failed to load');

      this.model = await tf.loadLayersModel(MODEL_PATH);
      console.log('[Mizo Academy] Model loaded. Input:', this.model.inputs[0].shape);

      const res = await fetch(SCALER_PATH);
      if (!res.ok) throw new Error('Scaler fetch failed: ' + res.status);
      const scaler = await res.json();

      const valid =
        Array.isArray(scaler.mean) &&
        Array.isArray(scaler.std) &&
        scaler.mean.length === FEATURE_COUNT &&
        scaler.std.length === FEATURE_COUNT &&
        scaler.mean.every(Number.isFinite) &&
        scaler.std.every(Number.isFinite);

      if (!valid) throw new Error('Scaler malformed (expected ' + FEATURE_COUNT + ' values)');

      this.mean = scaler.mean;
      this.std = scaler.std;

      // Warm-up so the first real prediction does not stall the loop
      tf.tidy(() => {
        this.model.predict(tf.zeros([1, SEQUENCE_LEN, FEATURE_COUNT]));
      });

      this.status = 'ready';
      return true;
    } catch (e) {
      console.warn('[Mizo Academy] Detector unavailable — manual mode.', e);
      this.model = null;
      this.mean = null;
      this.std = null;
      this.status = 'unavailable';
      return false;
    }
  },

  get ready() {
    return !!this.model;
  },

  /** Drop the rolling window — call whenever a practice session starts. */
  reset() {
    this.buffer = [];
    this.cooldown = 0;
  },

  /**
   * Flatten a MediaPipe Holistic result into 1,662 numbers.
   * Missing regions are zero-filled so the shape never changes.
   */
  extract(results) {
    const pose = results.poseLandmarks
      ? results.poseLandmarks.flatMap(l => [l.x, l.y, l.z, l.visibility])
      : new Array(132).fill(0);

    const face = results.faceLandmarks
      ? results.faceLandmarks.flatMap(l => [l.x, l.y, l.z])
      : new Array(1404).fill(0);

    const lh = results.leftHandLandmarks
      ? results.leftHandLandmarks.flatMap(l => [l.x, l.y, l.z])
      : new Array(63).fill(0);

    const rh = results.rightHandLandmarks
      ? results.rightHandLandmarks.flatMap(l => [l.x, l.y, l.z])
      : new Array(63).fill(0);

    return [...pose, ...face, ...lh, ...rh];
  },

  /** z = (x - mean) / std, exactly as sklearn StandardScaler does it. */
  scale(kp) {
    if (!this.mean || !this.std) return kp;
    return kp.map((v, i) => (v - this.mean[i]) / (this.std[i] + 1e-8));
  },

  /**
   * Push one frame into the rolling window and, every PRED_EVERY
   * frames once the window is full, return a prediction.
   * @returns {{label,confidence,scores,classIdx}|null}
   */
  feed(scaledKp) {
    this.buffer.push(scaledKp);
    if (this.buffer.length > SEQUENCE_LEN) this.buffer.shift();

    if (!this.model || this.buffer.length < SEQUENCE_LEN) return null;

    this.cooldown++;
    if (this.cooldown < PRED_EVERY) return null;
    this.cooldown = 0;

    return this.predict(this.buffer);
  },

  /** Forward pass over a 60-frame sequence. */
  predict(sequence) {
    if (!this.model || sequence.length < SEQUENCE_LEN) return null;

    return tf.tidy(() => {
      const input = tf.tensor3d(
        [sequence.slice(-SEQUENCE_LEN)],
        [1, SEQUENCE_LEN, FEATURE_COUNT]
      );

      const output = this.model.predict(input);
      const scores = Array.from(output.dataSync());

      const classIdx = scores.indexOf(Math.max(...scores));
      return {
        label: ACTION_LABELS[classIdx] || ('CLASS_' + classIdx),
        confidence: scores[classIdx],
        scores,
        classIdx,
      };
    });
  },
};
