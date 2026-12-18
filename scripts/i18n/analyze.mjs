// Core analyzer: finds Chinese UI text and decides what can be replaced safely.
import path from 'node:path';
import ts from 'typescript';
import { HAS_CJK, parseFile, jsxCollapse, keyFor, rel, ROOT, DICT_FILE } from './lib.mjs';

const SK = ts.SyntaxKind;

// Attributes whose string value is visible text. `title` on <SettingsSection> is special-cased.
const SAFE_ATTRS = new Set([
  'title', 'placeholder', 'aria-label', 'alt', 'label', 'description', 'subtitle', 'tooltip',
  'hint', 'helperText', 'emptyText', 'confirmText', 'cancelText', 'okText', 'loadingText',
]);
// Calls whose string argument is shown to the user.
const DISPLAY_CALLS = new Set([
  'alert', 'confirm', 'prompt', 'addToast', 'showToast', 'toast', 'notify', 'showMessage',
  'setError', 'setErrorMsg', 'setToast', 'setNotice', 'setStatus', 'setMessage',
]);
const COMPARE_OPS = new Set([
  SK.EqualsEqualsToken, SK.EqualsEqualsEqualsToken, SK.ExclamationEqualsToken, SK.ExclamationEqualsEqualsToken,
]);
const ARITH_OPS = new Set([SK.PlusToken, SK.MinusToken, SK.AsteriskToken, SK.SlashToken, SK.PercentToken]);

const isFnLike = (n) => ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n) || ts.isMethodDeclaration(n);

function calleeName(e) {
  if (ts.isIdentifier(e)) return e.text;
  if (ts.isPropertyAccessExpression(e)) return e.name.text;
  return '';
}

function fnName(fn) {
  if ((ts.isFunctionDeclaration(fn) || ts.isFunctionExpression(fn)) && fn.name) return fn.name.text;
  const p = fn.parent;
  if (p && ts.isVariableDeclaration(p) && ts.isIdentifier(p.name)) return p.name.text;
  if (p && ts.isCallExpression(p) && /^(memo|forwardRef)$/.test(calleeName(p.expression))) return true;
  if (ts.isFunctionDeclaration(fn) && !fn.name &&
      fn.modifiers?.some((m) => m.kind === SK.DefaultKeyword)) return true;
  return null;
}

function compOf(node) {
  for (let p = node.parent; p; p = p.parent) {
    if (ts.isClassLike(p)) return null;
    if (isFnLike(p)) {
      const n = fnName(p);
      if (n === true || (typeof n === 'string' && /^[A-Z]/.test(n))) return p;
    }
  }
  return null;
}

const jsxCache = new WeakMap();
function containsJsx(fn) {
  if (jsxCache.has(fn)) return jsxCache.get(fn);
  let found = false;
  const v = (n) => {
    if (found) return;
    if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n) || ts.isJsxFragment(n)) { found = true; return; }
    ts.forEachChild(n, v);
  };
  v(fn);
  jsxCache.set(fn, found);
  return found;
}

function bindingNames(name, set) {
  if (ts.isIdentifier(name)) set.add(name.text);
  else if (ts.isObjectBindingPattern(name) || ts.isArrayBindingPattern(name)) {
    for (const el of name.elements) if (ts.isBindingElement(el)) bindingNames(el.name, set);
  }
}

function scopeNames(n) {
  const s = new Set();
  if (isFnLike(n)) n.parameters.forEach((p) => bindingNames(p.name, s));
  if (ts.isBlock(n) || ts.isSourceFile(n) || ts.isCaseClause(n) || ts.isDefaultClause(n) || ts.isModuleBlock(n)) {
    for (const st of n.statements) {
      if (ts.isVariableStatement(st)) st.declarationList.declarations.forEach((d) => bindingNames(d.name, s));
      else if (ts.isFunctionDeclaration(st) && st.name) s.add(st.name.text);
    }
  }
  if ((ts.isForStatement(n) || ts.isForOfStatement(n) || ts.isForInStatement(n)) &&
      n.initializer && ts.isVariableDeclarationList(n.initializer)) {
    n.initializer.declarations.forEach((d) => bindingNames(d.name, s));
  }
  if (ts.isCatchClause(n) && n.variableDeclaration) bindingNames(n.variableDeclaration.name, s);
  return s;
}

function shadowsT(node, comp) {
  for (let p = node.parent; p && p !== comp; p = p.parent) {
    if (p === comp.body) break;
    if (scopeNames(p).has('t')) return true;
  }
  return false;
}

