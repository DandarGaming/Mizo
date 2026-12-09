/* =====================================================
   MIZO ACADEMY — PROGRESS.JS
   Per-learner progress, persisted in localStorage.
   ===================================================== */

const Progress = {
  KEY: 'mizo-academy.progress.v1',
  completed: [],

  load() {
    try {
      const raw = localStorage.getItem(this.KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data && Array.isArray(data.completed)) {
        // Only keep ids that still exist in the curriculum
        this.completed = data.completed.filter(id => LESSONS.some(l => l.id === id));
      }
    } catch (e) {
      console.warn('[Mizo Academy] Could not read saved progress.', e);
      this.completed = [];
    }
  },

  save() {
    try {
      localStorage.setItem(this.KEY, JSON.stringify({ completed: this.completed }));
    } catch (e) {
      console.warn('[Mizo Academy] Could not save progress.', e);
    }
  },

  isComplete(id) {
    return this.completed.includes(id);
  },

  complete(id) {
    if (this.isComplete(id)) return false;
    this.completed.push(id);
    this.save();
    return true;
  },

  reset() {
    this.completed = [];
    this.save();
  },

  count() {
    return LESSONS.filter(l => this.isComplete(l.id)).length;
  },

  allComplete() {
    return this.count() === LESSONS.length;
  },

  /** First lesson not yet learned, or null when the unit is finished. */
  nextIncomplete() {
    return LESSONS.find(l => !this.isComplete(l.id)) || null;
  },
};
