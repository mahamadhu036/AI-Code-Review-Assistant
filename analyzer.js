/**
 * AI Code Review Assistant — Analyzer Engine
 * Heuristic + pattern-based analysis for JS, Python, Java, C++
 */

const SEVERITY = { CRITICAL: 'critical', WARNING: 'warning', INFO: 'info', SUGGESTION: 'suggestion' };

// ─── Utility ────────────────────────────────────────────────────────────────

function getLines(code) {
  return code.split('\n');
}

function countIndent(line) {
  const match = line.match(/^(\s+)/);
  if (!match) return 0;
  return match[1].replace(/\t/g, '    ').length;
}

function stripStringsAndComments(code, lang) {
  let cleaned = code;
  // Remove single-line comments
  if (['javascript', 'java', 'cpp'].includes(lang)) {
    cleaned = cleaned.replace(/\/\/[^\n]*/g, '');
    cleaned = cleaned.replace(/\/\*[\s\S]*?\*\//g, '');
  } else if (lang === 'python') {
    cleaned = cleaned.replace(/#[^\n]*/g, '');
    cleaned = cleaned.replace(/"""[\s\S]*?"""/g, '');
    cleaned = cleaned.replace(/'''[\s\S]*?'''/g, '');
  }
  // Remove strings
  cleaned = cleaned.replace(/"(?:[^"\\]|\\.)*"/g, '""');
  cleaned = cleaned.replace(/'(?:[^'\\]|\\.)*'/g, "''");
  return cleaned;
}

// ─── Bug Detection Rules ─────────────────────────────────────────────────────

