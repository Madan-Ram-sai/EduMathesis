/** The little cast shown on the login/register pages. `seed` + `bg` pick the DiceBear face. */
export const people = {
  aarav: { name: "Aarav", role: "student", seed: "Aarav", bg: "b6e3f4", color: "var(--sky)" },
  meera: { name: "Meera", role: "student", seed: "Meera", bg: "ffd5dc", color: "var(--rose)" },
  rao: { name: "Prof. Rao", role: "teacher", seed: "Professor", bg: "ffe9a8", color: "var(--sun)" },
  isha: { name: "Isha", role: "student", seed: "Isha", bg: "d1f4d9", color: "var(--mint)" },
  kabir: { name: "Kabir", role: "student", seed: "Kabir", bg: "e4d8ff", color: "var(--lilac)" },
  ananya: { name: "Dr. Ananya", role: "teacher", seed: "Ananya", bg: "d8f3dc", color: "var(--mint)" },
  dev: { name: "Dev", role: "student", seed: "Dev", bg: "fde2b8", color: "var(--coral)" },
};

/** Several chats, one after the other, across students, teachers, and group rooms (loops forever). */
export const scripts = [
  {
    room: "cse-study-room",
    online: 12,
    cast: ["aarav", "meera"],
    msgs: [
      { who: "aarav", text: "Anyone have notes for Lecture 5? 📚" },
      { who: "meera", text: "Sharing the annotated PDF now!", file: "DSA_notes.pdf" },
      { who: "aarav", text: "Lifesaver! That tree diagram cleared it up 🙌", react: "✨" },
    ],
  },
  {
    room: "doubt-desk",
    online: 9,
    cast: ["meera", "rao"],
    msgs: [
      { who: "meera", text: "Stuck on Q3 of the assignment 😅" },
      { who: "rao", text: "Think recursion: handle the base case first 💡", file: "recursion_notes.pdf", react: "🤯" },
    ],
  },
  {
    room: "cse-2026",
    online: 24,
    cast: ["rao", "aarav"],
    msgs: [
      {
        who: "rao",
        text: "Reminder: Graph Lab viva starts Friday at 10 AM ✍️",
        toast: { title: "New announcement", sub: "Prof. Rao · #cse-2026" },
      },
      { who: "aarav", text: "Got it, brushing up on BFS & Dijkstra tonight!", react: "🔥" },
    ],
  },
  {
    room: "study-meetup",
    online: 7,
    cast: ["isha", "kabir"],
    msgs: [
      { who: "isha", text: "Quick mock quiz at 6 in the library?" },
      { who: "kabir", text: "Count me in—bringing flashcards & coffee ☕", react: "👍" },
    ],
  },
  {
    room: "group-algorithms",
    online: 18,
    isGroup: true,
    cast: ["rao", "meera", "aarav"],
    msgs: [
      { who: "rao", text: "Quiz hint: watch the O(n²) nested loop ⏱️" },
      { who: "meera", text: "Swapping to a hash map drops it to O(n)!" },
      { who: "aarav", text: "Tested on 10k inputs—runs in 4 ms now ⚡" },
      { who: "rao", text: "Spot on! Submit before midnight 🚀", react: "👏" },
    ],
  },
  {
    room: "faculty-sync",
    online: 5,
    cast: ["ananya", "rao"],
    msgs: [
      { who: "ananya", text: "Added eigenvectors & SVD visuals to tomorrow's deck 📊", file: "Matrix_Intro.pdf" },
      { who: "rao", text: "Clean! I'll cross-link it in Algorithms too", react: "🙌" },
    ],
  },
  {
    room: "project-squad",
    online: 6,
    isGroup: true,
    cast: ["kabir", "isha", "dev"],
    msgs: [
      { who: "kabir", text: "Pushed the notification mute PR for review 🔧" },
      { who: "isha", text: "Tested dark mode & right-click menu—looks sharp!" },
      { who: "dev", text: "All 18 checks green! Ready to demo 🎉", react: "🔥" },
    ],
  },
  {
    room: "math-office-hours",
    online: 8,
    cast: ["isha", "ananya"],
    msgs: [
      { who: "isha", text: "Is step 2 of my induction proof rigorous enough?" },
      { who: "ananya", text: "Yes—just state the inductive hypothesis explicitly ✅", react: "🙏" },
    ],
  },
  {
    room: "hackathon-prep",
    online: 15,
    isGroup: true,
    cast: ["meera", "ananya", "kabir", "rao"],
    msgs: [
      { who: "meera", text: "Uploaded our 3-minute EduMathesis pitch deck!", file: "EduPitch_v2.pdf" },
      {
        who: "ananya",
        text: "Strong opener—leave 30s for the live Q&A demo",
        toast: { title: "New group reply", sub: "Dr. Ananya · #hackathon-prep" },
      },
      { who: "kabir", text: "See everyone in Seminar Hall B at 4 PM! 💯", react: "🚀" },
    ],
  },
];

export const ROOM = "cse-study-room";

const CHATS_BY_VARIANT = {
  login: [...scripts.slice(1), ...scripts.slice(0, 1)],
  register: scripts,
};

/** Each page starts the loop at a different chat with a stable array reference. */
export const chatsFor = (variant) => CHATS_BY_VARIANT[variant] ?? CHATS_BY_VARIANT.register;

export const todo = ["Finish DSA sheet", "Answer Meera's doubt", "Submit lab report"];

export const notices = {
  lesson: { key: "lesson", title: "Prof. Rao is teaching", sub: "Today's lesson · 48 watching", bell: false },
};
