/* desmos.js — the Desmos-first way to do every math question, shown at the top of its explanation.
   GEN has one entry per generated question type (js/core.js), HAND one per hand-written question id (data/bank.json).
   Each returns { k, s, c, tip }:
     k  'go'   Desmos solves it            'calc' you set it up, Desmos does the arithmetic
        'head' quicker without Desmos      'no'   Desmos can't help with this one
     s  the steps. A step is text, or { x: text, t: [lines to type], tb: [[x, y], …] a table to fill in }
     c  how the lines can be checked against the answer key (the tests read this; students never see it)
   Lines are written the plain way ("y=(2/3)x-4", "sqrt(x+9)", "x_1", "~") and turned into the math a student sees in Desmos.
   Every trick here was tried in the College Board version of Desmos (December 2026). Before adding a new kind of trick, try it there first. */
(function(){
'use strict';
const S = window.SAT;

/* ================= lines: plain text → a tree → what Desmos shows, or a number ================= */
const FNS = ['sqrt', 'abs', 'arcsin', 'arccos', 'arctan', 'sin', 'cos', 'tan', 'mean', 'median', 'mod'];
function lex(s){
  const out = []; let i = 0; s = String(s).replace(/\u2212/g, '-');
  while (i < s.length){
    const r = s.slice(i); let m;
    if ((m = /^\s+/.exec(r))){ i += m[0].length; continue; }
    if ((m = /^(\d+(\.\d+)?|\.\d+)/.exec(r))){ out.push({ n: m[0] }); i += m[0].length; continue; }
    if ((m = /^\.\.\./.exec(r))){ out.push({ o: '...' }); i += 3; continue; }
    if ((m = /^(<=|>=)/.exec(r))){ out.push({ o: m[0] }); i += 2; continue; }
    if ((m = new RegExp('^(' + FNS.join('|') + ')(?=\\()').exec(r))){ out.push({ f: m[0] }); i += m[0].length; continue; }
    if ((m = /^pi/.exec(r))){ out.push({ v: 'pi' }); i += 2; continue; }
    if ((m = /^[a-zA-Z](_[a-zA-Z0-9])?/.exec(r))){ out.push({ v: m[0] }); i += m[0].length; continue; }
    out.push({ o: r[0] }); i++;
  }
  return out;
}
function parse(src, calls){
  const T = lex(src); let i = 0;
  const is = o => T[i] && T[i].o === o, eat = o => { if (!is(o)) throw Error('expected ' + o + ' in ' + src); i++; };
  function line(){ const a = [expr()], ops = []; while (T[i] && ['=', '~', '<', '>', '<=', '>='].includes(T[i].o)){ ops.push(T[i++].o); a.push(expr()); } let r = ops.length ? { k: 'rel', a, ops } : a[0]; if (is('{')){ i++; const c = line(); eat('}'); r = { k: 'cond', a: r, c }; } return r; }
  function expr(){ let a = term(); while (is('+') || is('-')){ const o = T[i++].o; a = { k: o, a, b: term() }; } return a; }
  function term(){ let a = unary(); for (;;){ if (is('*')){ i++; a = { k: '*', a, b: unary() }; } else if (T[i] && !is(')') && (T[i].n != null || T[i].v || T[i].f || is('('))) a = { k: '*', imp: 1, a, b: div() }; else break; } return a; }
  function unary(){ if (is('-')){ i++; return { k: 'neg', a: unary() }; } return div(); }
  function div(){ let a = pow(); while (is('/')){ i++; a = { k: '/', a, b: is('-') ? unary() : pow() }; } return a; }
  function pow(){ const a = atom(); if (is('^')){ i++; const b = is('-') ? unary() : atom(); return { k: '^', a, b }; } return a; }
  function atom(){
    const t = T[i++]; if (!t) throw Error('unexpected end in ' + src);
    if (t.n != null) return { k: 'n', v: t.n };
    if (t.f){ eat('('); const a = [expr()]; while (is(',')){ i++; a.push(expr()); } eat(')'); return { k: 'fn', f: t.f, a }; }
    if (t.v){ if (is('(') && /^[fghpqN]$/.test(t.v) && (!calls || calls.has(t.v))){ i++; const a = expr(); eat(')'); return { k: 'call', f: t.v, a }; } return { k: 'v', v: t.v }; }
    if (t.o === '('){ const a = expr(); if (is(',')){ i++; const b = expr(); eat(')'); return { k: 'pt', a, b }; } eat(')'); return { k: 'par', a }; }
    if (t.o === '['){ const a = [expr()]; if (is('...')){ i++; const b = expr(); eat(']'); return { k: 'rng', a: a[0], b }; } while (is(',')){ i++; a.push(expr()); } eat(']'); return { k: 'list', a }; }
    throw Error('unexpected ' + JSON.stringify(t) + ' in ' + src);
  }
  const r = line(); if (i < T.length) throw Error('left over ' + JSON.stringify(T.slice(i)) + ' in ' + src); return r;
}
/* the tree as LaTeX: the same text pastes into Desmos and draws on this page */
const RELT = { '=': '=', '~': '\\sim ', '<': '<', '>': '>', '<=': '\\le ', '>=': '\\ge ' };
function latex(t){
  const L = latex, inner = x => x.k === 'par' ? L(x.a) : L(x);
  switch (t.k){
    case 'n': return t.v;
    case 'v': return t.v === 'pi' ? '\\pi ' : t.v.length > 1 ? t.v[0] + '_{' + t.v.slice(2) + '}' : t.v;
    case 'rel': return t.a.map((x, i) => (i ? RELT[t.ops[i - 1]] : '') + L(x)).join('');
    case 'cond': return L(t.a) + '\\left\\{' + L(t.c) + '\\right\\}';
    case '+': return L(t.a) + '+' + L(t.b);
    case '-': return L(t.a) + '-' + L(t.b);
    case 'neg': return '-' + L(t.a);
    case '*': { const a = L(t.a), b = L(t.b); return a + (!t.imp || (/^[\d.]/.test(b) && /[\d.}]$/.test(a) && !/\)$/.test(a)) ? '\\cdot ' : '') + b; }
    case '/': return '\\frac{' + inner(t.a) + '}{' + inner(t.b) + '}';
    case '^': return L(t.a) + '^{' + inner(t.b) + '}';
    case 'par': return t.a.k === '/' && !t.keep ? L(t.a) : '\\left(' + L(t.a) + '\\right)';
    case 'fn': if (t.f === 'sqrt') return '\\sqrt{' + L(t.a[0]) + '}'; if (t.f === 'abs') return '\\left|' + L(t.a[0]) + '\\right|'; return (/^(arc)?(sin|cos|tan)$/.test(t.f) ? '\\' + t.f : '\\operatorname{' + t.f + '}') + '\\left(' + t.a.map(L).join(',') + '\\right)';
    case 'call': return t.f + '\\left(' + L(t.a) + '\\right)';
    case 'pt': return '\\left(' + L(t.a) + ',' + L(t.b) + '\\right)';
    case 'list': return '\\left[' + t.a.map(L).join(',') + '\\right]';
    case 'rng': return '\\left[' + L(t.a) + ',...,' + L(t.b) + '\\right]';
  }
  throw Error('no latex for ' + t.k);
}
/* a fraction in brackets needs them only when something happens to the whole fraction */
function keepPar(t){ if (!t || typeof t !== 'object') return t; if (t.k === '^' && t.a.k === 'par') t.a.keep = 1; for (const x of [t.a, t.b, t.c]) Array.isArray(x) ? x.forEach(keepPar) : keepPar(x); return t; }
const tree = (s, calls) => keepPar(parse(s, calls));
const toLatex = (s, calls) => latex(tree(s, calls));
const forSite = s => s.replace(/\\operatorname\{(\w+)\}/g, '\\text{$1}').replace(/\\sim /g, '\\;\\text{~}\\;');
const deg = Math.PI / 180;
function val(t, env = {}){
  const V = x => val(x, env);
  switch (t.k){
    case 'n': return +t.v; case 'v': if (t.v === 'pi') return Math.PI; if (!(t.v in env)) throw Error('no value for ' + t.v); return env[t.v];
    case '+': return V(t.a) + V(t.b); case '-': return V(t.a) - V(t.b); case '*': return V(t.a) * V(t.b); case '/': return V(t.a) / V(t.b); case '^': return Math.pow(V(t.a), V(t.b)); case 'neg': return -V(t.a); case 'par': return V(t.a);
    case 'call': { const f = env['@' + t.f]; if (!f) throw Error('no function ' + t.f); return val(f, Object.assign({}, env, { x: V(t.a) })); }
    case 'fn': { const a = t.a.map(V), u = env['@rad'] ? 1 : deg, s = a.slice().sort((x, y) => x - y), n = s.length; return { sqrt: () => Math.sqrt(a[0]), abs: () => Math.abs(a[0]), sin: () => Math.sin(a[0] * u), cos: () => Math.cos(a[0] * u), tan: () => Math.tan(a[0] * u), arcsin: () => Math.asin(a[0]) / u, arccos: () => Math.acos(a[0]) / u, arctan: () => Math.atan(a[0]) / u, mean: () => a.reduce((x, y) => x + y, 0) / n, median: () => n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2, mod: () => ((a[0] % a[1]) + a[1]) % a[1] }[t.f](); }
  }
  throw Error('no value for a ' + t.k);
}