const bugRules = {
  javascript: [
    {
      id: 'JS_LOOSE_EQ',
      name: 'Loose Equality Operator',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          if (/[^!=]==[^=]|[^!=]!=[^=]/.test(line) && !/===|!==/.test(line)) {
            const useDouble = /==/.test(line);
            issues.push({
              line: i + 1,
              severity: SEVERITY.WARNING,
              message: `Using \`${useDouble ? '==' : '!='}\` instead of \`${useDouble ? '===' : '!=='}\`. Loose equality can cause unexpected type coercions.`,
              suggestion: `Replace with strict equality \`${useDouble ? '===' : '!=='}\` to avoid implicit type coercion.`,
              fix: line.replace(/([^!=])==([^=])/g, '$1===$2').replace(/([^!])!=([^=])/g, '$1!==$2'),
            });
          }
        });
        return issues;
      }
    },
    {
      id: 'JS_VAR_USAGE',
      name: 'var Declaration',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          if (/^\s*var\s+/.test(line)) {
            issues.push({
              line: i + 1,
              severity: SEVERITY.WARNING,
              message: '`var` has function scope and is hoisted, which can cause subtle bugs.',
              suggestion: 'Use `const` for values that don\'t change, or `let` for reassignable variables.',
              fix: line.replace(/\bvar\b/, 'const'),
            });
          }
        });
        return issues;
      }
    },
    {
      id: 'JS_CONSOLE_LOG',
      name: 'Debug Console Statements',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          if (/console\.(log|warn|error|debug)\s*\(/.test(line)) {
            issues.push({
              line: i + 1,
              severity: SEVERITY.INFO,
              message: 'Debug `console` statement left in code.',
              suggestion: 'Remove debug statements before production. Use a proper logging library (e.g., `winston`) for persistent logs.',
              fix: '// ' + line.trim(),
            });
          }
        });
        return issues;
      }
    },
    {
      id: 'JS_ASYNC_NO_AWAIT',
      name: 'Async Function Without Await',
      check(lines, code) {
        const issues = [];
        const asyncFns = [...code.matchAll(/async\s+function\s+(\w+)/g)];
        asyncFns.forEach(match => {
          const name = match[1];
          const fnStart = code.indexOf(match[0]);
          const lineNum = code.substring(0, fnStart).split('\n').length;
          const fnBody = code.substring(fnStart);
          const braceEnd = findClosingBrace(fnBody);
          const body = fnBody.substring(0, braceEnd);
          if (!/\bawait\b/.test(body)) {
            issues.push({
              line: lineNum,
              severity: SEVERITY.WARNING,
              message: `Async function \`${name}\` doesn't use \`await\`. It will still return a Promise but \`async\` may be unnecessary.`,
              suggestion: 'Remove the `async` keyword if no `await` is needed, or add proper `await` calls inside.',
              fix: null,
            });
          }
        });
        return issues;
      }
    },
    {
      id: 'JS_NULL_DEREF',
      name: 'Potential Null Dereference',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          if (/getElementById\(|querySelector\(/.test(line) && /\./.test(line)) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('if') && !trimmed.startsWith('//') && !/\?\.\s*/.test(line)) {
              issues.push({
                line: i + 1,
                severity: SEVERITY.WARNING,
                message: 'DOM query result may be `null` if the element doesn\'t exist, causing a runtime error.',
                suggestion: 'Use optional chaining (`?.`) or add a null check before accessing properties.',
                fix: line.replace(/(\w+)\s*\.\s*(\w+)/, '$1?.$2'),
              });
            }
          }
        });
        return issues;
      }
    },
    {
      id: 'JS_MISSING_CATCH',
      name: 'Promise Without Error Handling',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          if (/\.then\s*\(/.test(line) && !/.catch\s*\(/.test(line)) {
            const nextFew = lines.slice(i, i + 5).join('');
            if (!/.catch\s*\(/.test(nextFew)) {
              issues.push({
                line: i + 1,
                severity: SEVERITY.CRITICAL,
                message: 'Promise `.then()` chain has no `.catch()` — unhandled rejections can crash your app.',
                suggestion: 'Add a `.catch(err => { ... })` handler or use `try/catch` with `async/await`.',
                fix: line.trimEnd() + '\n  .catch(err => console.error(\'Error:\', err));',
              });
            }
          }
        });
        return issues;
      }
    },
  ],

  python: [
    {
      id: 'PY_MUTABLE_DEFAULT',
      name: 'Mutable Default Argument',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          if (/def\s+\w+\(.*=\s*[\[\{]/.test(line)) {
            issues.push({
              line: i + 1,
              severity: SEVERITY.CRITICAL,
              message: 'Using a mutable default argument (list/dict) — it\'s shared across all calls and causes bugs.',
              suggestion: 'Use `None` as default and initialize inside the function body.',
              fix: line.replace(/=\s*\[\]/, '=None').replace(/=\s*\{\}/, '=None'),
            });
          }
        });
        return issues;
      }
    },
    {
      id: 'PY_BARE_EXCEPT',
      name: 'Bare Except Clause',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          if (/^\s*except\s*:/.test(line)) {
            issues.push({
              line: i + 1,
              severity: SEVERITY.CRITICAL,
              message: 'Bare `except:` catches ALL exceptions including `SystemExit` and `KeyboardInterrupt`.',
              suggestion: 'Specify the exception type: `except Exception as e:` or a more specific exception.',
              fix: line.replace(/except\s*:/, 'except Exception as e:'),
            });
          }
        });
        return issues;
      }
    },
    {
      id: 'PY_PRINT_DEBUG',
      name: 'Debug Print Statements',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          if (/^\s*print\s*\(/.test(line)) {
            issues.push({
              line: i + 1,
              severity: SEVERITY.INFO,
              message: 'Debug `print()` statement found in code.',
              suggestion: 'Use Python\'s `logging` module for persistent, configurable output.',
              fix: line.replace(/print\s*\(/, 'logging.debug('),
            });
          }
        });
        return issues;
      }
    },
    {
      id: 'PY_GLOBAL_VAR',
      name: 'Global Variable Usage',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          if (/^\s*global\s+\w+/.test(line)) {
            issues.push({
              line: i + 1,
              severity: SEVERITY.WARNING,
              message: '`global` statement used — modifying global state makes code hard to test and reason about.',
              suggestion: 'Pass the value as a parameter and return the modified value instead.',
              fix: null,
            });
          }
        });
        return issues;
      }
    },
    {
      id: 'PY_OPEN_NO_WITH',
      name: 'File Open Without Context Manager',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          if (/\bopen\s*\(/.test(line) && !/with\s+open/.test(line) && !/^\s*#/.test(line)) {
            issues.push({
              line: i + 1,
              severity: SEVERITY.CRITICAL,
              message: 'File opened without a `with` statement — file may not be closed on error.',
              suggestion: 'Use `with open(...) as f:` to ensure the file is always properly closed.',
              fix: null,
            });
          }
        });
        return issues;
      }
    },
    {
      id: 'PY_UNUSED_IMPORT',
      name: 'Potentially Unused Import',
      check(lines, code) {
        const issues = [];
        lines.forEach((line, i) => {
          const importMatch = line.match(/^\s*import\s+(\w+)|^\s*from\s+\S+\s+import\s+(\w+)/);
          if (importMatch) {
            const name = importMatch[1] || importMatch[2];
            const rest = code.split('\n').slice(i + 1).join('\n');
            if (!new RegExp(`\\b${name}\\b`).test(rest)) {
              issues.push({
                line: i + 1,
                severity: SEVERITY.INFO,
                message: `Import \`${name}\` appears to be unused in the rest of the file.`,
                suggestion: 'Remove unused imports to keep the module namespace clean.',
                fix: '# ' + line.trim(),
              });
            }
          }
        });
        return issues;
      }
    },
  ],

  java: [
    {
      id: 'JAVA_NULL_CHECK',
      name: 'Missing Null Check',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          if (/\w+\.\w+\(/.test(line) && !/null/.test(line) && !/if\s*\(/.test(line)) {
            const prev = lines[i - 1] || '';
            if (/=\s*\w+\.get\(|=\s*\w+\.find\(/.test(prev)) {
              issues.push({
                line: i + 1,
                severity: SEVERITY.CRITICAL,
                message: 'Method called on result of `.get()` or `.find()` without null check.',
                suggestion: 'Check for null before calling methods: `if (obj != null) { ... }`',
                fix: null,
              });
            }
          }
        });
        return issues;
      }
    },
    {
      id: 'JAVA_EMPTY_CATCH',
      name: 'Empty Catch Block',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          if (/\}\s*catch\s*\([^)]+\)\s*\{/.test(line)) {
            const next = lines[i + 1] || '';
            if (/^\s*\}/.test(next) || next.trim() === '') {
              issues.push({
                line: i + 1,
                severity: SEVERITY.CRITICAL,
                message: 'Empty `catch` block silently swallows the exception.',
                suggestion: 'At minimum log the exception: `e.printStackTrace()` or use a logger.',
                fix: null,
              });
            }
          }
        });
        return issues;
      }
    },
    {
      id: 'JAVA_STRING_EQ',
      name: 'String Compared with ==',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          if (/String\s+\w+/.test(lines[i]) || /"\w+"/.test(line)) {
            if (/\bif\s*\(.*==\s*"/.test(line) || /\bif\s*\(.*"\s*==/.test(line)) {
              issues.push({
                line: i + 1,
                severity: SEVERITY.CRITICAL,
                message: 'Strings compared with `==` checks reference equality, not content.',
                suggestion: 'Use `.equals()` method: `str.equals("value")` or `Objects.equals(a, b)`.',
                fix: line.replace(/(\w+)\s*==\s*"([^"]+)"/, '$1.equals("$2")'),
              });
            }
          }
        });
        return issues;
      }
    },
  ],

  cpp: [
    {
      id: 'CPP_MALLOC_NO_FREE',
      name: 'Memory Allocated Without Free',
      check(lines, code) {
        const issues = [];
        lines.forEach((line, i) => {
          if (/\bmalloc\s*\(|\bnew\s+/.test(line)) {
            const varMatch = line.match(/(\w+)\s*=\s*(?:malloc|new)/);
            if (varMatch) {
              const varName = varMatch[1];
              const rest = code.split('\n').slice(i + 1).join('\n');
              if (!new RegExp(`free\\(${varName}\\)|delete\\s+${varName}`).test(rest)) {
                issues.push({
                  line: i + 1,
                  severity: SEVERITY.CRITICAL,
                  message: `Memory allocated to \`${varName}\` with no corresponding \`free\`/\`delete\` found — potential memory leak.`,
                  suggestion: 'Free allocated memory or use RAII with smart pointers (`std::unique_ptr`).',
                  fix: null,
                });
              }
            }
          }
        });
        return issues;
      }
    },
    {
      id: 'CPP_PRINTF_VULN',
      name: 'Format String Vulnerability',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          if (/printf\s*\(\s*\w+\s*\)/.test(line) && !/printf\s*\(\s*"/.test(line)) {
            issues.push({
              line: i + 1,
              severity: SEVERITY.CRITICAL,
              message: '`printf` called with a variable as the format string — format string vulnerability.',
              suggestion: 'Always use a literal format string: `printf("%s", variable)`.',
              fix: line.replace(/printf\s*\(\s*(\w+)\s*\)/, 'printf("%s", $1)'),
            });
          }
        });
        return issues;
      }
    },
    {
      id: 'CPP_USING_NAMESPACE',
      name: 'Using Namespace std in Header',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          if (/using\s+namespace\s+std\s*;/.test(line)) {
            issues.push({
              line: i + 1,
              severity: SEVERITY.WARNING,
              message: '`using namespace std;` pollutes the global namespace and can cause name conflicts.',
              suggestion: 'Use specific declarations like `using std::cout;` or prefix with `std::`.',
              fix: '// Prefer: using std::cout; using std::string;',
            });
          }
        });
        return issues;
      }
    },
  ],
};

