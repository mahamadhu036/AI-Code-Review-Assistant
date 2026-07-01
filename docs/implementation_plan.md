# AI Code Review Assistant — Implementation Plan

A premium, browser-based code review tool that analyzes pasted code and returns structured feedback across four categories using a heuristic analysis engine in JavaScript.

---

## Architecture Overview

A single-page HTML application with:
- **`index.html`** — App shell, semantic structure, ARIA roles
- **`style.css`** — Full design system (dark glassmorphism theme)
- **`app.js`** — Core logic: UI interactions, score gauge, export
- **`analyzer.js`** — Heuristic rule engine (bug detection, best practices, refactoring, docs)

---

## Pages / Sections

1. **Hero / Header** — Branding, animated gradient, tagline, hero stats
2. **Feature Chips Row** — 4 category overview cards
3. **Code Input Panel** — Monaco-style textarea with line numbers, language selector, "Review Code" CTA
4. **Results Dashboard** — 4 tabbed panels (Bugs, Best Practices, Refactoring, Documentation)
5. **Issue Cards** — Per-issue cards with severity badge, line reference, description, suggested fix
6. **Score Summary** — Radial gauge showing overall code health score (0–100)
7. **Export** — Copy results / Download as Markdown report

---

## Analysis Engine (`analyzer.js`)

Multi-language heuristic rules for **JavaScript, Python, Java, C++**:

| Category | Rules |
|---|---|
| **Bug Detection** | `==` vs `===`, `var` usage, null dereferences, missing `.catch()`, async without await, mutable default args, bare `except`, file open without `with`, unused imports, empty catch blocks, string `==` in Java, memory leaks (C++), format string vulns (C++) |
| **Best Practices** | Magic numbers, long lines (>120 chars), hardcoded credentials/API keys, TODO/FIXME/HACK tracking, deep nesting (≥4 levels) |
| **Refactoring** | Long functions (>40 lines), long parameter lists (>4), duplicate code blocks (4-line window), complex conditionals (≥3 logical operators) |
| **Documentation** | Missing JSDoc (JS), missing docstrings/class docs (Python), missing Javadoc (Java), missing Doxygen comments (C++) |

---

## Design System

- **Theme**: Dark mode with glassmorphism cards and background orbs
- **Colors**: Purple-to-cyan gradient accent (`#7C3AED` → `#06B6D4`)
- **Font**: Inter (Google Fonts) + JetBrains Mono for code
- **Animations**: Fade-in stagger for issue cards, animated radial score gauge, shimmer loading overlay, drifting background orbs
- **Severity colors**: 🔴 Critical (−20pts), 🟠 Warning (−10pts), 🔵 Info (−3pts), 🟢 Suggestion (−1pt)

---

## Scoring System

```
Score = 100 - Σ(severity_weight × issue_count)
Min: 0 | Max: 100
```

| Score Range | Label |
|---|---|
| 85–100 | Excellent 🟢 |
| 70–84  | Good 🔵 |
| 50–69  | Fair 🟡 |
| 30–49  | Poor 🟠 |
| 0–29   | Critical 🔴 |

---

## Verification Plan

### Manual Verification
- [x] Paste sample buggy JavaScript code → verify all 4 categories return relevant issues
- [x] Switch language to Python/Java/C++ → verify language-specific rules fire
- [x] Score gauge animates smoothly on results load
- [x] Export downloads a valid Markdown file
- [x] Copy button writes report to clipboard
- [x] Mobile layout is responsive
- [x] Zero browser console errors with ES Module imports