/* ================= reading a question ================= */
/* the site's $…$ math as plain text */
function fromTex(s){
  s = String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\\left|\\right/g, '').replace(/\{,\}/g, '').replace(/(\d),(?=\d{3})/g, '$1').replace(/\\(cdot|times)\s*/g, '*').replace(/\\div\s*/g, '/').replace(/\\(le|leq)(?![a-z])\s*/g, '<=').replace(/\\(ge|geq)(?![a-z])\s*/g, '>=').replace(/\\lt\s*/g, '<').replace(/\\gt\s*/g, '>').replace(/\\pi\s*/g, ' pi ').replace(/\^\{?\\circ\}?|°/g, '').replace(/\\(sin|cos|tan)\s*/g, '$1').replace(/\\%/g, '').replace(/\\[;,: ]/g, '');
  const grab = i => { if (s[i] !== '{') return [s[i], i + 1]; let d = 0, j = i; do { if (s[j] === '{') d++; else if (s[j] === '}') d--; j++; } while (d && j < s.length); return [s.slice(i + 1, j - 1), j]; };
  for (let k; (k = s.lastIndexOf('\\frac')) >= 0;){ const [a, i] = grab(k + 5), [b, j] = grab(i), w = x => /^(\d+(\.\d+)?|[a-z])$/i.test(x) ? x : '(' + x + ')'; s = s.slice(0, k) + '(' + w(a) + '/' + w(b) + ')' + s.slice(j); }
  for (let k; (k = s.lastIndexOf('\\sqrt')) >= 0;){ const [a, i] = grab(k + 5); s = s.slice(0, k) + 'sqrt(' + a + ')' + s.slice(i); }
  s = s.replace(/\^\{([^{}]*)\}/g, (m, a) => /^[\w.]$/.test(a) || /^\d+$/.test(a) ? '^' + a : '^(' + a + ')');
  let bar = 0; s = s.replace(/\|/g, () => bar++ % 2 ? ')' : 'abs(');
  return s.replace(/\s+/g, '').replace(/^\((.*)\)$/, (m, a) => { let d = 0; for (const c of a){ if (c === '(') d++; if (c === ')' && --d < 0) return m; } return /,/.test(a) ? m : a; });
}
const maths = s => [...String(s).matchAll(/\$([^$]+)\$/g)].map(m => fromTex(m[1]));
const keyText = q => q.c ? q.c['ABCD'.indexOf(q.a)] : String((Array.isArray(q.a) ? q.a : [q.a])[0]);
const numOf = s => { try { return val(tree(fromTex(String(s).replace(/\$/g, '')).replace(/%$/, ''))); } catch(e){ return NaN; } };
const near = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));