// ─── Best Practices Rules ────────────────────────────────────────────────────

const bestPracticesRules = {
  all: [
    {
      id: 'BP_MAGIC_NUMBERS',
      name: 'Magic Numbers',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          if (/^\s*\/\/|^\s*#/.test(line)) return;
          const matches = line.match(/[^.\w](\d{2,})[^.\w\d]/g);
          if (matches) {
            matches.forEach(m => {
              const num = m.match(/\d+/)[0];
              if (!['100', '1000', '60', '24', '7', '12'].includes(num)) {
                issues.push({
                  line: i + 1,
                  severity: SEVERITY.INFO,
                  message: `Magic number \`${num}\` used directly in code without explanation.`,
                  suggestion: 'Extract to a named constant: `const MAX_RETRIES = ' + num + ';`',
                  fix: null,
                });
              }
            });
          }
        });
        return issues;
      }
    },
    {
      id: 'BP_LONG_LINE',
      name: 'Long Lines',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          if (line.length > 120) {
            issues.push({
              line: i + 1,
              severity: SEVERITY.SUGGESTION,
              message: `Line is ${line.length} characters long (max recommended: 120).`,
              suggestion: 'Break long lines for readability. Use intermediate variables or line continuations.',
              fix: null,
            });
          }
        });
        return issues;
      }
    },
    {
      id: 'BP_HARDCODED_CRED',
      name: 'Hardcoded Credentials',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          if (/password\s*=\s*['"][^'"]+['"]|secret\s*=\s*['"][^'"]+['"]|api_?key\s*=\s*['"][^'"]+['"]/i.test(line)) {
            issues.push({
              line: i + 1,
              severity: SEVERITY.CRITICAL,
              message: '🔐 Hardcoded credential or API key detected.',
              suggestion: 'Store secrets in environment variables or a secrets manager. Never commit secrets to source control.',
              fix: line.replace(/(password|secret|api_?key)\s*=\s*['"][^'"]+['"]/i, '$1 = process.env.$1.toUpperCase()'),
            });
          }
        });
        return issues;
      }
    },
    {
      id: 'BP_TODO_FIXME',
      name: 'TODO / FIXME Comments',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          if (/\b(TODO|FIXME|HACK|XXX)\b/.test(line)) {
            const type = line.match(/\b(TODO|FIXME|HACK|XXX)\b/)[1];
            issues.push({
              line: i + 1,
              severity: type === 'FIXME' || type === 'HACK' ? SEVERITY.WARNING : SEVERITY.INFO,
              message: `\`${type}\` comment found: "${line.trim()}"`,
              suggestion: 'Create a tracked issue or ticket for this item rather than leaving inline comments.',
              fix: null,
            });
          }
        });
        return issues;
      }
    },
    {
      id: 'BP_DEEP_NESTING',
      name: 'Deep Nesting',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          const depth = Math.floor(countIndent(line) / 4);
          if (depth >= 4) {
            issues.push({
              line: i + 1,
              severity: SEVERITY.WARNING,
              message: `Code is nested ${depth} levels deep — deeply nested code is hard to read and test.`,
              suggestion: 'Extract nested blocks into named functions. Consider "early return" or "guard clause" patterns.',
              fix: null,
            });
          }
        });
        // Deduplicate by merging nearby lines
        const deduped = [];
        issues.forEach(issue => {
          if (!deduped.find(d => Math.abs(d.line - issue.line) < 3)) {
            deduped.push(issue);
          }
        });
        return deduped;
      }
    },
  ]
};

