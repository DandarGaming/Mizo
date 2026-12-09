/* =====================================================
   MIZO ACADEMY — APP.JS
   Routing, rendering and the practice loop that turns a
   live prediction into "lesson learned".

   Depends on: config.js, lessons.js, progress.js, model.js, camera.js
   ===================================================== */

const App = {
  view: 'home',
  lessonId: null,
};

/** Live practice session state for the current lesson. */
const Practice = {
  active: false,
  lesson: null,
  targetIdx: -1,
  hold: 0,
  lastTs: 0,
  won: false,
};

const $ = (sel, root = document) => root.querySelector(sel);

// ─────────────────────────────────────────────────────
// Boot
// ─────────────────────────────────────────────────────

function init() {
  Progress.load();
  renderSidebar();
  updateHeaderProgress();

  window.addEventListener('hashchange', route);
  document.addEventListener('click', onClick);
  window.addEventListener('beforeunload', () => Camera.stop());

  route();

  Mizo.load().then(ok => {
    const chip = $('#modelStatus');
    chip.textContent = ok ? 'DETECTOR READY' : 'DETECTOR OFFLINE';
    chip.dataset.state = ok ? 'ready' : 'error';

    // If the learner is already in a lesson, offer the fallback
    const manualBtn = $('[data-action="complete-manual"]');
    if (!ok && manualBtn) manualBtn.hidden = false;
    if (!ok) toast('Detector offline — lessons still work, with manual completion.');
  });
}

// ─────────────────────────────────────────────────────
// Routing
// ─────────────────────────────────────────────────────