function simpleExpr(e) {
  if (ts.isIdentifier(e) || ts.isNumericLiteral(e)) return true;
  if (ts.isStringLiteral(e)) return !HAS_CJK.test(e.text);
  if (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e)) return simpleExpr(e.expression);
  if (ts.isPropertyAccessExpression(e)) return simpleExpr(e.expression);
  if (ts.isElementAccessExpression(e)) return simpleExpr(e.expression) && simpleExpr(e.argumentExpression);
  if (ts.isCallExpression(e)) return simpleExpr(e.expression) && e.arguments.every(simpleExpr);
  if (ts.isPrefixUnaryExpression(e)) return simpleExpr(e.operand);
  if (ts.isBinaryExpression(e)) return ARITH_OPS.has(e.operatorToken.kind) && simpleExpr(e.left) && simpleExpr(e.right);
  return false;
}

export function analyzeFile(file, dict) {
  const { sf, text } = parseFile(file);
  const relPath = rel(file);
  const lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;
  const cands = [];
  const manual = [];
  const cjkTotal = { n: 0 };

  const addManual = (node, reason, txt, pos) => {
    manual.push({
      file: relPath,
      line: lineOf(pos ?? node.getStart(sf)),
      reason,
      text: (txt ?? node.getText(sf)).replace(/\s+/g, ' ').slice(0, 120),
    });
  };

  const tagOf = (attr) => {
    const el = attr.parent?.parent;
    return el && (ts.isJsxOpeningElement(el) || ts.isJsxSelfClosingElement(el)) ? el : null;
  };

  function templateInfo(n) {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return { zh: n.text, args: [] };
    const parts = [n.head.text, ...n.templateSpans.map((s) => s.literal.text)];
    if (parts.some((p) => /[{}]/.test(p))) return null;
    let zh = n.head.text;
    const args = [];
    const used = new Map();
    for (const sp of n.templateSpans) {
      const ex = sp.expression;
      if (!simpleExpr(ex)) return null;
      const src = ex.getText(sf);
      let ph = used.get(src);
      if (!ph) {
        const base = ts.isIdentifier(ex) ? ex.text : ts.isPropertyAccessExpression(ex) ? ex.name.text : 'p';
        let c = base;
        let i = 2;
        while ([...used.values()].includes(c)) c = base + i++;
        ph = c;
        used.set(src, ph);
        args.push({ ph, src });
      }
      zh += '{' + ph + '}' + sp.literal.text;
    }
    return { zh, args };
  }

  const callText = (key, args) =>
    `t('${key}')` + args.map((a) => `.split('{${a.ph}}').join(String(${a.src}))`).join('');

  function classify(n) {
    const p0 = n.parent;
    if (ts.isImportDeclaration(p0) || ts.isExportDeclaration(p0) || ts.isLiteralTypeNode(p0) ||
        ts.isExternalModuleReference(p0) || ts.isImportTypeNode?.(p0)) return { skip: true };
    if (ts.isPropertyAssignment(p0) && p0.name === n) return { manual: 'property-key' };
    if (ts.isCaseClause(p0) || ts.isElementAccessExpression(p0)) return { manual: 'used-in-logic' };
    let cur = n;
    let p = n.parent;
    while (p) {
      if (ts.isParenthesizedExpression(p) || ts.isAsExpression(p) || ts.isNonNullExpression(p)) { cur = p; p = p.parent; continue; }
      if (ts.isConditionalExpression(p)) {
        if (p.condition === cur) return { manual: 'used-in-logic' };
        cur = p; p = p.parent; continue;
      }
      if (ts.isBinaryExpression(p)) {
        const op = p.operatorToken.kind;
        if (COMPARE_OPS.has(op)) return { manual: 'comparison (kept as logic)' };
        if (op === SK.AmpersandAmpersandToken) { if (p.left === cur) return { manual: 'used-in-logic' }; cur = p; p = p.parent; continue; }
        if (op === SK.BarBarToken || op === SK.QuestionQuestionToken) { cur = p; p = p.parent; continue; }
        if (op === SK.PlusToken) return { manual: 'string-concatenation' };
        return { manual: 'used-in-logic' };
      }
      break;
    }
    if (p && ts.isJsxExpression(p)) {
      const pp = p.parent;
      if (ts.isJsxAttribute(pp)) {
        const name = pp.name.getText(sf);
        const el = tagOf(pp);
        if (name === 'title' && el?.tagName.getText(sf) === 'SettingsSection') return { manual: 'SettingsSection title expression (add displayTitle by hand)' };
        return SAFE_ATTRS.has(name) ? { ctx: 'attr-expr' } : { manual: `attribute "${name}" (not in safe list)` };
      }
      if (ts.isJsxElement(pp) || ts.isJsxFragment(pp)) return { ctx: 'jsx-expr' };
    }
    if (p && ts.isCallExpression(p) && p.arguments.includes(cur) && DISPLAY_CALLS.has(calleeName(p.expression))) {
      return { ctx: 'call-arg' };
    }
    return { manual: 'string outside JSX (constant / data / prompt / logic)' };
  }

  function visit(n) {
    // ---- JSX text children -------------------------------------------------
    if (ts.isJsxElement(n) || ts.isJsxFragment(n)) {
      const tn = ts.isJsxElement(n) ? n.openingElement.tagName.getText(sf) : '';
      if (tn !== 'style' && tn !== 'script') {
        const kids = [...n.children];
        kids.forEach((k, i) => {
          if (k.kind !== SK.JsxText) return;
          const raw = text.slice(k.pos, k.end);
          if (!HAS_CJK.test(raw)) return;
          cjkTotal.n++;
          const prev = kids[i - 1];
          const next = kids[i + 1];
          const startsNL = /^[ \t]*[\r\n]/.test(raw);
          const endsNL = /[\r\n][ \t]*$/.test(raw);
          if ((prev && ts.isJsxExpression(prev) && !startsNL) || (next && ts.isJsxExpression(next) && !endsNL)) {
            addManual(k, 'JSX text mixed with {expression} (translate as one sentence)', raw, k.pos);
            return;
          }
          if (/&[a-zA-Z#0-9]+;/.test(raw)) { addManual(k, 'HTML entity in text', raw, k.pos); return; }
          const collapsed = jsxCollapse(raw);
          const zh = collapsed.trim();
          if (!zh) return;
          const lead = /^ /.test(collapsed) ? "{' '}" : '';
          const trail = / $/.test(collapsed) ? "{' '}" : '';
          cands.push({
            type: 'jsx-text', node: k, start: k.pos, end: k.end, zh, line: lineOf(k.pos + raw.search(/\S/)),
            render: (key) => `${lead}{t('${key}')}${trail}`,
          });
        });
      }
    }

    // ---- JSX attribute with plain string -----------------------------------
    if (ts.isJsxAttribute(n) && n.initializer && ts.isStringLiteral(n.initializer) && HAS_CJK.test(n.initializer.text)) {
      cjkTotal.n++;
      const name = n.name.getText(sf);
      const el = tagOf(n);
      const init = n.initializer;
      const zh = init.text;
      if (name === 'title' && el?.tagName.getText(sf) === 'SettingsSection') {
        const hasDisplay = el.attributes.properties.some((a) => ts.isJsxAttribute(a) && a.name.getText(sf) === 'displayTitle');
        if (hasDisplay) cjkTotal.n--;
        if (!hasDisplay) {
          cands.push({
            type: 'settings-title', node: n, start: n.getEnd(), end: n.getEnd(), zh, line: lineOf(n.getStart(sf)),
            render: (key) => ` displayTitle={t('${key}')}`,
          });
        }
      } else if (SAFE_ATTRS.has(name)) {
        cands.push({
          type: 'attr', node: n, start: init.getStart(sf), end: init.getEnd(), zh, line: lineOf(n.getStart(sf)),
          render: (key) => `{t('${key}')}`,
        });
      } else {
        addManual(n, `attribute "${name}" (not in safe list)`);
      }
      return;
    }

    // ---- string / template literals ----------------------------------------
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateExpression(n)) {
      const has = ts.isTemplateExpression(n)
        ? HAS_CJK.test(n.head.text) || n.templateSpans.some((s) => HAS_CJK.test(s.literal.text))
        : HAS_CJK.test(n.text);
      if (has) {
        const c = classify(n);
        if (c.skip) return;
        cjkTotal.n++;
        if (c.manual) { addManual(n, c.manual); return; }
        const info = templateInfo(n);
        if (!info || (ts.isTemplateExpression(n) && n.templateSpans.some((s) => HAS_CJK.test(s.expression.getText(sf))))) {
          addManual(n, 'template with complex expressions'); return;
        }
        cands.push({
          type: c.ctx, node: n, start: n.getStart(sf), end: n.getEnd(), zh: info.zh, line: lineOf(n.getStart(sf)),
          render: (key) => callText(key, info.args),
        });
        return;
      }
    }

    ts.forEachChild(n, visit);
  }
  visit(sf);

  // ---- resolve each candidate against its enclosing component --------------
  const compState = new Map();
  const resolveComp = (comp) => {
    if (compState.has(comp)) return compState.get(comp);
    const st = { ok: false, reason: '', edits: [], insertedHook: false };
    compState.set(comp, st);
    if (!containsJsx(comp)) { st.reason = 'enclosing function is not a React component (no JSX)'; return st; }
    const body = comp.body;
    if (!body) { st.reason = 'no body'; return st; }
    const hookLine = 'const { t } = useLanguage();';

    let existing = null;
    if (ts.isBlock(body)) {
      for (const stmt of body.statements) {
        if (!ts.isVariableStatement(stmt)) continue;
        for (const d of stmt.declarationList.declarations) {
          if (d.initializer && ts.isCallExpression(d.initializer) && calleeName(d.initializer.expression) === 'useLanguage') existing = d;
        }
      }
    }
    if (existing) {
      if (!ts.isObjectBindingPattern(existing.name)) { st.reason = 'useLanguage() result is not destructured'; return st; }
      const els = existing.name.elements;
      const tEl = els.find((e) => (e.propertyName ? e.propertyName.getText(sf) : e.name.getText(sf)) === 't');
      if (tEl) {
        if (tEl.propertyName) { st.reason = 't is renamed in useLanguage() destructuring'; return st; }
      } else {
        const last = els[els.length - 1];
        st.edits.push({ start: last ? last.getEnd() : existing.name.getStart(sf) + 1, end: last ? last.getEnd() : existing.name.getStart(sf) + 1, text: last ? ', t' : ' t ' });
      }
      st.ok = true;
      return st;
    }
    // need a fresh hook: make sure `t` is free at component level
    const topNames = new Set([...scopeNames(comp), ...(ts.isBlock(body) ? scopeNames(body) : [])]);
    if (topNames.has('t')) { st.reason = 'identifier `t` already used in this component'; return st; }
    if (ts.isBlock(body)) {
      const pos = body.getStart(sf) + 1;
      st.edits.push({ start: pos, end: pos, text: `\n  ${hookLine}` });
    } else if (ts.isParenthesizedExpression(body) || ts.isJsxElement(body) || ts.isJsxSelfClosingElement(body) || ts.isJsxFragment(body)) {
      st.edits.push({ start: body.getStart(sf), end: body.getStart(sf), text: `{\n  ${hookLine}\n  return ` });
      st.edits.push({ start: body.getEnd(), end: body.getEnd(), text: ';\n}' });
    } else { st.reason = 'expression-bodied component with non-JSX body'; return st; }
    st.insertedHook = true;
    st.ok = true;
    return st;
  };

  const edits = [];
  const replaced = [];
  const addedComps = new Set();
  let needsImport = false;
  for (const c of cands) {
    const comp = compOf(c.node);
    if (!comp) { addManual(c.node, 'not inside a React component (module-level)', c.zh, c.start); continue; }
    const st = resolveComp(comp);
    if (!st.ok) { addManual(c.node, st.reason, c.zh, c.start); continue; }
    if (shadowsT(c.node, comp)) { addManual(c.node, 'a local variable named `t` shadows the translator here', c.zh, c.start); continue; }
    const key = keyFor(c.zh, dict);
    edits.push({ start: c.start, end: c.end, text: c.render(key) });
    replaced.push({ file: relPath, line: c.line, key, zh: c.zh, type: c.type });
    if (!addedComps.has(comp)) {
      addedComps.add(comp);
      edits.push(...st.edits);
      if (st.insertedHook) needsImport = true;
    }
  }

  if (needsImport && !/import[^;]*\buseLanguage\b[^;]*from/.test(text)) {
    let spec = path.relative(path.dirname(file), DICT_FILE.replace(/\.tsx$/, '')).split(path.sep).join('/');
    if (!spec.startsWith('.')) spec = './' + spec;
    const imports = sf.statements.filter(ts.isImportDeclaration);
    const line = `import { useLanguage } from '${spec}';`;
    if (imports.length) {
      const pos = imports[imports.length - 1].getEnd();
      edits.push({ start: pos, end: pos, text: '\n' + line });
    } else {
      edits.push({ start: 0, end: 0, text: line + '\n' });
    }
  }

  return { file: relPath, text, edits, replaced, manual, cjkTotal: cjkTotal.n };
}