// ─── Refactoring Rules ───────────────────────────────────────────────────────

const refactoringRules = {
  all: [
    {
      id: 'REF_LONG_FUNCTION',
      name: 'Long Function',
      check(lines, code, lang) {
        const issues = [];
        const startPattern = lang === 'python'
          ? /^\s*def\s+(\w+)/
          : /(?:function\s+(\w+)|(\w+)\s*[:=]\s*(?:async\s+)?(?:function|\([^)]*\)\s*=>)|\b(?:public|private|protected|static)?\s+\w+\s+(\w+)\s*\()/;

        let inFunction = false;
        let fnName = '';
        let fnStart = 0;
        let braceDepth = 0;

        lines.forEach((line, i) => {
          const match = line.match(startPattern);
          if (match && !inFunction) {
            inFunction = true;
            fnName = match[1] || match[2] || match[3] || 'anonymous';
            fnStart = i + 1;
            braceDepth = (line.match(/\{/g) || []).length - (line.match(/\}/g) || []).length;
          } else if (inFunction) {
            braceDepth += (line.match(/\{/g) || []).length - (line.match(/\}/g) || []).length;
            const length = i + 1 - fnStart;
            if (lang === 'python' && line.trim() !== '' && countIndent(line) === 0 && length > 5) {
              if (length > 40) {
                issues.push({ line: fnStart, severity: SEVERITY.WARNING, message: `Function \`${fnName}\` is ${length} lines long. Functions this long are hard to understand and test.`, suggestion: 'Break into smaller, focused functions each doing one thing (Single Responsibility Principle).', fix: null });
              }
              inFunction = false;
            } else if (lang !== 'python' && braceDepth <= 0 && length > 5) {
              if (length > 40) {
                issues.push({ line: fnStart, severity: SEVERITY.WARNING, message: `Function \`${fnName}\` is ${length} lines long. Functions this long are hard to understand and test.`, suggestion: 'Break into smaller, focused functions each doing one thing (Single Responsibility Principle).', fix: null });
              }
              inFunction = false;
            }
          }
        });
        return issues;
      }
    },
    {
      id: 'REF_LONG_PARAM_LIST',
      name: 'Long Parameter List',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          const match = line.match(/(?:function\s+\w+|def\s+\w+|\w+\s*[:=]\s*(?:async\s+)?(?:function|\())\s*\(([^)]+)\)/);
          if (match) {
            const params = match[1].split(',').filter(p => p.trim());
            if (params.length > 4) {
              issues.push({
                line: i + 1,
                severity: SEVERITY.WARNING,
                message: `Function has ${params.length} parameters — too many parameters make APIs hard to use.`,
                suggestion: 'Group related parameters into an object/struct: `{ param1, param2, param3 }`.',
                fix: null,
              });
            }
          }
        });
        return issues;
      }
    },
    {
      id: 'REF_DUPLICATE_CODE',
      name: 'Duplicate Code Blocks',
      check(lines) {
        const issues = [];
        const seen = new Map();
        const windowSize = 4;
        for (let i = 0; i <= lines.length - windowSize; i++) {
          const block = lines.slice(i, i + windowSize)
            .map(l => l.trim())
            .filter(l => l && !l.startsWith('//') && !l.startsWith('#'))
            .join('\n');
          if (block.length < 50) continue;
          if (seen.has(block)) {
            const firstLine = seen.get(block);
            if (i + 1 - firstLine > windowSize + 2) {
              issues.push({
                line: i + 1,
                severity: SEVERITY.WARNING,
                message: `Similar code block found at lines ${firstLine} and ${i + 1} — potential duplication.`,
                suggestion: 'Extract the repeated logic into a shared function to follow the DRY (Don\'t Repeat Yourself) principle.',
                fix: null,
              });
            }
          } else {
            seen.set(block, i + 1);
          }
        }
        return issues;
      }
    },
    {
      id: 'REF_COMPLEX_COND',
      name: 'Complex Conditional',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          const conditions = (line.match(/&&|\|\|/g) || []).length;
          if (conditions >= 3) {
            issues.push({
              line: i + 1,
              severity: SEVERITY.WARNING,
              message: `Complex conditional with ${conditions + 1} conditions makes logic hard to understand.`,
              suggestion: 'Extract complex conditions into named boolean variables or helper functions.',
              fix: null,
            });
          }
        });
        return issues;
      }
    },
  ]
};

