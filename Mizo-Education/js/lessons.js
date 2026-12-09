/* =====================================================
   MIZO ACADEMY — LESSONS.JS
   Unit 1 content. `label` must match ACTION_LABELS in
   config.js — that is how a lesson is scored.
   ===================================================== */

const LESSONS = [
  {
    id: 'hello',
    number: 1,
    label: 'HELLO',
    name: 'Hello',
    gaelic: 'Dia dhuit',
    gif: 'gifs/hello.gif',
    short: 'An open hand, palm out, with a small wave.',
    summary:
      'A raised open hand, palm facing the person you are greeting, moving in a small wave from the wrist.',
    tips: [
      'Keep the hand at about head height, not down by your chest.',
      'Wave from the wrist — the forearm stays fairly still.',
      'Keep the fingers relaxed and open so the shape reads clearly.',
      'Face the camera with your hand inside the frame.',
    ],
  },
  {
    id: 'thanks',
    number: 2,
    label: 'THANKS',
    name: 'Thank you',
    gaelic: 'Go raibh maith agat',
    gif: 'gifs/thanks.gif',
    short: 'Fingertips leave the chin and move forward.',
    summary:
      'Fingertips of the dominant hand start at the chin and move forward, down and away from the face — as if the thanks is being handed over.',
    tips: [
      'Start with your fingertips touching your chin.',
      'Move the hand forward and slightly down in one smooth motion.',
      'Keep your chin still — the hand does the moving.',
      'Let the movement finish before you lower your hand.',
    ],
  },
  {
    id: 'yes',
    number: 3,
    label: 'YES',
    name: 'Yes',
    gaelic: 'Tá',
    gif: 'gifs/yes.gif',
    short: 'A closed fist that nods forward from the wrist.',
    summary:
      'A closed hand nodding forward from the wrist, repeated a couple of times — the hand itself is saying yes.',
    tips: [
      'Keep the fist relaxed rather than clenched tight.',
      'Move from the wrist; your arm should stay put.',
      'Repeat the nod two or three times, slowly.',
      'Hold the hand around chest height, centred in frame.',
    ],
  },
  {
    id: 'no',
    number: 4,
    label: 'NO',
    name: 'No',
    gaelic: 'Níl',
    gif: 'gifs/no.gif',
    short: 'A small, crisp shake of the fingers.',
    summary:
      'A short, crisp movement with the fingers — a small tap or wag — rather than a big sweep of the arm.',
    tips: [
      'Keep the hand steady in front of your chest.',
      'Small and crisp beats big and fast.',
      'Hold the other fingers relaxed and still.',
      'Leave a beat between repetitions.',
    ],
  },
];

/** Look up a lesson by its id. */
function findLesson(id) {
  return LESSONS.find(l => l.id === id) || null;
}

/** The lesson that follows `id`, or null at the end of the unit. */
function nextLessonAfter(id) {
  const i = LESSONS.findIndex(l => l.id === id);
  return i >= 0 ? LESSONS[i + 1] || null : null;
}
