/**
 * AI Code Review Assistant — App Logic
 */

import { analyzeCode, SAMPLE_CODE, SEVERITY } from './analyzer.js';

// ─── State ────────────────────────────────────────────────────────────────────

let currentResults = null;
let currentLang = 'javascript';
let activeTab = 'bugs';
let scoreAnimFrame = null;

// ─── DOM References ───────────────────────────────────────────────────────────

const codeInput      = document.getElementById('code-input');
const langSelect     = document.getElementById('lang-select');
const reviewBtn      = document.getElementById('review-btn');
const sampleBtn      = document.getElementById('sample-btn');
const clearBtn       = document.getElementById('clear-btn');
const resultsPanel   = document.getElementById('results-panel');
const loadingOverlay = document.getElementById('loading-overlay');
const lineCounter    = document.getElementById('line-counter');
const charCount      = document.getElementById('char-count');
const lineCount      = document.getElementById('line-count');
const exportBtn      = document.getElementById('export-btn');
const copyBtn        = document.getElementById('copy-btn');
const scoreCanvas    = document.getElementById('score-canvas');
const scoreValue     = document.getElementById('score-value');
const scoreLabel     = document.getElementById('score-label');
const totalIssuesBadge = document.getElementById('total-issues');

// Tab buttons
const tabBtns = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');

// Issue count badges
const bugCount    = document.getElementById('bug-count');
const bpCount     = document.getElementById('bp-count');
const refCount    = document.getElementById('ref-count');
const docCount    = document.getElementById('doc-count');

// ─── Init ─────────────────────────────────────────────────────────────────────

function init() {
  setupLineNumbers();
  setupEventListeners();
  updateEditorStats();
  loadSampleCode();
}

// ─── Line Numbers ─────────────────────────────────────────────────────────────

function setupLineNumbers() {
  updateLineNumbers();
  codeInput.addEventListener('scroll', () => {
    lineCounter.scrollTop = codeInput.scrollTop;
  });
}

function updateLineNumbers() {
  const lines = codeInput.value.split('\n');
  lineCounter.innerHTML = lines.map((_, i) =>
    `<div class="line-num">${i + 1}</div>`
  ).join('');
}

// ─── Event Listeners ──────────────────────────────────────────────────────────

function setupEventListeners() {
  codeInput.addEventListener('input', () => {
    updateLineNumbers();
    updateEditorStats();
  });

  codeInput.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const start = codeInput.selectionStart;
      const end = codeInput.selectionEnd;
      codeInput.value = codeInput.value.substring(0, start) + '    ' + codeInput.value.substring(end);
      codeInput.selectionStart = codeInput.selectionEnd = start + 4;
      updateLineNumbers();
    }
  });

  langSelect.addEventListener('change', () => {
    currentLang = langSelect.value;
  });

  reviewBtn.addEventListener('click', runReview);
  sampleBtn.addEventListener('click', loadSampleCode);
  clearBtn.addEventListener('click', clearEditor);

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  exportBtn?.addEventListener('click', exportReport);
  copyBtn?.addEventListener('click', copyReport);
}

function updateEditorStats() {
  const val = codeInput.value;
  const lines = val.split('\n').length;
  const chars = val.length;
  if (lineCount) lineCount.textContent = `${lines} lines`;
  if (charCount) charCount.textContent = `${chars} chars`;
}

function loadSampleCode() {
  currentLang = langSelect.value;
  codeInput.value = SAMPLE_CODE[currentLang] || SAMPLE_CODE.javascript;
  updateLineNumbers();
  updateEditorStats();
  showToast('Sample code loaded!', 'info');
}

function clearEditor() {
  codeInput.value = '';
  updateLineNumbers();
  updateEditorStats();
  resultsPanel.classList.remove('visible');
  currentResults = null;
}

// ─── Review ───────────────────────────────────────────────────────────────────