// ─── Documentation Rules ─────────────────────────────────────────────────────

const documentationRules = {
  javascript: [
    {
      id: 'DOC_JS_MISSING_JSDOC',
      name: 'Missing JSDoc Comment',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          if (/^\s*(?:export\s+)?(?:async\s+)?function\s+\w+|^\s*(?:export\s+)?\w+\s*[:=]\s*(?:async\s+)?(?:function|\([^)]*\)\s*=>)/.test(line)) {
            const prevLine = lines[i - 1] || '';
            if (!prevLine.trim().startsWith('*') && !prevLine.trim().startsWith('//') && !prevLine.trim().startsWith('/**')) {
              issues.push({
                line: i + 1,
                severity: SEVERITY.SUGGESTION,
                message: 'Function is missing a JSDoc comment.',
                suggestion: 'Add JSDoc: `/** @param {type} name - description @returns {type} */`',
                fix: '/**\n * TODO: Describe this function\n * @param {} - \n * @returns {}\n */\n' + line,
              });
            }
          }
        });
        return issues;
      }
    },
  ],
  python: [
    {
      id: 'DOC_PY_MISSING_DOCSTRING',
      name: 'Missing Docstring',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          if (/^\s*def\s+\w+\s*\(/.test(line)) {
            const nextLine = (lines[i + 1] || '').trim();
            if (!nextLine.startsWith('"""') && !nextLine.startsWith("'''")) {
              issues.push({
                line: i + 1,
                severity: SEVERITY.SUGGESTION,
                message: 'Function is missing a docstring.',
                suggestion: 'Add a docstring: `"""Brief description.\\n\\nArgs:\\n    param: description\\n\\nReturns:\\n    type: description\\n"""`',
                fix: null,
              });
            }
          }
          if (/^\s*class\s+\w+/.test(line)) {
            const nextLine = (lines[i + 1] || '').trim();
            if (!nextLine.startsWith('"""') && !nextLine.startsWith("'''")) {
              issues.push({
                line: i + 1,
                severity: SEVERITY.SUGGESTION,
                message: 'Class is missing a docstring.',
                suggestion: 'Add a class docstring describing its purpose, attributes, and usage.',
                fix: null,
              });
            }
          }
        });
        return issues;
      }
    },
  ],
  java: [
    {
      id: 'DOC_JAVA_MISSING_JAVADOC',
      name: 'Missing Javadoc',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          if (/^\s*(?:public|protected)\s+(?!class|interface|enum)\w+\s+\w+\s*\(/.test(line)) {
            const prevLine = lines[i - 1] || '';
            if (!prevLine.trim().startsWith('*') && !prevLine.trim().startsWith('/**')) {
              issues.push({
                line: i + 1,
                severity: SEVERITY.SUGGESTION,
                message: 'Public method is missing a Javadoc comment.',
                suggestion: 'Add Javadoc: `/** @param name description @return description */`',
                fix: null,
              });
            }
          }
        });
        return issues;
      }
    },
  ],
  cpp: [
    {
      id: 'DOC_CPP_MISSING_COMMENT',
      name: 'Undocumented Function',
      check(lines) {
        const issues = [];
        lines.forEach((line, i) => {
          if (/^\w[\w\s*&]+\s+\w+\s*\([^)]*\)\s*\{/.test(line) && !/\/\//.test(line)) {
            const prev = lines[i - 1] || '';
            if (!prev.trim().startsWith('//') && !prev.trim().startsWith('*')) {
              issues.push({
                line: i + 1,
                severity: SEVERITY.SUGGESTION,
                message: 'Function is missing documentation comment.',
                suggestion: 'Add a Doxygen-style comment: `/// \\brief Description\\n/// \\param name - description\\n/// \\return description`',
                fix: null,
              });
            }
          }
        });
        return issues;
      }
    },
  ],
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function findClosingBrace(str) {
  let depth = 0;
  for (let i = 0; i < str.length; i++) {
    if (str[i] === '{') depth++;
    else if (str[i] === '}') { depth--; if (depth === 0) return i + 1; }
  }
  return str.length;
}