function route() {
  const hash = location.hash.replace(/^#\/?/, '');
  const match = hash.match(/^lesson\/([a-z]+)$/);
  const lesson = match ? findLesson(match[1]) : null;

  if (lesson) {
    App.view = 'lesson';
    App.lessonId = lesson.id;
  } else {
    App.view = 'home';
    App.lessonId = null;
  }

  stopPractice();
  render();
}

function navigate(hash) {
  if (location.hash === hash) {
    route();
  } else {
    location.hash = hash;
  }
}

// ─────────────────────────────────────────────────────
// Rendering
// ─────────────────────────────────────────────────────

function render() {
  renderSidebar();
  updateHeaderProgress();

  const main = $('#main');
  main.innerHTML = App.view === 'lesson' ? lessonView(findLesson(App.lessonId)) : homeView();

  if (App.view === 'lesson' && Mizo.status === 'unavailable') {
    const manualBtn = $('[data-action="complete-manual"]');
    if (manualBtn) manualBtn.hidden = false;
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function homeView() {
  const done = Progress.count();
  const next = Progress.nextIncomplete();
  const primaryLabel = done === 0
    ? 'Start with HELLO'
    : next
      ? 'Continue: ' + next.name
      : 'Review the unit';

  const cards = LESSONS.map(l => {
    const isDone = Progress.isComplete(l.id);
    return `
      <article class="lesson-card${isDone ? ' is-done' : ''}">
        <div class="card-top">
          <span class="card-num">${String(l.number).padStart(2, '0')}</span>
          <span class="card-state">${isDone ? 'Learned' : 'Not started'}</span>
        </div>
        <h3>${l.name}</h3>
        <p class="card-gaelic">${l.gaelic}</p>
        <p class="card-summary">${l.short}</p>
        <button class="btn ${isDone ? 'ghost' : 'primary'} full" data-action="open" data-lesson="${l.id}">
          ${isDone ? 'Revisit lesson' : 'Open lesson'}
        </button>
      </article>`;
  }).join('');

  return `
    <section class="home">
      <div class="hero">
        <p class="eyebrow">Unit 1 · Everyday signs</p>
        <h1>Learn to sign <em>hello</em>, then the rest follows.</h1>
        <p class="lede">
          Watch each sign, then sign it back to your camera. The Mizo model reads your hands,
          face and posture, and tells you the moment it recognises the sign.
        </p>
        <div class="hero-actions">
          <button class="btn primary lg" data-action="open" data-lesson="${next ? next.id : LESSONS[0].id}">
            ${primaryLabel}
          </button>
          ${done > 0 ? '<button class="btn ghost lg" data-action="reset-progress">Reset progress</button>' : ''}
        </div>
        <ul class="hero-stats">
          <li><strong>${LESSONS.length}</strong><span>signs in this unit</span></li>
          <li><strong>60</strong><span>frames per prediction</span></li>
          <li><strong>${done}/${LESSONS.length}</strong><span>learned so far</span></li>
        </ul>
      </div>

      <div class="lesson-grid">${cards}</div>

      <p class="disclaimer">
        Signs vary between regions and between signers. Use the clips as a guide and check with a
        tutor — the model only recognises the four signs in this unit.
      </p>
    </section>`;
}

function lessonView(l) {
  if (!l) return homeView();

  const isDone = Progress.isComplete(l.id);
  const next = nextLessonAfter(l.id);
  const tipItems = l.tips.map(t => `<li>${t}</li>`).join('');

  return `
    <section class="lesson">
      <a class="back" href="#/">← Course overview</a>

      <header class="lesson-head">
        <p class="eyebrow">Lesson ${l.number} of ${LESSONS.length}${isDone ? ' · Learned' : ''}</p>
        <h1>${l.name}</h1>
        <p class="gaelic">${l.gaelic}</p>
        <p class="lede">${l.summary}</p>
      </header>

      <div class="lesson-body">
        <section class="card">
          <h2><span class="step">1</span> Watch the sign</h2>
          <div class="gif-frame">
            <img src="${l.gif}" alt="Demonstration of the sign for ${l.name}" />
          </div>
          <ul class="tips">${tipItems}</ul>
        </section>

        <section class="card">
          <h2><span class="step">2</span> Sign it back</h2>

          <div class="practice">
            <div class="cam-wrap">
              <video id="camVideo" playsinline muted autoplay></video>
              <canvas id="camCanvas"></canvas>
              <div class="cam-idle" id="camIdle">
                <strong>Camera is off</strong>
                <span>Enable it to practise ${l.name.toLowerCase()}</span>
              </div>
              <div class="cam-badges">
                <span class="badge" id="camBadge">STANDBY</span>
                <span class="badge badge-target">SHOW <b>${l.label}</b></span>
              </div>
            </div>

            <div class="detector">
              <div class="ring" id="holdRing" style="--pct:0">
                <div class="ring-inner">
                  <span id="holdPct">0%</span>
                  <small>held</small>
                </div>
              </div>

              <div class="live">
                <span class="live-label" id="liveLabel">···</span>
                <span class="live-conf" id="liveConf"></span>
              </div>

              <div class="scores" id="scoreList"></div>

              <div class="practice-actions">
                <button class="btn primary" data-action="practice">Enable camera</button>
                <button class="btn ghost" data-action="stop-practice" hidden>Stop camera</button>
                <button class="btn ghost" data-action="complete-manual" hidden>Mark as learned</button>
              </div>

              <p class="hint" id="practiceHint">
                Hold the sign steady in front of the camera — the ring fills while the model
                recognises <b>${l.label}</b>.
              </p>
            </div>
          </div>

          <div class="success" id="successPanel" hidden>
            <div class="success-mark">✓</div>
            <div class="success-text">
              <h3>${l.label} recognised</h3>
              <p>You held <strong>${l.name}</strong> long enough for the model to lock on. That lesson is now marked as learned.</p>
            </div>
            <div class="success-actions">
              <button class="btn primary" data-action="next">${next ? 'Next: ' + next.name : 'Back to course'}</button>
              <button class="btn ghost" data-action="again">Practise again</button>
            </div>
          </div>
        </section>
      </div>
    </section>`;
}

function renderSidebar() {
  const list = $('#lessonList');
  if (!list) return;

  list.innerHTML = LESSONS.map(l => {
    const isDone = Progress.isComplete(l.id);
    const current = App.lessonId === l.id;
    return `
      <li>
        <button class="lesson-item${isDone ? ' is-done' : ''}${current ? ' is-current' : ''}"
                data-action="open" data-lesson="${l.id}">
          <span class="lesson-num">${isDone ? '✓' : String(l.number).padStart(2, '0')}</span>
          <span class="lesson-meta">
            <span class="lesson-name">${l.name}</span>
            <span class="lesson-gaelic">${l.gaelic}</span>
          </span>
        </button>
      </li>`;
  }).join('');
}

function updateHeaderProgress() {
  const done = Progress.count();
  const label = $('#progressLabel');
  const fill = $('#progressFill');
  if (label) {
    label.textContent = Progress.allComplete()
      ? 'Unit 1 complete — all 4 signs learned'
      : `${done} of ${LESSONS.length} signs learned`;
  }
  if (fill) fill.style.width = Math.round((done / LESSONS.length) * 100) + '%';
}

// ─────────────────────────────────────────────────────
// Interaction
// ─────────────────────────────────────────────────────

function onClick(event) {
  const trigger = event.target.closest('[data-action]');
  if (!trigger) return;

  const action = trigger.dataset.action;
  const lessonId = trigger.dataset.lesson;

  switch (action) {
    case 'open':
      navigate('#/lesson/' + lessonId);
      break;

    case 'practice':
      startPractice(findLesson(App.lessonId));
      break;

    case 'stop-practice':
      stopPractice();
      toast('Camera stopped.');
      break;

    case 'again':
      startPractice(findLesson(App.lessonId));
      break;

    case 'next': {
      const next = nextLessonAfter(App.lessonId);
      navigate(next ? '#/lesson/' + next.id : '#/');
      break;
    }

    case 'complete-manual':
      completeLesson(findLesson(App.lessonId), true);
      break;

    case 'reset-progress':
      Progress.reset();
      render();
      toast('Progress reset.');
      break;
  }
}

// ─────────────────────────────────────────────────────
// Practice session
// ─────────────────────────────────────────────────────

async function startPractice(lesson) {
  if (!lesson) return;

  if (!Mizo.ready) {
    toast('Detector unavailable — you can still mark this lesson as learned.');
    const manualBtn = $('[data-action="complete-manual"]');
    if (manualBtn) manualBtn.hidden = false;
    return;
  }

  const video = $('#camVideo');
  const canvas = $('#camCanvas');
  if (!video || !canvas) return;

  Practice.active = true;
  Practice.lesson = lesson;
  Practice.targetIdx = ACTION_LABELS.indexOf(lesson.label);
  Practice.hold = 0;
  Practice.lastTs = 0;
  Practice.won = false;

  Mizo.reset();
  buildScoreRows();
  updateRing(0);
  setLive('···', '', false);
  setBadge('STARTING…');

  $('[data-action="practice"]').disabled = true;
  $('#camIdle').hidden = true;
  $('#successPanel').hidden = true;

  try {
    await Camera.start({
      video,
      canvas,
      onKeypoints: handleFrame,
      onStatus: setBadge,
    });

    $('[data-action="stop-practice"]').hidden = false;
    const hint = $('#practiceHint');
    if (hint) hint.hidden = false;
  } catch (err) {
    console.error('[Mizo Academy] Camera error:', err);
    Practice.active = false;
    $('#camIdle').hidden = false;
    setBadge('CAMERA BLOCKED');
    toast('Could not start the camera — check browser permissions.');
    $('[data-action="practice"]').disabled = false;
  }
}

function stopPractice() {
  Practice.active = false;
  Practice.lastTs = 0;
  Camera.stop();

  if (App.view !== 'lesson') return;

  const startBtn = $('[data-action="practice"]');
  const stopBtn = $('[data-action="stop-practice"]');
  const idle = $('#camIdle');

  if (startBtn) startBtn.disabled = false;
  if (stopBtn) stopBtn.hidden = true;
  if (idle) idle.hidden = false;

  Mizo.reset();
  setBadge('STANDBY');
  setLive('···', '', false);
  updateRing(0);
}

/** One keypoint vector per frame. */
function handleFrame(rawKp) {
  if (!Practice.active || Practice.won) return;

  const prediction = Mizo.feed(Mizo.scale(rawKp));
  if (prediction) scorePrediction(prediction);
}

function scorePrediction(pred) {
  const isTarget = pred.classIdx === Practice.targetIdx;
  const confident = pred.confidence >= CONFIDENCE_THRESHOLD;
  const onTarget = isTarget && confident;

  const now = performance.now();
  const dt = Practice.lastTs ? Math.min(now - Practice.lastTs, 400) : 100;
  Practice.lastTs = now;

  if (onTarget) {
    Practice.hold = Math.min(HOLD_MS, Practice.hold + dt);
  } else {
    Practice.hold = Math.max(0, Practice.hold - dt * HOLD_DECAY);
  }

  updateRing(Practice.hold / HOLD_MS);
  setLive(onTarget ? pred.label : '···', onTarget ? Math.round(pred.confidence * 100) + '%' : '', onTarget);
  updateScores(pred);

  if (Practice.hold >= HOLD_MS && !Practice.won) {
    Practice.won = true;
    Practice.active = false;
    completeLesson(Practice.lesson, false);
  }
}

function completeLesson(lesson, manual) {
  if (!lesson) return;

  const wasNew = Progress.complete(lesson.id);

  Camera.stop();
  Practice.active = false;

  const success = $('#successPanel');
  if (success) success.hidden = false;

  const startBtn = $('[data-action="practice"]');
  const stopBtn = $('[data-action="stop-practice"]');
  const idle = $('#camIdle');
  if (startBtn) startBtn.disabled = false;
  if (stopBtn) stopBtn.hidden = true;
  if (idle) idle.hidden = false;
  setBadge('STANDBY');
  setLive('···', '', false);
  updateRing(0);

  updateHeaderProgress();
  renderSidebar();

  if (manual) {
    toast(wasNew ? 'Marked ' + lesson.name + ' as learned.' : 'Already marked as learned.');
  } else if (wasNew) {
    toast('Lesson learned: ' + lesson.name + ' ✓');
  } else {
    toast('Nice — that is ' + lesson.name + ' again.');
  }
}

// ─────────────────────────────────────────────────────
// Practice UI helpers
// ─────────────────────────────────────────────────────

function buildScoreRows() {
  const list = $('#scoreList');
  if (!list) return;

  list.innerHTML = ACTION_LABELS.map((label, i) => `
    <div class="score-row" id="score-row-${i}">
      <span class="score-name">${label}</span>
      <span class="score-track"><span class="score-fill" id="score-fill-${i}"></span></span>
      <span class="score-pct" id="score-pct-${i}">0%</span>
    </div>`).join('');
}

function updateScores(pred) {
  pred.scores.forEach((score, i) => {
    const fill = document.getElementById('score-fill-' + i);
    const pct = document.getElementById('score-pct-' + i);
    const row = document.getElementById('score-row-' + i);
    const pctText = Math.round(score * 100) + '%';

    if (fill) fill.style.width = pctText;
    if (pct) pct.textContent = pctText;
    if (row) row.classList.toggle('is-target', i === Practice.targetIdx);
  });
}

function setLive(label, conf, active) {
  const labelEl = $('#liveLabel');
  const confEl = $('#liveConf');
  if (labelEl) {
    labelEl.textContent = label;
    labelEl.classList.toggle('is-active', !!active);
  }
  if (confEl) confEl.textContent = conf || '';
}

function setBadge(text) {
  const badge = $('#camBadge');
  if (badge) badge.textContent = text;
}

function updateRing(ratio) {
  const ring = $('#holdRing');
  const pct = $('#holdPct');
  const value = Math.max(0, Math.min(1, ratio));
  if (ring) ring.style.setProperty('--pct', Math.round(value * 100));
  if (pct) pct.textContent = Math.round(value * 100) + '%';
}

let _toastTimer = null;

function toast(message) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('visible');
  if (_toastTimer) clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => el.classList.remove('visible'), 2600);
}

document.addEventListener('DOMContentLoaded', init);
