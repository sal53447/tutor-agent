import { describe, expect, it } from "vitest";
import { lessonFacts } from "../scripts/build.mjs";
import {
  portalData, renderNav, renderCrumbs, renderHome, renderCourse, renderModule, renderProgress, renderReview,
} from "../scripts/portal.mjs";
import { SRC } from "./fixtures/lesson-src.mjs";

// A two-course fixture shaped like manifest.courses(): course "a" has two modules, course "b" one.
function fixtureCourses() {
  const topics = [
    { id: "a", slug: "a", title: "Alpha & algorithms", mark: "A", pitch: "Pitch of alpha.", level: "intermediate",
      outcomes: ["Outcome one", "Outcome two"], prerequisites: ["Prereq one"], bridge: "Bridge line.", runs: "browser",
      sections: [
        { slug: "m1", title: "First module", intro: "Intro one.", lessons: [
          { id: "a1a", file: "a1a-x.html", title: "Lesson A1A", minutes: 35 },
          { id: "a1b", file: "a1b-y.html", title: "Lesson A1B", minutes: 25 }] },
        { slug: "m2", title: "Second module", intro: "Intro two.", lessons: [
          { id: "a2a", file: "a2a-z.html", title: "Lesson A2A", minutes: 40 }] },
      ] },
    { id: "b", slug: "b", title: "Beta", pitch: "Pitch of beta.", level: "beginner",
      outcomes: ["B outcome"], prerequisites: ["B prereq"], runs: "browser",
      sections: [{ slug: "basics", title: "Basics", intro: "Intro b.", lessons: [
        { id: "b1a", file: "b1a-w.html", title: "Lesson B1A", minutes: 20 }] }] },
  ];
  return topics.map(topic => {
    const course = { ...topic, url: `/content/${topic.slug}/` };
    course.modules = topic.sections.map((section, i) => {
      const lessons = section.lessons.map(l => ({ ...l, topic, section, path: `/content/${topic.slug}/${section.slug}/${l.file}` }));
      return { slug: section.slug, title: section.title, intro: section.intro, number: i + 1,
        url: `/content/${topic.slug}/${section.slug}/`, minutes: lessons.reduce((a, l) => a + l.minutes, 0), lessons, course };
    });
    course.lessons = course.modules.flatMap(m => m.lessons);
    course.minutes = course.lessons.reduce((a, l) => a + l.minutes, 0);
    return course;
  });
}

const site = { title: "Tutor" };
const courses = fixtureCourses();
const facts = {
  a1a: { goals: ["Goal <code>one</code>", "Goal two"], blocks: 19, exercises: Array.from({ length: 10 }, (_, i) => ({ id: `a1a-${String(i + 1).padStart(2, "0")}`, kind: "fix" })), cards: 8, outline: [{ id: "a1a-01", n: 1, type: "concept", html: "Heading", text: "Heading" }] },
  a1b: { goals: ["Goal three"], blocks: 5, exercises: [], cards: 0 },
  a2a: { goals: [], blocks: 3, exercises: [{ id: "a2a-02", kind: "mcq" }], cards: 2 },
  b1a: { goals: ["B goal"], blocks: 2, exercises: [], cards: 1 },
};
const data = portalData(courses, facts);
const [A, B] = courses;

const count = (s, sub) => s.split(sub).length - 1;
const portalJSON = (html) => {
  const m = html.match(/<script type="application\/json" id="portal-data">([\s\S]*?)<\/script>/g);
  expect(m).toHaveLength(1);
  return JSON.parse(m[0].replace(/^<script[^>]*>/, "").replace(/<\/script>$/, ""));
};

