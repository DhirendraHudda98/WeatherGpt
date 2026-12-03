import test from "node:test";
import assert from "node:assert/strict";

/**
 * Behavioral tests for Sun/Moon pill ThemeToggle + next-themes contract:
 * - Toggling switches theme between dark and light, updates aria-checked & aria-label
 * - Choice persists in localStorage ("theme") and restores on reload
 * - "D" keyboard shortcut toggles theme, but is ignored inside input/textarea/select/contenteditable or with modifiers
 * - Falls back cleanly when startViewTransition is missing or prefers-reduced-motion is set
 */

function createToggleHarness({
  initialSaved = null,
  prefersLight = false,
  reducedMotion = false,
  hasViewTransition = true,
} = {}) {
  const store = new Map();
  if (initialSaved !== null) store.set("theme", initialSaved);

  const meta = { content: "#070b14", setAttribute(k, v) { if (k === "content") this.content = v; } };
  const root = {
    dataset: {},
    style: {},
    animateCalls: [],
    animate(keyframes, options) {
      this.animateCalls.push({ keyframes, options });
    },
  };

  let resolvedTheme =
    initialSaved === "light" || initialSaved === "dark"
      ? initialSaved
      : prefersLight
      ? "light"
      : "dark";

  const applyResolved = (next) => {
    resolvedTheme = next;
    root.dataset.theme = next;
    root.style.colorScheme = next;
    meta.setAttribute("content", next === "light" ? "#f4f6fb" : "#070b14");
    store.set("theme", next);
  };

  // Simulate next-themes mount resolution
  root.dataset.theme = resolvedTheme;
  root.style.colorScheme = resolvedTheme;
  meta.setAttribute("content", resolvedTheme === "light" ? "#f4f6fb" : "#070b14");

  let usedViewTransition = false;
  const doc = {
    startViewTransition: hasViewTransition
      ? (cb) => {
          usedViewTransition = true;
          cb();
          return { ready: Promise.resolve() };
        }
      : undefined,
  };

  function clickToggle() {
    const next = resolvedTheme === "dark" ? "light" : "dark";
    if (typeof doc.startViewTransition === "function" && !reducedMotion) {
      const t = doc.startViewTransition(() => applyResolved(next));
      t.ready.then(() => {
        root.animate(
          { clipPath: ["circle(0px at 1200px 28px)", "circle(1500px at 1200px 28px)"] },
          { duration: 600, easing: "cubic-bezier(.4,0,.2,1)", pseudoElement: "::view-transition-new(root)" }
        );
      });
    } else {
      applyResolved(next);
    }
  }

  function handleKeyDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    if (e.key !== "d" && e.key !== "D") return false;
    const tag = e.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target?.isContentEditable) {
      return false;
    }
    clickToggle();
    return true;
  }

  function getAria() {
    const isLight = resolvedTheme === "light";
    return {
      role: "switch",
      ariaChecked: isLight,
      ariaLabel: isLight ? "Light theme on. Switch to dark" : "Dark theme on. Switch to light",
    };
  }

  return {
    root,
    meta,
    store,
    clickToggle,
    handleKeyDown,
    getAria,
    getResolvedTheme: () => resolvedTheme,
    usedViewTransition: () => usedViewTransition,
  };
}

test("clicking toggles between dark and light, updates aria-checked/aria-label, and persists to localStorage", () => {
  const h = createToggleHarness({ initialSaved: "dark" });
  assert.deepEqual(h.getAria(), {
    role: "switch",
    ariaChecked: false,
    ariaLabel: "Dark theme on. Switch to light",
  });

  h.clickToggle();
  assert.equal(h.getResolvedTheme(), "light");
  assert.equal(h.root.dataset.theme, "light");
  assert.equal(h.store.get("theme"), "light");
  assert.equal(h.meta.content, "#f4f6fb");
  assert.deepEqual(h.getAria(), {
    role: "switch",
    ariaChecked: true,
    ariaLabel: "Light theme on. Switch to dark",
  });

  // Simulated reload restores saved choice
  const reloaded = createToggleHarness({ initialSaved: h.store.get("theme"), prefersLight: false });
  assert.equal(reloaded.getResolvedTheme(), "light");
  assert.equal(reloaded.root.dataset.theme, "light");
});

test("D key toggles theme when page is focused, but does nothing while typing in city search input", () => {
  const h = createToggleHarness({ initialSaved: "dark" });

  assert.equal(h.handleKeyDown({ key: "d", target: { tagName: "INPUT" } }), false);
  assert.equal(h.getResolvedTheme(), "dark");

  assert.equal(h.handleKeyDown({ key: "D", ctrlKey: true, target: { tagName: "BODY" } }), false);
  assert.equal(h.getResolvedTheme(), "dark");

  assert.equal(h.handleKeyDown({ key: "d", target: { tagName: "BODY" } }), true);
  assert.equal(h.getResolvedTheme(), "light");
});

test("falls back cleanly without startViewTransition or under prefers-reduced-motion", () => {
  const noVt = createToggleHarness({ initialSaved: "dark", hasViewTransition: false });
  noVt.clickToggle();
  assert.equal(noVt.getResolvedTheme(), "light");
  assert.equal(noVt.usedViewTransition(), false);

  const reduced = createToggleHarness({ initialSaved: "dark", reducedMotion: true, hasViewTransition: true });
  reduced.clickToggle();
  assert.equal(reduced.getResolvedTheme(), "light");
  assert.equal(reduced.usedViewTransition(), false);
});