async function runReview() {
  const code = codeInput.value.trim();
  if (!code) {
    showToast('Please enter some code to review.', 'error');
    return;
  }

  // Show loading
  loadingOverlay.classList.add('active');
  reviewBtn.disabled = true;
  reviewBtn.innerHTML = '<span class="btn-icon">⏳</span> Analyzing...';

  // Simulate AI processing delay for dramatic effect
  await sleep(1200 + Math.random() * 800);

  const results = analyzeCode(code, currentLang);
  currentResults = results;

  // Hide loading
  loadingOverlay.classList.remove('active');
  reviewBtn.disabled = false;
  reviewBtn.innerHTML = '<span class="btn-icon">🔍</span> Review Code';

  // Render results
  renderResults(results);
  resultsPanel.classList.add('visible');
  resultsPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ─── Render Results ───────────────────────────────────────────────────────────

function renderResults(results) {
  // Update tab counts
  bugCount.textContent  = results.bugs.length;
  bpCount.textContent   = results.bestPractices.length;
  refCount.textContent  = results.refactoring.length;
  docCount.textContent  = results.documentation.length;
  totalIssuesBadge.textContent = results.totalIssues;

  // Render all tabs
  renderIssueList('bugs-list',     results.bugs);
  renderIssueList('bp-list',       results.bestPractices);
  renderIssueList('ref-list',      results.refactoring);
  renderIssueList('doc-list',      results.documentation);

  // Score gauge
  animateScore(results.score);
  updateScoreLabel(results.score);

  // Switch to first tab with issues
  const firstWithIssues = ['bugs', 'bestPractices', 'refactoring', 'documentation']
    .find(k => results[k]?.length > 0);
  if (firstWithIssues) {
    const tabMap = { bugs: 'bugs', bestPractices: 'best-practices', refactoring: 'refactoring', documentation: 'documentation' };
    switchTab(tabMap[firstWithIssues]);
  }
}

function renderIssueList(containerId, issues) {
  const container = document.getElementById(containerId);
  if (!container) return;

  if (!issues || issues.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">✅</div>
        <div class="empty-title">No issues found</div>
        <div class="empty-sub">Great job! This category looks clean.</div>
      </div>`;
    return;
  }

  container.innerHTML = issues.map((issue, idx) => `
    <div class="issue-card severity-${issue.severity}" style="animation-delay: ${idx * 60}ms">
      <div class="issue-header">
        <div class="issue-left">
          <span class="severity-badge badge-${issue.severity}">${severityIcon(issue.severity)} ${capitalize(issue.severity)}</span>
          <span class="issue-rule">${escapeHtml(issue.ruleName || issue.ruleId)}</span>
        </div>
        <div class="issue-line">
          <span class="line-badge">Line ${issue.line}</span>
        </div>
      </div>
      <div class="issue-message">${formatMessage(issue.message)}</div>
      <div class="issue-suggestion">
        <span class="suggestion-icon">💡</span>
        <span>${formatMessage(issue.suggestion)}</span>
      </div>
      ${issue.fix ? `
        <div class="issue-fix">
          <div class="fix-header">Suggested Fix</div>
          <pre class="fix-code"><code>${escapeHtml(issue.fix)}</code></pre>
        </div>
      ` : ''}
    </div>
  `).join('');
}

function severityIcon(sev) {
  const icons = { critical: '🔴', warning: '🟠', info: '🔵', suggestion: '🟢' };
  return icons[sev] || '⚪';
}

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function formatMessage(text) {
  if (!text) return '';
  return escapeHtml(text).replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>');
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ─── Score Gauge ──────────────────────────────────────────────────────────────

function animateScore(targetScore) {
  if (scoreAnimFrame) cancelAnimationFrame(scoreAnimFrame);
  const ctx = scoreCanvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const size = scoreCanvas.offsetWidth;
  scoreCanvas.width = size * dpr;
  scoreCanvas.height = size * dpr;
  ctx.scale(dpr, dpr);

  let current = 0;
  const duration = 1200;
  const start = performance.now();

  function draw(pct) {
    ctx.clearRect(0, 0, size, size);
    const cx = size / 2, cy = size / 2;
    const radius = size * 0.38;
    const lineWidth = size * 0.1;
    const startAngle = Math.PI * 0.75;
    const fullAngle = Math.PI * 1.5;

    // Background arc
    ctx.beginPath();
    ctx.arc(cx, cy, radius, startAngle, startAngle + fullAngle);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Score arc
    const scoreAngle = startAngle + (fullAngle * pct / 100);
    const gradient = ctx.createLinearGradient(0, 0, size, size);
    if (pct > 70) {
      gradient.addColorStop(0, '#06B6D4');
      gradient.addColorStop(1, '#10B981');
    } else if (pct > 40) {
      gradient.addColorStop(0, '#F59E0B');
      gradient.addColorStop(1, '#EF4444');
    } else {
      gradient.addColorStop(0, '#EF4444');
      gradient.addColorStop(1, '#DC2626');
    }

    ctx.beginPath();
    ctx.arc(cx, cy, radius, startAngle, scoreAngle);
    ctx.strokeStyle = gradient;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Glow
    ctx.shadowColor = pct > 70 ? '#06B6D4' : pct > 40 ? '#F59E0B' : '#EF4444';
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  function frame(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    const eased = easeOutCubic(progress);
    current = eased * targetScore;
    draw(current);
    scoreValue.textContent = Math.round(current);
    if (progress < 1) scoreAnimFrame = requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

function easeOutCubic(x) {
  return 1 - Math.pow(1 - x, 3);
}

function updateScoreLabel(score) {
  let label, color;
  if (score >= 85) { label = 'Excellent'; color = '#10B981'; }
  else if (score >= 70) { label = 'Good'; color = '#06B6D4'; }
  else if (score >= 50) { label = 'Fair'; color = '#F59E0B'; }
  else if (score >= 30) { label = 'Poor'; color = '#EF4444'; }
  else { label = 'Critical'; color = '#DC2626'; }
  scoreLabel.textContent = label;
  scoreLabel.style.color = color;
}

// ─── Tab Switching ────────────────────────────────────────────────────────────

function switchTab(tabId) {
  activeTab = tabId;
  tabBtns.forEach(btn => btn.classList.toggle('active', btn.dataset.tab === tabId));
  tabContents.forEach(tc => tc.classList.toggle('active', tc.dataset.tab === tabId));
}

// ─── Export ───────────────────────────────────────────────────────────────────

function buildMarkdownReport() {
  if (!currentResults) return '';
  const r = currentResults;
  const lang = currentLang.toUpperCase();
  const date = new Date().toLocaleString();
  let md = `# Code Review Report\n\n`;
  md += `**Language:** ${lang}  \n**Date:** ${date}  \n**Code Health Score:** ${r.score}/100  \n**Total Issues:** ${r.totalIssues}\n\n---\n\n`;

  const sections = [
    { key: 'bugs', label: '🐛 Bugs' },
    { key: 'bestPractices', label: '✅ Best Practices' },
    { key: 'refactoring', label: '♻️ Refactoring' },
    { key: 'documentation', label: '📝 Documentation' },
  ];

  sections.forEach(({ key, label }) => {
    md += `## ${label}\n\n`;
    if (!r[key] || r[key].length === 0) {
      md += '_No issues found._\n\n';
    } else {
      r[key].forEach(issue => {
        md += `### [${capitalize(issue.severity)}] ${issue.ruleName} (Line ${issue.line})\n`;
        md += `**Issue:** ${issue.message}\n\n`;
        md += `**Suggestion:** ${issue.suggestion}\n`;
        if (issue.fix) md += `\n**Fix:**\n\`\`\`\n${issue.fix}\n\`\`\`\n`;
        md += '\n';
      });
    }
  });
  return md;
}

function exportReport() {
  const md = buildMarkdownReport();
  const blob = new Blob([md], { type: 'text/markdown' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `code-review-${Date.now()}.md`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Report downloaded!', 'success');
}

async function copyReport() {
  const md = buildMarkdownReport();
  try {
    await navigator.clipboard.writeText(md);
    showToast('Report copied to clipboard!', 'success');
  } catch {
    showToast('Could not copy to clipboard.', 'error');
  }
}

// ─── Toast Notifications ──────────────────────────────────────────────────────

function showToast(message, type = 'info') {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
  toast.innerHTML = `<span>${icons[type] || 'ℹ️'}</span> ${escapeHtml(message)}`;
  document.body.appendChild(toast);

  requestAnimationFrame(() => toast.classList.add('visible'));
  setTimeout(() => {
    toast.classList.remove('visible');
    setTimeout(() => toast.remove(), 400);
  }, 3000);
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ─── Boot ─────────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', init);