describe("lessonFacts", () => {
  it("counts blocks, exercises and recall cards, and renders goals inline", () => {
    const f = lessonFacts(SRC, "x1a");
    expect(f).toEqual({
      goals: ["a"], blocks: 6,
      exercises: [{ id: "x1a-04", kind: "complete" }, { id: "x1a-05", kind: "mcq" }],
      cards: 2,
      cardKeys: ["x1a-06#0", "x1a-06#1"],
      outline: [
        { id: "x1a-01", n: 1, type: "concept", html: "Heading", text: "Heading" },
        { id: "x1a-02", n: 2, type: "stepper", html: "Step through", text: "Step through" },
        { id: "x1a-03", n: 3, type: "playground", html: "Try it", text: "Try it" },
        { id: "x1a-04", n: 4, type: "exercise", html: "Complete the function", text: "Complete the function" },
        { id: "x1a-05", n: 5, type: "exercise", html: "Pick the answer", text: "Pick the answer" },
        { id: "x1a-06", n: 6, type: "recall", html: "Recall cards (2)", text: "Recall cards (2)" },
      ],
    });
  });
});

describe("portalData", () => {
  it("has outline", () => {
    expect(data.lessons.a1a.outline[0]).toEqual({ id: "a1a-01", n: 1, text: "Heading" });
    expect(data.lessons.a1b.outline).toEqual([]);
  });

  it("lists lessons in manifest order with their course, module and exercise facts", () => {
    expect(data.order).toEqual(["a1a", "a1b", "a2a", "b1a"]);
    expect(data.lessons.a2a).toMatchObject({ id: "a2a", path: "/content/a/m2/a2a-z.html", title: "Lesson A2A", course: "a", module: "m2", exercises: [{ id: "a2a-02", kind: "mcq" }], cards: 2 });
    expect(data.courses.b).toEqual({ title: "Beta", url: "/content/b/", lessons: ["b1a"] });
  });
});

describe("nav and breadcrumbs", () => {
  it("marks only the active item and carries the due slot", () => {
    const nav = renderNav(site, "progress");
    expect(nav).toContain('<nav class="site-nav" aria-label="Main">');
    expect(count(nav, 'aria-current="page"')).toBe(1);
    expect(nav).toMatch(/<a href="\/progress\.html" aria-current="page">Progress<\/a>/);
    expect(nav).toContain('<span class="chip org" data-slot="nav-due" hidden></span>');
    expect(nav).toContain('<span data-slot="theme"></span>');
    expect(nav).toContain('<a class="brand" href="/">Tutor</a>');
    expect(nav).not.toMatch(/Concept map|Ask the tutor/);
    expect(count(renderNav(site, null), "aria-current")).toBe(0);
  });

  it("escapes labels and leaves the last crumb unlinked", () => {
    const c = renderCrumbs([{ label: "Courses", href: "/" }, { label: "A & B" }]);
    expect(c).toContain('<nav class="crumbs" aria-label="Breadcrumb">');
    expect(c).toContain('<a href="/">Courses</a>');
    expect(c).toContain("A &amp; B");
    expect(c).not.toMatch(/<a[^>]*>A &amp; B/);
    expect(c).toContain("/");
  });
});

