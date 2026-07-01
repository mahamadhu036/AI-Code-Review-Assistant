# AI Code Review Assistant — Task Scratchpad

This file tracks all development tasks for the project.

---

## Task Checklist

- [x] Create implementation plan
- [x] Create `analyzer.js` — heuristic rule engine (40+ rules across JS, Python, Java, C++)
- [x] Create `app.js` — UI logic & interactions (score gauge, tabs, export, toast)
- [x] Create `style.css` — full design system (dark glassmorphism, animations)
- [x] Create `index.html` — app shell (semantic HTML, ARIA roles, all element IDs)
- [x] Create `README.md` — project documentation
- [x] Push all files to GitHub
- [x] Add implementation plan, scratchpad, and walkthrough to repo
- [x] Verify all features work end-to-end

---

## Development Notes

### ES Module Setup
- `app.js` and `analyzer.js` use `import`/`export` (ES Modules)
- Must be served via HTTP server — `file://` URLs will block modules
- Use `python -m http.server 8765` to run locally

### Rule Engine Design
- Each rule is a function `check(lines, code, lang)` returning an array of issue objects
- Issues contain: `line`, `severity`, `message`, `suggestion`, `fix` (optional)
- Rules run in parallel per category; results deduplicated by `ruleId:line` key

### Score Calculation
```
Score = max(0, min(100, 100 - total_deduction))
Deduction = Σ(critical×20 + warning×10 + info×3 + suggestion×1)
```

### Known Limitations
- Heuristic rules have false positives (e.g., magic number rule may flag valid constants)
- No AST parsing — regex/string-based analysis only
- Duplicate code detection uses 4-line sliding window (may miss larger blocks)
- Language detection is manual (user selects from dropdown)

---

## Future Enhancements

- [ ] Integrate Gemini API for LLM-powered review
- [ ] Add TypeScript support
- [ ] AST-based analysis for more accurate detection
- [ ] Dark/light theme toggle
- [ ] Per-line code highlighting in the editor
- [ ] GitHub Gist integration for sharing reviews
- [ ] Rule severity customization panel