/* ================= saying it ================= */
const num = x => { const r = +(+x).toFixed(4); return String(Object.is(r, -0) ? 0 : r).replace('-', '−'); };
const raw = x => String(+(+x).toFixed(6));
const at = (x, y) => `(${num(x)}, ${num(y)})`;
const par = x => x < 0 ? '(' + raw(x) + ')' : raw(x);
/* a decimal that's really a fraction or a root: say what to do with it */
const cut = (x, q) => { const k = keyText(q).replace(/\$/g, ''); if (near(x, Math.round(x * 1000) / 1000)) return ''; if (q.c) return /sqrt|frac|pi/.test(k) ? ' Type the choices too: one gives the same decimal.' : ''; return /\//.test(k) ? ` Type the decimal, or the fraction ${k}.` : ''; };
const step = (x, ...t) => ({ x, t });
const table = (x, tb, ...t) => ({ x, tb, t });
const go = (s, c, tip) => ({ k: 'go', s, c, tip });
const calc = (s, c, tip) => ({ k: 'calc', s, c, tip });
const head = (s, c, tip) => ({ k: 'head', s, c, tip });
const no = (s, tip) => ({ k: 'no', s: [].concat(s), tip });
const DEG = 'Degrees first: tap the wrench, then <b>Degrees</b>.';

/* ================= the tricks ================= */
/* 1. type the equation as it is. xs = every solution; then = what to do with it */
function solve(eq, xs, then, o = {}){
  xs = [].concat(xs); const far = Math.max(...xs.map(Math.abs)) > 9.6, one = xs.length === 1, v = o.v || 'x';
  if (o.v) eq = eq.replace(new RegExp(o.v, 'g'), 'x');
  if (far && one && !o.graph){
    const e2 = eq.replace(/x/g, 'x_1').replace('=', '~');
    return go([step(`${o.pre || ''}The answer is past the edge of the screen, so let Desmos solve it: write x₁ instead of ${v}, and ~ instead of =.`, e2), `Under the line it says <b>x₁ = ${num(xs[0])}</b>.${then ? ' ' + then : ''}`], [{ t: 0, e: { x_1: xs[0] } }], o.tip);
  }
  return go([step(`${o.pre || 'Type the equation exactly as it\'s written.'}${o.v ? ` (Use x for ${v}.)` : ''}`, eq),
    one ? `A vertical line shows up. Click it, then click the gray dot on the x-axis: <b>${at(xs[0], 0)}</b>. So ${v} = ${num(xs[0])}.${then ? ' ' + then : ''}`
      : `${xs.length === 2 ? 'Two' : xs.length} vertical lines show up${far ? ' (zoom out with − to see them all)' : ''}. Click each one, then its gray dot on the x-axis: ${xs.map(x => `<b>${num(x)}</b>`).join(' and ')}.${then ? ' ' + then : ''}`], [{ s: 0, x: xs }], o.tip);
}
/* 2. graph two lines or curves and click where they meet */
function cross(l, p, then, o = {}){
  const far = Math.abs(p[0]) > 9.6 || Math.abs(p[1]) > 6;
  return go([step(o.pre || 'Type both equations, one on each line.', ...l), `Click where they cross${far ? ' (zoom out with − until you see it)' : ''}: <b>${at(p[0], p[1])}</b>.${then ? ' ' + then : ''}`], [{ s: 0, x: [p[0]], y: [p[1]] }, { s: 1, x: [p[0]], y: [p[1]] }], o.tip);
}
/* 3. let Desmos be f(x) */
const evalf = (defs, ask, v, then) => go([step(`Type the ${defs.length > 1 ? 'functions' : 'function'}, then ask for exactly what the question asks.`, ...defs, ask), `Desmos answers <b>${num(v)}</b>.${then ? ' ' + then : ''}`], [{ v: defs.length, e: v }]);
/* 4. equivalent expressions: same graph = same expression */
function match(q, orig, o = {}){
  const right = fromTex(keyText(q).replace(/\$/g, '')), y = s => 'y=' + s;
  return go([step('Graph the original.', y(orig)), step(`Now type the choices under it, one at a time. The right one lands exactly on top of the first graph${o.dom ? ` (${o.dom})` : ''}:`, y(right)), 'Any gap between the two graphs means that choice is wrong. No algebra needed.'], [{ m: [y(orig), y(right)], dom: o.pos }], o.tip);
}
/* 5. a table, then the regression button */
const REGBTN = 'tap the small dots button at the left edge of the table';
function regress(pts, kind, says, then, c, pre){
  return go([table(pre || 'Type <b>table</b> and fill in the points.', pts), `Now ${REGBTN}${kind === 'linear' ? '' : ` and pick <b>${kind[0].toUpperCase() + kind.slice(1)} Regression</b>`}. It says <b>${says}</b>.${then ? ' ' + then : ''}`], c);
}
/* 6. arithmetic you'd rather not do by hand */
const does = (x, line, v, then) => calc([step(x, line), `Desmos gives <b>${num(v)}</b>.${then ? ' ' + then : ''}`], [{ v: 0, e: v }]);
/* 7. solve for the constant with ~ */
const tilde = (x, lines, k, v, then) => go([step(x, ...lines), `Under the last line it says <b>${k} = ${num(v)}</b>.${then ? ' ' + then : ''}`], [{ t: lines.length - 1, e: { [k === 'x₁' ? 'x_1' : k]: v } }]);
/* 8. "for what k…": get k alone and graph it */
const isolate = (x, line, kind, p, then, tip) => go([step(x, line), `Click the ${kind === 'max' ? 'highest' : 'lowest'} point${Math.abs(p[1]) > 6 || Math.abs(p[0]) > 9.6 ? ' (zoom out if you can\'t see it)' : ''}: <b>${at(p[0], p[1])}</b>. ${then}`], [{ ext: 0, at: p, kind }], tip);
const linS = (m, b) => `${m === 1 ? '' : m === -1 ? '−' : num(m)}x${b ? (b < 0 ? ' − ' : ' + ') + num(Math.abs(b)) : ''}`;
const CIRC = 'the top and bottom gray dots';

/* ---- one entry per generated question type: (p = its numbers, q = the question, E = the math in it, v = the key as a number) ---- */
const GEN = {
  expgrow: (p, q, E) => { const m = p.b ** (p.m / p.k), d = 100 * (m - 1); return go([step(`Type the function, then compare ${p.m} with 0.`, E[0], `100(f(${p.m})/f(0)-1)`), `Desmos gives <b>${num(d)}</b>. That's the percent change: ${d < 0 ? `a decrease of ${num(-d)}%` : `an increase of ${num(d)}%`}.`], [{ v: 1, e: d }], '100(new ÷ old − 1) is the percent change, for any two values.'); },
  vietak: (p, q, E, v) => { const h = (p.Bc + p.Bd) / (2 * p.A), eq = E[0].split('=')[0]; return go([step('Pick easy numbers for a and b, then graph the left side.', 'a=1', 'b=1', 'y=' + eq), `The two solutions sit the same distance from the lowest point, so their sum is twice its x-value. Click the lowest point: x = <b>${num(h)}</b>, so the sum is ${num(2 * h)}.`, step('Divide by the bracket in the question.', `${raw(2 * h)}/(${p.p}a+${p.q}b)`), `Desmos gives <b>${num(v)}</b>. That's k.`], [{ ext: 2, atx: h, env: { a: 1, b: 1 } }, { v: 3, e: v, env: { a: 1, b: 1 } }], 'Know that the sum of the solutions is −b/a? Then this one is quicker by hand.'); },
  tangent: (p, q) => isolate('Get m alone (subtract, then divide by x) and graph it. Each height is a value of m.', `y=(${p.a === 1 ? '' : p.a}x^2${p.c < 0 ? '-' + -p.c : '+' + p.c}${-p.q < 0 ? '-' + p.q : '+' + -p.q})/x`, 'min', [Math.sqrt((p.c - p.q) / p.a), p.m], `Below it the line never touches, above it the line crosses twice, so exactly one point means m = ${num(p.m)}. (The right half of the graph, because m is positive.)`),
  nosolk: p => { const M = p.B * p.B / (4 * p.C); return isolate('Get k alone (divide by x, then move the rest over) and graph it. Each height is a value of k.', `y=(${p.B}/x)-(${p.C}/x^2)`, 'max', [2 * p.C / p.B, M], `Any k above ${num(M)} is never reached, so it has no solution. The least integer above ${num(M)} is <b>${p.ans}</b>.`); },
  remainder: (p, q, E) => tilde(`The remainder is just p(${num(p.rr)}). Type the polynomial, then tell Desmos what p(${num(p.rr)}) has to be. The ~ makes it find k.`, [E[0], `p(${p.rr})~${p.R}`], 'k', p.k),
  extraneous: (p, q, E) => { const [a, b] = E[0].split('='); return cross(['y=' + a, 'y=' + b], [p.rt, p.rt - p.c], `So x = ${num(p.rt)}. Fake (extraneous) solutions don't show up: the graphs only cross at real ones.`, { pre: 'Graph each side as its own line.' }); },
  vertexshift: (p, q, E) => { const G = E.find(e => /^g\(x\)=/.test(e)), f = val(tree(E[0].split('=')[1]), { x: -p.B / (2 * p.a) }), hx = -p.B / (2 * p.a) - (/f\(x\+/.test(G) ? 1 : -1) * +/f\(x[+-](\d+)/.exec(G)[1], hy = f + +/\)([+-]\d+)$/.exec(G)[1]; return go([step('Type both functions exactly as given.', E[0], G), `Click the ${p.a > 0 ? 'lowest' : 'highest'} point of g: <b>${at(hx, hy)}</b>. They ask for the ${p.ask}-coordinate: ${num(p.ask === 'x' ? hx : hy)}.`], [{ ext: 1, at: [hx, hy], f: 'g' }]); },
  expsystem: (p, q) => { const A = { ab: ['ab', p.a * p.b], 'a/b': ['a ÷ b', p.a / p.b], 'a+b': ['a + b', p.a + p.b] }[p.ask]; return go(['Same base on both sides, so just compare the exponents. (4 is 2², so 4ᵇ counts as 2b. 27 is 3³, so dividing by 27ᵇ is −3b.)', step('Graph the two exponent equations, with x for a and y for b.', `x+2y=${p.N}`, `x-3y=${p.M}`), `Click where they cross: <b>${at(p.a, p.b)}</b>. So ${A[0]} = ${num(A[1])}.`], [{ s: 0, x: [p.a], y: [p.b] }, { s: 1, x: [p.a], y: [p.b] }]); },
  polycoef: (p, q, E) => { const e = E[0].replace(/x/g, 'x_1').replace('=', '~'), v = p.ask === 'ab' ? p.a * p.b : p.a + p.b; return go([step('"True for all x" means Desmos can find a and b from a list of x-values. Type a list, then the equation with x₁ for x and ~ for =.', 'x_1=[1...10]', e), `Under the line it says <b>a = ${num(p.a)}</b> and <b>b = ${num(p.b)}</b>, so ${p.ask === 'ab' ? 'ab' : 'a + b'} = ${num(v)}.`], [{ t: 1, e: { a: p.a, b: p.b }, list: 1 }]); },
  factorcheck: (p, q, E) => factorCheck(E[0], E.slice(1)),
  absval: (p, q, E) => { const w = (p.rhs + p.d) / p.k, xs = [(p.c - w) / p.b, (p.c + w) / p.b].sort((a, b) => a - b), r = { sum: xs[0] + xs[1], product: xs[0] * xs[1], positive: Math.max(...xs) }[p.ask]; const m = solve(E[0], xs, p.ask === 'positive' ? `The positive one is ${num(r)}.${cut(r, q)}` : `${p.ask === 'sum' ? 'Add' : 'Multiply'} them: ${num(r)}.${cut(r, q)}`); m.tip = 'Type abs for the absolute value bars.'; return m; },
  infratio: (p, q, E, v) => { const c = /\((\d+)\/(\d+)\)x\+\((\d+)\/(\d+)\)y/.exec(E[0]); return does('No solution or infinitely many solutions both mean the lines have the same slope, so g/k has to equal the ratio in the first equation.', `(${c[1]}/${c[2]})/(${c[3]}/${c[4]})`, v, 'Tap the fraction button beside it for the exact fraction.'); },
  nosolparam: p => tilde('No solution means parallel lines: the x-numbers and the y-numbers are in the same ratio.', [`${p.d}/${p.a}~k/${p.b}`], 'k', p.k, 'Or graph both lines with a slider for k and slide until they\'re parallel.'),
  ineqbound: (p, q, E) => { const s = E[0].split(/<=|</), f = x => val(tree(s[0]), { x }) - val(tree(s[1]), { x }), b = -f(0) / (f(1) - f(0)); return go([step('Find the edge first. Write x₁ for x and ~ for the inequality sign.', `${s[0]}~${s[1]}`.replace(/x/g, 'x_1')), `It says <b>x₁ = ${num(b)}</b>. Everything below that works${near(b, Math.round(b)) ? (p.strict ? `, but not ${num(b)} itself, because the sign is <` : ', including the edge, because the sign is ≤') : ''}. So the greatest integer is <b>${p.ans}</b>.`], [{ t: 0, e: { x_1: b } }]); },
  catchup: p => { const h = p.hMin; return tilde(`Both have gone the same distance when they meet. Let x be the minutes after the car leaves; the bus has been driving for x + ${h}.`, [`${p.v1}(x_1+${h})~${p.v2}x_1`], 'x₁', p.tMin, 'That\'s already in minutes.'); },
  paramline: (p, q, E) => paramLine(E[0], q),
  recip: (p, q) => { const n = +/\\frac\{(\d+)\}/.exec(q.q)[1]; return pickNumbers(q, 'Make up easy numbers for q and s, then work out p.', ['q=2', 's=3', `${n}/((${n}/q)+(${n}/s))`], { q: 2, s: 3 }, 1.2); },
  pctchain: (p, q) => { const u = 1 + p.up / 100, d = 1 - p.down / 100; if (p.ask === 'orig') return does('Undo both changes: divide the final price by each multiplier.', `${raw(p.fin)}/(${raw(u)}*${raw(d)})`, p.orig, `Up ${p.up}% is ×${raw(u)}, down ${p.down}% is ×${raw(d)}.`); const n = 100 * (u * d - 1); return calc([step(`Up ${p.up}% is ×${raw(u)}, down ${p.down}% is ×${raw(d)}. Multiply them and turn it into a percent change.`, `100(${raw(u)}*${raw(d)}-1)`), `Desmos gives <b>${num(n)}</b>: ${num(Math.abs(n))}% ${n < 0 ? 'less' : 'greater'} than the start.`], [{ v: 0, e: n }]); },
  units2: (p, q, E, v) => does('Per second <b>squared</b> means you multiply by 60 twice. Then change the length unit.', `${raw(p.a)}*60^2/${p.kind === 'cm' ? 100 : 3}`, v),
  meanchange: p => tilde('Write exactly what the question says: (old total + new scores) ÷ new count = new mean.', [`(${p.n}*${p.m1}+${p.add === 1 ? '' : p.add}x_1)/${p.n + p.add}~${p.m2}`], 'x₁', p.x),
  condprob: () => TABLEQ(),
  weighted: (p, q, E, v) => does('Add up all the points, then divide by all the students.', `(${p.n1}*${p.m1}+${p.n2}*${p.m2})/${p.n1 + p.n2}`, v, 'It has to land between the two means, closer to the bigger group.'),
  circlecs: (p, q, E) => circleEq(E[0], p.h, p.k, p.rad, p.ask === 'radius' ? `That's the radius: ${p.rad}.` : `Area = πr², so k = ${p.rad}² = ${p.rad * p.rad}.`),
  trigcomp: (p, q, E, v) => { const f = p.ask.slice(0, 3); return calc([DEG, step('Get angle A, then angle B is what\'s left of 90.', `A=arcsin(${p.x}/${p.h})`, 'B=90-A', `${f}(B)`), `Desmos gives <b>${num(v)}</b>.${cut(v, q)}`], [{ v: 2, e: v }], p.ask === 'cosB' ? 'Faster: when A + B = 90, sin A and cos B are always equal. No work at all.' : 'Works for any "sin A is this, find something of B" question.'); },
  arcrad: (p, q, E, v) => p.ask === 'arc' ? does('Arc length is radius × angle (in radians). Leave π out, because they only want k.', `${p.rad}*(${p.an}/${p.ad})`, v) : does('Sector area is ½ × radius² × angle (in radians). Leave π out, because they only want k.', `(1/2)*${p.rad}^2*(${p.an}/${p.ad})`, v),
  simarea: (p, q, E, v) => does('Areas scale by the side ratio <b>squared</b>. Triangle UVW is the bigger one, so divide.', `${p.A1}/(${p.p}/${p.q})^2`, v),
  polygon: (p, q, E, v) => calc([step(`Interior + exterior = 180, and the interior is ${p.k} exteriors, so ${p.k + 1} exteriors make 180.`, `a=180/${p.k + 1}`, 'n=360/a', ...(p.ask === 'sum' ? ['180(n-2)'] : [])), `The exterior angle is ${num(180 / (p.k + 1))}°, so there are <b>${p.n}</b> sides${p.ask === 'sum' ? `, and the angles add up to <b>${num(p.sum)}</b>` : ''}.`], [{ v: p.ask === 'sum' ? 2 : 1, e: v }]),
  conescale: (p) => { const a = 1 + p.rp / 100, h = 1 + p.hp / 100, n = 100 * (a * a * h - 1); return calc([step('Volume uses the radius twice and the height once, so multiply the changes that way.', `100(${raw(a)}^2*${raw(h)}-1)`), `Desmos gives <b>${num(n)}</b>, so the volume ${n < 0 ? 'decreases' : 'increases'} by ${num(Math.abs(n))}%.`], [{ v: 0, e: n }]); },
  radparam: (p, q, E, v) => p.kind === 'maxtwo' ? go([step('Get k alone: square both sides, then add x. Graph it, only where the right side isn\'t negative.', `y=(${p.c}-x)^2+x{x<=${p.c}}`), `Each height is a value of k. A flat line crosses this curve twice from its lowest point up to where it stops, at x = ${p.c}, height <b>${p.c}</b>. Higher than that it crosses once. So the greatest k is ${p.c}.`], [{ end: 0, x: p.c, e: p.c }], 'Zoom out to see the end of the curve.')
    : isolate('Get k alone: square both sides, then add x. Graph it, only where the right side isn\'t negative.', `y=(${p.c}-x)^2+x{x<=${p.c}}`, 'min', [p.c - .5, p.c - .25], `Each height is a value of k. At the very bottom there's exactly one solution, so the least k is ${num(p.c - .25)}${p.kind === 'min4k' ? `, and 4k = <b>${num(v)}</b>` : `. Type it as a decimal or a fraction`}.`, 'Don\'t hunt for k with a slider: it stops near the answer, not on it. Clicking the lowest point is exact.'),
  mixture: (p, q, E, v) => { const w = { mass2: `They ask for the second piece itself: ${num(p.y)}.`, sub2: `They ask for what's <i>inside</i> the second piece: ${num(p.b / 100)} × ${num(p.y)} = <b>${num(p.sy)}</b>.`, sub1: `They ask for what's <i>inside</i> the first piece: ${num(p.a / 100)} × ${num(p.x)} = <b>${num(p.sx)}</b>.` }[p.ask]; return cross([`x+y=${p.T}`, `${raw(p.a / 100)}x+${raw(p.b / 100)}y=${raw(p.p / 100)}*${p.T}`], [p.x, p.y], w, { pre: 'Two facts, two lines: the total mass, and the amount of the substance. x is the first piece, y the second.' }); },
  incircle: (p, q, E, v) => p.kind === 'tangent' ? does('The two tangent pieces from each corner are equal. That makes AD = (the two sides at A, minus the side across from A) ÷ 2.', `(${p.c}+${p.b}-${p.a})/2`, v) : calc([step('Area = radius × half the perimeter, so divide.', `a=${p.A}/((${p.a}+${p.b}+${p.c})/2)`, ...(p.kind === 'area' ? ['a^2'] : [])), `The radius is <b>${num(p.A / p.s)}</b>${p.kind === 'area' ? `, and radius² is <b>${num(v)}</b>, which is k` : ''}.${cut(v, q)}`], [{ v: p.kind === 'area' ? 1 : 0, e: v }]),
  incircleright: (p, q, E, v) => calc([...(p.kind === 'circ' ? [step('Find the missing leg first.', `sqrt(${p.c}^2-${/one of whose legs has length (\d+)/.exec(q.q)[1]}^2)`)] : []), step('In a right triangle, the inscribed circle\'s radius is (leg + leg − hypotenuse) ÷ 2.', `a=(${p.a}+${p.b}-${p.kind === 'circ' ? p.c : `sqrt(${p.a}^2+${p.b}^2)`})/2`), `The radius is <b>${p.rad}</b>.${p.kind === 'circ' ? ` Circumference is 2πr, so k = ${2 * p.rad}.` : p.kind === 'gap' ? ` Triangle ½ · ${p.a} · ${p.b} = ${p.a * p.b / 2}, circle ${p.rad * p.rad}π, so m + n = ${p.a * p.b / 2} + ${p.rad * p.rad} = <b>${num(v)}</b>.` : ''}`], [{ v: p.kind === 'circ' ? 1 : 0, e: p.rad }]),
  chordright: (p, q, E, v) => calc([`Two radii meeting at a right angle make a 45-45-90 triangle, so AB = radius × √2.`, step('The radius is the distance from C to A.', `sqrt(${p.p}^2+${p.q})*sqrt(2)`), `Desmos gives <b>${num(v)}</b>. Type the choices: only one gives the same decimal.`], [{ v: 0, e: v }]),
  arccirc: (p, q, E, v) => does('The arc or sector is this fraction of the whole circle, so divide by the fraction.', `${p.L}/(${p.th}/360)`, v),
  parsum: (p, q) => { let x = 0; for (let d = 40; d < 90 && !x; d++) if ((d + p.b) % p.a === 0) x = (d + p.b) / p.a; const a = p.a * x - p.b, L = [0, 1, 2, 3, 4].map(n => n * a + (4 - n) * (180 - a)), bad = fromTex(p.bad), bv = val(tree(bad), { x }); return go([step(`Pick a number for x that makes a real angle. x = ${x} gives ${a}°, so the others are ${180 - a}°. Let Desmos list every way to add four of them.`, `a=${p.a}*${x}-${p.b}`, 'n=[0...4]', 'n*a+(4-n)(180-a)'), step(`The only possible sums are ${L.sort((m, n) => m - n).map(num).join(', ')}. Now put x = ${x} into each choice.`, bad.replace(/x/g, `*${x}`)), `This one gives <b>${num(bv)}</b>, which isn't on the list. That's the answer.`], [{ v: 3, e: bv, notin: L }]); },
  cylscale: (p, q) => { const o = p.opts[0]; return does(`Volume uses the radius twice, so you need (radius number)² × (height number) = ${p.N}. Try each choice.`, `${o[0]}^2*${o[1]}`, p.N, 'The others miss it.'); },
  partri: (p, q) => p.ask === 'SLK' ? head([`LK is parallel to RT, so angle SLK matches angle R: <b>${p.R}°</b>. You never need x.`]) : solve(`${p.R}+x+(${p.a}x${p.b < 0 ? '-' + -p.b : '+' + p.b})=180`, p.x, `Angle SKL matches angle T, so it's ${p.a}(${p.x}) ${p.b < 0 ? '− ' + -p.b : '+ ' + p.b} = <b>${p.T}</b>.`, { pre: 'The three angles add up to 180. ' }),
  trigeq: (p, q, E) => { const A = [...q.q.matchAll(/\\(?:sin|cos)\(([^)]*)\)/g)].map(m => m[1].replace(/\s/g, '')); return solve(`(${A[0]})+(${A[1]})=90`, p.x, '', { pre: 'sin of one angle = cos of another means the two angles add up to 90. ' }); },
  inscribedang: (p, q, E, v) => does('The central angle is twice the inscribed angle. Take that fraction of the circumference, and leave π out.', `(2*${p.ins}/360)*2*${p.rad}`, v, cut(v, q)),
  specialtri: (p, q, E, v) => p.kind === 'leg45' ? calc([DEG, step('One leg is the hypotenuse times cos 45. The area is half of leg × leg.', `a=${p.s}sqrt(2)*cos(45)`, '(1/2)*a^2'), `The leg is ${p.s} and the area is <b>${num(v)}</b>.`], [{ v: 1, e: v }])
    : p.kind === 'area30' ? does(`${DEG} Area = ½ · side · side · sin of the angle between them. Divide by √3, because they only want k.`, `(1/2)*${2 * p.s}^2*sin(60)/sqrt(3)`, v)
    : p.kind === 'hyp30' ? does(`${DEG} DF is next to the 60° angle and DE is the hypotenuse, so use cos.`, `${p.s}/cos(60)`, v) : does(`${DEG} KL is across from the 30° angle and JK is next to it, so use tan.`, `${/KL = (\d+)/.exec(q.q)[1]}/tan(30)`, v, 'Type the choices too: one gives the same decimal.'),
  tangentslope: (p, q, E, v) => does('Slope from the center to the point is rise ÷ run. The tangent is perpendicular to it, so flip it and change the sign.', `-1/(${p.dy < 0 ? '(' + p.dy + ')' : p.dy}/${p.dx < 0 ? '(' + p.dx + ')' : p.dx})`, v, cut(v, q)),
  askq: (p, q) => { const T = p.na + p.nb, m = /in total: (.+?) for (\d+) dollars each and (.+?) for (\d+)/.exec(q.q), A = m[1], B = m[3], ca = +m[2], cb = +m[4], tot = +/collected (\d[\d,]*) dollars/.exec(q.q)[1].replace(/,/g, ''), x = (tot - cb * T) / (ca - cb), y = T - x, v = numOf(keyText(q)); return cross([`x+y=${T}`, `${ca}x+${cb}y=${tot}`], [x, y], `That's ${num(x)} ${A} and ${num(y)} ${B}. ` + (near(v, x) || near(v, y) ? 'Reread which one they want.' : near(v, ca * x) || near(v, cb * y) ? `They ask for the <i>dollars</i>: ${near(v, ca * x) ? `${ca} × ${num(x)}` : `${cb} × ${num(y)}`} = <b>${num(v)}</b>.` : `They ask how they compare: <b>${num(v)}</b>.`), { pre: `Two facts, two lines: how many, and how much money. x is ${A}, y is ${B}.` }); },
  vietacross: (p, q, E, v) => { const sq = E.filter(e => /^x\^2.*=0$/.test(e)), n = e => { const m = /^x\^2([+-]\d*)x([+-]\d+)=0$/.exec(e); return [+m[1], +m[2]]; }, [b1, c1] = n(sq[0]), [b2, c2] = n(sq[1]), r = (b, c, s) => `(-${b}${s}sqrt(${b}^2-4*${c < 0 ? '(' + c + ')' : c}))/2`; const cr = p.cross; return go([step('Type all four solutions with the quadratic formula. The − version is the smaller one. (Desmos keeps every decimal, so nothing gets rounded.)', `a=${r(b1, c1, '-')}`, `b=${r(b1, c1, '+')}`, `c=${r(b2, c2, '-')}`, `d=${r(b2, c2, '+')}`), step(`Now a, b are r, s and c, d are t, u. The last number in the new equation is its two solutions multiplied.`, cr ? '(a+d)(b+c)' : '(a+c)(b+d)'), `Desmos gives exactly <b>${num(v)}</b>.`], [{ v: 4, e: v }], 'Don\'t read the solutions off a graph and retype them: rounded decimals give an answer that\'s slightly off.'); },
  outliermodel: (p, q) => head(['Look at where the point sits. Take it away in your head and ask how the curve would relax without it.', p.kind === 'quad' ? 'A point far above the bottom of a U holds the bottom up and flattens it. Without it, the U drops there and gets steeper.' : 'A point pulls its end of the line toward itself. Without it, that end swings back toward the other points.'], null, 'Not sure? Put the points in a table, tap the regression button, note the numbers, delete the point and look again. It takes about a minute, so do it at the end.'),
  inscribedpoly: (p, q, E, v) => ({ eqtri2: () => does('Cut the triangle into three from the center: each is ½ · r · r · sin 120. (Degrees on.) Divide by √3, because they want k.', `3*(1/2)*${p.Rr}^2*sin(120)/sqrt(3)`, v), eqtri: () => does('The side is a third of the perimeter, and the radius is side ÷ √3. Divide by √3 once more, because they want w.', `(${p.P}/3)/sqrt(3)/sqrt(3)`, v), rtsemi: () => does('In a circle, a right triangle\'s hypotenuse is the diameter. Half of it, squared, is k.', `(sqrt(${p.a}^2+${p.b}^2)/2)^2`, v), sq: () => does(`Radius² is ${p.K}. The square's area is half of the diagonal squared, and the diagonal is the diameter.`, `(2sqrt(${p.K}))^2/2`, v), rect: () => p.ask === 'circ' ? does('The rectangle\'s diagonal is the diameter, and circumference is π × diameter.', `sqrt(${p.A}^2+${p.Bv}^2)`, v) : does('The rectangle\'s diagonal is the diameter. Half of it, squared, is k.', `(sqrt(${p.A}^2+${p.Bv}^2)/2)^2`, v), sq2: () => does('The square\'s diagonal is the diameter. Half of it, squared, is k.', `(${p.s}sqrt(2)/2)^2`, v), hex: () => does('Six triangles, each ½ · r · r · sin 60. (Degrees on.) Divide by √3, because they want k.', `6*(1/2)*${p.R}^2*sin(60)/sqrt(3)`, v), circsq: () => does('The square\'s side is diagonal ÷ √2, and that\'s the circle\'s diameter. Half of it, squared, is the number in front of π.', `((${p.d}/sqrt(2))/2)^2`, p.v) }[p.kind]()),
  parallelsum: (p, q, E, v) => { const a = /measure of one of the acute angles is \$\((.*?)\)°\$/.exec(q.q)[1].replace(/\s/g, ''); return evalf([`f(x)=${p.nA === 1 ? '' : p.nA}(${a})+${p.nO}(180-(${a}))`], 'f(0)', v, 'Putting in x = 0 leaves only w. (Each obtuse angle is 180 minus the acute one.)'); },
  parlines2: (p, q) => { const A = p.a1 * p.x0 + p.b1, B = p.a2 * p.x0 + p.b2, w = (a, b) => `(${a}x${b < 0 ? '-' + -b : '+' + b})`, eq = near(A, B); return solve(eq ? `${w(p.a1, p.b1)}=${w(p.a2, p.b2)}`.replace(/^\((.*)\)=\((.*)\)$/, '$1=$2') : `${w(p.a1, p.b1)}+${w(p.a2, p.b2)}=180`, p.x0, p.ask === 'x' ? '' : `Put x back in: that angle is ${num(A)}°${eq ? '' : ` and the other is ${num(B)}°`}, so the answer is <b>${num(p.key ?? numOf(keyText(q)))}</b>.`, { pre: eq ? 'With parallel lines, two angles that look equal are equal. ' : 'With parallel lines, a big angle and a small one add up to 180. ' }); },
  similarsolids: (p, q, E, v) => { if (p.kind === 'pyr') return does('Volumes scale by the length ratio cubed, so take the cube root of the volume ratio.', `${p.h}*${p.k ** 3}^(1/3)`, v); if (p.kind === 'cyl') return calc([step('Get cylinder A\'s height, then the length ratio (the cube root of the volume ratio).', `h=${p.rA ** 2 * p.hA}/${p.rA}^2`, `k=(${p.k ** 3 * p.rA ** 2 * p.hA}/${p.rA ** 2 * p.hA})^(1/3)`), step('Surface area of A, times k². Leave π out.', `(2*${p.rA}^2+2*${p.rA}h)k^2`), `Desmos gives <b>${num(v)}</b>.`], [{ v: 2, e: v }]); const s = /sum of the volumes/.test(q.q), S2 = p.S1 * p.k ** 2; return does('Areas scale by k² and volumes by k³. So k is the square root of the area ratio.', s ? `${p.V1}+${p.V1}*sqrt(${S2}/${p.S1})^3` : `${p.V1}*sqrt(${S2}/${p.S1})^3`, v); },
  pyramidcone: (p, q, E, v) => ({ sqheight: () => does('Half the base edge, the height and the slant height make a right triangle.', `sqrt(${p.l}^2-(${p.b}/2)^2)`, v), sqslant: () => calc([step('Take away the base. What\'s left is four triangles, each ½ · edge · slant.', `a=sqrt(${p.b ** 2})`, `(${p.S}-${p.b ** 2})/4/((1/2)a)`), `The slant height is <b>${num(v)}</b>.`], [{ v: 1, e: v }]), tetra: () => does('Four equilateral triangles, each ½ · edge · edge · sin 60. (Degrees on.) Divide by √3, because they want k.', `4*(1/2)*${p.e}^2*sin(60)/sqrt(3)`, v), cone: () => calc([step('Radius from the base area, height from the volume (⅓ · base · height). π cancels.', `a=sqrt(${p.p ** 2})`, `h=3*${p.p ** 2 * p.q / 3}/${p.p ** 2}`, 'sqrt(a^2+h^2)'), `The slant height is <b>${num(v)}</b>.`], [{ v: 2, e: v }]) }[p.kind]()),
  semicircomp: (p, q, E, v) => calc([step(`P is the midpoint, so the rectangle is ${2 * p.L} wide and the semicircle has radius ${p.L / 2}.`, `a=(1/2)*${raw(p.L / 2)}^2`, `b=${2 * p.L}*${p.H}`, p.ask === 'plus' ? 'a+b' : near(v, p.a - p.rect) ? 'a-b' : 'b-a'), `a = ${num(p.a)}, b = ${num(p.rect)}, and the answer is <b>${num(v)}</b>.`], [{ v: 2, e: v }]),
  cubesphere: p => does('Cube minus sphere.', `${p.E}^3-(4/3)pi*${p.rad}^3`, p.E ** 3 - 4 / 3 * Math.PI * p.rad ** 3, 'Round it to the nearest whole number.'),
  similartri2: (p, q, E, v) => p.kind === 'de' ? does('The big triangle\'s side is AD + DB, the whole side. Set up the ratio with that, not with DB.', `${p.DE}*(${p.AD}+${p.DB})/${p.AD}`, v, cut(v, q)) : p.kind === 'deArea' ? does('Areas scale by the side ratio squared. Whole triangle minus the small one.', `${p.K}*((${p.AD}+${p.DB})/${p.AD})^2-${p.K}`, v, cut(v, q)) : does('The two triangles are similar, and areas scale by the side ratio squared.', `${p.K}*(${p.b}/${p.a})^2`, v, cut(v, q)),
  altitudehyp: (p, q, E, v) => ({ BD: () => does('Area two ways: leg × leg = hypotenuse × BD.', `${p.AB}*${p.BC}/sqrt(${p.AB}^2+${p.BC}^2)`, v), AD: () => does('AD = AB² ÷ hypotenuse.', `${p.AB}^2/sqrt(${p.AB}^2+${p.BC}^2)`, v), ratio: () => does('The two pieces compare like the legs squared.', `(${p.AB}/${p.BC})^2`, v, cut(v, q)) }[p.ask]()),
  gridcircle: (p, q) => { const R = p.R, w = { circ: `Circumference is 2πr, so k = <b>${2 * R}</b>.`, area: `Area is πr², so k = <b>${R * R}</b>.`, eq: `c is the radius squared: <b>${R * R}</b>.` }[p.ask]; return go([table('Type <b>table</b> and fill in the three points from the figure.', p.pts), step('Then make Desmos fit a circle through them.', '(x_1-a)^2+(y_1-b)^2~c^2'), `It gives the center (a, b) and the radius c = <b>${R}</b>. (If c is negative, ignore the sign.) ${w}`], [{ circ: 1, pts: p.pts, e: [p.h, p.k, R] }], 'See a right angle or a point straight across? Then the diameter is quicker by eye.'); },
  trigfig: (p, q, E, v) => p.kind === 'sp30' ? no('Find the missing angle from the figure, then type the sin, cos or tan of it with Degrees on (wrench → Degrees). If the figure shows two sides instead, use the ratio.') : p.kind === 'tanside' ? no('Label the figure: tan is opposite ÷ adjacent, so the sides are a multiple of a triangle you know. Find the multiple from the side you\'re given.') : no('Read the two sides off the figure. If one is missing, type sqrt(…) for the Pythagorean theorem and carry on.'),
  polyangle: (p, q, E, v) => ({ sum: () => { const s = +/angles of a polygon is ([\d,]+)/.exec(q.q)[1].replace(/,/g, ''); return does('Angle sum = 180(n − 2), so work backwards.', `${s}/180+2`, v); }, p: () => does('Each interior angle is 180(n − 2) ÷ n. They only want what\'s multiplied by 180.', `(${p.n}-2)/${p.n}`, v, cut(v, q)), ext: () => does('Exterior angles add up to 360, so that gives n. Then 180(n − 2).', `180(360/${360 / p.n}-2)`, v) }[p.kind]()),
  boxunits: p => does(`Change to meters <b>first</b>, then count the faces: ${p.lid ? '6' : '5, because there\'s no lid'}.`, `${p.lid ? 6 : 5}*(${p.e}/100)^2`, (p.lid ? 6 : 5) * (p.e / 100) ** 2),
  extangle: (p, q) => { const w = (a, b, l) => `(${a}${l}${b < 0 ? '-' + -b : '+' + b})`; return cross([`${w(p.a, p.b, 'x')}+${w(p.c, p.d, 'x')}=x+y`, `${w(p.a, p.b, 'x')}+${w(p.c, p.d, 'x')}+${w(p.e, p.f, 'y')}=180`], [p.x, p.y], `So x + y = <b>${p.ext}</b>.`, { pre: 'Two facts, two lines: the outside angle equals the two far angles added, and the three inside angles make 180.' }); },
  parabgraph: (p, q, E, v) => { const f = x => p.a * (x - p.h) ** 2 + p.k, pts = [[p.h, p.k], [p.h - 1, f(p.h - 1)], [p.h + 1, f(p.h + 1)]], B = -2 * p.a * p.h, C = p.a * p.h ** 2 + p.k, eqn = `y = ${p.a === 1 ? '' : p.a === -1 ? '−' : num(p.a)}x²${B ? (B < 0 ? ' − ' : ' + ') + num(Math.abs(B)) + 'x' : ''}${C ? (C < 0 ? ' − ' : ' + ') + num(Math.abs(C)) : ''}`;
    if (q.c && /equation could define/.test(q.q)) return choicesOnGraph(q, `Look for the same turning point, ${at(p.h, p.k)}, and the same direction.`);
    const m = /f\((-?\d+)\)/.exec(q.q); return regress(pts, 'quadratic', eqn, m ? `Type f(x) = that, then f(${num(+m[1])}): <b>${num(v)}</b>.` : `b is the number with x: <b>${num(B)}</b>.`, [{ reg: 2, pts, e: [p.a, B, C] }], 'Read three points off the graph (the turning point and one on each side). Type <b>table</b> and fill them in.'); },
  linegraph2: (p, q, E, v) => { const m = p.dy / p.dx, b = p.y1 - m * p.x1, pts = [[p.x1, p.y1], [p.x1 + p.dx, p.y1 + p.dy]]; let t; if (/perpendicular/.test(q.q)){ const P = /point \$\((-?\d+), (-?\d+)\)/.exec(q.q); return go([`Read the slope off the graph: from one marked point to the next it goes ${p.dx} across and ${num(p.dy)} up. Perpendicular means flip it and change the sign: <b>${num(-1 / m)}</b>.`, step('Type the new line through the given point.', `y-${par(+P[2])}=-(${p.dx}/${par(p.dy)})(x-${par(+P[1])})`), `Click where it crosses the y-axis: <b>${at(0, v)}</b>.`], [{ s: 0, x: [0], y: [v] }]); } if (/x\$-intercept/.test(q.q)) t = `Click where the line crosses the x-axis: <b>${at(v, 0)}</b>.${cut(v, q)}`; else { const g = E.find(e => /^g\(x\)=/.test(e)); return go([table('Read two points off the graph, type <b>table</b> and fill them in.', pts), `Now ${REGBTN}. It says y = ${linS(m, b)}.`, step('Type that as f, then g exactly as given, then what they ask.', `f(x)=${near(m, Math.round(m)) ? raw(m) : `(${p.dy}/${p.dx})`}x+${par(b)}`, g, 'g(0)'), `Desmos gives <b>${num(v)}</b>.${cut(v, q)}`], [{ reg: 1, pts, e: [m, b] }]); } return regress(pts, 'linear', `y = ${linS(m, b)}`, t, [{ reg: 1, pts, e: [m, b] }], 'Read two points off the graph. Type <b>table</b> and fill them in.'); },
  dotplot2: () => head(['Compare by eye. <b>Range:</b> last dot minus first dot. <b>Center:</b> where the pile balances. <b>Standard deviation:</b> the plot with more dots far from the middle has the bigger one.'], null, 'Desmos has mean( ) and stdev( ), but typing two whole lists takes longer than looking.'),
  residual2: (p) => does('Actual minus predicted. Predicted is the line with x put in.', `${p.P[1]}-(${raw(p.m)}*${par(p.P[0])}+${par(p.b)})`, p.res),
  unitrad: (p, q) => { const c = p.q / 2, kv = numOf(keyText(q)) / Math.PI, k = near(kv, Math.round(kv)) ? String(Math.round(kv)) : `${Math.round(2 * kv)}/2`; return go([`From P round to Q is ${c === 1 ? 'half a turn: π' : c === .5 ? 'a quarter turn: π/2' : c === 1.5 ? 'three quarters of a turn: 3π/2' : 'a whole turn: 2π'}. Going round again adds 2π each time.`, step(`So take away as many 2s as you can from the number in front of π, and look for ${num(c === 2 ? 0 : c)}. Desmos does that with mod.`, `mod(${k},2)`), 'The right choice gives exactly that. The others don\'t.'], [{ v: 0, e: c === 2 ? 0 : c }]); },
  segmentleg: (p, q, E, v) => does('Area = ½ · leg · leg. Find this leg from the grid (across and up), then divide.', `2*${p.Acoef}sqrt(${p.sb})/sqrt(${p.dx}^2+${p.dy}^2)`, v),
  congsuff: () => no('This is about the rules: SSS, SAS, ASA and AAS prove triangles congruent. Sketch both triangles, mark what you know, and see which choice completes a rule. Two sides and an angle that <i>isn\'t</i> between them proves nothing.'),

  lin1: (p, q, E, v) => solve(E[0], v),
  linword: (p, q) => solve(`${p.F}+${p.R}x=${p.T}`, p.n, '', { pre: 'Write the sentence as an equation: start fee + rate × x = total. Type it. ' }),
  slope2: (p, q, E, v) => { const m = (p.y2 - p.y1) / (p.x2 - p.x1), b = p.y1 - m * p.x1; return regress([[p.x1, p.y1], [p.x2, p.y2]], 'linear', `y = ${num(m)}x${b < 0 ? ' − ' : ' + '}${num(Math.abs(b))}`, `The number with x is the slope: <b>${num(m)}</b>.${cut(m, q)}`, [{ reg: 1, pts: [[p.x1, p.y1], [p.x2, p.y2]], e: [m, b] }]); },
  evalfn: (p, q, E, v) => evalf([E[0]], `f(${p.k})`, v),
  sys1: (p, q, E) => cross([E[0], E[1]], [p.x, p.y], `They ask for x: <b>${num(p.x)}</b>.`),
  ineq1: (p, q, E, v) => go([step('Type the inequality exactly as it\'s written.', E[0]), `Desmos shades every x that works, starting at ${num(p.bound)}. Only one choice is inside the shading: <b>${num(v)}</b>.`], [{ q: 0, yes: [v], no: q.c.map(numOf).filter(x => !near(x, v)) }]),
  expo1: (p, q, E) => match(q, E[0], { pos: 1, dom: 'look at the right side, where x is positive' }),
  quadeval: (p, q, E, v) => evalf([E[0]], `g(${p.k})`, v),
  factroots: (p, q, E, v) => solve(E[0], [v, -Math.abs(p.p * p.q) / v].sort((a, b) => a - b), `The positive one is <b>${num(v)}</b>.`),
  compfn: (p, q, E, v) => evalf([E[0], E[1]], `f(g(${p.k}))`, v, 'The order takes care of itself: Desmos does the inside first.'),
  pctof: (p, q, E, v) => does(`${p.up ? 'Up' : 'Down'} ${p.p}% means times ${raw(p.up ? 1 + p.p / 100 : 1 - p.p / 100)}.`, `${p.base}*${raw(p.up ? 1 + p.p / 100 : 1 - p.p / 100)}`, v),
  ratio1: (p, q, E, v) => { const w = p.b * p.m; return tilde('Same rate, so the two fractions are equal. Write the unknown as x₁ and use ~ for =.', [`${p.a}/${p.b}~x_1/${w}`], 'x₁', v); },
  mean1: (p, q, E, v) => { const f = p.askMean ? 'mean' : 'median'; return calc([step(`Desmos knows the word. Type ${f} and the list.`, `${f}(${p.vals.join(',')})`), `Desmos gives <b>${num(v)}</b>.${p.askMean ? '' : ' It even puts them in order for you.'}`], [{ v: 0, e: v }]); },
  prob1: () => TABLEQ(),
  conv1: (p, q, E, v) => head([p.ft ? `Feet × 12, plus the extra inches: ${p.ft} × 12 + ${p.inch} = <b>${num(v)}</b>.` : 'One multiplication. Ask what one unit is worth, then multiply.']),
  pyth1: (p, q, E, v) => p.askHyp ? does('Longest side: add the squares.', `sqrt(${p.a}^2+${p.b}^2)`, v) : does('Not the longest side: subtract the squares.', `sqrt(${p.c}^2-${near(v, p.a) ? p.b : p.a}^2)`, v),
  area1: () => head(['Two quick steps, and typing them is slower. Triangle: half of base × height. Rectangle with a perimeter: half the perimeter minus the width is the length.']),
  circle1: p => head([`${p.useD ? 'They gave the <b>diameter</b>, so halve it first. ' : ''}${p.askArea ? 'Area is πr²: square the radius.' : 'Circumference is 2πr: double the radius.'} The π just stays in the answer.`]),
  angle1: () => head(['Angles in a triangle add up to 180, and so do angles on a straight line. Subtract.']),
  boxvol: (p, q, E, v) => p.l ? does('Length × width × height.', `${p.l}*${p.w}*${p.h}`, v) : does('Undo the cube: raise the volume to the power 1/3.', `${v ** 3}^(1/3)`, v),
  graphline: (p, q) => choicesOnGraph(q, 'Check where it crosses the y-axis, then one more point.'),
  graphmean: () => no('Nothing to calculate. <b>Slope</b> = how much y changes for each 1 of x ("each hour", "each week"). <b>y-intercept</b> = the amount at the start, when x is 0.'),
  sysgraph: () => head(['The solution is the crossing point. Read it off the picture: across first, then up or down.']),
  tablelin: (p, q) => regress(p.xs.map(x => [x, p.m * x + p.b]), 'linear', `y = ${linS(p.m, p.b)}`, 'Pick that choice.', [{ reg: 1, pts: p.xs.map(x => [x, p.m * x + p.b]), e: [p.m, p.b] }], 'Type <b>table</b> and copy the table from the question.'),
  linmodel: () => no('Nothing to calculate. The number <b>alone</b> is the starting amount. The number <b>multiplying the variable</b> is the change each time.'),
  parabread: () => head(['It\'s already graphed for you, so just read it. Vertex: the turning point. f(x) = 0: where it crosses the x-axis. Minimum or maximum value: the <b>height</b> of the turning point.']),
  funcread: () => head(['Read the graph. f(6) means go to 6 on the x-axis, then up or down to the graph. The height is the answer.']),
  expgraph: (p, q) => choicesOnGraph(q, `Check the two marked points. At x = 0 the height has to be ${num(p.a)}.`),
  shiftgraph: (p, q) => { const k = fromTex(keyText(q).replace(/\$/g, '')); return go([step(`The picture shows f(x) + ${p.k}. So type a choice as f, then graph f(x) + ${p.k}.`, k, `y=f(x)+${p.k}`), 'The right choice makes a line that looks exactly like the picture. If it doesn\'t match, change f to the next choice.'], [{ m: [`y=${k.split('=')[1]}+${p.k}`, `y=${p.m}x+${par(p.b)}`] }]); },
  scatterpred: () => head(['Use the <b>line</b>, not the dots. Go to the x-value they give, up to the line, and read the height.']),
  scatterfit: (p, q) => { const m = choicesOnGraph(q, `Look for the same direction (${p.m > 0 ? 'going up' : 'going down'}) and the same height on the left side.`); return m; },
  bargap: () => head(['Read the two bars and subtract. Slide your eyes across to the scale, and check what each gridline is worth.']),
  linepct: (p, q) => { const n = 100 * (p.nw / p.base - 1); return calc([step(`Read both years off the graph: ${p.base} and ${p.nw}. Percent change is new ÷ old − 1.`, `100(${p.nw}/${p.base}-1)`), `Desmos gives <b>${num(n)}</b>: ${n < 0 ? 'a decrease' : 'an increase'} of ${num(Math.abs(n))}%.`], [{ v: 0, e: n }]); },
  dotmed: (p) => { const N = p.counts.reduce((a, b) => a + b, 0); return head([`Count the dots: ${N}. The middle one is number ${(N + 1) / 2}. Count along the dots from the left until you reach it.`]); },
  histcount: (p) => { const N = p.c.reduce((a, b) => a + b, 0), g = p.c.slice(p.k).reduce((a, b) => a + b, 0); return head([`Add the bars from ${p.k * 10} minutes up: ${g}. Put that over all ${N} students, then simplify.`]); },
  trifig: () => head(['The three angles inside add up to 180. An outside angle equals the two far inside angles added together.']),
  parfig: () => head(['With parallel lines there are only two sizes of angle. Same size as it looks: equal. Different size: they add up to 180.']),
  trigfig2: () => head(['Read it off the figure. sin = opposite ÷ hypotenuse, cos = adjacent ÷ hypotenuse, tan = opposite ÷ adjacent, all seen from angle A.']),
  arcfig: (p, q) => does('The arc is this fraction of the circumference. Leave π out and put it back at the end.', `(${p.deg}/360)*2*${p.rad}`, p.deg / 360 * 2 * p.rad, 'Then π goes after it.'),
  lshape: (p, q, E, v) => does('Big rectangle minus the missing corner.', `${p.w}*${p.h}-${p.cw}*${p.ch}`, v),
  simfig: (p, q, E, v) => does(`Matching sides have the same ratio. ${num(p.a * p.k)} goes with ${num(p.a)}, so multiply the other side by that ratio.`, `(${p.a * p.k}/${p.a})*${p.b}`, v),
  paramexp: (p, q, E) => match(q, E[0]),
  solcount: (p, q, E) => solCount(E[0], p.kind),
  fracop: (p, q, E, v) => does('On test day you can type it exactly as it\'s written.', E[0], v, 'Then type the choices: one gives the same decimal. Learn to do it by hand too, because it shows up inside harder questions.'),
  negops: (p, q, E, v) => does('On test day you can type it exactly as it\'s written.', E[0], v, 'Learn the sign rules too: they\'re where most easy points get lost.'),
  orderops: (p, q, E, v) => does('On test day you can type it exactly as it\'s written. Desmos follows the order for you.', E[0], v),
  pctbasic: (p, q, E, v) => { const t = q.q; let m; if ((m = /What is ([\d.]+)% of ([\d.]+)/.exec(t))) return does('"Percent of" is ÷ 100, then times.', `${m[1]}/100*${m[2]}`, v); if ((m = /([\d.]+) is what percent of ([\d.]+)/.exec(t))) return does('Part ÷ whole × 100.', `100*${m[1]}/${m[2]}`, v); m = /equal to ([\d.]+)%/.exec(t); return does('Percent means ÷ 100.', `${m[1]}/100`, v); },
  decfrac: (p, q, E, v) => does('On test day you can type it exactly as it\'s written.', E[E.length - 1], v),
  onestep: (p, q, E, v) => solve(E[0], v)
};
const TABLEQ = () => no('Nothing to graph: the points are in reading the table. The group they name first ("of the students who…", "one of the Morning students") is the <b>bottom</b> number. Then find who fits <i>inside that row or column</i>.', 'If the choices are simplified, type your fraction in Desmos and tap the fraction button.');
function circleEq(eq, h, k, r, then){ return go([step('Type it exactly as it\'s written. No completing the square: Desmos draws the circle.', eq), `Click the circle, then ${CIRC}: <b>${at(h, k + r)}</b> and <b>${at(h, k - r)}</b>. The distance between them is the diameter, ${num(2 * r)}, so the radius is ${num(r)} and the center is ${at(h, k)}. ${then}`], [{ s: 0, x: [h, h], y: [k + r, k - r] }], 'Circle off the screen? Zoom out with −.'); }
function paramLine(line, q){ const L = q.c.map(c => fromTex(c.replace(/\$/g, ''))), v = /[rst]/.exec(L[0])[0], right = L['ABCD'.indexOf(q.a)].replace(new RegExp(v, 'g'), 'a'); return go([step(`Both equations are the same line, so type one. Then type a choice as a point, with a instead of ${v}, and make a slider.`, line, 'a=2', right), 'Move the slider. The right choice stays on the line the whole time. The others drift off, so try them one by one.'], [{ on: 0, pt: 2, a: [2, 5, -3] }]); }
function factorCheck(quad, F){ const f = tree(quad), zs = F.map(e => { const t = tree(e), b = val(t, { x: 0 }), a = val(t, { x: 1 }) - b; return -b / a; }), ok = zs.map(z => Math.abs(val(f, { x: z })) < 1e-9), R = ['I', 'II', 'III']; return go([step('Graph it, then click where it crosses the x-axis.', 'y=' + quad), `A factor is right exactly when its own zero is one of those points. ${F.map((e, i) => `${R[i]} is zero at x = ${num(zs[i])}: ${ok[i] ? 'on the graph ✓' : 'not on the graph ✗'}`).join('. ')}.`], [{ z: 0, yes: zs.filter((z, i) => ok[i]), no: zs.filter((z, i) => !ok[i]) }]); }
/* letters in the choices: give the letters easy values and see which choice gives the same number */
function pickNumbers(q, x, lines, env, v, o = {}){
  // x and y can't be constants in Desmos (they're the axes), so letters in the choices are renamed when needed: o.map = { x: 'a' }
  const right = fromTex(keyText(q).replace(/\$/g, '').replace(/^\s*[a-zA-Z]\s*=/, '')).replace(/[a-z]/g, c => (o.map && o.map[c]) || c);
  return go([step(x, ...lines), step(`That's <b>${num(v)}</b>. Now type each choice${o.map ? ' with the new letters' : ''}. Only the right one gives ${num(v)} too:`, right), o.end || 'If two choices match, change the numbers and look again.'], [{ v: lines.length - 1, e: v }, { v: lines.length, e: v }]);
}
/* the picture is given and the choices are equations: graph the choices */
function choicesOnGraph(q, look){ const right = fromTex(keyText(q).replace(/\$/g, '')); return go([step('Guess and check: type each choice and compare it with the picture. This is the one that matches:', right), look], [{ ok: 0 }], 'You can usually cross out two choices before typing anything.'); }
function solCount(eq, kind){ const [a, b] = eq.split('='); return go([step('Graph each side as its own line.', 'y=' + a, 'y=' + b), { inf: 'You only see one line, because they\'re the same line. Every x works: <b>infinitely many</b>.', none: 'The lines are parallel and never meet: <b>zero solutions</b>.', one: 'They cross once: <b>exactly one solution</b>.' }[kind]], [{ cnt: kind, l: [a, b] }]); }

window.Desmos = { GEN, HAND: {}, tools: { solve, cross, evalf, match, regress, does, tilde, isolate, go, calc, head, no, step, table, circleEq, paramLine, factorCheck, pickNumbers, choicesOnGraph, solCount, TABLEQ, num, raw, at, par, cut, DEG, fromTex, maths, keyText, numOf, near, REGBTN, linS }, tree, val, toLatex, forSite, latex };
})();
