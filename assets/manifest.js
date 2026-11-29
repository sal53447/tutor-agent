// The curriculum manifest — the single source of truth for what exists and in what order.
// topic → section → lesson; in the UI a topic is a "course" and a section a "module".
// Sections are grouping only: moving a lesson between sections
// means editing this file (and moving the file to match, so disk mirrors the tree).
//
// Lesson sources live at src/<topic.slug>/<section.slug>/<id>-<slug>.md; `npm run build` renders
// them to content/<topic.slug>/<section.slug>/<lesson.file> (generated, gitignored).
// Lesson ids are stable and used for progress keys and block ids (`d1b-03`) — never reuse one.

export const LEVELS = ["beginner", "intermediate", "advanced"];

export const CURRICULUM = {
  title: "Tutor",
  topics: [
    {
      id: "dsa", slug: "dsa", title: "Data structures & algorithms in JavaScript",
      mark: "{ }",
      pitch: "For an engineer coming from Python. Step through each algorithm, run and break the code, pass graded exercises, and keep it with recall cards.",
      level: "intermediate",
      outcomes: [
        "Read a loop nest and state its Big-O, including hidden costs in JS built-ins",
        "Write binary search and lower bound from the invariant, without off-by-one bugs",
        "Replace an O(n²) pair loop with two pointers, and argue from the invariant why it misses no answer",
      ],
      prerequisites: ["Fluent programming in Python", "Enough JavaScript to read a loop", "No math beyond logarithms"],
      bridge: "Code is JavaScript (runs in the page); Python bridges where the idiom differs.",
      runs: "browser",
      sections: [
        { slug: "foundations", title: "Foundations",
          intro: "How to measure an algorithm, how recursion runs on the stack, and how to test it against an oracle.", lessons: [
          { id: "d1a", file: "d1a-big-o.html",          title: "Big-O by counting operations", minutes: 35 },
          { id: "d1b", file: "d1b-binary-search.html",  title: "Binary search and its invariant", minutes: 40 },
          { id: "d1c", file: "d1c-recursion.html",      title: "Recursion and the call stack", minutes: 35 },
        ]},
        { slug: "hashing-linear", title: "Hashing and linear structures",
          intro: "Structures that trade memory for speed, and linear scans that do in one pass what a nested loop does in n².", lessons: [
          { id: "d2b", file: "d2b-two-pointers.html",   title: "Two pointers on arrays", minutes: 30 },
        ]},
      ],
    },
  ],
};

// --- Derived views. Everything downstream (nav, progress, validator, indexer) uses these, not the tree directly.

/** Flat ordered list of lessons, each annotated with its topic, section, site-root path and source path. */
export function allLessons() {
  const out = [];
  for (const topic of CURRICULUM.topics)
    for (const section of topic.sections)
      for (const lesson of section.lessons)
        out.push({ ...lesson, topic, section,
          path: `/content/${topic.slug}/${section.slug}/${lesson.file}`,
          src: `src/${topic.slug}/${section.slug}/${lesson.file.replace(/\.html$/, ".md")}` });
  return out;
}

export function findLesson(id) {
  return allLessons().find(l => l.id === id) || null;
}

/** Previous and next lesson across section and topic boundaries. */
export function neighbours(id) {
  const list = allLessons();
  const i = list.findIndex(l => l.id === id);
  return { prev: list[i - 1] || null, next: list[i + 1] || null, index: i, total: list.length };
}

export const courseUrl = (topic) => `/content/${topic.slug}/`;
export const moduleUrl = (topic, section) => `/content/${topic.slug}/${section.slug}/`;

/** Topics as courses: url, summed minutes, flat lessons, and numbered modules that point back at their course. */
export function courses() {
  const all = allLessons();
  return CURRICULUM.topics.map(topic => {
    const course = { ...topic, url: courseUrl(topic) };
    course.modules = topic.sections.map((section, i) => {
      const lessons = all.filter(l => l.section === section);
      return { slug: section.slug, title: section.title, intro: section.intro, number: i + 1,
        url: moduleUrl(topic, section), minutes: lessons.reduce((a, l) => a + l.minutes, 0), lessons, course };
    });
    course.lessons = course.modules.flatMap(m => m.lessons);
    course.minutes = course.lessons.reduce((a, l) => a + l.minutes, 0);
    return course;
  });
}

export function courseOf(lessonId) {
  return courses().find(c => c.lessons.some(l => l.id === lessonId)) || null;
}