// ─── Main Analysis Function ──────────────────────────────────────────────────

function analyzeCode(code, language) {
  const lang = language.toLowerCase();
  const lines = getLines(code);
  const cleaned = stripStringsAndComments(code, lang);
  const cleanedLines = getLines(cleaned);

  const results = { bugs: [], bestPractices: [], refactoring: [], documentation: [] };

  // Bugs
  const langBugs = bugRules[lang] || [];
  langBugs.forEach(rule => {
    try {
      const issues = rule.check(cleanedLines, cleaned, lang);
      results.bugs.push(...issues.map(i => ({ ...i, ruleId: rule.id, ruleName: rule.name })));
    } catch (e) { /* skip failed rule */ }
  });

  // Best Practices
  bestPracticesRules.all.forEach(rule => {
    try {
      const issues = rule.check(cleanedLines, cleaned, lang);
      results.bestPractices.push(...issues.map(i => ({ ...i, ruleId: rule.id, ruleName: rule.name })));
    } catch (e) { /* skip failed rule */ }
  });

  // Refactoring
  refactoringRules.all.forEach(rule => {
    try {
      const issues = rule.check(lines, code, lang);
      results.refactoring.push(...issues.map(i => ({ ...i, ruleId: rule.id, ruleName: rule.name })));
    } catch (e) { /* skip failed rule */ }
  });

  // Documentation
  const langDocs = documentationRules[lang] || [];
  langDocs.forEach(rule => {
    try {
      const issues = rule.check(lines, code, lang);
      results.documentation.push(...issues.map(i => ({ ...i, ruleId: rule.id, ruleName: rule.name })));
    } catch (e) { /* skip failed rule */ }
  });

  // Deduplicate by line+category
  Object.keys(results).forEach(cat => {
    const seen = new Set();
    results[cat] = results[cat].filter(issue => {
      const key = `${issue.ruleId}:${issue.line}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  });

  // Compute score
  const criticalWeight = 20, warningWeight = 10, infoWeight = 3, suggestionWeight = 1;
  const allIssues = [...results.bugs, ...results.bestPractices, ...results.refactoring, ...results.documentation];
  const deduction = allIssues.reduce((acc, issue) => {
    if (issue.severity === SEVERITY.CRITICAL) return acc + criticalWeight;
    if (issue.severity === SEVERITY.WARNING) return acc + warningWeight;
    if (issue.severity === SEVERITY.INFO) return acc + infoWeight;
    return acc + suggestionWeight;
  }, 0);

  const score = Math.max(0, Math.min(100, 100 - deduction));

  return { ...results, score, totalIssues: allIssues.length };
}

// Sample code for demo
const SAMPLE_CODE = {
  javascript: `// User authentication module
var API_KEY = "sk-prod-abc123secret456";
var users = [];

function getUserData(userId, token, database, cache, logger) {
  var result = database.find(userId);
  result.name = result.name.toUpperCase();
  
  fetch('/api/data')
    .then(res => res.json())
    .then(data => {
      console.log(data);
      if (data.status == 200) {
        processData(data);
      }
    });
  
  // TODO: Add input validation
  // FIXME: This breaks for admin users
  
  var element = document.getElementById('userCard').style.display = 'block';
  
  if (result != null && result.active == true && result.verified == true && result.age >= 18) {
    return result;
  }
}

async function fetchUserProfile() {
  var response = getUserData(1, null, null, null, null);
  return response;
}`,

  python: `import os
import json
import requests

password = "super_secret_123"
counter = 0

def process_user_data(name, age, email, phone, address, city):
    global counter
    
    data = []
    
    f = open("users.txt", "r")
    content = f.read()
    
    try:
        result = json.loads(content)
        counter += 1
        print(f"Processing user: {name}")
        
        if result and result['active'] and result['verified'] and result['age'] >= 18:
            return result
    except:
        pass
    
    # TODO: Handle edge cases
    return None

def validate(x, y, z, a, b):
    if x > 0:
        if y > 0:
            if z > 0:
                if a > 0:
                    return True
    return False`,

  java: `public class UserService {
    
    public String processUser(String userId) {
        User user = userRepository.find(userId);
        String name = user.getName().toUpperCase();
        
        if (name == "ADMIN") {
            return "admin";
        }
        
        try {
            doSomething();
        } catch (Exception e) {
        }
        
        return name;
    }
    
    public List<User> getActiveUsers(String status, String role, String department, String location, String team) {
        // FIXME: Performance issue with large datasets
        return users.stream()
            .filter(u -> u.getStatus().equals(status))
            .collect(Collectors.toList());
    }
}`,

  cpp: `#include <iostream>
#include <string>
using namespace std;

void processInput(string userInput) {
    char* buffer = (char*)malloc(256);
    
    printf(userInput.c_str());
    
    // TODO: validate input
    int result = 0;
    for (int i = 0; i <= 10; i++) {
        result += i * 2;
    }
    
    cout << "Result: " << result << endl;
}

int calculateScore(int a, int b, int c, int d, int e) {
    if (a > 0 && b > 0 && c > 0 && d > 0) {
        if (a + b > 100) {
            return 9999;
        }
    }
    return 0;
}`
};

export { analyzeCode, SAMPLE_CODE, SEVERITY };