describe("portal pages", () => {
  const home = renderHome(site, courses, facts, data);
  const course = renderCourse(A, facts, site, data);
  const mod = renderModule(A.modules[0], facts, site, data);
  const progress = renderProgress(courses, site, data);
  const review = renderReview(site, data);

  it("home: one card per course, real course count, no stale counter", () => {
    expect(home).toContain('<body data-page="home">');
    expect(count(home, 'class="p-card p-course"')).toBe(2);
    expect(home).toContain('href="/content/a/"');
    expect(home).toContain('href="/content/b/"');
    expect(home).toContain("2 courses");
    expect(home).not.toContain("/ 53");
    expect(home).toContain("Start with Lesson A1A");
    expect(home).toContain("3 lessons · about 1.5 h");
    expect(home).toContain("1 lesson · under 1 h");
    expect(home).toContain("Alpha &amp; algorithms");
  });

  it("course: links every module and lesson, outcomes, prerequisites, crumbs", () => {
    expect(course).toContain('<body data-page="course">');
    for (const m of A.modules) expect(course).toContain(`href="${m.url}"`);
    for (const l of A.lessons) expect(course).toContain(`href="${l.path}"`);
    expect(course).not.toContain('href="/content/b/basics/');
    for (const t of [...A.outcomes, ...A.prerequisites, A.bridge]) expect(course).toContain(t);
    expect(course).toMatch(/<nav class="crumbs" aria-label="Breadcrumb"><a href="\/">Courses<\/a><span[^>]*>\/<\/span><span>Alpha &amp; algorithms<\/span><\/nav>/);
    expect(course).toContain("35 min · 10 exercises");
    expect(course).toContain(">25 min<");           // no "0 exercises"
    expect(course).toContain("1 · First module");
  });

  it("module: one card per lesson with goals, crumbs, module number", () => {
    expect(mod).toContain('<body data-page="module">');
    expect(count(mod, 'class="p-card p-lesson"')).toBe(2);
    expect(mod).toContain("<li>Goal <code>one</code></li>");
    expect(mod).toContain("<li>Goal three</li>");
    expect(mod).toMatch(/<nav class="crumbs" aria-label="Breadcrumb"><a href="\/">Courses<\/a><span[^>]*>\/<\/span><a href="\/content\/a\/">Alpha &amp; algorithms<\/a><span[^>]*>\/<\/span><span>First module<\/span><\/nav>/);
    expect(mod).toContain("Module 1 of 2");
    expect(mod).toContain("35 min · 19 blocks · 10 exercises · 8 recall cards");
    expect(mod).toContain("25 min · 5 blocks<");    // no "0 exercises", no "0 recall cards"
    expect(mod).toContain('href="/content/a/"');     // back to the course
  });

  it("progress and review: their own nav item and slots", () => {
    expect(progress).toContain('<body data-page="progress">');
    expect(progress).toMatch(/<a href="\/progress\.html" aria-current="page">/);
    expect(progress).toContain("No exercises yet.");
    expect(progress).toMatch(/id="export-progress"/);
    expect(review).toContain('<body data-page="review">');
    expect(review).toMatch(/<a href="\/review\.html" aria-current="page">/);
    expect(review).toContain('id="review-deck"');
    expect(review).toContain('<script type="module" src="/assets/runtime/review.js"></script>');
  });

  it("every page has one module script, one parseable portal-data and the nav", () => {
    for (const html of [home, course, mod, progress, review]) {
      expect(count(html, '<script type="module"')).toBe(1);
      expect(portalJSON(html)).toEqual(data);
      expect(count(html, '<nav class="site-nav"')).toBe(1);
      expect(html).toContain('<main class="p-page');
      expect(count(html, 'aria-current="page"')).toBe(1);
    }
    for (const html of [home, course, mod, progress]) expect(html).toContain('<script type="module" src="/assets/runtime/portal.js"></script>');
  });

  it("escapes </ inside portal-data", () => {
    const evil = fixtureCourses();
    evil[1].title = "x</script><b>";
    const html = renderHome(site, evil, facts, portalData(evil, facts));
    expect(portalJSON(html).courses.b.title).toBe("x</script><b>");
  });

  it("every slot has a data-slot name and its scope attribute", () => {
    for (const html of [home, course, mod, progress]) {
      for (const [, tag] of html.matchAll(/(<[^>]*data-slot="[^"]*"[^>]*>)/g)) {
        const name = /data-slot="([^"]*)"/.exec(tag)[1];
        if (/^(course-|module-|lesson-)/.test(name)) expect(tag).toMatch(/data-(course|module|lesson)="/);
      }
    }
    expect(home).toContain('data-slot="course-progress" data-course="b"');
    expect(mod).toContain('data-slot="lesson-card" data-lesson="a1b"');
    expect(course).toContain('data-slot="module-status" data-module="a/m2"');
  });
});
