/* =====================================================
   MIZO ACADEMY — CONFIG.JS
   Model paths, class labels and practice tuning.
   ===================================================== */

// ── Model assets (served relative to index.html) ──────
const MODEL_PATH  = 'Model/model.json';
const SCALER_PATH = 'Model/scaler.json';

// ── Sign classes ──────────────────────────────────────
// MUST match the training order: index 0 → 3.
const ACTION_LABELS = ['HELLO', 'THANKS', 'YES', 'NO'];

// ── Inference ─────────────────────────────────────────
const CONFIDENCE_THRESHOLD = 0.70;  // below this we show "···"
const PRED_EVERY           = 6;     // run inference every N frames (~10 Hz)
const SEQUENCE_LEN         = 60;    // frames per prediction, from the model
const FEATURE_COUNT        = 1662;  // pose + face + both hands

// ── Practice scoring ──────────────────────────────────
// A sign counts as learned once the model has held it for HOLD_MS.
const HOLD_MS    = 1200;
const HOLD_DECAY = 1.6;   // how fast the ring drains when the sign drops
