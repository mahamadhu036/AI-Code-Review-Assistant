# 🤖 AI Code Review Assistant

> A powerful, browser-based AI code review tool that instantly analyzes your code and provides structured feedback across four key quality dimensions.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Languages](https://img.shields.io/badge/languages-JS%20%7C%20Python%20%7C%20Java%20%7C%20C%2B%2B-purple)
![Rules](https://img.shields.io/badge/analysis%20rules-40%2B-cyan)
![No Build](https://img.shields.io/badge/build-none%20required-green)

---

## 🌟 Live Demo

Open in your browser after starting a local server (see [Running Locally](#-running-locally)):

```
http://localhost:8765
```

---

## ✨ Features

| Category | What's Detected |
|---|---|
| 🐛 **Bug Detection** | Null dereferences, loose equality (`==` vs `===`), missing `.catch()`, bare `except`, mutable default args, memory leaks, format string vulnerabilities |
| ✅ **Best Practices** | Hardcoded credentials/API keys, magic numbers, deep nesting (≥4 levels), `var` usage, `TODO`/`FIXME` tracking, long lines |
| ♻️ **Refactoring** | Long functions (>40 lines), duplicate code blocks, long parameter lists (>4), complex conditionals |
| 📝 **Documentation** | Missing JSDoc (JavaScript), docstrings (Python), Javadoc (Java), Doxygen comments (C++) |

### Additional Highlights
- 📊 **Animated Code Health Score** — radial gauge from 0–100
- 🎨 **Dark Glassmorphism UI** — premium design with purple-to-cyan gradient accents
- 💡 **Per-Issue Cards** — severity badge, line number, explanation, and suggested fix with diff view
- 📤 **Export Report** — download results as a Markdown file or copy to clipboard
- 🌐 **Multi-Language** — JavaScript, Python, Java, C++
- ⚡ **Zero Dependencies** — no npm, no build step, pure HTML/CSS/JS

---

## 📁 Project Structure

```
AI-Code-Review-Assistant/
├── index.html      # App shell — semantic HTML, ARIA roles, layout
├── style.css       # Design system — dark glassmorphism, animations
├── app.js          # UI logic — score gauge, tabs, export, toast
└── analyzer.js     # Analysis engine — 40+ heuristic rules
```

---

## 🚀 Running Locally

### Option 1 — Python (Recommended)
```powershell
cd "e:\Gen_ai Internship"
python -m http.server 8765
```
Then open 👉 **http://localhost:8765**

### Option 2 — Node.js
```powershell
cd "e:\Gen_ai Internship"
npx -y serve .
```

### Option 3 — VS Code Live Server
1. Install the **Live Server** extension in VS Code
2. Right-click `index.html` → **Open with Live Server**

> ⚠️ **Do NOT open `index.html` by double-clicking.** The app uses ES Modules (`import`/`export`) which browsers block on `file://` URLs. Always use a local server.

---

## 🛠️ How It Works

```
User pastes code
       ↓
Language selected (JS / Python / Java / C++)
       ↓
analyzer.js runs heuristic rules on the code
       ↓
Results grouped into 4 categories
       ↓
Score computed (100 - weighted deductions)
       ↓
UI renders: score gauge + issue cards per tab
```

### Scoring System

| Severity | Score Deduction |
|---|---|
| 🔴 Critical | −20 points |
| 🟠 Warning | −10 points |
| 🔵 Info | −3 points |
| 🟢 Suggestion | −1 point |

---

## 📸 Screenshots

### Hero & Code Editor
The app features a dark-themed code editor with line numbers, language selector, and one-click sample loading.

### Results Dashboard
After clicking **Review Code**, an animated score gauge and categorized issue cards appear with:
- Severity badge (Critical / Warning / Info / Suggestion)
- Line number reference
- Detailed explanation
- Suggested fix (where applicable)

---

## 🔍 Sample Analysis

Paste this JavaScript snippet and click **Review Code** to see it in action:

```javascript
var password = "supersecret123";

function getUser(id, db, cache, logger, opts) {
  var result = db.find(id);
  result.name = result.name.toUpperCase();  // potential null dereference

  fetch('/api/data')
    .then(res => res.json())
    .then(data => {
      if (data.status == 200) {   // loose equality
        console.log(data);        // debug statement
      }
    });
    // missing .catch()
}
```

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/new-rule`
3. Add your rule in `analyzer.js` under the appropriate category
4. Commit: `git commit -m "Add: rule description"`
5. Push and open a Pull Request

---

## 📄 License

MIT License — free to use, modify, and distribute.

---

## 👤 Author

**mahamadhu036**  
GitHub: [@mahammedsathyala](https://github.com/mahammedsathyala)  
Repo: [AI-Code-Review-Assistant](https://github.com/mahamadhu036/AI-Code-Review-Assistant)
