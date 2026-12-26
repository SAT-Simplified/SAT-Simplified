const CH_DASH = ['', '7 4', '2 3', '9 3 2 3'];
const CH_COLORS = ['#2a78d6','#eb6834','#127a47','#6a3fb5'];
/* Ported from the Lock-In Room (original code written with Claude): text + math renderers, charts, figures, math generator. */
const esc = s => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const SYM = {le:'≤',leq:'≤',ge:'≥',geq:'≥',ne:'≠',neq:'≠',cdot:'·',times:'×',div:'÷',pm:'±',pi:'π',theta:'θ',alpha:'α',beta:'β',gamma:'γ',Delta:'Δ',delta:'δ',mu:'μ',sigma:'σ',lambda:'λ',infty:'∞',approx:'≈',circ:'°',degree:'°',Rightarrow:'⇒',rightarrow:'→',to:'→',angle:'∠',triangle:'△',perp:'⊥',parallel:'∥',lt:'<',gt:'>',ldots:'…',ell:'ℓ',sim:'∼',cdots:'⋯',prime:'′'};
const REL = new Set(['≤','≥','≠','≈','⇒','→','<','>','±']);
const FN = new Set(['sin','cos','tan','log','ln','arcsin','arccos','arctan','exp']);
function tex(src){
  let i = 0;
  const skip = () => { while (src[i] === ' ') i++; };
  const cmd = () => { const m = /^\\([a-zA-Z]+|.)/.exec(src.slice(i)); i += m ? m[0].length : 1; return m ? m[1] : ''; };
  function arg(){ skip(); if (src[i] === '{'){ i++; return seq('}'); } return atom('start').h; }
  function seq(end){ let out = '', prev = 'start'; while (i < src.length && src[i] !== end){ const r = atom(prev); out += r.h; prev = r.t; } if (end && src[i] === end) i++; return out; }
  function atom(prev){
    const c = src[i];
    if (c === '\\'){
      const n = cmd();
      if (n === 'frac' || n === 'dfrac' || n === 'tfrac'){ const a = arg(), b = arg(); return {h:`<span class="fr"><span class="fn">${a}</span><span class="fd">${b}</span></span>`, t:'atom'}; }
      if (n === 'sqrt'){ const a = arg(); return {h:`<span class="sq">√<span class="sqb">${a}</span></span>`, t:'atom'}; }
      if (n === 'overline' || n === 'bar'){ const a = arg(); return {h:`<span class="ovl">${a}</span>`, t:'atom'}; }
      if (n === 'text' || n === 'mathrm' || n === 'textbf'){ skip(); let raw = ''; if (src[i] === '{'){ i++; let dep = 1; while (i < src.length){ if (src[i] === '{') dep++; else if (src[i] === '}'){ dep--; if (!dep){ i++; break; } } raw += src[i++]; } } return {h:`<span class="up">${raw}</span>`, t:'atom'}; }
      if (n === 'left' || n === 'right'){ skip(); let d; if (src[i] === '\\'){ const m = cmd(); d = m === '{' ? '{' : m === '}' ? '}' : m === '|' ? '‖' : ''; } else { d = src[i++]; } if (d === '.') d = ''; return {h:d, t: n === 'left' ? 'open' : 'atom'}; }
      if (n === ',' || n === ':' || n === ';') return {h:'<span class="thin"></span>', t:prev};
      if (n === ' ' || n === 'quad') return {h:' ', t:prev};
      if ('{}$%#&'.includes(n)) return {h:n, t:'atom'};
      if (FN.has(n)) return {h:`<span class="up fnm">${n}</span>`, t:'atom'};
      if (SYM[n] !== undefined){ const s = SYM[n]; const hs = s === '<' ? '&lt;' : s === '>' ? '&gt;' : s; return REL.has(s) ? {h:`<span class="op">${hs}</span>`, t:'op'} : {h:hs, t:'atom'}; }
      return {h:esc(n), t:'atom'};
    }
    if (c === '^' || c === '_'){ i++; const a = arg(); return {h: c === '^' ? `<sup>${a}</sup>` : `<sub>${a}</sub>`, t:'atom'}; }
    if (c === '{'){ i++; return {h:seq('}'), t:'atom'}; }
    if (c === '&'){ const m = /^&[a-zA-Z0-9#]+;/.exec(src.slice(i)); if (m){ i += m[0].length; if (m[0] === '&lt;' || m[0] === '&gt;') return {h:`<span class="op">${m[0]}</span>`, t:'op'}; return {h:m[0], t:'atom'}; } i++; return {h:'&amp;', t:'atom'}; }
    i++;
    if (c === ' ') return {h:'', t:prev};
    if (/[A-Za-z]/.test(c)) return {h:`<i>${c}</i>`, t:'atom'};
    if (c === '-' || c === '+'){ const g = c === '-' ? '−' : '+'; return (prev === 'start' || prev === 'op' || prev === 'open') ? {h:g, t:'atom'} : {h:`<span class="op">${g}</span>`, t:'op'}; }
    if (c === '=') return {h:'<span class="op">=</span>', t:'op'};
    if (c === '(' || c === '[') return {h:c, t:'open'};
    if (c === ',') return {h:',<span class="thin"></span>', t:'open'};
    return {h:c, t:'atom'};
  }
  return seq(undefined);
}
/* ---- the same math in words ("x squared equals 9"), for the read-aloud tool and for screen readers ---- */
const SAYW = {le:'is less than or equal to',leq:'is less than or equal to',ge:'is greater than or equal to',geq:'is greater than or equal to',ne:'is not equal to',neq:'is not equal to',cdot:'times',times:'times',div:'divided by',pm:'plus or minus',infty:'infinity',approx:'is approximately equal to',circ:'degrees',degree:'degrees',
  Rightarrow:'which gives',rightarrow:'approaches',to:'approaches',angle:'angle',triangle:'triangle',perp:'is perpendicular to',parallel:'is parallel to',lt:'is less than',gt:'is greater than',ldots:'and so on',cdots:'and so on',ell:'l',sim:'is similar to',prime:'prime','%':'percent','$':'dollars'};
const SAYF = {sin:'sine',cos:'cosine',tan:'tangent',arcsin:'inverse sine',arccos:'inverse cosine',arctan:'inverse tangent',log:'log',ln:'natural log',exp:'exponential'};
const unesc = s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
function texSay(src){
  src = unesc(src); let i = 0;
  const skip = () => { while (src[i] === ' ') i++; };
  const cmd = () => { const m = /^\\([a-zA-Z]+|.)/.exec(src.slice(i)); i += m ? m[0].length : 1; return m ? m[1] : ''; };
  const raw = () => { skip(); if (src[i] !== '{') return src[i++] || ''; i++; let d = 1, r = ''; while (i < src.length){ if (src[i] === '{') d++; else if (src[i] === '}' && !--d){ i++; break; } r += src[i++]; } return r; };
  const arg = () => { skip(); if (src[i] === '{'){ i++; return seq('}'); } if (/\d/.test(src[i] || '')) return src[i++]; return atom('start').s; };
  const simple = s => /^(negative )?([\d.,]+|[A-Za-z]|pi|theta)$/.test(s);
  function seq(end){ const out = []; let prev = 'start'; while (i < src.length && src[i] !== end){ const r = atom(prev); if (r.s) out.push(r.s); prev = r.t; } if (end && src[i] === end) i++; return out.join(' ').replace(/ +/g, ' ').trim(); }
  function atom(prev){
    const c = src[i];
    if (c === '\\'){
      const n = cmd();
      if (/^[dt]?frac$/.test(n)){ const a = arg(), b = arg(); return { s: simple(a) && simple(b) ? `${a} over ${b}` : `the fraction ${a}, over ${b}, end fraction,`, t: 'atom' }; }
      if (n === 'sqrt'){ const a = arg(); return { s: `${prev === 'atom' ? 'times ' : ''}the square root of ${a}` + (simple(a) ? '' : ', end root,'), t: 'atom' }; }
      if (n === 'overline' || n === 'bar') return { s: 'line segment ' + arg(), t: 'atom' };
      if (n === 'text' || n === 'mathrm' || n === 'textbf') return { s: raw().trim(), t: 'atom' };
      if (n === 'left' || n === 'right'){ skip(); if (src[i] === '\\') i++; if (src[i] === '.'){ i++; return { s: '', t: prev }; } return atom(n === 'left' ? 'start' : 'atom'); }
      if (n === ',' || n === ':' || n === ';' || n === ' ' || n === 'quad') return { s: '', t: prev };
      if (SAYF[n]){ skip(); if (src[i] === '^'){ i++; const p = arg(); return { s: `${SAYF[n]} ${p === '2' ? 'squared' : 'to the power ' + p} of`, t: 'open' }; } return { s: SAYF[n] + ' of', t: 'open' }; }
      if (SAYW[n]) return { s: SAYW[n], t: REL.has(SYM[n]) || /cdot|times|div/.test(n) ? 'op' : 'atom' };
      return { s: n, t: 'atom' };
    }
    if (c === '^'){ i++; const a = arg(); return { s: a === '2' ? 'squared' : a === '3' ? 'cubed' : a === 'degrees' ? 'degrees' : a === 'prime' ? 'prime' : simple(a) ? `to the power ${a}` : `to the power ${a}, end power,`, t: 'atom' }; }
    if (c === '_'){ i++; return { s: 'sub ' + arg(), t: 'atom' }; }
    if (c === '{'){ i++; return { s: seq('}'), t: 'atom' }; }
    if (/[\d.]/.test(c)){ const m = /^(\d[\d,]*\d|\d)?(\.\d+)?/.exec(src.slice(i)); if (m[0]){ i += m[0].length; return { s: m[0], t: 'atom' }; } i++; return { s: '.', t: 'atom' }; }
    i++;
    if (c === ' ') return { s: '', t: prev };
    if (/[A-Za-z]/.test(c)){ if (src[i] === '(' && /[fghpqPCSVNTADHWRME]/.test(c)){ i++; const a = seq(')'); return { s: `${c} of ${a}` + (simple(a) ? '' : ','), t: 'atom' }; } return { s: c, t: 'atom' }; }
    if (c === '-' || c === '+' || c === '\u2212'){ const un = prev === 'start' || prev === 'op' || prev === 'open'; return c === '+' ? { s: un ? 'positive' : 'plus', t: 'op' } : { s: un ? 'negative' : 'minus', t: un ? 'start' : 'op' }; }
    const W = { '=': ['equals', 'op'], '<': ['is less than', 'op'], '>': ['is greater than', 'op'], '(': ['open parenthesis', 'open'], ')': ['close parenthesis', 'atom'], '[': ['open bracket', 'open'], ']': ['close bracket', 'atom'], ',': ['comma', 'open'], '|': ['vertical bar', prev === 'atom' ? 'atom' : 'open'], '/': ['over', 'op'], '*': ['times', 'op'], '%': ['percent', 'atom'], ':': ['to', 'op'], '!': ['factorial', 'atom'], "'": ['prime', 'atom'], '\u00b0': ['degrees', 'atom'], '\u03c0': ['pi', 'atom'] }[c];
    return W ? { s: W[0], t: W[1] } : { s: c, t: 'atom' };
  }
  return seq(undefined).replace(/,(\s*,)+/g, ',').replace(/\s+,/g, ',').replace(/,$/, '');
}
/* a graph or figure in words: what's drawn and every label on it, never what to conclude from it */
const sayMath = s => String(s).replace(MATHRE, (m, x) => texSay(x)).replace(/\u00b0/g, ' degrees').replace(/\u2212/g, 'negative ').replace(/\u03c0/g, 'pi').replace(/\u00b2/g, ' squared').replace(/\u221a/g, 'the square root of ');
function chartSay(c){
  const cats = c.cats || [], ser = c.series || [], many = ser.length > 1;
  return `${c.type === 'bar' ? 'Bar graph' : 'Line graph'}${c.title ? ': ' + c.title : ''}. ${c.y ? 'Vertical axis: ' + c.y + '. ' : ''}` + ser.map(s => `${many && s.name ? s.name + ': ' : ''}${cats.map((k, i) => `${k}, about ${s.v[i]}`).join('; ')}.`).join(' ');
}
function figSay(F){
  const num = x => String(+(+x).toFixed(2)).replace('-', 'negative '), at = p => `(${num(p[0])}, ${num(p[1])})`;
  if (F.type === 'dot'){ const lo = F.lo, st = F.step || 1; return 'Dot plot. ' + (F.sets || []).map(s => `${s.name ? s.name + ': ' : ''}${s.counts.map((n, i) => n ? `${n} ${n === 1 ? 'dot' : 'dots'} at ${num(lo + i * st)}` : '').filter(Boolean).join('; ')}.`).join(' ') + (F.xlab ? ` Horizontal axis: ${F.xlab}.` : ''); }
  if (F.type === 'hist') return `Histogram. ${F.xlab ? 'Horizontal axis: ' + F.xlab + '. ' : ''}${F.ylab ? 'Vertical axis: ' + F.ylab + '. ' : ''}` + (F.bins || []).map((b, i) => `${num(b[0])} to ${num(b[1])}: ${F.counts[i]}`).join('; ') + '.';
  const it = F.items || [], out = [], G = F.grid, pts = [], lens = [], angs = [], words = [];
  if (G && G.axes !== false){
    const b = F.box || [-10, 10, -10, 10]; out.push(`Graph in the ${G.xlab || 'x'}-${G.ylab || 'y'} plane, with the horizontal axis from ${num(b[0])} to ${num(b[1])} and the vertical axis from ${num(b[2])} to ${num(b[3])}`);
    it.forEach(o => {
      if (o.t === 'line') out.push(`a ${o.dash ? 'dashed ' : ''}line through ${at(o.p[0])} and ${at(o.p[1])}`);
      else if (o.t === 'seg') out.push(`a ${o.dash ? 'dashed ' : ''}segment from ${at(o.p[0])} to ${at(o.p[1])}`);
      else if (o.t === 'circle') out.push(`a circle with center ${at(o.c)} and radius ${num(o.r)}`);
      else if (o.t === 'poly') out.push(`${o.fill ? 'a shaded region' : 'a shape'} with corners ${o.p.map(at).join(', ')}`);
      else if (o.t === 'pt') out.push(`${o.hollow ? 'an open' : 'a'} point at ${at(o.p)}${o.lab != null ? ' labeled ' + sayMath(o.lab) : ''}`);
      else if (o.t === 'txt') out.push(`the label ${sayMath(o.s)}`);
      else if (o.t === 'curve'){ const nice = o.p.filter(p => Math.abs(p[0] - Math.round(p[0])) < .02 && Math.abs(p[1] - Math.round(p[1])) < .02 && p[1] >= b[2] && p[1] <= b[3]), seen = {}, k = nice.filter(p => { const s = Math.round(p[0]) + ',' + Math.round(p[1]); return seen[s] ? false : seen[s] = 1; }), stp = Math.max(1, Math.ceil(k.length / 7)); out.push(k.length ? `a curve through ${k.filter((p, i) => i % stp === 0 || i === k.length - 1).map(p => at([Math.round(p[0]), Math.round(p[1])])).join(', ')}` : 'a curve'); }
    });
    return out.join('; ') + '.' + (F.note ? ' ' + F.note : '');
  }
  it.forEach(o => {
    if (o.t === 'pt' && o.lab != null) pts.push(sayMath(o.lab)); else if (o.t === 'dim') lens.push(sayMath(o.s)); else if (o.t === 'txt') words.push(sayMath(o.s));
    else if (o.t === 'ang'){ if (o.right) angs.push('a right angle'); if (o.lab) angs.push(sayMath(o.lab)); }
    else if (o.t === 'circle') out.push('a circle');
  });
  const n = it.filter(o => o.t === 'poly').map(o => ({ 3: 'a triangle', 4: 'a four-sided shape' }[o.p.length] || 'a shape'));
  return `Figure${n.concat(out).length ? ' with ' + n.concat(out).join(' and ') : ''}.` + (pts.length ? ` Labeled points: ${pts.join(', ')}.` : '') + (lens.length ? ` Lengths marked: ${lens.join(', ')}.` : '') + (angs.length ? ` Angles marked: ${angs.join(', ')}.` : '') + (words.length ? ` Other labels: ${words.join(', ')}.` : '') + (F.note ? ' ' + F.note : '');
}
/* math sits between two $ signs; a price followed by words ("$4.20 to about $5") is just money */
const MATHRE = /\$(?!\d[\d,.]*\s+[A-Za-z]{2,})([^$]+)\$/g;
const TAGS = /^(p|br|u|i|b|em|strong|ul|ol|li|table|thead|tbody|tr|th|td|sup|sub|small)$/;
/* a fraction written outside $...$ would show its raw code, so wrap it */
const wrapFrac = s => s.indexOf('\\frac') < 0 ? s : s.split(/(\$[^$]*\$)/).map((x, i) => i % 2 ? x : x.replace(/-?\\frac\{[^{}]+\}\{[^{}]+\}(\\pi)?/g, m => '$' + m + '$')).join('');
function rich(s){
  if (s == null || s === '') return '';
  s = wrapFrac(String(s));
  const charts = [];
  const figs = [];
  let h = esc(String(s).replace(/<fig>([\s\S]*?)<\/fig>/g, (m, j) => { figs.push(j); return '\u0002' + (figs.length - 1) + '\u0002'; }).replace(/<chart>([\s\S]*?)<\/chart>/g, (m, j) => { charts.push(j); return '\u0001' + (charts.length - 1) + '\u0001'; }));
  h = h.replace(/&lt;(\/?)([a-zA-Z]+)\s*\/?&gt;/g, (m, sl, tag) => TAGS.test(tag.toLowerCase()) ? `<${sl}${tag.toLowerCase()}>` : m);
  h = h.replace(MATHRE, (m, inner) => '<span class="math" role="img" aria-label="' + esc(texSay(inner)) + '">' + tex(inner) + '</span>');
  if (charts.length) h = h.replace(/\u0001(\d+)\u0001/g, (m, k) => chartSVG(charts[+k]));
  if (figs.length) h = h.replace(/\u0002(\d+)\u0002/g, (m, k) => figSVG(figs[+k]));
  return h;
}
const plain = s => String(s ?? '')
  .replace(/<fig>[\s\S]*?<\/fig>/g, ' [figure] ').replace(/<chart>[\s\S]*?<\/chart>/g, ' [graph] ')
  .replace(/<[^>]+>/g, ' ')
  .replace(MATHRE, '$1')
  .replace(/\^\{?\\circ\}?/g, '°').replace(/\\circ\b/g, '°')
  .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '($1)/($2)')
  .replace(/\\sqrt\{([^}]*)\}/g, '√$1').replace(/\\(overline|text|mathrm|textbf)\{([^}]*)\}/g, '$2')
  .replace(/\\pi\b/g, 'π').replace(/\\theta\b/g, 'θ').replace(/\\ell\b/g, 'ℓ')
  .replace(/\\(le|leq)\b/g, '≤').replace(/\\(ge|geq)\b/g, '≥').replace(/\\(ne|neq)\b/g, '≠').replace(/\\pm\b/g, '±')
  .replace(/\\times\b/g, '×').replace(/\\cdot\b/g, '·').replace(/\\triangle\s*/g, '△').replace(/\\angle\s*/g, '∠')
  .replace(/\^\{2\}|\^2(?!\d)/g, '²').replace(/\^\{3\}|\^3(?!\d)/g, '³')
  .replace(/\\left|\\right/g, '').replace(/\\/g, '')
  .replace(/\s+/g, ' ').trim();
function promptHTML(p){
  const parts = String(p || '').split('<br><br>');
  if (parts.length > 1 && /^(\s*\$[^$]+\$\s*(<br>)?\s*)+$/.test(parts[0])){
    const eqs = parts[0].split('<br>').filter(x => x.trim()).map(x => `<div>${rich(x)}</div>`).join('');
    return `<div class="eq">${eqs}</div>` + rich(parts.slice(1).join('<br><br>'));
  }
  return rich(p);
}
function chartSVG(j){
  let c; try { c = JSON.parse(j); } catch(e){ return ''; }
  const cats = c.cats || [], ser = c.series || [];
  if (!cats.length || !ser.length) return '';
  const W = 460, left = 50, right = 14, top = c.title ? 32 : 12, legendH = ser.length > 1 ? 24 : 0, bottom = 30 + legendH, H = 250 + legendH;
  const iw = W - left - right, ih = H - top - bottom;
  const all = ser.flatMap(s => s.v);
  const yMin = c.yMin != null ? c.yMin : 0, yMax = c.yMax != null ? c.yMax : Math.max(...all), step = c.yStep || (yMax - yMin) / 5;
  const y = v => top + ih - (v - yMin) / (yMax - yMin) * ih;
  let g = '';
  for (let k = 0; yMin + k * step <= yMax + 1e-9; k++){ const v = Math.round((yMin + k * step) * 1000) / 1000; g += `<line x1="${left}" x2="${W - right}" y1="${y(v)}" y2="${y(v)}" stroke="#dfe3eb"/><text x="${left - 7}" y="${y(v) + 4}" text-anchor="end">${v}</text>`; }
  const n = cats.length, slot = iw / n;
  cats.forEach((cat, i) => { g += `<text x="${left + slot * i + slot / 2}" y="${top + ih + 17}" text-anchor="middle">${esc(cat)}</text>`; });
  if (c.type === 'bar'){
    const bw = Math.min(30, (slot * 0.8) / ser.length);
    ser.forEach((s, k) => s.v.forEach((v, i) => { const x0 = left + slot * i + slot / 2 - (bw * ser.length) / 2 + k * bw; g += `<rect x="${x0 + 1}" y="${y(v)}" width="${bw - 2}" height="${Math.max(0, y(yMin) - y(v))}" fill="${CH_COLORS[k % 4]}"/>`; }));
  } else {
    ser.forEach((s, k) => { const pts = s.v.map((v, i) => [left + slot * i + slot / 2, y(v)]); g += `<path d="${pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')}" fill="none" stroke="${CH_COLORS[k % 4]}" stroke-width="2.4" stroke-dasharray="${CH_DASH[k % 4]}" stroke-linejoin="round"/>` + pts.map(p => k % 2 ? `<rect x="${p[0] - 3.6}" y="${p[1] - 3.6}" width="7.2" height="7.2" fill="${CH_COLORS[k % 4]}"/>` : `<circle cx="${p[0]}" cy="${p[1]}" r="3.8" fill="${CH_COLORS[k % 4]}"/>`).join(''); });
  }
  g += `<line x1="${left}" x2="${left}" y1="${top}" y2="${top + ih}" stroke="#9aa1b1"/><line x1="${left}" x2="${W - right}" y1="${top + ih}" y2="${top + ih}" stroke="#9aa1b1"/>`;
  if (c.y) g += `<text transform="translate(13 ${top + ih / 2}) rotate(-90)" text-anchor="middle">${esc(c.y)}</text>`;
  if (c.title) g += `<text x="${left + iw / 2}" y="19" text-anchor="middle" class="pt">${esc(c.title)}</text>`;
  if (ser.length > 1){ let lx = left; g += ser.map((s, k) => { const sw = c.type === 'bar' ? `<rect x="0" y="-9" width="12" height="10" fill="${CH_COLORS[k % 4]}"/>` : `<line x1="0" x2="18" y1="-4" y2="-4" stroke="${CH_COLORS[k % 4]}" stroke-width="2.4" stroke-dasharray="${CH_DASH[k % 4]}"/>`; const out = `<g transform="translate(${lx} ${H - 8})">${sw}<text x="${c.type === 'bar' ? 17 : 23}" y="0">${esc(s.name)}</text></g>`; lx += 34 + String(s.name).length * 6.3; return out; }).join(''); }
  return `<div class="pchart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(chartSay(c))}">${g}</svg></div>`;
}
function dotSVG(F){
  const sets = F.sets || [], lo = F.lo, hi = F.hi, st = F.step || 1, n = Math.round((hi - lo) / st) + 1;
  const W = F.w || 420, left = 20, right = 20, cw = (W - left - right) / (n - 1 || 1), dot = Math.min(13, cw * 0.62);
  const maxc = Math.max(1, ...sets.flatMap(s => s.counts)), ph = maxc * (dot + 2) + 46;
  let g = '', y0 = 8;
  sets.forEach(s => {
    const base = y0 + ph - 30;
    g += `<text x="${W / 2}" y="${y0 + 12}" text-anchor="middle" font-size="13" font-weight="700" class="fl">${esc(s.name || '')}</text>`;
    g += `<line x1="${left - 8}" x2="${W - right + 8}" y1="${base}" y2="${base}" stroke="#1b1c1f" stroke-width="1.4"/>`;
    for (let i = 0; i < n; i++){ const x = left + i * cw, v = +(lo + i * st).toFixed(4); g += `<line x1="${x}" x2="${x}" y1="${base}" y2="${base + 5}" stroke="#1b1c1f"/><text x="${x}" y="${base + 18}" text-anchor="middle" font-size="11" class="ft">${v}</text>`; for (let c = 0; c < (s.counts[i] || 0); c++) g += `<circle cx="${x}" cy="${base - 8 - c * (dot + 2)}" r="${dot / 2}" fill="#1b1c1f"/>`; }
    y0 += ph + 8;
  });
  if (F.xlab) g += `<text x="${W / 2}" y="${y0 + 4}" text-anchor="middle" font-size="12" class="ft">${esc(F.xlab)}</text>`;
  return `<div class="figbox"><svg viewBox="0 0 ${W} ${y0 + 14}" role="img" aria-label="${esc(F.alt || figSay(F))}">${g}</svg></div>`;
}
function histSVG(F){
  const bins = F.bins || [], cnt = F.counts || [], W = F.w || 420, H = F.h || 250, left = 46, right = 14, top = 14, bottom = 44, iw = W - left - right, ih = H - top - bottom;
  const lo = bins[0][0], hi = bins[bins.length - 1][1], maxc = Math.max(...cnt), step = F.ystep || (maxc > 12 ? Math.ceil(maxc / 6) : maxc > 6 ? 2 : 1), yMax = Math.ceil(maxc / step) * step;
  const X = v => left + (v - lo) / (hi - lo) * iw, Y = v => top + ih - v / yMax * ih;
  let g = '';
  for (let v = 0; v <= yMax; v += step) g += `<line x1="${left}" x2="${W - right}" y1="${Y(v)}" y2="${Y(v)}" stroke="#dfe3eb"/><text x="${left - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11" class="ft">${v}</text>`;
  bins.forEach((b, i) => { g += `<rect x="${X(b[0])}" y="${Y(cnt[i])}" width="${X(b[1]) - X(b[0])}" height="${Y(0) - Y(cnt[i])}" fill="#9cc3ee" stroke="#1b1c1f" stroke-width="1.2"/>`; });
  const edges = Array.from(new Set(bins.flat())); edges.forEach(e => { g += `<text x="${X(e)}" y="${Y(0) + 15}" text-anchor="middle" font-size="11" class="ft">${e}</text>`; });
  g += `<line x1="${left}" x2="${W - right}" y1="${Y(0)}" y2="${Y(0)}" stroke="#1b1c1f" stroke-width="1.4"/><line x1="${left}" x2="${left}" y1="${top}" y2="${Y(0)}" stroke="#1b1c1f" stroke-width="1.4"/>`;
  if (F.xlab) g += `<text x="${left + iw / 2}" y="${H - 8}" text-anchor="middle" font-size="12" class="ft">${esc(F.xlab)}</text>`;
  if (F.ylab) g += `<text transform="translate(12 ${top + ih / 2}) rotate(-90)" text-anchor="middle" font-size="12" class="ft">${esc(F.ylab)}</text>`;
  return `<div class="figbox"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(F.alt || figSay(F))}">${g}</svg></div>`;
}
function figSVG(j){
  let F; try { F = typeof j === 'string' ? JSON.parse(j) : j; } catch(e){ return ''; }
  if (F.type === 'dot') return dotSVG(F);
  if (F.type === 'hist') return histSVG(F);
  const W = F.w || 380, H = F.h || 300, pad = F.pad != null ? F.pad : 26;
  const [x0, x1, y0, y1] = F.box || [-10, 10, -10, 10];
  const sc = Math.min((W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (y1 - y0));
  const ox = (W - sc * (x1 - x0)) / 2, oy = (H - sc * (y1 - y0)) / 2;
  const X = x => +(ox + (x - x0) * sc).toFixed(2), Y = y => +(H - oy - (y - y0) * sc).toFixed(2);
  const cid = 'fc' + Math.random().toString(36).slice(2, 8);
  const ink = '#1b1c1f', t = s => esc(String(s));
  let g = '';
  const lab = (x, y, s, at, size, italic) => {
    const off = { n:[0,-9], s:[0,15], e:[8,4], w:[-8,4], ne:[7,-7], nw:[-7,-7], se:[7,13], sw:[-7,13], c:[0,4] }[at || 'ne'] || [7,-7];
    const anchor = /e/.test(at || 'ne') && at !== 'c' ? 'start' : /w/.test(at || '') ? 'end' : 'middle';
    const it = italic === false ? '' : (/^[A-Za-z]$/.test(String(s)) ? ' font-style="italic"' : '');
    return `<text x="${X(x) + off[0]}" y="${Y(y) + off[1]}" text-anchor="${anchor}" font-size="${size || 14}"${it} class="fl">${t(s)}</text>`;
  };
  if (F.grid){
    const G = F.grid, st = G.step || 1, lb = G.label || 2;
    for (let x = Math.ceil(x0 / st) * st; x <= x1 + 1e-9; x += st) g += `<line x1="${X(x)}" x2="${X(x)}" y1="${Y(y0)}" y2="${Y(y1)}" stroke="#cdd2dc" stroke-width="${Math.abs(x) < 1e-9 ? 0 : 0.8}"/>`;
    for (let y = Math.ceil(y0 / st) * st; y <= y1 + 1e-9; y += st) g += `<line x1="${X(x0)}" x2="${X(x1)}" y1="${Y(y)}" y2="${Y(y)}" stroke="#cdd2dc" stroke-width="${Math.abs(y) < 1e-9 ? 0 : 0.8}"/>`;
    if (G.axes !== false){
      if (y0 <= 0 && y1 >= 0) g += `<line x1="${X(x0)}" x2="${X(x1) + 6}" y1="${Y(0)}" y2="${Y(0)}" stroke="${ink}" stroke-width="1.5" marker-end="url(#fa)"/>`;
      if (x0 <= 0 && x1 >= 0) g += `<line x1="${X(0)}" x2="${X(0)}" y1="${Y(y0)}" y2="${Y(y1) - 6}" stroke="${ink}" stroke-width="1.5" marker-end="url(#fa)"/>`;
      const lx = x0 <= 0 && x1 >= 0 ? X(0) : X(x0), ly = y0 <= 0 && y1 >= 0 ? Y(0) : Y(y0);
      for (let x = Math.ceil(x0 / lb) * lb; x <= x1 + 1e-9; x += lb){ if (Math.abs(x) < 1e-9) continue; g += `<text x="${X(x)}" y="${ly + 15}" text-anchor="middle" font-size="11" class="ft">${+x.toFixed(3)}</text>`; }
      for (let y = Math.ceil(y0 / lb) * lb; y <= y1 + 1e-9; y += lb){ if (Math.abs(y) < 1e-9) continue; g += `<text x="${lx - 6}" y="${Y(y) + 4}" text-anchor="end" font-size="11" class="ft">${+y.toFixed(3)}</text>`; }
      if (x0 <= 0 && x1 >= 0 && y0 <= 0 && y1 >= 0) g += `<text x="${X(0) - 6}" y="${Y(0) + 15}" text-anchor="end" font-size="12" font-style="italic" class="ft">O</text>`;
      g += `<text x="${X(x1) + 4}" y="${ly - 6}" font-size="14" font-style="italic" class="fl">${t(G.xlab || 'x')}</text><text x="${lx + 7}" y="${Y(y1) + 4}" font-size="14" font-style="italic" class="fl">${t(G.ylab || 'y')}</text>`;
    }
  }
  const clipLine = (a, b) => { // extend segment ab to the box edges
    const dx = b[0] - a[0], dy = b[1] - a[1]; const ts = [];
    if (Math.abs(dx) > 1e-12){ ts.push((x0 - a[0]) / dx, (x1 - a[0]) / dx); } if (Math.abs(dy) > 1e-12){ ts.push((y0 - a[1]) / dy, (y1 - a[1]) / dy); }
    const pts = ts.map(tt => [a[0] + dx * tt, a[1] + dy * tt]).filter(p => p[0] >= x0 - 1e-9 && p[0] <= x1 + 1e-9 && p[1] >= y0 - 1e-9 && p[1] <= y1 + 1e-9);
    if (pts.length < 2) return [a, b]; pts.sort((p, q) => (p[0] - q[0]) || (p[1] - q[1])); return [pts[0], pts[pts.length - 1]];
  };
  for (const it of (F.items || [])){
    const w = it.w || 2;
    if (it.t === 'seg'){ const [a, b] = it.p; g += `<line clip-path="url(#${cid})" x1="${X(a[0])}" y1="${Y(a[1])}" x2="${X(b[0])}" y2="${Y(b[1])}" stroke="${it.col || ink}" stroke-width="${w}" ${it.dash ? 'stroke-dasharray="6 4"' : ''} ${it.arrow === 'end' || it.arrow === 'both' ? 'marker-end="url(#fa)"' : ''} ${it.arrow === 'both' ? 'marker-start="url(#fa2)"' : ''} stroke-linecap="round"/>`; }
    else if (it.t === 'line'){ const [a, b] = clipLine(it.p[0], it.p[1]); const sh = 0.035 * (x1 - x0); const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L; const A = [a[0] + ux * sh, a[1] + uy * sh], B = [b[0] - ux * sh, b[1] - uy * sh]; g += `<line x1="${X(A[0])}" y1="${Y(A[1])}" x2="${X(B[0])}" y2="${Y(B[1])}" stroke="${it.col || ink}" stroke-width="${w}" marker-end="url(#fa)" marker-start="url(#fa2)" ${it.dash ? 'stroke-dasharray="6 4"' : ''}/>`; if (it.lab) g += lab(B[0], B[1], it.lab, it.at || 'e', 14); }
    else if (it.t === 'poly'){ g += `<polygon points="${it.p.map(p => X(p[0]) + ',' + Y(p[1])).join(' ')}" fill="${it.fill || 'none'}" stroke="${it.col || ink}" stroke-width="${w}" stroke-linejoin="round" ${it.dash ? 'stroke-dasharray="6 4"' : ''}/>`; }
    else if (it.t === 'circle'){ g += `<circle cx="${X(it.c[0])}" cy="${Y(it.c[1])}" r="${(it.r * sc).toFixed(2)}" fill="${it.fill || 'none'}" stroke="${it.col || ink}" stroke-width="${w}" ${it.dash ? 'stroke-dasharray="6 4"' : ''}/>`; }
    else if (it.t === 'arc'){ const a0 = it.a0 * Math.PI / 180, a1 = it.a1 * Math.PI / 180, r = it.r; const p0 = [it.c[0] + r * Math.cos(a0), it.c[1] + r * Math.sin(a0)], p1 = [it.c[0] + r * Math.cos(a1), it.c[1] + r * Math.sin(a1)]; let sw = ((it.a1 - it.a0) % 360 + 360) % 360; const large = sw > 180 ? 1 : 0; g += `<path d="M${X(p0[0])},${Y(p0[1])} A${(r * sc).toFixed(2)},${(r * sc).toFixed(2)} 0 ${large} 0 ${X(p1[0])},${Y(p1[1])}${it.fill ? ` L${X(it.c[0])},${Y(it.c[1])} Z` : ''}" fill="${it.fill || 'none'}" stroke="${it.col || ink}" stroke-width="${w}"/>`; }
    else if (it.t === 'curve'){ const runs = [[]]; it.p.forEach(p => { if (isFinite(p[1]) && p[1] >= y0 - (y1 - y0) && p[1] <= y1 + (y1 - y0)) runs[runs.length - 1].push(p); else if (runs[runs.length - 1].length) runs.push([]); }); runs.filter(rn => rn.length > 1).forEach(rn => { g += `<polyline clip-path="url(#${cid})" points="${rn.map(p => X(p[0]) + ',' + Y(p[1])).join(' ')}" fill="none" stroke="${it.col || ink}" stroke-width="${it.w || 2.4}" stroke-linejoin="round" ${it.dash ? 'stroke-dasharray="6 4"' : ''}/>`; }); }
    else if (it.t === 'pt'){ g += `<circle cx="${X(it.p[0])}" cy="${Y(it.p[1])}" r="${it.r || 4}" fill="${it.hollow ? '#fff' : (it.col || ink)}" stroke="${it.col || ink}" stroke-width="1.6"/>`; if (it.lab != null) g += lab(it.p[0], it.p[1], it.lab, it.at, 14); }
    else if (it.t === 'txt'){ g += `<text x="${X(it.p[0])}" y="${Y(it.p[1])}" text-anchor="${it.anchor || 'middle'}" font-size="${it.size || 14}" ${it.it ? 'font-style="italic"' : ''} class="fl">${t(it.s)}</text>`; }
    else if (it.t === 'ang'){
      const v = it.v, r = it.r || 0.6 * (x1 - x0) / 10;
      let a = Math.atan2(it.a[1] - v[1], it.a[0] - v[0]), b = Math.atan2(it.b[1] - v[1], it.b[0] - v[0]);
      let d = b - a; while (d <= -Math.PI) d += 2 * Math.PI; while (d > Math.PI) d -= 2 * Math.PI;
      if (it.right){ const ux = Math.cos(a), uy = Math.sin(a), vx = Math.cos(b), vy = Math.sin(b), s2 = r * 0.75; const P = [v[0] + ux * s2, v[1] + uy * s2], Q = [v[0] + (ux + vx) * s2, v[1] + (uy + vy) * s2], R = [v[0] + vx * s2, v[1] + vy * s2]; g += `<polyline points="${X(P[0])},${Y(P[1])} ${X(Q[0])},${Y(Q[1])} ${X(R[0])},${Y(R[1])}" fill="none" stroke="${ink}" stroke-width="1.4"/>`; }
      else { const p0 = [v[0] + r * Math.cos(a), v[1] + r * Math.sin(a)], p1 = [v[0] + r * Math.cos(a + d), v[1] + r * Math.sin(a + d)]; g += `<path d="M${X(p0[0])},${Y(p0[1])} A${(r * sc).toFixed(2)},${(r * sc).toFixed(2)} 0 0 ${d > 0 ? 0 : 1} ${X(p1[0])},${Y(p1[1])}" fill="none" stroke="${ink}" stroke-width="1.3"/>`; }
      if (it.lab){ const m = a + d / 2, rr = r * (it.lr || 1.75); g += `<text x="${X(v[0] + rr * Math.cos(m))}" y="${Y(v[1] + rr * Math.sin(m)) + 4}" text-anchor="middle" font-size="13" class="fl">${t(it.lab)}</text>`; }
    }
    else if (it.t === 'tick'){ const [a, b] = it.p, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, s2 = 0.18 * (x1 - x0) / 10; for (let i = 0; i < (it.n || 1); i++){ const o = (i - ((it.n || 1) - 1) / 2) * s2 * 0.8; g += `<line x1="${X(mx + ux * o - nx * s2)}" y1="${Y(my + uy * o - ny * s2)}" x2="${X(mx + ux * o + nx * s2)}" y2="${Y(my + uy * o + ny * s2)}" stroke="${ink}" stroke-width="1.4"/>`; } }
    else if (it.t === 'dim'){ const [a, b] = it.p, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, off = it.off != null ? it.off : 0.45 * (x1 - x0) / 10; g += `<text x="${X(mx + nx * off)}" y="${Y(my + ny * off) + 5}" text-anchor="middle" font-size="${it.size || 14}" class="fl">${t(it.s)}</text>`; }
  }
  const note = F.note ? `<div class="fignote">${esc(F.note)}</div>` : '';
  return `<div class="figbox"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(F.alt || figSay(F))}"><defs><clipPath id="${cid}"><rect x="${X(x0) - 6}" y="${Y(y1) - 10}" width="${X(x1) - X(x0) + 18}" height="${Y(y0) - Y(y1) + 16}"/></clipPath><marker id="fa" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="${ink}"/></marker><marker id="fa2" viewBox="0 0 10 10" refX="2" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M10,0 L0,5 L10,10 z" fill="${ink}"/></marker></defs>${g}</svg>${note}</div>`;
}
const GEN = (() => {
  function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const ri = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b){ [a, b] = [b, a % b]; } return a || 1; };
  function frac(n, d){ if (d < 0){ n = -n; d = -d; } const g = gcd(n, d); return [n / g, d / g]; }
  function fracStr(n, d){ const [a, b] = frac(n, d); return b === 1 ? String(a) : a + '/' + b; }
  function fracTex(n, d){ const [a, b] = frac(n, d); if (b === 1) return String(a); return (a < 0 ? '-' : '') + '\\frac{' + Math.abs(a) + '}{' + b + '}'; }
  function trunc(x, k){ const s = x < 0 ? '-' : ''; const v = Math.abs(x); const f = Math.pow(10, k); return s + String(Math.floor(v * f + 1e-9) / f); }
  function round(x, k){ return String(Math.round(x * Math.pow(10, k)) / Math.pow(10, k)); }
  // every accepted typed form for n/d: the fraction, and SAT-style decimals (filling all slots)
  function sprKeys(n, d){ // the fraction plus the decimal entries the SAT accepts (fill every slot: .6666 .6667 0.666 0.667)
    const [a, b] = frac(n, d); if (b === 1) return [String(a)];
    const v = a / b, neg = v < 0, av = Math.abs(v), ip = Math.floor(av), out = new Set([fracStr(a, b)]);
    const ex = String(av); if (ex.length <= 5) out.add((neg ? '-' : '') + ex);
    const forms = ip === 0 ? [['', 4], ['0', 3]] : [[String(ip), 5 - String(ip).length - 1]];
    for (const [lead, dec] of forms){ if (dec <= 0) continue; const f = Math.pow(10, dec);
      for (const w of [Math.floor(av * f + 1e-9), Math.round(av * f)]){ const ipart = Math.floor(w / f), fpart = String(w % f).padStart(dec, '0'); const L = ip === 0 ? lead : String(ipart); out.add((neg ? '-' : '') + L + '.' + fpart); } }
    return Array.from(out);
  }
  const num = x => Number.isInteger(x) ? String(x) : String(Math.round(x * 10000) / 10000);
  const sgn = (c, first) => c < 0 ? (first ? '-' : ' - ') + Math.abs(c) : (first ? '' : ' + ') + c;
  const coefX = (c, v, first) => { if (c === 0) return ''; const a = Math.abs(c); const s = c < 0 ? (first ? '-' : ' - ') : (first ? '' : ' + '); return s + (a === 1 ? '' : a) + v; };
  function poly(cs, v){ // cs: [[coef, power], ...] high to low
    let out = '', first = true;
    for (const [c, p] of cs){ if (c === 0) continue; const term = p === 0 ? String(Math.abs(c)) : (Math.abs(c) === 1 ? '' : Math.abs(c)) + v + (p > 1 ? '^{' + p + '}' : '');
      out += (c < 0 ? (first ? '-' : ' - ') : (first ? '' : ' + ')) + term; first = false; }
    return out || '0';
  }
  // multiple choice from a key and trap values (strings), letters shuffled
  function mc(r, keyStr, traps){
    const seen = new Set([keyStr]); const opts = [keyStr];
    for (const t of traps){ if (opts.length >= 4) break; if (t == null || seen.has(t)) continue; seen.add(t); opts.push(t); }
    if (opts.length < 4) return null;
    for (let i = opts.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; }
    return { choices: opts, answer: 'ABCD'[opts.indexOf(keyStr)] };
  }
  const T = [];
  const add = (o) => T.push(o);

  /* ---------- Advanced Math ---------- */
  add({ id:'expgrow', domain:'Advanced Math', skill:'Exponential functions', tier:4, t:[75,150], trap:'Answered the wrong quantity (growth per the wrong interval)',
    make(r){
      const base = pick(r, [[1.1,'1.10'],[1.2,'1.20'],[1.3,'1.30'],[1.5,'1.50'],[0.9,'0.90'],[0.8,'0.80'],[0.6,'0.60']]);
      const k = pick(r, [2,3,4,5]), j = pick(r, [2,2,3]), m = k * j, a = pick(r, [12,15,20,27,40,64,80]);
      const grow = base[0] > 1, factor = Math.pow(base[0], j), p = Math.round(Math.abs(factor - 1) * 10000) / 100;
      const verb = grow ? 'increases' : 'decreases';
      const per = Math.round(Math.abs(base[0] - 1) * 100);
      const prompt = `$f(x) = ${a}(${base[1]})^{\\frac{x}{${k}}}$<br><br>For the given function $f$, the value of $f(x)$ ${verb} by $p\\%$ for every increase of $x$ by ${m}. What is the value of $p$?`;
      const expl = `Every increase of $x$ by ${k} multiplies $f(x)$ by ${base[1]}. An increase of ${m} is ${j} of those steps, so $f(x)$ is multiplied by $(${base[1]})^{${j}} = ${num(factor)}$. ${grow ? `That is ${num(p)}% more than before` : `That keeps ${num(factor * 100)}% of the value, a decrease of ${num(p)}%`}, so $p = ${num(p)}$.<br><br><b>Traps:</b> ${per} is the change for an increase of ${k}, not ${m}. ${j * per} assumes the percents add; growth compounds. ${grow ? num(factor * 100) + ' is the new value as a percent of the old, not the increase.' : ''}`;
      if (r() < 0.45){ const o = mc(r, num(p), [String(per), String(j * per), num(Math.round(factor * 10000) / 100), String(Math.round(per * m / k * 10) / 10 + 1)]); if (o) return Object.assign({ prompt, explanation: expl, _p:{a,b:base[0],k,m,p} }, o); }
      return { prompt, choices:null, answer:[num(p)], explanation: expl, _p:{a,b:base[0],k,m,p} };
    } });

  add({ id:'vietak', domain:'Advanced Math', skill:'Quadratic equations', tier:4, t:[80,160], trap:'Reported the sum instead of k',
    make(r){
      const A = pick(r, [16,24,32,36,48,64,72]); const m = pick(r, [2,3,4,6,8]); const p = pick(r, [2,3,4,5]), q = pick(r, [1,3,5,7]);
      const Bc = m * p, Bd = m * q, Cc = pick(r, [1,2,3,5]);
      const prompt = `$${A}x^{2} - (${Bc}a + ${Bd}b)x + ${Cc}ab = 0$<br><br>In the given equation, $a$ and $b$ are positive constants. The sum of the solutions to the equation is $k(${p}a + ${q}b)$, where $k$ is a constant. What is the value of $k$?`;
      const [kn, kd] = frac(m, A);
      const expl = `For $Ax^{2} + Bx + C = 0$, the sum of the solutions is $-\\frac{B}{A}$. Here that's $\\frac{${Bc}a + ${Bd}b}{${A}} = \\frac{${m}(${p}a + ${q}b)}{${A}}$, so $k = ${fracTex(m, A)}$${kd > 1 ? ' (about ' + trunc(kn / kd, 4) + ')' : ''}.<br><br><b>Trap:</b> plugging in numbers for $a$ and $b$ gives the <i>sum</i>, not $k$. Factor out $(${p}a + ${q}b)$ and read what's left. The product of the solutions ($\\frac{C}{A}$) is the other common slip.`;
      return { prompt, choices:null, answer: sprKeys(m, A), explanation: expl, _p:{A,Bc,Bd,Cc,p,q,kv:m/A} };
    } });

  add({ id:'tangent', domain:'Advanced Math', skill:'Nonlinear systems', tier:4, t:[110,200], trap:'Discriminant set-up / sign of the slope',
    make(r){
      const a = pick(r, [1,2,3,4,6]);
      const t = pick(r, [1,2,3]); const d = a * t * t; const q = ri(r, -9, 9); const c = q + d; const mval = 2 * a * t; // m^2 = 4a(c - q) = (2at)^2
      const prompt = `In the $xy$-plane, the graph of $y = ${a === 1 ? '' : a}x^{2}${sgn(c)}$ and the line $y = mx${sgn(q)}$, where $m$ is a positive constant, intersect at exactly one point. What is the value of $m$?`;
      const expl = `Set the equations equal: $${a === 1 ? '' : a}x^{2}${sgn(c)} = mx${sgn(q)}$, so $${a === 1 ? '' : a}x^{2} - mx${sgn(c - q)} = 0$. Exactly one intersection means the discriminant is 0: $m^{2} - 4(${a})(${c - q}) = 0$, so $m^{2} = ${4 * a * (c - q)}$ and $m = \\pm${mval}$. $m$ is positive, so $m = ${mval}$.<br><br><b>Traps:</b> using $c$ instead of $c - q$ (forgetting to move the line's intercept over), and dropping the "positive" condition.`;
      return { prompt, choices:null, answer:[String(mval)], explanation: expl, _p:{a,c,q,m:mval} };
    } });

  add({ id:'nosolk', domain:'Advanced Math', skill:'Quadratic equations', tier:4, t:[90,170], trap:'Strict-inequality boundary',
    make(r){
      // x(kx - B) = -C  ->  kx^2 - Bx + C = 0, no real solution iff B^2 - 4kC < 0  iff k > B^2/(4C)
      const C = pick(r, [4,8,9,12,16]); const B = pick(r, [24,28,36,40,48,56]); const bound = B * B / (4 * C);
      const ans = Number.isInteger(bound) ? bound + 1 : Math.ceil(bound);
      const prompt = `$x(kx - ${B}) = -${C}$<br><br>In the given equation, $k$ is an integer constant. If the equation has no real solution, what is the least possible value of $k$?`;
      const expl = `Rewrite as $kx^{2} - ${B}x + ${C} = 0$. No real solution means the discriminant is negative: $${B}^{2} - 4(k)(${C}) < 0$, so $${B * B} < ${4 * C}k$ and $k > ${num(Math.round(bound * 1000) / 1000)}$. The least integer greater than that is ${ans}.<br><br><b>Trap:</b> ${Number.isInteger(bound) ? `at $k = ${bound}$ the discriminant is exactly 0, which gives ONE real solution, not none. ` : `rounding down to ${Math.floor(bound)} makes the discriminant positive.`}`;
      return { prompt, choices:null, answer:[String(ans)], explanation: expl, _p:{B,C,ans} };
    } });

  add({ id:'remainder', domain:'Advanced Math', skill:'Polynomials', tier:3, t:[70,140], trap:'Plugged in −r instead of r',
    make(r){
      const rr = pick(r, [2,3,-2,-3,4]); const a3 = pick(r, [1,2,3]); const a1 = ri(r, -6, 6) || 5; const a0 = ri(r, -9, 9);
      const k = ri(r, 2, 9); const R = a3 * rr ** 3 - k * rr * rr + a1 * rr + a0;
      const div = rr > 0 ? `x - ${rr}` : `x + ${-rr}`;
      const prompt = `$p(x) = ${poly([[a3,3]], 'x')} - kx^{2}${coefX(a1, 'x')}${a0 ? sgn(a0) : ''}$<br><br>In the polynomial $p$, $k$ is a constant. When $p(x)$ is divided by $${div}$, the remainder is $${R}$. What is the value of $k$?`;
      const val = a3 * rr ** 3 + a1 * rr + a0;
      const expl = `By the remainder theorem, the remainder when dividing by $${div}$ is $p(${rr})$. So $${a3 * rr ** 3}${sgn(a1 * rr)}${sgn(a0)} - k(${rr * rr}) = ${R}$, which gives $${val} - ${rr * rr}k = ${R}$ and $k = ${k}$.<br><br><b>Trap:</b> the root of $${div}$ is $x = ${rr}$, not $${-rr}$.`;
      return { prompt, choices:null, answer:[String(k)], explanation: expl, _p:{a3,a1,a0,rr,R,k} };
    } });

  add({ id:'extraneous', domain:'Advanced Math', skill:'Radical equations', tier:4, t:[110,200], trap:'Kept the extraneous root',
    make(r){
      for (let tries = 0; tries < 50; tries++){
        const c = ri(r, 1, 6), rt = c + ri(r, 1, 7), s = c - ri(r, 1, 6); const a = rt + s - 2 * c, b = c * c - rt * s;
        if (a <= 0 || b === 0) continue;
        const prompt = `$\\sqrt{${a === 1 ? '' : a}x${sgn(b)}} = x - ${c}$<br><br>What is the solution to the given equation?`;
        const expl = `Square both sides: $${a === 1 ? '' : a}x${sgn(b)} = x^{2} - ${2 * c}x + ${c * c}$, so $x^{2} - ${2 * c + a}x${c * c - b ? sgn(c * c - b) : ''} = 0$, which factors as $${s === 0 ? 'x' : ''}(x - ${rt})${s === 0 ? '' : '(x ' + (s < 0 ? '+ ' + (-s) : '- ' + s) + ')'} = 0$. Check both in the ORIGINAL equation: the right side $x - ${c}$ can't be negative. At $x = ${s}$ it's $${s - c}$, so ${s} is extraneous. At $x = ${rt}$: $\\sqrt{${a * rt + b}} = ${rt - c}$ ✓. The solution is ${rt}.<br><br><b>Trap:</b> squaring creates a root that doesn't satisfy the original. Always check the side that must be nonnegative.`;
        if (r() < 0.5){ const o = mc(r, `$${rt}$ only`, [`$${s}$ only`, `$${s}$ and $${rt}$`, `$${rt + s}$ only`]); if (o) return Object.assign({ prompt: prompt.replace('What is the solution to the given equation?', 'Which of the following is the set of all solutions to the given equation?'), explanation: expl, _p:{a,b,c,rt,s} }, o); }
        return { prompt, choices:null, answer:[String(rt)], explanation: expl, _p:{a,b,c,rt,s} };
      }
      return null;
    } });

  add({ id:'vertexshift', domain:'Advanced Math', skill:'Quadratic functions', tier:4, t:[90,170], trap:'Shifted the wrong direction',
    make(r){
      const a = pick(r, [1,2,3,-1,-2]), h = ri(r, -6, 7) || 3, k = ri(r, -9, 9), p = pick(r, [2,3,4,5,-2,-3,-4]), q = ri(r, 2, 9);
      const B = -2 * a * h, C = a * h * h + k;
      const ask = r() < 0.5 ? 'x' : 'y';
      const gx = h - p, gy = k - q;
      const prompt = `$f(x) = ${poly([[a,2],[B,1],[C,0]], 'x')}$<br><br>The function $g$ is defined by $g(x) = f(x ${p > 0 ? '+ ' + p : '- ' + (-p)}) - ${q}$. In the $xy$-plane, the graph of $y = g(x)$ is a parabola. What is the ${ask}-coordinate of its vertex?`;
      const key = ask === 'x' ? gx : gy;
      const expl = `Complete the square: $f(x) = ${a === 1 ? '' : a === -1 ? '-' : a}(x ${h < 0 ? '+ ' + (-h) : '- ' + h})^{2}${sgn(k)}$, so $f$'s vertex is $(${h}, ${k})$. Replacing $x$ with $x ${p > 0 ? '+ ' + p : '- ' + (-p)}$ shifts the graph ${p > 0 ? 'LEFT' : 'RIGHT'} by ${Math.abs(p)}; subtracting ${q} shifts it down ${q}. The vertex of $g$ is $(${gx}, ${gy})$, so the ${ask}-coordinate is ${key}.<br><br><b>Trap:</b> $f(x + c)$ moves the graph left, not right.`;
      const traps = ask === 'x' ? [String(h + p), String(h), String(-h - p)] : [String(k + q), String(k), String(-gy)];
      const o = mc(r, String(key), traps); if (o) return Object.assign({ prompt, explanation: expl, _p:{a,B,C,p,q,ask,key} }, o);
      return { prompt, choices:null, answer:[String(key)], explanation: expl, _p:{a,B,C,p,q,ask,key} };
    } });

  add({ id:'expsystem', domain:'Advanced Math', skill:'Exponents', tier:4, t:[90,170], trap:'Rewrote one base wrong',
    make(r){
      const a = ri(r, 2, 12), b = ri(r, 1, 6) * (r() < 0.3 ? -1 : 1);
      const N = a + 2 * b, M = a - 3 * b; // 2^a * 4^b = 2^N ; 3^a / 27^b = 3^M
      const ask = pick(r, ['ab', 'a+b', 'a/b']);
      const val = ask === 'ab' ? [a * b, 1] : ask === 'a+b' ? [a + b, 1] : frac(a, b);
      const prompt = `$2^{a} \\cdot 4^{b} = 2^{${N}}$<br>$\\frac{3^{a}}{27^{b}} = 3^{${M}}$<br><br>In the given system of equations, $a$ and $b$ are constants. What is the value of ${ask === 'ab' ? '$ab$' : ask === 'a+b' ? '$a + b$' : '$\\frac{a}{b}$'}?`;
      const expl = `Rewrite with matching bases: $4^{b} = 2^{2b}$ and $27^{b} = 3^{3b}$. So $a + 2b = ${N}$ and $a - 3b = ${M}$. Subtract: $5b = ${N - M}$, so $b = ${b}$ and $a = ${a}$. ${ask === 'ab' ? '$ab = ' + a * b + '$' : ask === 'a+b' ? '$a + b = ' + (a + b) + '$' : '$\\frac{a}{b} = ' + fracTex(a, b) + '$'}.<br><br><b>Traps:</b> writing $4^{b}$ as $2^{b+2}$ or $27^{b}$ as $3^{b+3}$ (exponents multiply when you rewrite a base), and answering $a$ or $b$ instead of the asked combination.`;
      return { prompt, choices:null, answer: sprKeys(val[0], val[1]), explanation: expl, _p:{a,b,N,M,ask,v:val[0]/val[1]} };
    } });

  add({ id:'polycoef', domain:'Advanced Math', skill:'Polynomial identities', tier:4, t:[100,180], trap:'Matched the wrong coefficient',
    make(r){
      const a = pick(r, [2,3,4,5]), c = pick(r, [2,3,-2,-3,5]), d = pick(r, [2,3,4,5]), b = ri(r, 1, 7) * pick(r, [1,-1]), e = pick(r, [2,3,4,-4,5,7]);
      // (ax + c)(dx^2 - bx + e) = ad x^3 + (-ab + cd) x^2 + (ae - cb) x + ce
      const c3 = a * d, c2 = -a * b + c * d, c1 = a * e - c * b, c0 = c * e;
      const ask = pick(r, ['ab', 'a+b']); const key = ask === 'ab' ? a * b : a + b;
      const prompt = `$(ax ${c < 0 ? '- ' + (-c) : '+ ' + c})(${d}x^{2} - bx ${e < 0 ? '- ' + (-e) : '+ ' + e}) = ${poly([[c3,3],[c2,2],[c1,1],[c0,0]], 'x')}$<br><br>The equation above is true for all $x$, where $a$ and $b$ are constants. What is the value of ${ask === 'ab' ? '$ab$' : '$a + b$'}?`;
      const expl = `Match coefficients. $x^{3}$: $${d}a = ${c3}$, so $a = ${a}$. $x^{2}$: $-ab + ${c * d} = ${c2}$, so $ab = ${a * b}$ and $b = ${b}$. Check with $x$: $${a}(${e}) - (${c})(${b}) = ${c1}$ ✓. ${ask === 'ab' ? '$ab = ' + key + '$' : '$a + b = ' + key + '$'}.<br><br><b>Trap:</b> the $x^{2}$ term gets contributions from TWO products ($ax \\cdot (-bx)$ and $${c} \\cdot ${d}x^{2}$). Missing the second one gives the wrong value.`;
      const o = mc(r, String(key), ask === 'ab' ? [String(-c2), String(c2 + c * d), String(a * b + c * d), String(Math.abs(c1))] : [String(a - b), String(a * b), String(-c2 + a)]);
      if (o && r() < 0.6) return Object.assign({ prompt, explanation: expl, _p:{a,b,c,d,e,c3,c2,c1,c0,ask,key} }, o);
      return { prompt, choices:null, answer:[String(key)], explanation: expl, _p:{a,b,c,d,e,c3,c2,c1,c0,ask,key} };
    } });

  add({ id:'factorcheck', domain:'Advanced Math', skill:'Factoring', tier:3, t:[80,160], trap:'Sign trap in the factor',
    make(r){
      const m = pick(r, [2,3,4,5]), s = ri(r, 2, 9) * pick(r, [1,-1]), t = ri(r, 2, 11) * pick(r, [1,-1]);
      if (gcd(m, Math.abs(s)) !== 1) return null;
      // (mx + s)(x + t) = m x^2 + (mt + s) x + st
      const P = m, Q = m * t + s, R = s * t;
      const iTrue = r() < 0.5, iiTrue = r() < 0.5;
      const f1 = iTrue ? `x ${t < 0 ? '- ' + (-t) : '+ ' + t}` : `x ${t < 0 ? '+ ' + (-t) : '- ' + t}`;
      const f2 = iiTrue ? `${m}x ${s < 0 ? '- ' + (-s) : '+ ' + s}` : `${m}x ${s < 0 ? '+ ' + (-s) : '- ' + s}`;
      const key = iTrue && iiTrue ? 'I and II' : iTrue ? 'I only' : iiTrue ? 'II only' : 'Neither I nor II';
      const opts = ['I only', 'II only', 'I and II', 'Neither I nor II'];
      const prompt = `Which of the following expressions is(are) a factor of $${poly([[P,2],[Q,1],[R,0]], 'x')}$?<br><br>I. $${f1}$<br>II. $${f2}$`;
      const expl = `Find two numbers with product $${P}(${R}) = ${P * R}$ and sum $${Q}$: they're $${m * t}$ and $${s}$. Split and group: $${poly([[P,2],[Q,1],[R,0]], 'x')} = (${m}x ${s < 0 ? '- ' + (-s) : '+ ' + s})(x ${t < 0 ? '- ' + (-t) : '+ ' + t})$. So I is ${iTrue ? 'a factor' : 'NOT a factor (sign is flipped)'} and II is ${iiTrue ? 'a factor' : 'NOT a factor (sign is flipped)'}.<br><br><b>Fast check:</b> a factor $x - c$ means $x = c$ makes the expression 0. Plug in the root of each choice. <b>And copy the expression once, carefully.</b> Your QB miss was a mistyped expression.`;
      return { prompt, choices: opts, answer: 'ABCD'[opts.indexOf(key)], explanation: expl, _p:{P,Q,R,iTrue,iiTrue,f1t:t,s,m,key} };
    } });

  add({ id:'absval', domain:'Advanced Math', skill:'Absolute value', tier:3, t:[60,120], trap:'Dropped the negative case',
    make(r){
      const k = pick(r, [2,3,4]), b = pick(r, [2,3,5]), c = ri(r, 3, 15), inner = ri(r, 4, 12), d = ri(r, 1, 9);
      // k|bx - c| - d = k*inner - d
      const rhs = k * inner - d; const x1 = (c + inner) / b, x2 = (c - inner) / b;
      const ask = pick(r, ['sum', 'positive', 'product']);
      if (ask === 'positive' && (x1 > 0) === (x2 > 0)) return null;
      const keyNum = ask === 'sum' ? [2 * c, b] : ask === 'product' ? [(c + inner) * (c - inner), b * b] : (x1 > 0 ? [c + inner, b] : [c - inner, b]);
      const prompt = `$${k}|${b}x - ${c}| - ${d} = ${rhs}$<br><br>What is the ${ask === 'sum' ? 'sum of the solutions' : ask === 'product' ? 'product of the solutions' : 'positive solution'} to the given equation?`;
      const expl = `Isolate the absolute value: $${k}|${b}x - ${c}| = ${rhs + d}$, so $|${b}x - ${c}| = ${inner}$. Two cases: $${b}x - ${c} = ${inner}$ gives $x = ${fracTex(c + inner, b)}$; $${b}x - ${c} = -${inner}$ gives $x = ${fracTex(c - inner, b)}$. ${ask === 'sum' ? 'Sum' : ask === 'product' ? 'Product' : 'Positive one'}: $${fracTex(keyNum[0], keyNum[1])}$.<br><br><b>Trap:</b> forgetting the negative case, or answering one solution when the question asks for the ${ask}.`;
      return { prompt, choices:null, answer: sprKeys(keyNum[0], keyNum[1]), explanation: expl, _p:{k,b,c,d,rhs,ask,v:keyNum[0]/keyNum[1]} };
    } });

  /* ---------- Algebra ---------- */
  add({ id:'infratio', domain:'Algebra', skill:'Systems of linear equations', tier:4, t:[90,170], trap:'Missed "infinitely many"',
    make(r){
      const p = ri(r, 1, 7), q = pick(r, [3,4,5,7,9]), s1 = ri(r, 2, 9), s2 = pick(r, [3,5,7,8]), t1 = ri(r, 1, 5), t2 = pick(r, [3,7,9,11]);
      if (gcd(p, q) !== 1 || gcd(s1, s2) !== 1 || gcd(t1, t2) !== 1) return null;
      const u = pick(r, ['5/2', '3', '7/4', '6']);
      const kind = r() < 0.6 ? 'infinitely many solutions' : 'no solution';
      const prompt = `$\\frac{${p}}{${q}}x + \\frac{${s1}}{${s2}}y = \\frac{${t1}}{${t2}}$<br>$gx + ky = ${u.includes('/') ? '\\frac{' + u.split('/')[0] + '}{' + u.split('/')[1] + '}' : u}$<br><br>In the given system of equations, $g$ and $k$ are nonzero constants. If the system has ${kind}, what is the value of $\\frac{g}{k}$?`;
      const [n, d] = frac(p * s2, q * s1);
      const expl = `Both "infinitely many solutions" and "no solution" need the two lines to be PARALLEL (same slope), so the coefficients of $x$ and $y$ must be in the same ratio: $\\frac{g}{k} = \\frac{${p}/${q}}{${s1}/${s2}} = ${fracTex(p * s2, q * s1)}$. (The constants decide which of the two cases you're in; the ratio $g/k$ is the same.)<br><br><b>Trap:</b> solving for a point (there isn't one) or flipping the ratio to $\\frac{k}{g} = ${fracTex(q * s1, p * s2)}$.`;
      return { prompt, choices:null, answer: sprKeys(n, d), explanation: expl, _p:{p,q,s1,s2,v:n/d} };
    } });

  add({ id:'nosolparam', domain:'Algebra', skill:'Systems of linear equations', tier:3, t:[75,150], trap:'Set the constants equal instead of the slopes',
    make(r){
      const a = ri(r, 2, 9), b = ri(r, 2, 9) * pick(r, [1,-1]), c = ri(r, 1, 20), mult = pick(r, [2,3,4,5]), d = a * mult;
      const k = b * mult, e = c * mult + ri(r, 1, 6);
      const prompt = `$${a}x ${b < 0 ? '- ' + (-b) : '+ ' + b}y = ${c}$<br>$${d}x + ky = ${e}$<br><br>In the given system of equations, $k$ is a constant. If the system has no solution, what is the value of $k$?`;
      const expl = `No solution means parallel, distinct lines: the second equation's left side must be a multiple of the first's, but its right side must not be. $${d} = ${mult} \\cdot ${a}$, so $k = ${mult}(${b}) = ${k}$. Check the constants: $${mult} \\cdot ${c} = ${mult * c} \\ne ${e}$ ✓, so the lines are distinct.<br><br><b>Trap:</b> scaling by $\\frac{${e}}{${c}}$ (the constants) instead of $\\frac{${d}}{${a}}$ (the $x$-coefficients).`;
      return { prompt, choices:null, answer:[String(k)], explanation: expl, _p:{a,b,c,d,k,e} };
    } });

  add({ id:'ineqbound', domain:'Algebra', skill:'Linear inequalities', tier:3, t:[60,130], trap:'Boundary integer',
    make(r){
      const a = pick(r, [2,3,5]), b = pick(r, [3,4,6]), c = ri(r, 1, 9), d = ri(r, 1, 12); // (a/b)x - c < (1/b')..
      // inequality: (a/b)x - c < x/2 + d  -> x(a/b - 1/2) < c + d
      const coef = [2 * a - b, 2 * b]; if (coef[0] <= 0) return null;
      const bound = (c + d) * coef[1] / coef[0];
      const strict = r() < 0.65, ask = 'greatest';
      let ans = strict ? (Number.isInteger(bound) ? bound - 1 : Math.floor(bound)) : Math.floor(bound + 1e-9);
      const prompt = `$\\frac{${a}}{${b}}x - ${c} ${strict ? '<' : '\\le'} \\frac{x}{2} + ${d}$<br><br>What is the ${ask} integer value of $x$ that satisfies the given inequality?`;
      const expl = `Collect $x$ terms: $(\\frac{${a}}{${b}} - \\frac{1}{2})x ${strict ? '<' : '\\le'} ${c + d}$, so $\\frac{${coef[0]}}{${coef[1]}}x ${strict ? '<' : '\\le'} ${c + d}$ and $x ${strict ? '<' : '\\le'} ${fracTex((c + d) * coef[1], coef[0])}$${Number.isInteger(bound) ? '' : ' (about ' + trunc(bound, 2) + ')'}. The greatest integer is ${ans}.<br><br><b>Trap:</b> ${strict && Number.isInteger(bound) ? `the boundary ${bound} itself fails a strict inequality.` : 'rounding up past the boundary. Test the integer you pick in the original inequality.'}`;
      return { prompt, choices:null, answer:[String(ans)], explanation: expl, _p:{a,b,c,d,strict,ans} };
    } });

  add({ id:'catchup', domain:'Algebra', skill:'Linear equations (rates)', tier:4, t:[100,180], trap:'Units (hours vs. minutes) / measured from the wrong start',
    make(r){
      const v1 = pick(r, [40,45,48,50,60]), v2 = v1 + pick(r, [10,12,15,20,30]), hMin = pick(r, [20,30,40,45]);
      const lead = v1 * hMin / 60; const tHours = lead / (v2 - v1); const tMin = tHours * 60;
      if (!Number.isInteger(tMin)) return null;
      const prompt = `A bus leaves a station traveling at a constant speed of ${v1} miles per hour. ${hMin} minutes later, a car leaves the same station and follows the same route at a constant speed of ${v2} miles per hour. How many <b>minutes</b> after the car leaves the station will it catch up to the bus?`;
      const expl = `In ${hMin} minutes ($\\frac{${hMin}}{60}$ hour) the bus gets a head start of $${v1} \\cdot \\frac{${hMin}}{60} = ${num(lead)}$ miles. The car closes the gap at $${v2} - ${v1} = ${v2 - v1}$ miles per hour, so it needs $\\frac{${num(lead)}}{${v2 - v1}} = ${num(tHours)}$ hours, which is ${tMin} minutes.<br><br><b>Traps:</b> answering in hours (${num(tHours)}), or adding the ${hMin}-minute head start (${tMin + hMin} is the time since the BUS left).`;
      if (r() < 0.5){ const o = mc(r, String(tMin), [num(tHours), String(tMin + hMin), String(Math.round(v1 * hMin / v2))]); if (o) return Object.assign({ prompt, explanation: expl, _p:{v1,v2,hMin,tMin} }, o); }
      return { prompt, choices:null, answer:[String(tMin)], explanation: expl, _p:{v1,v2,hMin,tMin} };
    } });

  add({ id:'paramline', domain:'Algebra', skill:'Linear equations in two variables', tier:4, t:[90,170], trap:'Sign error in the parameter form',
    make(r){
      const a = ri(r, 2, 7), b = ri(r, 2, 7), c = ri(r, 3, 19); if (gcd(a, b) !== 1) return null;
      const F = (n, d) => fracTex(n, d);
      const yOf = (sgnr) => `${sgnr}\\frac{${a}r}{${b}} + ${F(c, b)}`;
      const key = `$\\left(r, -\\frac{${a}r}{${b}} + ${F(c, b)}\\right)$`;
      const traps = [`$\\left(r, \\frac{${a}r}{${b}} + ${F(c, b)}\\right)$`, `$\\left(r, -\\frac{${b}r}{${a}} + ${F(c, a)}\\right)$`, `$\\left(r, -\\frac{${a}r}{${b}} - ${F(c, b)}\\right)$`];
      const prompt = `$${a}x + ${b}y = ${c}$<br>$${2 * a}x + ${2 * b}y = ${2 * c}$<br><br>For each real number $r$, which of the following points lies on the graph of each equation in the $xy$-plane for the given system?`;
      const expl = `The second equation is the first times 2, so the graphs are the same line. Let $x = r$: $${a}r + ${b}y = ${c}$, so $y = \\frac{${c} - ${a}r}{${b}} = -\\frac{${a}r}{${b}} + ${F(c, b)}$.<br><br><b>Check with $r = 1$, not $r = 0$:</b> $r = 0$ can't tell the sign of the $r$ term apart. With $r = 1$: $${a}(1) + ${b}y = ${c}$ gives $y = ${F(c - a, b)}$, and only the key gives that.`;
      const o = mc(r, key, traps); if (!o) return null;
      return Object.assign({ prompt, explanation: expl, _p:{a,b,c,key} }, o);
    } });

  add({ id:'recip', domain:'Algebra', skill:'Equivalent expressions', tier:4, t:[90,170], trap:'Reciprocal trap',
    make(r){
      const K = pick(r, [12,20,30,36]);
      const prompt = `$\\frac{${K}}{p} = \\frac{${K}}{q} + \\frac{${K}}{s}$<br><br>The given equation relates the positive numbers $p$, $q$, and $s$. Which equation correctly expresses $p$ in terms of $q$ and $s$?`;
      const key = `$p = \\frac{qs}{q + s}$`;
      const traps = [`$p = q + s$`, `$p = \\frac{q + s}{qs}$`, `$p = ${K}(q + s)$`, `$p = \\frac{qs}{${K}(q + s)}$`];
      const expl = `Divide by ${K}: $\\frac{1}{p} = \\frac{1}{q} + \\frac{1}{s} = \\frac{s + q}{qs}$. Flip both sides: $p = \\frac{qs}{q + s}$.<br><br><b>Check with numbers:</b> $q = s = 2$ gives $\\frac{1}{p} = 1$, so $p = 1$. Only $\\frac{qs}{q + s} = \\frac{4}{4} = 1$ matches. ($q + s = 4$ is the reciprocal trap.)`;
      const o = mc(r, key, traps); if (!o) return null;
      return Object.assign({ prompt, explanation: expl, _p:{key} }, o);
    } });

  /* ---------- Problem-Solving and Data Analysis ---------- */
  add({ id:'pctchain', domain:'Problem-Solving and Data Analysis', skill:'Percentages', tier:3, t:[75,150], trap:'Added the percents',
    make(r){
      const up = pick(r, [10,20,25,30,40,50]), down = pick(r, [10,20,25,30,40]); const orig = pick(r, [80,120,150,160,200,240,250,400]);
      const fin = orig * (1 + up / 100) * (1 - down / 100); if (!Number.isInteger(fin * 100)) return null;
      const ask = r() < 0.5 ? 'orig' : 'net';
      const net = Math.round(((1 + up / 100) * (1 - down / 100) - 1) * 10000) / 100;
      if (ask === 'net' && net === 0) return null;
      const prompt = ask === 'orig' ? `A store raised the price of a jacket by ${up}%. During a sale, it then reduced the new price by ${down}%. The sale price was ${num(fin)} dollars. What was the price of the jacket, in dollars, before the increase?`
        : `The price of a stock rose ${up}% on Monday and then fell ${down}% on Tuesday. The price at the end of Tuesday was $p\\%$ ${net > 0 ? 'greater' : 'less'} than the price at the start of Monday. What is the value of $p$?`;
      const expl = ask === 'orig' ? `A ${up}% increase multiplies the price by ${1 + up / 100}, and a ${down}% decrease multiplies it by ${1 - down / 100}. Work backward from the sale price by dividing.<br><br>Each change multiplies: original × ${1 + up / 100} × ${1 - down / 100} = ${num(fin)}. So original = $\\frac{${num(fin)}}{${num((1 + up / 100) * (1 - down / 100))}} = ${orig}$.<br><br><b>Trap:</b> treating it as a net ${up - down}% change, or undoing the ${down}% decrease by adding ${down}% back.`
        : `A percent increase multiplies by (1 + the percent) and a decrease multiplies by (1 − the percent). Apply both, in order:<br><br>$${1 + up / 100} \\times ${1 - down / 100} = ${num((1 + up / 100) * (1 - down / 100))}$. That's ${Math.abs(net)}% ${net > 0 ? 'more' : 'less'} than the start, so $p = ${num(Math.abs(net))}$.<br><br>Try it with 100 dollars: up ${up}% gives ${num(100 * (1 + up / 100))}, then down ${down}% gives ${num(Math.round(100 * (1 + up / 100) * (1 - down / 100) * 100) / 100)}, which is ${num(Math.abs(net))}% ${net > 0 ? 'above' : 'below'} 100.<br><br><b>Trap:</b> ${up} − ${down} = ${up - down} adds percents of different bases: the ${down}% is taken from the new, bigger price.`;
      const key = ask === 'orig' ? orig : Math.abs(net);
      if (r() < 0.4){ const o = mc(r, num(key), ask === 'orig' ? [num(fin / (1 + (up - down) / 100)), num(fin * (1 + down / 100) / (1 + up / 100)), num(fin * (1 - up / 100) * (1 + down / 100))] : [String(Math.abs(up - down)), num(Math.abs(net) + 1), num(up * down / 100)]); if (o) return Object.assign({ prompt, explanation: expl, _p:{up,down,orig,fin,ask,key} }, o); }
      return { prompt, choices:null, answer:[num(key)], explanation: expl, _p:{up,down,orig,fin,ask,key} };
    } });

  add({ id:'units2', domain:'Problem-Solving and Data Analysis', skill:'Units and rates', tier:4, t:[75,150], trap:'Converted the squared unit once',
    make(r){
      const a = pick(r, [2.5, 3.2, 4.5, 5.6, 7.3, 9.8]);
      const kind = pick(r, ['cm', 'ft']);
      let fac, unitFrom, unitTo, conv, key;
      if (kind === 'cm'){ unitFrom = 'centimeters per second squared'; unitTo = 'meters per minute squared'; fac = 3600 / 100; conv = '1 meter = 100 centimeters'; }
      else { unitFrom = 'feet per second squared'; unitTo = 'yards per minute squared'; fac = 3600 / 3; conv = '1 yard = 3 feet'; }
      key = Math.round(a * fac * 10) / 10;
      const prompt = `An object accelerates at ${a} ${unitFrom}. What is this acceleration, in ${unitTo}? (${conv})`;
      const one60 = Math.round(a * fac / 60 * 100) / 100, wrongDir = Math.round(a * 3600 * (kind === 'cm' ? 100 : 3) * 10) / 10;
      const expl = `"Per second squared" means divide by seconds TWICE, so converting to minutes multiplies by $60 \\times 60 = 3600$: $${a} \\times 3600 = ${num(a * 3600)}$ ${kind === 'cm' ? 'centimeters' : 'feet'} per minute squared. Then convert length: $\\div ${kind === 'cm' ? 100 : 3}$ gives ${num(key)}.<br><br><b>Traps:</b> multiplying by 60 once (${num(one60)}); multiplying by ${kind === 'cm' ? 100 : 3} instead of dividing. Sanity check: a minute is long, so per-minute² numbers get MUCH bigger.`;
      const o = mc(r, num(key), [num(one60), num(wrongDir), num(Math.round(a * 60 * (kind === 'cm' ? 100 : 3) * 10) / 10)]);
      if (o) return Object.assign({ prompt, explanation: expl, _p:{a,kind,key} }, o);
      return null;
    } });

  add({ id:'meanchange', domain:'Problem-Solving and Data Analysis', skill:'One-variable data', tier:3, t:[75,150], trap:'Averaged the means',
    make(r){
      const n = pick(r, [8,10,12,15,20,24]), m1 = ri(r, 60, 88), add = pick(r, [1,2,3]), m2 = m1 + pick(r, [1,2,-1,-2]);
      // n scores mean m1; add 'add' new equal scores x -> mean m2. x = ((n+add) m2 - n m1)/add
      const x = ((n + add) * m2 - n * m1) / add; if (!Number.isInteger(x) || x < 0 || x > 100) return null;
      const prompt = `The mean score of ${n} students on a quiz was ${m1}. After ${add === 1 ? 'one more student' : add + ' more students'} took the quiz, the mean score of all ${n + add} students was ${m2}. ${add === 1 ? 'What was the new student\'s score?' : 'If the new students all earned the same score, what was that score?'}`;
      const expl = `Work with totals, not means. Before: $${n} \\times ${m1} = ${n * m1}$. After: $${n + add} \\times ${m2} = ${(n + add) * m2}$. The new ${add === 1 ? 'score adds' : 'scores add'} $${(n + add) * m2 - n * m1}$${add > 1 ? ', so each is $' + x + '$' : ''}. Answer: ${x}.<br><br><b>Trap:</b> guessing from the means alone (e.g., ${m2 + (m2 - m1)}). The new score has to pull ${n} other scores along with it.`;
      return { prompt, choices:null, answer:[String(x)], explanation: expl, _p:{n,m1,add,m2,x} };
    } });

  add({ id:'condprob', domain:'Problem-Solving and Data Analysis', skill:'Probability', tier:3, t:[75,150], trap:'Used the wrong row or column total',
    make(r){
      const a = ri(r, 12, 60), b = ri(r, 12, 60), c = ri(r, 12, 60), d = ri(r, 12, 60);
      const rows = ['Owns a bike', 'Does not own a bike'], cols = ['Walks to school', 'Rides to school'];
      const ask = pick(r, ['rowgiven', 'colgiven']);
      const tbl = `<table><tr><th></th><th>${cols[0]}</th><th>${cols[1]}</th><th>Total</th></tr><tr><td>${rows[0]}</td><td>${a}</td><td>${b}</td><td>${a + b}</td></tr><tr><td>${rows[1]}</td><td>${c}</td><td>${d}</td><td>${c + d}</td></tr><tr><td>Total</td><td>${a + c}</td><td>${b + d}</td><td>${a + b + c + d}</td></tr></table>`;
      const prompt = ask === 'rowgiven' ? `${tbl}The table summarizes a survey of students. If one of the students who ride to school is selected at random, what is the probability that the student owns a bike?`
        : `${tbl}The table summarizes a survey of students. If one of the students who own a bike is selected at random, what is the probability that the student rides to school?`;
      const keyF = fracStr(b, ask === 'rowgiven' ? b + d : a + b);
      const traps = ask === 'rowgiven' ? [fracStr(b, a + b), fracStr(b, a + b + c + d), fracStr(a + b, a + b + c + d), fracStr(d, b + d)] : [fracStr(b, b + d), fracStr(b, a + b + c + d), fracStr(b + d, a + b + c + d), fracStr(a, a + b)];
      const o = mc(r, keyF, traps); if (!o) return null;
      o.choices = o.choices.map(s => { const [p, q] = s.split('/'); return q ? `$\\frac{${p}}{${q}}$` : `$${p}$`; });
      const expl = `"Given" decides the denominator. ${ask === 'rowgiven' ? `Given they ride, use the "Rides" column total, ${b + d}` : `Given they own a bike, use the "Owns a bike" row total, ${a + b}`}. Students who ride AND own a bike: ${b}. Probability = $\\frac{${b}}{${ask === 'rowgiven' ? b + d : a + b}}$.<br><br><b>Trap:</b> the other conditional (${ask === 'rowgiven' ? `$\\frac{${b}}{${a + b}}$` : `$\\frac{${b}}{${b + d}}$`}) or the grand total in the denominator.`;
      return Object.assign({ prompt, explanation: expl, _p:{a,b,c,d,ask,keyF} }, o);
    } });

  add({ id:'weighted', domain:'Problem-Solving and Data Analysis', skill:'Weighted mean', tier:3, t:[75,150], trap:'Averaged the averages',
    make(r){
      const n1 = pick(r, [10,12,15,18,20,24,30]), n2 = pick(r, [5,6,8,10,12]), m1 = ri(r, 60, 90), m2 = ri(r, 60, 95);
      const tot = n1 * m1 + n2 * m2; const mean = tot / (n1 + n2); if (!Number.isInteger(mean * 10)) return null; if (m1 === m2) return null;
      const prompt = `In a class, ${n1} students had a mean score of ${m1} on a test, and the other ${n2} students had a mean score of ${m2}. What was the mean score of all ${n1 + n2} students?`;
      const expl = `You can't just average the two means, because the groups are different sizes. Turn each mean into a total first (total = mean × number of students), add the totals, then divide by everyone.<br><br>$\\frac{${n1}(${m1}) + ${n2}(${m2})}{${n1 + n2}} = \\frac{${tot}}{${n1 + n2}} = ${num(mean)}$.<br><br><b>Trap:</b> $\\frac{${m1} + ${m2}}{2} = ${num((m1 + m2) / 2)}$ ignores that the groups are different sizes.`;
      const o = mc(r, num(mean), [num((m1 + m2) / 2), num(Math.round((n1 * m2 + n2 * m1) / (n1 + n2) * 10) / 10), num(Math.round(tot / (n1 + n2 + 1) * 10) / 10)]);
      if (o && r() < 0.5) return Object.assign({ prompt, explanation: expl, _p:{n1,n2,m1,m2,mean} }, o);
      return { prompt, choices:null, answer:[num(mean)], explanation: expl, _p:{n1,n2,m1,m2,mean} };
    } });

  /* ---------- Geometry and Trigonometry ---------- */
  add({ id:'circlecs', domain:'Geometry and Trigonometry', skill:'Circles', tier:4, t:[90,170], trap:'Forgot to divide by the leading coefficient',
    make(r){
      const h = ri(r, -7, 7) || 2, k = ri(r, -7, 7) || -3, rad = ri(r, 2, 9), m = pick(r, [1,2,3]);
      const D = -2 * h * m, E = -2 * k * m, F = m * (h * h + k * k - rad * rad);
      const ask = pick(r, ['radius', 'area']);
      const lhs = `${m === 1 ? '' : m}x^{2} + ${m === 1 ? '' : m}y^{2}${D ? (D < 0 ? ' - ' + (-D) + 'x' : ' + ' + D + 'x') : ''}${E ? (E < 0 ? ' - ' + (-E) + 'y' : ' + ' + E + 'y') : ''}${F ? sgn(F) : ''}`;
      const prompt = `$${lhs} = 0$<br><br>The graph of the given equation in the $xy$-plane is a circle. ${ask === 'radius' ? 'What is the length of the circle\'s radius?' : 'The area of the circle is $k\\pi$. What is the value of $k$?'}`;
      const expl = `${m > 1 ? `First divide everything by ${m}: $x^{2} + y^{2}${D ? sgn(D / m) + 'x' : ''}${E ? sgn(E / m) + 'y' : ''}${sgn(F / m)} = 0$. ` : ''}Complete the square: $(x ${h < 0 ? '+ ' + (-h) : '- ' + h})^{2} + (y ${k < 0 ? '+ ' + (-k) : '- ' + k})^{2} = ${rad * rad}$. The radius is ${rad}${ask === 'area' ? `, so the area is $${rad * rad}\\pi$ and $k = ${rad * rad}$` : ''}.<br><br><b>Traps:</b> ${m > 1 ? `skipping the divide-by-${m} step (that's where most people lose this one); ` : ''}reporting $r^{2}$ when asked for $r$ (or the reverse).`;
      const key = ask === 'radius' ? rad : rad * rad;
      return { prompt, choices:null, answer:[String(key)], explanation: expl, _p:{h,k,rad,m,D,E,F,ask,key} };
    } });

  add({ id:'trigcomp', domain:'Geometry and Trigonometry', skill:'Right-triangle trigonometry', tier:3, t:[60,120], trap:'Flipped the ratio',
    make(r){
      const tri = pick(r, [[3,4,5],[5,12,13],[8,15,17],[7,24,25],[20,21,29],[9,40,41]]);
      const [x, y, h] = tri; const ask = pick(r, ['tanB', 'cosB', 'sinB']);
      // sin A = x/h means side opposite A = x, adjacent to A = y. For B: opposite = y, adjacent = x.
      const keyN = ask === 'tanB' ? [y, x] : ask === 'cosB' ? [x, h] : [y, h];
      const prompt = `In right triangle $ABC$, angle $C$ is the right angle and $\\sin A = \\frac{${x}}{${h}}$. What is the value of $\\${ask.slice(0, 3)} B$?`;
      const expl = `$A$ and $B$ are complementary, so the side opposite $A$ (length ${x} for hypotenuse ${h}) is ADJACENT to $B$. The third side is $\\sqrt{${h}^{2} - ${x}^{2}} = ${y}$. So $\\${ask.slice(0, 3)} B = ${fracTex(keyN[0], keyN[1])}$.<br><br><b>Trap:</b> ${ask === 'cosB' ? '$\\cos B = \\sin A$ here, so the trap is overthinking it into $' + fracTex(y, h) + '$' : 'using $A$\'s ratio ($' + (ask === 'tanB' ? fracTex(x, y) : fracTex(x, h)) + '$) instead of $B$\'s'}.`;
      return { prompt, choices:null, answer: sprKeys(keyN[0], keyN[1]), explanation: expl, _p:{x,y,h,ask,v:keyN[0]/keyN[1]} };
    } });

  add({ id:'arcrad', domain:'Geometry and Trigonometry', skill:'Circles (radians)', tier:3, t:[60,130], trap:'Used degrees in the radian formula',
    make(r){
      const rad = pick(r, [3,4,6,8,9,10,12]); const [an, ad] = pick(r, [[2,3],[3,4],[5,6],[4,3],[5,4],[7,6]]);
      const ask = pick(r, ['arc', 'sector']);
      const keyN = ask === 'arc' ? frac(rad * an, ad) : frac(rad * rad * an, 2 * ad);
      const prompt = `A circle has radius ${rad}. A central angle of the circle measures $\\frac{${an}\\pi}{${ad}}$ radians. ${ask === 'arc' ? 'The length of the arc intercepted by this angle is $k\\pi$. What is the value of $k$?' : 'The area of the sector formed by this angle is $k\\pi$. What is the value of $k$?'}`;
      const expl = ask === 'arc' ? `When the angle is in radians, the arc formula is simply radius × angle. (In radians, a full circle is $2\\pi$, so this is the same as taking the angle's share of the circumference.)<br><br>Arc length = $r\\theta = ${rad} \\cdot \\frac{${an}\\pi}{${ad}} = ${fracTex(rad * an, ad)}\\pi$, so $k = ${fracTex(keyN[0], keyN[1])}$.<br><br><b>Trap:</b> the $\\pi$ in the angle IS the $\\pi$ in $k\\pi$; don't multiply by another $\\pi$, and don't divide by 360.`
        : `With the angle in radians, a sector's area is $\\frac{1}{2}r^{2}\\theta$. (It's the angle's share of the full circle: $\\frac{\\theta}{2\\pi} \\cdot \\pi r^{2}$, which simplifies to the same thing.)<br><br>Sector area = $\\frac{1}{2}r^{2}\\theta = \\frac{1}{2}(${rad * rad})\\frac{${an}\\pi}{${ad}} = ${fracTex(rad * rad * an, 2 * ad)}\\pi$, so $k = ${fracTex(keyN[0], keyN[1])}$.<br><br><b>Trap:</b> forgetting the $\\frac{1}{2}$, or using the arc-length formula.`;
      return { prompt, choices:null, answer: sprKeys(keyN[0], keyN[1]), explanation: expl, _p:{rad,an,ad,ask,v:keyN[0]/keyN[1]} };
    } });

  add({ id:'simarea', domain:'Geometry and Trigonometry', skill:'Similar figures (area)', tier:3, t:[60,130], trap:'Scaled area by the length ratio',
    make(r){
      const [p, q] = pick(r, [[2,3],[3,5],[4,5],[3,4],[2,5],[5,7]]); const A1 = p * p * pick(r, [3,4,5,6,8,10]);
      const A2 = A1 * q * q / (p * p);
      const prompt = `Triangle $RST$ is similar to triangle $UVW$, and each side of triangle $RST$ is $\\frac{${p}}{${q}}$ the length of the corresponding side of triangle $UVW$. The area of triangle $RST$ is ${A1} square units. What is the area, in square units, of triangle $UVW$?`;
      const expl = `Areas scale by the SQUARE of the length ratio: $UVW$ is $\\left(\\frac{${q}}{${p}}\\right)^{2} = \\frac{${q * q}}{${p * p}}$ times as large, so its area is $${A1} \\cdot \\frac{${q * q}}{${p * p}} = ${num(A2)}$.<br><br><b>Trap:</b> scaling by $\\frac{${q}}{${p}}$ (gives ${num(A1 * q / p)}) or flipping the ratio (gives ${num(A1 * p * p / (q * q))}).`;
      const o = mc(r, num(A2), [num(A1 * q / p), num(A1 * p * p / (q * q)), num(A1 * q * q * q / (p * p * p))]);
      if (o && r() < 0.5) return Object.assign({ prompt, explanation: expl, _p:{p,q,A1,A2} }, o);
      return { prompt, choices:null, answer:[num(A2)], explanation: expl, _p:{p,q,A1,A2} };
    } });

  add({ id:'polygon', domain:'Geometry and Trigonometry', skill:'Angles (polygons)', tier:3, t:[60,130], trap:'Interior vs. exterior angle',
    make(r){
      const k = pick(r, [2,3,4,5,7,8,11]); const n = 2 * (k + 1); const ext = 360 / n;
      const ask = pick(r, ['sides', 'sum']);
      const prompt = `Each interior angle of a regular polygon is ${k} times as large as each of its exterior angles. ${ask === 'sides' ? 'How many sides does the polygon have?' : 'What is the sum, in degrees, of the measures of the polygon\'s interior angles?'}`;
      const sum = (n - 2) * 180;
      const expl = `At each vertex, interior + exterior = 180°, so $${k}e + e = 180$ and $e = ${num(ext)}°$. Exterior angles of any polygon sum to 360°, so $n = \\frac{360}{${num(ext)}} = ${n}$.${ask === 'sum' ? ` The interior angles sum to $(n - 2) \\cdot 180 = ${sum}$.` : ''}<br><br><b>Traps:</b> treating ${num(ext * k)}° (the interior angle) as the exterior one${ask === 'sum' ? ', or using $n \\cdot 180$' : ''}.`;
      return { prompt, choices:null, answer:[String(ask === 'sides' ? n : sum)], explanation: expl, _p:{k,n,ask,sum} };
    } });

  add({ id:'conescale', domain:'Geometry and Trigonometry', skill:'Volume', tier:4, t:[75,150], trap:'Scaled volume linearly',
    make(r){
      const rp = pick(r, [10,20,25,50]), hp = pick(r, [10,20,25,40,-20,-10]);
      const f = Math.pow(1 + rp / 100, 2) * (1 + hp / 100); const pct = Math.round((f - 1) * 100000) / 1000;
      const prompt = `The radius of a right circular cone is increased by ${rp}%, and its height is ${hp > 0 ? 'increased' : 'decreased'} by ${Math.abs(hp)}%. By what percent does the volume of the cone ${pct >= 0 ? 'increase' : 'decrease'}?`;
      const expl = `$V = \\frac{1}{3}\\pi r^{2}h$. Percent changes become multipliers: a ${rp}% increase in the radius multiplies it by ${1 + rp / 100}, and the height changes by a factor of ${1 + hp / 100}. The $\\frac{1}{3}\\pi$ stays the same, so only these factors matter. The radius is SQUARED in the formula, so its factor is squared too: the new volume is $(${1 + rp / 100})^{2}(${1 + hp / 100}) = ${num(Math.round(f * 10000) / 10000)}$ times the old, a ${num(Math.abs(pct))}% ${pct >= 0 ? 'increase' : 'decrease'}.<br><br><b>Trap:</b> adding the percents (${Math.abs(rp + hp)}%) or forgetting to square the radius factor (${num(Math.abs(Math.round(((1 + rp / 100) * (1 + hp / 100) - 1) * 10000) / 100))}%).`;
      const o = mc(r, num(Math.abs(pct)) + '%', [Math.abs(rp + hp) + '%', num(Math.abs(Math.round(((1 + rp / 100) * (1 + hp / 100) - 1) * 10000) / 100)) + '%', Math.abs(2 * rp + hp) + '%', num(Math.abs(Math.round(f * 10000) / 100)) + '%']);
      if (!o) return null;
      return Object.assign({ prompt, explanation: expl, _p:{rp,hp,pct} }, o);
    } });

  /* ---------- v6 (Oct 8): more templates + geometry ---------- */
  add({ id:'radparam', domain:'Advanced Math', skill:'Radical equations', tier:4, t:[120,210], trap:'Desmos estimate instead of the exact discriminant value',
    make(r){
      const c = ri(r, 9, 75), kind = pick(r, ['min4k', 'min4k', 'mink', 'maxtwo']);
      // sqrt(k - x) = c - x  ->  x^2 - (2c-1)x + (c^2 - k) = 0, D = 4k - 4c + 1
      // exactly one real solution  <=>  k = c - 1/4  or  k > c ; exactly two  <=>  c - 1/4 < k <= c
      const eq = `$\\sqrt{k - x} = ${c} - x$`;
      let prompt, ans, expl;
      const core = `Square both sides: $k - x = (${c} - x)^{2} = x^{2} - ${2 * c}x + ${c * c}$, so $0 = x^{2} - ${2 * c - 1}x + (${c * c} - k)$. Its discriminant is $(${2 * c - 1})^{2} - 4(${c * c} - k) = 4k - ${4 * c - 1}$. A solution of the squared equation only counts if $${c} - x \\ge 0$ (the square root can't be negative).`;
      if (kind === 'maxtwo'){
        prompt = `${eq}<br><br>In the given equation, $k$ is a constant. The equation has exactly two distinct real solutions. What is the greatest possible value of $k$?`;
        ans = [String(c)];
        expl = `${core} Two distinct roots need $4k - ${4 * c - 1} > 0$. Both roots must also satisfy $x \\le ${c}$; the larger root is $\\frac{${2 * c - 1} + \\sqrt{4k - ${4 * c - 1}}}{2}$, which is at most ${c} exactly when $\\sqrt{4k - ${4 * c - 1}} \\le 1$, that is, $k \\le ${c}$. At $k = ${c}$ the roots are $x = ${c}$ and $x = ${c - 1}$, and both check out ($\\sqrt{0} = 0$ and $\\sqrt{1} = 1$). Any larger $k$ pushes the bigger root past ${c}, where it's extraneous. Greatest $k$: ${c}.<br><br><b>Traps:</b> stopping at the discriminant (which only says $k > ${num(c - 0.25)}$) and forgetting the extraneous-root check.`;
      } else {
        const is4 = kind === 'min4k';
        prompt = `${eq}<br><br>In the given equation, $k$ is a constant. The equation has exactly one real solution. What is the minimum possible value of ${is4 ? '$4k$' : '$k$'}?`;
        ans = is4 ? [String(4 * c - 1)] : sprKeys(4 * c - 1, 4);
        expl = `${core} Exactly one root of the quadratic happens when the discriminant is 0: $4k = ${4 * c - 1}$, so $k = ${num((4 * c - 1) / 4)}$. That double root is $x = ${num(c - 0.5)}$, and $${c} - ${num(c - 0.5)} = 0.5 \\ge 0$ ✓, so it's a real solution. (For $${num(c - 0.25)} < k \\le ${c}$ there are two valid solutions; for $k > ${c}$ there is one again, but those values are larger.) Minimum ${is4 ? '$4k$' : '$k$'}: ${is4 ? 4 * c - 1 : num((4 * c - 1) / 4)}.<br><br><b>Desmos warning:</b> a slider lands NEAR the tangent point (like ${is4 ? (4 * c - 1) + '.1' : num((4 * c - 1) / 4 + 0.03)}), never exactly on it. If Desmos hands you a messy decimal on a typed answer, the exact value is almost always a clean number nearby: switch to the discriminant.`;
      }
      return { prompt, choices:null, answer: ans, explanation: expl, _p:{c, kind} };
    } });

  add({ id:'mixture', domain:'Problem-Solving and Data Analysis', skill:'Percentages (mixtures)', tier:4, t:[100,190], trap:'Answered the mass of the piece instead of the mass of the substance in it',
    make(r){
      const sub = pick(r, [['alloy', 'silicon', 'grams'], ['alloy', 'copper', 'grams'], ['solution', 'salt', 'milliliters'], ['fertilizer blend', 'nitrogen', 'kilograms']]);
      const a = pick(r, [10, 15, 20, 25, 30, 40]), b = pick(r, [50, 60, 70, 75, 80, 90]); if (b <= a) return null;
      const T = pick(r, [40, 50, 60, 80, 100, 120, 150, 200]);
      const p = ri(r, a + 5, b - 5); if (p % 5) return null;
      const y = T * (p - a) / (b - a), x = T - y; if (!Number.isInteger(y * 10) || y <= 0 || x <= 0) return null;
      const sx = x * a / 100, sy = y * b / 100; if (!Number.isInteger(sy * 10) || !Number.isInteger(sx * 10)) return null;
      const ask = pick(r, ['sub2', 'sub2', 'sub1', 'mass2']);
      const unit = sub[2], thing = sub[0], s = sub[1];
      const q = ask === 'sub2' ? `the ${s} in the second piece` : ask === 'sub1' ? `the ${s} in the first piece` : 'the second piece';
      const dec = v => num(Math.round(v * 10) / 10);
      const prompt = `A sample of a certain ${thing} has a total mass of ${T} ${unit} and is ${p}% ${s} by mass. The sample was made by combining two pieces of different ${thing === 'alloy' ? 'alloys' : thing + 's'}. The first piece was ${a}% ${s} by mass, and the second piece was ${b}% ${s} by mass. What was the mass, in ${unit}, of ${q}?`;
      const key = ask === 'sub2' ? sy : ask === 'sub1' ? sx : y;
      const traps = [y, x, sy, sx].filter(v => Math.abs(v - key) > 1e-9).map(dec);
      const o = mc(r, dec(key), traps.concat([dec(T * p / 100)]));
      if (!o) return null;
      const expl = `Let $x$ = the first piece's mass and $y$ = the second's. Total mass: $x + y = ${T}$. Total ${s}: $${a / 100}x + ${b / 100}y = ${num(T * p / 100)}$. Substitute $x = ${T} - y$: $${num(a * T / 100)} + ${num((b - a) / 100)}y = ${num(T * p / 100)}$, so $y = ${dec(y)}$ and $x = ${dec(x)}$. The question asks for <b>${q}</b>: ${ask === 'sub2' ? `$${b / 100}(${dec(y)}) = ${dec(sy)}$` : ask === 'sub1' ? `$${a / 100}(${dec(x)}) = ${dec(sx)}$` : dec(y)}.<br><br><b>Read the ask:</b> every other choice is a number you compute along the way: the pieces' masses (${dec(x)}, ${dec(y)}) and the ${s} in each piece (${dec(sx)}, ${dec(sy)}). Before you click, say out loud what the answer IS.`;
      return Object.assign({ prompt, explanation: expl, _p:{T, a, b, p, x, y, sx, sy, ask, key} }, o);
    } });

  const HERON = [[13,14,15,84],[5,12,13,30],[9,10,17,36],[6,25,29,60],[7,15,20,42],[11,13,20,66],[13,20,21,126],[10,13,13,60],[8,15,17,60],[12,16,20,96],[20,21,29,210],[7,24,25,84],[10,17,21,84],[17,25,28,210],[15,34,35,252],[25,39,56,420]];
  add({ id:'incircle', domain:'Geometry and Trigonometry', skill:'Circles in triangles', tier:4, t:[110,200], trap:'Used the full perimeter instead of the semiperimeter',
    make(r){
      const [a, b, c, A] = pick(r, HERON), s = (a + b + c) / 2, kind = pick(r, ['radius', 'tangent', 'area']);
      const [rn, rd] = frac(A, s);
      if (kind === 'radius'){
        const prompt = `Triangle $ABC$ has side lengths $AB = ${c}$, $BC = ${a}$, and $CA = ${b}$, and its area is ${A}. A circle is inscribed in the triangle, so that it is tangent to all three sides. What is the radius of the circle?`;
        const expl = `Split the triangle into three triangles from the circle's center $O$ to the vertices. Each has height $r$ (the radius meets each side at a right angle), so Area $= \\frac{1}{2}r(AB + BC + CA) = r \\cdot s$, where $s$ is the semiperimeter $\\frac{${c} + ${a} + ${b}}{2} = ${num(s)}$. So $${A} = ${num(s)}r$ and $r = ${fracTex(A, s)}$.<br><br><b>Trap:</b> dividing by the whole perimeter (${a + b + c}) gives half the radius.`;
        return { prompt, choices:null, answer: sprKeys(rn, rd), explanation: expl, _p:{a, b, c, A, s, kind, v: A / s} };
      }
      if (kind === 'area'){
        const [n2, d2] = frac(A * A, s * s);
        const prompt = `A circle is inscribed in a triangle whose sides have lengths ${a}, ${b}, and ${c}. The area of the triangle is ${A}. The area of the circle is $k\\pi$. What is the value of $k$?`;
        const expl = `For any triangle, Area $= r \\cdot s$, with $s$ the semiperimeter: $s = \\frac{${a} + ${b} + ${c}}{2} = ${num(s)}$, so $r = \\frac{${A}}{${num(s)}} = ${fracTex(A, s)}$. The circle's area is $\\pi r^{2}$, so $k = r^{2} = ${fracTex(A * A, s * s)}$.<br><br><b>Traps:</b> reporting $r$ instead of $r^{2}$, and using the perimeter instead of $s$.`;
        return { prompt, choices:null, answer: sprKeys(n2, d2), explanation: expl, _p:{a, b, c, A, s, kind, v: (A * A) / (s * s)} };
      }
      // tangent segment from A: s - BC
      const prompt = `The circle inscribed in triangle $ABC$ is tangent to side $AB$ at point $D$. If $AB = ${c}$, $BC = ${a}$, and $CA = ${b}$, what is the length of $AD$?`;
      const t = s - a;
      const expl = `Two tangent segments from the same point to a circle are equal. Call the tangent lengths from $A$, $B$, $C$: $p$, $q$, $u$. Then $p + q = AB = ${c}$, $q + u = BC = ${a}$, $u + p = CA = ${b}$. Adding all three: $2(p + q + u) = ${a + b + c}$, so $p + q + u = ${num(s)}$, and $p = ${num(s)} - (q + u) = ${num(s)} - ${a} = ${num(t)}$. So $AD = ${num(t)}$.<br><br><b>Trap:</b> assuming $D$ is the midpoint of $AB$ (${num(c / 2)}). It's only the midpoint when $CA = BC$.`;
      return { prompt, choices:null, answer: sprKeys(2 * t, 2), explanation: expl, _p:{a, b, c, kind, v: t} };
    } });

  add({ id:'incircleright', domain:'Geometry and Trigonometry', skill:'Circles in triangles', tier:4, t:[100,190], trap:'Used the hypotenuse as a leg',
    make(r){
      const base = pick(r, [[3,4,5],[5,12,13],[8,15,17],[7,24,25],[20,21,29],[9,40,41]]), m = pick(r, [1, 2, 3]);
      const [a, b, c] = base.map(v => v * m), rad = (a + b - c) / 2, kind = pick(r, ['r', 'circ', 'gap']);
      if (kind === 'gap'){
        // shaded area = triangle area - circle area = ab/2 - pi r^2 ; ask for form k - j*pi -> ask k
        const prompt = `A circle is inscribed in a right triangle with legs of lengths ${a} and ${b}. The area of the region inside the triangle but outside the circle can be written as $m - n\\pi$, where $m$ and $n$ are constants. What is the value of $m + n$?`;
        const ans = a * b / 2 + rad * rad;
        const expl = `Hypotenuse: $\\sqrt{${a}^{2} + ${b}^{2}} = ${c}$. In a right triangle, the inscribed circle's radius is $\\frac{\\text{leg} + \\text{leg} - \\text{hypotenuse}}{2} = \\frac{${a} + ${b} - ${c}}{2} = ${num(rad)}$ (the two tangent segments at the right-angle corner form a square of side $r$). Region = triangle − circle $= \\frac{1}{2}(${a})(${b}) - \\pi(${num(rad)})^{2} = ${num(a * b / 2)} - ${num(rad * rad)}\\pi$. So $m + n = ${num(a * b / 2)} + ${num(rad * rad)} = ${num(ans)}$.<br><br><b>Traps:</b> $m - n$, or using $r$ instead of $r^{2}$.`;
        return { prompt, choices:null, answer:[num(ans)], explanation: expl, _p:{a, b, c, rad, kind, v: ans} };
      }
      const prompt = kind === 'r' ? `A circle is inscribed in a right triangle whose legs have lengths ${a} and ${b}. What is the radius of the circle?`
        : `A circle is inscribed in a right triangle whose hypotenuse has length ${c} and one of whose legs has length ${a}. The circumference of the circle is $k\\pi$. What is the value of $k$?`;
      const key = kind === 'r' ? rad : 2 * rad;
      const expl = `${kind === 'circ' ? `Other leg: $\\sqrt{${c}^{2} - ${a}^{2}} = ${b}$. ` : `Hypotenuse: $\\sqrt{${a}^{2} + ${b}^{2}} = ${c}$. `}The radius of the circle inscribed in a right triangle is $r = \\frac{${a} + ${b} - ${c}}{2} = ${num(rad)}$: from the right-angle corner, the two tangent segments and two radii form a square, so each leg is $r$ plus a tangent segment, and the two tangent segments along the hypotenuse add to ${c}. (Check with Area $= rs$: $\\frac{1}{2}(${a})(${b}) = ${num(rad)} \\cdot ${num((a + b + c) / 2)}$ ✓.)${kind === 'circ' ? ` Circumference $= 2\\pi r = ${num(2 * rad)}\\pi$, so $k = ${num(2 * rad)}$.` : ''}<br><br><b>Traps:</b> ${kind === 'circ' ? 'giving $r$ instead of $2r$, and ' : ''}treating the hypotenuse as a leg.`;
      return { prompt, choices:null, answer:[num(key)], explanation: expl, _p:{a, b, c, rad, kind, v: key} };
    } });

  add({ id:'chordright', domain:'Geometry and Trigonometry', skill:'Circles', tier:4, t:[90,170], trap:'Forgot to take the square root of r²',
    make(r){
      const h = ri(r, -9, 9), k = ri(r, -9, 9), p = pick(r, [1, 2, 3]), q = pick(r, [23, 47, 62, 95, 110, 158, 230, 287]);
      const R2 = p * p + q; // A = (h+p, k+sqrt(q)) lies on the circle
      const sqf = n => { for (let f = 2; f * f <= n; f++) if (n % (f * f) === 0) return false; return true; };
      if (!sqf(2 * R2) || !sqf(R2)) return null;
      const key = `$\\sqrt{${2 * R2}}$`;
      const traps = [`$${R2}\\sqrt{2}$`, `$2\\sqrt{${R2}}$`, `$${R2}\\sqrt{3}$`, `$\\sqrt{${R2}}$`];
      const o = mc(r, key, traps); if (!o) return null;
      const prompt = `In the $xy$-plane, a circle has center $C$ with coordinates $(${h}, ${k})$. Points $A$ and $B$ lie on the circle. Point $A$ has coordinates $(${h + p}, ${k} + \\sqrt{${q}})$, and $\\angle ACB$ is a right angle. What is the length of $\\overline{AB}$?`;
      const expl = `The radius is $CA$: $r^{2} = (${p})^{2} + (\\sqrt{${q}})^{2} = ${p * p} + ${q} = ${R2}$. Triangle $ACB$ has two radii as legs and a right angle at $C$, so $AB = \\sqrt{r^{2} + r^{2}} = \\sqrt{${2 * R2}}$.<br><br><b>Traps:</b> $${R2}\\sqrt{2}$ uses $r^{2}$ where $r$ belongs (the radius is $\\sqrt{${R2}}$, not ${R2}); $2\\sqrt{${R2}}$ is the diameter.`;
      return Object.assign({ prompt, explanation: expl, _p:{h, k, p, q, R2} }, o);
    } });

  add({ id:'arccirc', domain:'Geometry and Trigonometry', skill:'Circles (arcs and sectors)', tier:3, t:[60,130], trap:'Set up the proportion upside down',
    make(r){
      const th = pick(r, [20, 24, 30, 36, 40, 45, 60, 72, 80, 120, 150]), L = pick(r, [2, 3, 4, 5, 6, 8, 10]);
      const kind = pick(r, ['arc', 'sector']);
      const C = 360 * L / th; if (!Number.isInteger(C * 10)) return null;
      const prompt = kind === 'arc' ? `A circle has center $O$, and points $A$ and $B$ lie on the circle. The measure of arc $AB$ is ${th}°, and the length of this arc is ${L} inches. What is the circumference, in inches, of the circle?`
        : `A circle has center $O$. A sector of the circle with a central angle of ${th}° has an area of ${L} square centimeters. What is the area, in square centimeters, of the whole circle?`;
      const key = num(C);
      const traps = [num(Math.round(L * th / 360 * 100) / 100), num(2 * L), num(L * th), num(Math.round(360 / th * 10) / 10)];
      const o = mc(r, key, traps); if (!o) return null;
      const expl = `An arc (or sector) is the same fraction of the whole circle as its angle is of 360°: $\\frac{${th}}{360} = \\frac{${L}}{\\text{whole}}$, so whole $= ${L} \\cdot \\frac{360}{${th}} = ${key}$.<br><br><b>Trap:</b> multiplying by $\\frac{${th}}{360}$ instead of dividing gives a number smaller than the part, which can't be the whole.`;
      return Object.assign({ prompt, explanation: expl, _p:{th, L, C} }, o);
    } });

  add({ id:'parsum', domain:'Geometry and Trigonometry', skill:'Lines and angles', tier:4, t:[110,200], trap:'Assumed the given angle was the acute one',
    make(r){
      const a = pick(r, [3, 5, 7, 9]), b = pick(r, [100, 150, 200, 250, 280]);
      // one of the angles is (ax - b); call it A. other angle 180 - A. sums of 4 angles with n copies of A: n(ax-b) + (4-n)(180-ax+b)
      const lin = n => ({ c: a * (2 * n - 4), d: -b * n + (4 - n) * (180 + b) });
      const show = ({ c, d }) => c === 0 ? String(d) : `${c === 1 ? '' : c === -1 ? '-' : c}x ${d < 0 ? '- ' + (-d) : '+ ' + d}`;
      const valid = [0, 1, 2, 3, 4].map(lin);
      const pickN = shuffle3(r, [0, 1, 3, 4]).slice(0, 2).concat([2]);
      const good = pickN.map(n => show(valid[n]));
      const n1 = pick(r, [1, 3]), v = valid[n1];
      const bad = show({ c: -v.c, d: v.d + pick(r, [180, 360, -180]) });
      if (good.includes(bad) || valid.some(x => show(x) === bad)) return null;
      const opts = good.concat([bad]); const ord = shuffle3(r, [0, 1, 2, 3]); const ch = ord.map(i => `$${opts[i]}$`);
      const prompt = `A line intersects two parallel lines, forming four acute angles and four obtuse angles. The measure of one of these eight angles is $(${a}x - ${b})°$. The sum of the measures of four of the eight angles is $k°$. Which of the following could NOT be equivalent to $k$, for all values of $x$?`;
      const expl = `Every one of the eight angles is either $(${a}x - ${b})°$ or its supplement, $(${180 + b} - ${a}x)°$. A sum of four angles uses $n$ copies of the first and $4 - n$ of the second, $n = 0$ to $4$: ${[0, 1, 2, 3, 4].map(n => `$n = ${n}$: $${show(valid[n])}$`).join('; ')}. The only choice not on that list is $${bad}$.<br><br><b>Trap:</b> assuming $(${a}x - ${b})°$ is acute. It could be either; the five possible sums cover both cases.`;
      return { prompt, choices: ch, answer: 'ABCD'[ord.indexOf(3)], explanation: expl, _p:{a, b, bad, good} };
    } });
  function shuffle3(r, arr){ const a = arr.slice(); for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  add({ id:'cylscale', domain:'Geometry and Trigonometry', skill:'Volume', tier:4, t:[90,170], trap:'Forgot the radius is squared',
    make(r){
      const p = pick(r, [2, 3, 4, 5, 6, 7, 8, 9]), q = pick(r, [2, 3, 4, 5, 6, 7, 8, 9]); if (p === q) return null;
      const N = p * p * q;
      const cands = [[p, q], [q, p], [p * p, q], [p, q * q], [Math.round(Math.sqrt(N / q) * 100) / 100, q], [N / (q * q), q]]
        .filter(([R, H]) => Number.isInteger(R) && Number.isInteger(H));
      const seen = new Set(), opts = [];
      for (const [R, H] of cands){ const kk = R + ',' + H; if (seen.has(kk)) continue; seen.add(kk); if (opts.length && R * R * H === N) continue; opts.push([R, H]); if (opts.length === 4) break; }
      if (opts.length < 4 || opts[0][0] !== p) return null;
      const ord = shuffle3(r, [0, 1, 2, 3]);
      const ch = ord.map(i => `$R = ${opts[i][0]}r$ and $H = ${opts[i][1]}h$`);
      const prompt = `A right circular cylinder has radius $r$ and height $h$. A second right circular cylinder has a volume that is ${N} times the volume of the first. Which of the following could represent the radius $R$, in terms of $r$, and the height $H$, in terms of $h$, of the second cylinder?`;
      const expl = `$V = \\pi R^{2}H$, so the volume factor is (radius factor)$^{2}$ × (height factor). Check each: ${opts.map(([R, H]) => `$${R}^{2} \\cdot ${H} = ${R * R * H}$`).join('; ')}. Only $R = ${p}r$, $H = ${q}h$ gives ${N}.<br><br><b>Trap:</b> multiplying the factors without squaring the radius (${q} × ${p} = ${p * q}).`;
      return { prompt, choices: ch, answer: 'ABCD'[ord.indexOf(0)], explanation: expl, _p:{p, q, N, opts} };
    } });

  add({ id:'partri', domain:'Geometry and Trigonometry', skill:'Lines and angles', tier:3, t:[80,150], trap:'Reported x instead of the angle',
    make(r){
      const R = ri(r, 30, 70), a = pick(r, [3, 5, 7, 8]), b = ri(r, -12, 12);
      // R + x + (ax + b) = 180 -> x = (180 - R - b)/(a+1)
      const x = (180 - R - b) / (a + 1); if (!Number.isInteger(x) || x <= 5) return null;
      const T = a * x + b; if (T <= 5 || T >= 175) return null;
      const ask = pick(r, ['SKL', 'SLK']);
      const prompt = `In triangle $RST$, the measure of angle $R$ is ${R}°, the measure of angle $S$ is $x°$, and the measure of angle $T$ is $(${a}x ${b < 0 ? '- ' + (-b) : '+ ' + b})°$. Point $L$ lies on $\\overline{RS}$, point $K$ lies on $\\overline{ST}$, and $\\overline{LK}$ is parallel to $\\overline{RT}$. What is the measure, in degrees, of angle $${ask}$? (Disregard the degree symbol when entering your answer.)`;
      const key = ask === 'SKL' ? T : R;
      const expl = `Angle sum: $${R} + x + ${a}x ${b < 0 ? '- ' + (-b) : '+ ' + b} = 180$, so $${a + 1}x = ${180 - R - b}$ and $x = ${x}$. Then angle $T = ${T}°$. Because $\\overline{LK} \\parallel \\overline{RT}$, triangle $SLK$ is similar to triangle $SRT$: angle $SKL$ matches angle $T$ (${T}°) and angle $SLK$ matches angle $R$ (${R}°). So angle $${ask}$ is ${key}°.<br><br><b>Trap:</b> answering $x = ${x}$ (that's angle $S$, the angle the two triangles share), or matching $K$ with $R$.`;
      return { prompt, choices:null, answer:[String(key)], explanation: expl, _p:{R, a, b, x, T, ask, key} };
    } });

  add({ id:'trigeq', domain:'Geometry and Trigonometry', skill:'Trigonometry (complementary angles)', tier:3, t:[60,120], trap:'Set the two angles equal',
    make(r){
      const a = pick(r, [2, 3, 4, 5]), c = pick(r, [1, 2, 3, 6]), b = ri(r, -10, 20), d = ri(r, -10, 20);
      const x = (90 - b - d) / (a + c); if (!Number.isInteger(x) || x <= 0) return null;
      const A1 = a * x + b, A2 = c * x + d; if (A1 <= 0 || A2 <= 0 || A1 >= 90 || A2 >= 90) return null;
      const fx = (m, n) => `${m === 1 ? '' : m}x ${n < 0 ? '- ' + (-n) : '+ ' + n}`;
      const prompt = `$\\sin(${fx(a, b)})° = \\cos(${fx(c, d)})°$<br><br>In the given equation, $x$ is a positive number, and both angles are acute. What is the value of $x$?`;
      const expl = `For acute angles, $\\sin A = \\cos B$ exactly when $A + B = 90°$ (complementary angles). So $(${fx(a, b)}) + (${fx(c, d)}) = 90$, giving $${a + c}x ${b + d < 0 ? '- ' + (-(b + d)) : '+ ' + (b + d)} = 90$ and $x = ${x}$. Check: the angles are ${A1}° and ${A2}°, which add to 90°.<br><br><b>Trap:</b> setting the angles EQUAL (that's for $\\sin = \\sin$).`;
      return { prompt, choices:null, answer:[String(x)], explanation: expl, _p:{a, b, c, d, x} };
    } });

  add({ id:'inscribedang', domain:'Geometry and Trigonometry', skill:'Circles (inscribed angles)', tier:4, t:[90,170], trap:'Used the inscribed angle as the central angle',
    make(r){
      const ins = pick(r, [15, 20, 30, 36, 40, 45, 60, 72]), rad = pick(r, [3, 4, 5, 6, 9, 10, 12]);
      const cen = 2 * ins; const [kn, kd] = frac(rad * cen, 180); // arc = r*theta = rad*cen*pi/180 -> k = rad*cen/180
      const prompt = `Points $A$, $B$, and $C$ lie on a circle with center $O$ and radius ${rad}. The measure of inscribed angle $ACB$ is ${ins}°, and $C$ does not lie on minor arc $AB$. The length of minor arc $AB$ is $k\\pi$. What is the value of $k$?`;
      const expl = `An inscribed angle is half the central angle that cuts off the same arc, so central angle $AOB = 2 \\cdot ${ins}° = ${cen}°$. Arc length $= \\frac{${cen}}{360} \\cdot 2\\pi(${rad}) = ${fracTex(rad * cen, 180)}\\pi$, so $k = ${fracTex(kn, kd)}$.<br><br><b>Trap:</b> using ${ins}° as the central angle gives half the arc (${fracTex(rad * ins, 180)}).`;
      return { prompt, choices:null, answer: sprKeys(kn, kd), explanation: expl, _p:{ins, rad, v: kn / kd} };
    } });

  add({ id:'specialtri', domain:'Geometry and Trigonometry', skill:'Right triangles (special)', tier:3, t:[75,150], trap:'Swapped the short and long legs',
    make(r){
      const s = pick(r, [2, 3, 4, 5, 6, 7, 8, 9, 10, 12]), kind = pick(r, ['hyp30', 'long30', 'area30', 'leg45']);
      let prompt, keyN, expl;
      if (kind === 'leg45'){
        prompt = `In right triangle $PQR$, angle $Q$ is a right angle, angle $P$ measures 45°, and $PR = ${s}\\sqrt{2}$. What is the area of triangle $PQR$?`;
        keyN = s * s / 2;
        expl = `A 45°-45°-90° triangle has legs equal and hypotenuse $= \\text{leg}\\sqrt{2}$. So each leg is ${s}, and the area is $\\frac{1}{2}(${s})(${s}) = ${num(keyN)}$.<br><br><b>Trap:</b> using $${s}\\sqrt{2}$ as a leg.`;
        return { prompt, choices:null, answer:[num(keyN)], explanation: expl, _p:{s, kind, v: keyN} };
      }
      if (kind === 'hyp30'){
        prompt = `In right triangle $DEF$, angle $F$ is a right angle and angle $D$ measures 60°. If $DF = ${s}$, what is the length of $DE$?`;
        keyN = 2 * s;
        expl = `Angle $D$ = 60°, so angle $E$ = 30°. $DF$ is opposite the 30° angle, the short leg. In a 30°-60°-90° triangle the hypotenuse is twice the short leg: $DE = 2(${s}) = ${2 * s}$.<br><br><b>Trap:</b> treating $DF$ as the long leg (that would give $\\frac{2${s}}{\\sqrt{3}}$).`;
        return { prompt, choices:null, answer:[String(keyN)], explanation: expl, _p:{s, kind, v: keyN} };
      }
      if (kind === 'long30'){
        const opts = [`$${s}\\sqrt{3}$`, `$${2 * s}$`, `$${s}$`, `$\\frac{${s}\\sqrt{3}}{3}$`];
        const ord = shuffle3(r, [0, 1, 2, 3]);
        prompt = `In right triangle $JKL$, angle $K$ is a right angle and angle $J$ measures 30°. If $KL = ${s}$, what is the length of $JK$?`;
        expl = `$KL$ is opposite the 30° angle at $J$, so it's the short leg. The long leg $JK$ (opposite 60°) is $\\sqrt{3}$ times the short leg: $${s}\\sqrt{3}$.<br><br><b>Traps:</b> ${2 * s} is the hypotenuse $JL$; $\\frac{${s}\\sqrt{3}}{3}$ divides instead of multiplying.`;
        return { prompt, choices: ord.map(i => opts[i]), answer: 'ABCD'[ord.indexOf(0)], explanation: expl, _p:{s, kind} };
      }
      prompt = `An equilateral triangle has a side length of ${2 * s}. The area of the triangle is $k\\sqrt{3}$. What is the value of $k$?`;
      keyN = s * s;
      expl = `An altitude splits it into two 30°-60°-90° triangles with short leg ${s} and long leg (the height) $${s}\\sqrt{3}$. Area $= \\frac{1}{2}(${2 * s})(${s}\\sqrt{3}) = ${s * s}\\sqrt{3}$, so $k = ${s * s}$.<br><br><b>Trap:</b> using the side as the height.`;
      return { prompt, choices:null, answer:[String(keyN)], explanation: expl, _p:{s, kind, v: keyN} };
    } });

  add({ id:'tangentslope', domain:'Geometry and Trigonometry', skill:'Circles (tangent lines)', tier:4, t:[100,190], trap:'Gave the slope of the radius instead of the tangent',
    make(r){
      const h = ri(r, -6, 6), k = ri(r, -6, 6), dx = ri(r, -7, 7), dy = ri(r, -7, 7); if (!dx || !dy) return null;
      const R2 = dx * dx + dy * dy, px = h + dx, py = k + dy;
      const [sn, sd] = frac(-dx, dy);
      const prompt = `$(x ${h < 0 ? '+ ' + (-h) : '- ' + h})^{2} + (y ${k < 0 ? '+ ' + (-k) : '- ' + k})^{2} = ${R2}$<br><br>The graph of the given equation in the $xy$-plane is a circle. Line $\\ell$ is tangent to the circle at the point $(${px}, ${py})$. What is the slope of line $\\ell$?`;
      const expl = `The center is $(${h}, ${k})$. The radius to the point of tangency has slope $\\frac{${py} - (${k})}{${px} - (${h})} = ${fracTex(dy, dx)}$. A tangent line is perpendicular to that radius, so its slope is the negative reciprocal: $${fracTex(-dx, dy)}$.<br><br><b>Trap:</b> ${fracTex(dy, dx)} is the radius's slope. Also watch the center's signs: $(x ${h < 0 ? '+ ' + (-h) : '- ' + h})$ means the center's $x$-coordinate is ${h}.`;
      return { prompt, choices:null, answer: sprKeys(sn, sd), explanation: expl, _p:{h, k, dx, dy, v: -dx / dy} };
    } });

  add({ id:'askq', domain:'Algebra', skill:'Linear systems (read the ask)', tier:3, t:[80,160], trap:'Solved for the wrong variable',
    make(r){
      const pa = pick(r, [3, 4, 5, 6, 8, 12]), pb = pick(r, [7, 9, 10, 14, 15]); if (pa === pb) return null;
      const na = ri(r, 4, 25), nb = ri(r, 4, 25), tot = na + nb, money = pa * na + pb * nb;
      const items = pick(r, [['adult tickets', 'student tickets', 'dollars'], ['large boxes', 'small boxes', 'dollars'], ['hardcover books', 'paperback books', 'dollars']]);
      const [hi, lo] = pb > pa ? [items[0], items[1]] : [items[1], items[0]];
      const ask = pick(r, ['revB', 'nA', 'diff']);
      const prompt = `A club sold ${tot} items in total: ${items[0]} for ${pb} dollars each and ${items[1]} for ${pa} dollars each. The club collected ${money} dollars. ${ask === 'revB' ? `How many dollars did the club collect from ${items[0]}?` : ask === 'nA' ? `How many ${items[1]} did the club sell?` : `How many more ${nb > na ? items[0] : items[1]} than ${nb > na ? items[1] : items[0]} did the club sell?`}`;
      if (nb === na && ask === 'diff') return null;
      const key = ask === 'revB' ? pb * nb : ask === 'nA' ? na : Math.abs(nb - na);
      const expl = `Let $b$ = ${items[0]} and $a$ = ${items[1]}: $a + b = ${tot}$ and $${pa}a + ${pb}b = ${money}$. Substituting $a = ${tot} - b$: $${pa * tot} + ${pb - pa}b = ${money}$, so $b = ${nb}$ and $a = ${na}$. The question asks for ${ask === 'revB' ? `money from ${items[0]}: $${pb} \\times ${nb} = ${pb * nb}$` : ask === 'nA' ? `the number of ${items[1]}: ${na}` : `the difference: $|${nb} - ${na}| = ${Math.abs(nb - na)}$`}.<br><br><b>Read the ask:</b> ${nb} and ${na} are the counts; ${pb * nb} and ${pa * na} are the dollar amounts. Only one is what's asked.`;
      const o = mc(r, String(key), [String(nb), String(na), String(pb * nb), String(pa * na), String(Math.abs(nb - na))].filter(v => v !== String(key)));
      if (o && r() < 0.6) return Object.assign({ prompt, explanation: expl, _p:{pa, pb, na, nb, ask, key} }, o);
      return { prompt, choices:null, answer:[String(key)], explanation: expl, _p:{pa, pb, na, nb, ask, key} };
    } });

  /* ================= v7 (Oct 11): generator families with figures ================= */
  const FIG = o => '<fig>' + JSON.stringify(o) + '</fig>';
  const r2 = x => Math.round(x * 100) / 100;
  function surd(n){ let a = 1, b = n; for (let f = 2; f * f <= b; f++){ while (b % (f * f) === 0){ b /= f * f; a *= f; } } return [a, b]; } // n = a²·b
  const surdTex = n => { const [a, b] = surd(n); return b === 1 ? String(a) : (a === 1 ? '' : a) + '\\sqrt{' + b + '}'; };
  function decKeys(v){ // SAT-style typed forms for an irrational/long decimal value
    const neg = v < 0, av = Math.abs(v), s = neg ? '-' : '', out = new Set();
    const lim = neg ? 6 : 5;
    const ip = Math.floor(av), il = String(ip).length;
    const decs = ip === 0 ? [[4, ''], [3, '0']] : [[lim - il - 1, String(ip)]];
    for (const [dec, lead] of decs){ if (dec <= 0) { out.add(s + String(Math.round(av))); continue; } const f = Math.pow(10, dec); for (const w of [Math.floor(av * f + 1e-9), Math.round(av * f)]){ const L = ip === 0 ? lead : String(Math.floor(w / f)); out.add(s + L + '.' + String(w % f).padStart(dec, '0')); } }
    return Array.from(out).filter(x => x.length <= lim + (neg ? 0 : 0) + 1);
  }
  const fmt2 = v => (Math.round(v * 100) / 100).toFixed(2).replace(/^-0\.00$/, '0.00');
  function lsq(pts, deg){
    const n = deg + 1, A = Array.from({ length: n }, () => Array(n + 1).fill(0));
    pts.forEach(([x, y]) => { for (let i = 0; i < n; i++){ for (let j = 0; j < n; j++) A[i][j] += Math.pow(x, i + j); A[i][n] += y * Math.pow(x, i); } });
    for (let i = 0; i < n; i++){ let mx = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[mx][i])) mx = k; [A[i], A[mx]] = [A[mx], A[i]]; for (let k = 0; k < n; k++){ if (k === i) continue; const f = A[k][i] / A[i][i]; for (let j = i; j <= n; j++) A[k][j] -= f * A[i][j]; } }
    return A.map((row, i) => row[n] / row[i]); // [c0, c1, c2]
  }
  const ROMAN = ['I only', 'II only', 'I and II', 'Neither I nor II'];

  add({ id:'vietacross', domain:'Advanced Math', skill:'Quadratic equations (roots)', tier:4, t:[110,210], trap:'Guess-and-check in Desmos instead of pairing the conjugate roots',
    make(r){
      const m = pick(r, [2, 3, 5, 6, 7, 10, 11, 13]), p = ri(r, 2, 7), q = ri(r, 2, 9), k = pick(r, [2, 2, 3]); if (p === q) return null;
      const c1 = p * p - m, c2 = q * q - k * k * m, cross = r() < 0.65, j = cross ? k - 1 : k + 1, S = p + q, c = S * S - j * j * m, B = 2 * S;
      if (c === 0 || c1 === 0 || c2 === 0) return null;
      const eq = (b, cc) => `x^{2} + ${b}x${cc < 0 ? ' - ' + (-cc) : ' + ' + cc} = 0`;
      const pair = cross ? 'r + u$ and $s + t' : 'r + t$ and $s + u';
      const prompt = `The solutions to $${eq(2 * p, c1)}$ are $r$ and $s$, where $r < s$. The solutions to $${eq(2 * q, c2)}$ are $t$ and $u$, where $t < u$. The solutions to $x^{2} + ${B}x + c = 0$, where $c$ is a constant, are $${pair}$. What is the value of $c$?`;
      const rv = `-${p} - ${surdTex(m)}`, sv = `-${p} + ${surdTex(m)}`, tv = `-${q} - ${surdTex(k * k * m)}`, uv = `-${q} + ${surdTex(k * k * m)}`;
      const A1 = cross ? `r + u = -${S} + ${surdTex((k - 1) * (k - 1) * m)}` : `r + t = -${S} - ${surdTex((k + 1) * (k + 1) * m)}`;
      const A2 = cross ? `s + t = -${S} - ${surdTex((k - 1) * (k - 1) * m)}` : `s + u = -${S} + ${surdTex((k + 1) * (k + 1) * m)}`;
      const wrongJ = cross ? k + 1 : k - 1, wrong = S * S - wrongJ * wrongJ * m;
      const expl = `Write the four roots with the quadratic formula (or complete the square): $r = ${rv}$, $s = ${sv}$, $t = ${tv}$, $u = ${uv}$. Then $${A1}$ and $${A2}$. Those two are conjugates, so their product is (the rational part)² − (the radical part)²: $c = ${S}^{2} - (${surdTex(j * j * m)})^{2} = ${S * S} - ${j * j * m} = ${c}$. Check the other coefficient: the new roots add to $(r + s) + (t + u) = -${2 * p} + (-${2 * q}) = -${B}$, which matches the $${B}x$ term.<br><br><b>Traps:</b> pairing the roots the other way gives ${wrong}; adding or multiplying the two old constants (${c1 + c2}, ${c1 * c2}) uses the wrong roots entirely. <b>Desmos warning:</b> guess-and-check on $c$ drifts. If you want Desmos, type the four roots, add them in the asked pairs, and multiply. Don't hunt for $c$.`;
      return { prompt, choices:null, answer:[String(c)], explanation: expl, _p:{ p, q, k, m, cross, c, c1, c2, B } };
    } });

  add({ id:'outliermodel', domain:'Problem-Solving and Data Analysis', skill:'Scatterplots (models and outliers)', tier:4, t:[100,190], fig:true, trap:'Guessed how an outlier moves the model instead of asking where it sits',
    make(r){
      const lin = r() < 0.35;
      if (!lin){
        const a0 = pick(r, [0.12, 0.15, 0.18, 0.2, 0.25, 0.3]), b0 = pick(r, [-0.3, -0.15, 0, 0.15, 0.3]), c0 = ri(r, 4, 7), xs = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
        const edge = r() < 0.3, ox = edge ? pick(r, [-4, 4]) : 0, up = edge ? true : r() < 0.7, D = pick(r, [4, 5, 6, 7]) * (up ? 1 : -1);
        const pts = xs.map(x => [x, Math.round((a0 * x * x + b0 * x + c0 + (r() - 0.5) * 1.1 + (x === ox ? D : 0)) * 2) / 2]);
        if (pts.some(p => p[1] < 0.5 || p[1] > 13.5)) return null;
        const [cA, bA, aA] = lsq(pts, 2), [cB, bB, aB] = lsq(pts.filter(p => p[0] !== ox), 2);
        const dA = aB - aA, dC = cB - cA; if (Math.abs(dA) < 0.025 || Math.abs(dC) < 0.4) return null;
        const sA = r() < 0.5, sC = r() < 0.5; // state the true direction or the reversed one
        const I = (dA > 0) === sA, II = (dC < 0) === sC;
        const sI = `$a ${sA ? '>' : '<'} ${fmt2(aA)}$`, sII = `$c ${sC ? '<' : '>'} ${fmt2(cA)}$`;
        const key = I && II ? 2 : I ? 0 : II ? 1 : 3;
        const curve = []; for (let x = -5; x <= 5.001; x += 0.25) curve.push([+x.toFixed(2), r2(aA * x * x + bA * x + cA)]);
        const fig = FIG({ w: 360, h: 330, box: [-5, 5, 0, 14], grid: { step: 1, label: 2 }, items: pts.map(p => ({ t:'pt', p, r: 4 })).concat([{ t:'curve', p: curve }]) });
        const model = `$y = ${fmt2(aA)}x^{2} ${bA < 0 ? '-' : '+'} ${fmt2(Math.abs(bA))}x + ${fmt2(cA)}$`;
        const prompt = `The scatterplot shows the 9 data points in data set A, along with the graph of a quadratic model for the data: ${model}.${fig}One of the points, the one at $x = ${ox}$, turned out to be a recording error. Removing it gives data set B, the other 8 points. A quadratic model for data set B, found the same way, is $y = ax^{2} + bx + c$, where $a$, $b$, and $c$ are constants. Which of the following must be true?<br><br>I. ${sI}<br>II. ${sII}`;
        const why = !edge ? `The bad point sits at the vertex region, ${up ? 'far ABOVE' : 'far BELOW'} the others. With it, the model has to reach ${up ? 'up' : 'down'} in the middle: that ${up ? 'raises' : 'lowers'} the $y$-intercept and makes the U ${up ? 'flatter (smaller $a$)' : 'sharper (larger $a$)'}. Remove it and both reverse: $c$ ${dC < 0 ? 'drops' : 'rises'} and the curve gets ${dA > 0 ? 'narrower (larger $a$)' : 'wider (smaller $a$)'}.`
          : `The bad point sits at the far ${ox > 0 ? 'right' : 'left'} end, above the others. With it, that end of the U is pulled up, so the curve is steeper (larger $a$), and to stay close to the middle points the bottom of the curve dips (smaller $c$). Remove it: $a$ ${dA > 0 ? 'increases' : 'decreases'} and $c$ ${dC < 0 ? 'decreases' : 'increases'}.`;
        const expl = `${why} Fitting both models by least squares gives $a ≈ ${fmt2(aB)}$ and $c ≈ ${fmt2(cB)}$ for data set B (vs. ${fmt2(aA)} and ${fmt2(cA)}). So statement I (${sI}) is ${I ? 'true' : 'false'} and statement II (${sII}) is ${II ? 'true' : 'false'}: <b>${ROMAN[key]}</b>.<br><br><b>Common mistake:</b> thinking a high point always "pulls the curve up, so $a$ goes up." Where the point sits decides it: a high point near the vertex FLATTENS the U; a high point at an end STEEPENS it.`;
        return { prompt, choices: ROMAN.map(x => x), answer: 'ABCD'[key], explanation: expl, _p:{ kind:'quad', pts, ox, aA, cA, aB, cB, I, II, sA, sC } };
      }
      const m0 = pick(r, [0.6, 0.8, 1, 1.2, -0.6, -0.8]), b0 = m0 > 0 ? ri(r, 1, 3) : ri(r, 9, 12), xs = [1, 2, 3, 4, 5, 6, 7, 8, 9];
      const ox = pick(r, [1, 9]), D = pick(r, [4, 5, 6]) * (r() < 0.5 ? 1 : -1);
      const pts = xs.map(x => [x, Math.round((m0 * x + b0 + (r() - 0.5) * 1.2 + (x === ox ? D : 0)) * 2) / 2]);
      if (pts.some(p => p[1] < 0.5 || p[1] > 13.5)) return null;
      const [bA, mA] = lsq(pts, 1), [bB, mB] = lsq(pts.filter(p => p[0] !== ox), 1);
      const dM = mB - mA, dB = bB - bA; if (Math.abs(dM) < 0.08 || Math.abs(dB) < 0.4) return null;
      const sM = r() < 0.5, sB = r() < 0.5, I = (dM > 0) === sM, II = (dB < 0) === sB;
      const sI = `$m ${sM ? '>' : '<'} ${fmt2(mA)}$`, sII = `$b ${sB ? '<' : '>'} ${fmt2(bA)}$`, key = I && II ? 2 : I ? 0 : II ? 1 : 3;
      const fig = FIG({ w: 360, h: 330, box: [0, 10, 0, 14], grid: { step: 1, label: 2 }, items: pts.map(p => ({ t:'pt', p, r: 4 })).concat([{ t:'seg', p: [[0, r2(bA)], [10, r2(bA + 10 * mA)]] }]) });
      const prompt = `The scatterplot shows the 9 data points in data set A and the line of best fit for them, $y = ${fmt2(mA)}x ${bA < 0 ? '-' : '+'} ${fmt2(Math.abs(bA))}$.${fig}The point at $x = ${ox}$ was entered incorrectly and is removed, leaving data set B (8 points). The line of best fit for data set B, found the same way, is $y = mx + b$. Which of the following must be true?<br><br>I. ${sI}<br>II. ${sII}`;
      const expl = `The bad point is at the ${ox === 9 ? 'right' : 'left'} end, ${D > 0 ? 'above' : 'below'} the trend. An end point acts like a lever: it tilts the line toward itself around the middle of the data. With it, the ${ox === 9 ? 'right' : 'left'} end of the line is pulled ${D > 0 ? 'up' : 'down'}, so the slope is ${(ox === 9) === (D > 0) ? 'larger' : 'smaller'} and the $y$-intercept (at $x = 0$, left of all the data) moves the opposite way. Removing it: slope ${dM > 0 ? 'increases' : 'decreases'} to about ${fmt2(mB)}, intercept ${dB > 0 ? 'increases' : 'decreases'} to about ${fmt2(bB)}. Statement I is ${I ? 'true' : 'false'}; statement II is ${II ? 'true' : 'false'}: <b>${ROMAN[key]}</b>.<br><br><b>Rule:</b> before deciding, locate the outlier. At the middle it shifts the line up or down (intercept), barely the slope. At an end it rotates the line (slope AND intercept).`;
      return { prompt, choices: ROMAN.map(x => x), answer: 'ABCD'[key], explanation: expl, _p:{ kind:'lin', pts, ox, mA, bA, mB, bB, I, II } };
    } });

  add({ id:'inscribedpoly', domain:'Geometry and Trigonometry', skill:'Inscribed figures', tier:4, t:[100,190], fig:true, trap:'Used the side where the diagonal (or diameter) belongs',
    make(r){
      const kind = pick(r, ['sq', 'sq2', 'rect', 'eqtri', 'eqtri2', 'circsq', 'rtsemi', 'hex']);
      const C = [0, 0];
      if (kind === 'sq' || kind === 'sq2'){
        const R = 3, h = R / Math.SQRT2, fig = FIG({ w: 260, h: 240, box: [-3.6, 3.6, -3.4, 3.4], items: [{ t:'circle', c: C, r: R }, { t:'poly', p: [[h, h], [-h, h], [-h, -h], [h, -h]] }, { t:'pt', p: C, r: 2.5, lab:'O', at:'s' }] });
        if (kind === 'sq'){ const K = pick(r, [8, 18, 25, 32, 50, 72, 98, 128, 49]); const ans = 2 * K;
          const prompt = `${fig}A square is inscribed in a circle with center $O$, as shown. The area of the circle is $${K}\\pi$ square units. What is the area, in square units, of the square?`;
          const expl = `Circle: $\\pi r^{2} = ${K}\\pi$, so $r^{2} = ${K}$. The square's DIAGONAL is a diameter, $2r$. A square with diagonal $d$ has area $\\frac{d^{2}}{2}$, so area $= \\frac{(2r)^{2}}{2} = 2r^{2} = ${ans}$.<br><br><b>Traps:</b> using the radius as the side gives ${K}; using the diameter as the side gives ${4 * K}.`;
          const o = mc(r, String(ans), [String(K), String(4 * K), String(K / 2), String(Math.round(K * 2 / Math.PI))]); if (o && r() < 0.5) return Object.assign({ prompt, explanation: expl, _p:{ kind, K, ans } }, o);
          return { prompt, choices:null, answer:[String(ans)], explanation: expl, _p:{ kind, K, ans } }; }
        const s = pick(r, [4, 6, 8, 10, 12, 14, 5, 7]), [kn, kd] = frac(s * s, 2);
        const prompt = `${fig}The square shown is inscribed in the circle with center $O$. Each side of the square has length ${s}. The area of the circle is $k\\pi$. What is the value of $k$?`;
        const expl = `The square's diagonal is a diameter: $${s}\\sqrt{2}$. So $r = \\frac{${s}\\sqrt{2}}{2}$ and $r^{2} = \\frac{${s * s} \\cdot 2}{4} = ${fracTex(s * s, 2)}$. The area is $${fracTex(s * s, 2)}\\pi$, so $k = ${fracTex(s * s, 2)}$.<br><br><b>Trap:</b> taking the radius as half a side (${fracTex(s, 2)}) gives $k = ${fracTex(s * s, 4)}$, the circle INSIDE the square, not around it.`;
        return { prompt, choices:null, answer: sprKeys(kn, kd), explanation: expl, _p:{ kind, s, v: kn / kd } };
      }
      if (kind === 'rect'){
        const [a, b, c] = pick(r, [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [20, 21, 29], [6, 8, 10]]), m = pick(r, [1, 2, 3]);
        const A = a * m, Bv = b * m, d = c * m, ask = pick(r, ['circ', 'area']);
        const w = 3, hh = 3 * a / b, R = Math.hypot(w, hh), fig = FIG({ w: 300, h: 250, box: [-R - 0.5, R + 0.5, -R - 0.5, R + 0.5], items: [{ t:'circle', c: C, r: R }, { t:'poly', p: [[w, hh], [-w, hh], [-w, -hh], [w, -hh]] }, { t:'dim', p: [[-w, -hh], [w, -hh]], s: String(Bv), off: -0.5 }, { t:'dim', p: [[w, -hh], [w, hh]], s: String(A), off: -0.5 }] });
        const key = ask === 'circ' ? [d, 1] : frac(d * d, 4);
        const prompt = `${fig}A rectangle with side lengths ${A} and ${Bv} is inscribed in a circle, as shown. The ${ask === 'circ' ? 'circumference' : 'area'} of the circle is $k\\pi$. What is the value of $k$?`;
        const expl = `Every vertex is on the circle, and the rectangle's diagonal passes through the center (its angles are right angles, so each diagonal cuts off a semicircle). The diagonal is a diameter: $\\sqrt{${A}^{2} + ${Bv}^{2}} = ${d}$, so $r = ${num(d / 2)}$. ${ask === 'circ' ? `Circumference $= 2\\pi r = ${d}\\pi$, so $k = ${d}$.` : `Area $= \\pi r^{2} = ${fracTex(d * d, 4)}\\pi$, so $k = ${fracTex(d * d, 4)}$.`}<br><br><b>Trap:</b> using a side as the diameter.`;
        return { prompt, choices:null, answer: sprKeys(key[0], key[1]), explanation: expl, _p:{ kind, A, Bv, d, ask, v: key[0] / key[1] } };
      }
      if (kind === 'eqtri' || kind === 'eqtri2'){
        const R = 3, pts = [90, 210, 330].map(t => [R * Math.cos(t * Math.PI / 180), R * Math.sin(t * Math.PI / 180)]);
        const fig = FIG({ w: 260, h: 250, box: [-3.6, 3.6, -3.4, 3.6], items: [{ t:'circle', c: C, r: R }, { t:'poly', p: pts }, { t:'pt', p: C, r: 2.5, lab:'O', at:'e' }, { t:'seg', p: [C, pts[0]], dash: 1 }] });
        if (kind === 'eqtri'){ const P = 3 * ri(r, 4, 70); const s = P / 3, [wn, wd] = frac(s, 3);
          const prompt = `${fig}The perimeter of an equilateral triangle is ${P} centimeters. The three vertices of the triangle lie on a circle with center $O$. The radius of the circle is $w\\sqrt{3}$ centimeters. What is the value of $w$?`;
          const expl = `Side $s = \\frac{${P}}{3} = ${s}$. For an equilateral triangle, the center $O$ is also the centroid, which sits $\\frac{2}{3}$ of the way down each altitude. The altitude is $\\frac{s\\sqrt{3}}{2}$, so $r = \\frac{2}{3} \\cdot \\frac{${s}\\sqrt{3}}{2} = \\frac{${s}\\sqrt{3}}{3}$. So $w = ${fracTex(s, 3)}$${wd > 1 ? ' (about ' + trunc(wn / wd, 3) + ')' : ''}.<br><br><b>Traps:</b> taking $r$ as half the altitude ($\\frac{1}{3}$ of it is the INscribed circle), or using the perimeter instead of a side.`;
          return { prompt, choices:null, answer: sprKeys(wn, wd), explanation: expl, _p:{ kind, P, v: wn / wd } }; }
        const Rr = pick(r, [2, 4, 6, 8, 10, 12, 3, 5]), [kn, kd] = frac(3 * Rr * Rr, 4);
        const prompt = `${fig}An equilateral triangle is inscribed in a circle with center $O$ and radius ${Rr}. The area of the triangle is $k\\sqrt{3}$. What is the value of $k$?`;
        const expl = `The center is $\\frac{2}{3}$ down each altitude, so the altitude is $\\frac{3}{2}r = ${num(1.5 * Rr)}$. Side: the altitude is $\\frac{s\\sqrt{3}}{2}$, so $s = \\frac{2 \\cdot ${num(1.5 * Rr)}}{\\sqrt{3}} = ${Rr}\\sqrt{3}$. Area $= \\frac{\\sqrt{3}}{4}s^{2} = \\frac{\\sqrt{3}}{4} \\cdot ${3 * Rr * Rr} = ${fracTex(3 * Rr * Rr, 4)}\\sqrt{3}$, so $k = ${fracTex(3 * Rr * Rr, 4)}$.<br><br><b>Trap:</b> using the radius as the side.`;
        return { prompt, choices:null, answer: sprKeys(kn, kd), explanation: expl, _p:{ kind, Rr, v: kn / kd } };
      }
      if (kind === 'circsq'){
        const d = pick(r, [8, 12, 16, 20, 24, 10, 6, 14]), [kn, kd] = frac(d * d, 8);
        const fig = FIG({ w: 250, h: 240, box: [-3.5, 3.5, -3.5, 3.5], items: [{ t:'poly', p: [[3, 3], [-3, 3], [-3, -3], [3, -3]] }, { t:'circle', c: C, r: 3 }, { t:'seg', p: [[-3, -3], [3, 3]], dash: 1 }] });
        const prompt = `${fig}A circle is inscribed in a square, so that the circle touches the midpoint of each side of the square. The length of a diagonal of the square is ${d} units. What is the area, in square units, of the circle?`;
        const key = `$${fracTex(d * d, 8)}\\pi$`;
        const o = mc(r, key, [`$${fracTex(d * d, 4)}\\pi$`, `$${fracTex(d * d, 2)}\\pi$`, `$${fracTex(d * d, 16)}\\pi$`, `$${d}\\pi$`]); if (!o) return null;
        const expl = `Side of the square: $\\frac{${d}}{\\sqrt{2}}$. The circle's diameter equals the side, so $r = \\frac{${d}}{2\\sqrt{2}}$ and $r^{2} = \\frac{${d * d}}{8} = ${fracTex(d * d, 8)}$. Area $= ${fracTex(d * d, 8)}\\pi$.<br><br><b>Traps:</b> using the diagonal as the diameter gives $${fracTex(d * d, 4)}\\pi$ (that's the circle AROUND the square).`;
        return Object.assign({ prompt, explanation: expl, _p:{ kind, d, v: d * d / 8 } }, o);
      }
      if (kind === 'rtsemi'){
        const [a, b, c] = pick(r, [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [9, 12, 15], [12, 16, 20]]), [kn, kd] = frac(c * c, 4);
        const R = 3, t = Math.atan2(b, a), P = [R * Math.cos(Math.PI - t), R * Math.sin(Math.PI - t)];
        const fig = FIG({ w: 270, h: 250, box: [-3.6, 3.6, -3.5, 3.5], items: [{ t:'circle', c: C, r: R }, { t:'poly', p: [[-R, 0], [R, 0], P] }, { t:'ang', v: P, a: [-R, 0], b: [R, 0], right: true, r: 0.5 }, { t:'pt', p: C, r: 2.5, lab:'O', at:'s' }] });
        const prompt = `${fig}A right triangle with legs of lengths ${a} and ${b} is inscribed in a circle with center $O$. The area of the circle is $k\\pi$. What is the value of $k$?`;
        const expl = `A right angle inscribed in a circle cuts off a semicircle, so the hypotenuse is a diameter. Hypotenuse $= \\sqrt{${a}^{2} + ${b}^{2}} = ${c}$, so $r = ${num(c / 2)}$ and $k = r^{2} = ${fracTex(c * c, 4)}$.<br><br><b>Trap:</b> $k = ${c * c}$ uses the diameter as the radius.`;
        return { prompt, choices:null, answer: sprKeys(kn, kd), explanation: expl, _p:{ kind, a, b, c, v: kn / kd } };
      }
      const R = pick(r, [2, 4, 6, 8, 10, 3, 5]), pts = [0, 60, 120, 180, 240, 300].map(tt => [3 * Math.cos(tt * Math.PI / 180), 3 * Math.sin(tt * Math.PI / 180)]), [kn, kd] = frac(3 * R * R, 2);
      const fig = FIG({ w: 260, h: 240, box: [-3.6, 3.6, -3.4, 3.4], items: [{ t:'circle', c: C, r: 3 }, { t:'poly', p: pts }, { t:'pt', p: C, r: 2.5, lab:'O', at:'s' }] });
      const prompt = `${fig}A regular hexagon is inscribed in a circle with center $O$ and radius ${R}. The area of the hexagon is $k\\sqrt{3}$. What is the value of $k$?`;
      const expl = `Segments from $O$ to the six vertices split the hexagon into 6 equilateral triangles with side ${R} (the side of a regular hexagon equals the radius). Each has area $\\frac{\\sqrt{3}}{4}(${R})^{2}$, so the hexagon has area $6 \\cdot \\frac{${R * R}\\sqrt{3}}{4} = ${fracTex(3 * R * R, 2)}\\sqrt{3}$ and $k = ${fracTex(3 * R * R, 2)}$.<br><br><b>Trap:</b> using one triangle only, or $\\frac{1}{2}bh$ with the wrong height.`;
      return { prompt, choices:null, answer: sprKeys(kn, kd), explanation: expl, _p:{ kind, R, v: kn / kd } };
    } });

  add({ id:'parallelsum', domain:'Geometry and Trigonometry', skill:'Lines and angles', tier:4, t:[100,190], trap:'Mixed up which angles are the acute ones',
    make(r){
      const a = pick(r, [5, 7, 9, 11]), b = pick(r, [310, 450, 490, 610, 730]), many = r() < 0.4, nA = pick(r, [1, 2]), nO = pick(r, [3, 4, 5]); if (nA >= nO) return null;
      // acute = (a x - b), obtuse = 180 - acute. sum = nA*acute + nO*(180 - acute) = (nA - nO) a x + [-(nA - nO) b + 180 nO]
      const coef = (nA - nO) * a, w = -(nA - nO) * b + 180 * nO;
      const prompt = `A line intersects ${many ? 'several parallel lines, forming 100 acute angles and 100 obtuse angles' : 'two parallel lines, forming four acute angles and four obtuse angles'}. The measure of one of the acute angles is $(${a}x - ${b})°$. The sum of the measures of ${nA === 1 ? 'one of the acute angles' : 'two of the acute angles'} and ${['', '', '', 'three', 'four', 'five'][nO]} of the obtuse angles is $(${coef}x + w)°$. What is the value of $w$?`;
      const expl = `Every acute angle here equals $(${a}x - ${b})°$, and every obtuse angle is its supplement, $(180 - (${a}x - ${b}))° = (${180 + b} - ${a}x)°$. The sum: $${nA}(${a}x - ${b}) + ${nO}(${180 + b} - ${a}x) = ${nA * a}x - ${nA * b} + ${nO * (180 + b)} - ${nO * a}x = ${coef}x + ${w}$. So $w = ${w}$.<br><br><b>Traps:</b> treating the obtuse angles as $(${a}x - ${b})$ too, and sign slips when distributing the minus. The ${many ? '100 angles' : 'count of angles'} is noise: only the two angle sizes matter.`;
      return { prompt, choices:null, answer:[String(w)], explanation: expl, _p:{ a, b, nA, nO, coef, w } };
    } });

  add({ id:'parlines2', domain:'Geometry and Trigonometry', skill:'Parallel lines (figure)', tier:3, t:[75,150], fig:true, trap:'Set supplementary angles equal (or equal angles supplementary)',
    make(r){
      const th = ri(r, 48, 72), x0 = ri(r, 6, 24);
      const cls = { ur:0, ll:0, ul:1, lr:1 }, val = p => cls[p] ? 180 - th : th;
      const p1 = pick(r, ['ur', 'ul', 'll', 'lr']), p2 = pick(r, ['ur', 'ul', 'll', 'lr']);
      const a1 = ri(r, 2, 6), a2 = ri(r, 2, 6); if (a1 === a2) return null;
      const b1 = val(p1) - a1 * x0, b2 = val(p2) - a2 * x0;
      const ex = (a, b) => `(${a}x ${b < 0 ? '- ' + (-b) : '+ ' + b})°`;
      const t = th * Math.PI / 180, dx = Math.cos(t), dy = Math.sin(t), P1 = [1.6 / Math.tan(t) * 1, 1.6], P2 = [-1.6 / Math.tan(t), -1.6];
      const rays = P => ({ ur: [[P[0] + 1, P[1]], [P[0] + dx, P[1] + dy]], ul: [[P[0] + dx, P[1] + dy], [P[0] - 1, P[1]]], ll: [[P[0] - 1, P[1]], [P[0] - dx, P[1] - dy]], lr: [[P[0] - dx, P[1] - dy], [P[0] + 1, P[1]]] });
      const ang = (P, pos, lab) => { const [A, B] = rays(P)[pos]; return { t:'ang', v: P, a: A, b: B, r: 0.55, lab, lr: 2.1 }; };
      const ask = pick(r, ['x', 'ang2', 'other']);
      const p3 = pick(r, ['ur', 'ul', 'll', 'lr'].filter(p => p !== p1));
      const items = [{ t:'line', p: [[-4, 1.6], [4, 1.6]], lab:'ℓ' }, { t:'line', p: [[-4, -1.6], [4, -1.6]], lab:'m' }, { t:'line', p: [[P2[0] - dx * 1.2, P2[1] - dy * 1.2], [P1[0] + dx * 1.2, P1[1] + dy * 1.2]], lab:'t', at:'n' }, ang(P1, p1, ex(a1, b1)), ang(P2, p2, ex(a2, b2))];
      if (ask === 'other') items.push(ang(P2, p3 === p2 ? (p2 === 'ur' ? 'ul' : 'ur') : p3, 'y°'));
      const p3b = ask === 'other' ? (p3 === p2 ? (p2 === 'ur' ? 'ul' : 'ur') : p3) : null;
      const fig = FIG({ w: 380, h: 280, box: [-4.3, 4.3, -3.3, 3.3], items, note: 'Note: Figure not drawn to scale.' });
      const same = cls[p1] === cls[p2];
      const key = ask === 'x' ? x0 : ask === 'ang2' ? val(p2) : val(p3b);
      const prompt = `${fig}In the figure, line $\\ell$ is parallel to line $m$, and line $t$ intersects both. ${ask === 'x' ? 'What is the value of $x$?' : ask === 'ang2' ? `What is the measure, in degrees, of the angle labeled $${ex(a2, b2).replace('°', '')}°$? (Disregard the degree symbol when entering your answer.)` : 'What is the value of $y$?'}`;
      const expl = `Along a transversal of parallel lines there are only two angle sizes: the acute one and its supplement. The two labeled angles are ${same ? 'in matching positions (corresponding, alternate, or vertical), so they are EQUAL' : 'one acute and one obtuse, so they are SUPPLEMENTARY'}: ${same ? `$${a1}x ${b1 < 0 ? '- ' + (-b1) : '+ ' + b1} = ${a2}x ${b2 < 0 ? '- ' + (-b2) : '+ ' + b2}$` : `$(${a1}x ${b1 < 0 ? '- ' + (-b1) : '+ ' + b1}) + (${a2}x ${b2 < 0 ? '- ' + (-b2) : '+ ' + b2}) = 180$`}, so $x = ${x0}$. The angles measure ${val(p1)}° and ${val(p2)}°.${ask === 'other' ? ` Angle $y$ is ${cls[p3b] === cls[p2] ? 'equal' : 'supplementary'} to the ${val(p2)}° angle at the same intersection, so $y = ${val(p3b)}$.` : ''}<br><br><b>Trap:</b> ${same ? 'adding them to 180' : 'setting them equal'}. Decide equal vs. supplementary from the picture FIRST (acute looks acute), then write the equation.`;
      return { prompt, choices:null, answer:[String(key)], explanation: expl, _p:{ th, x0, p1, p2, a1, b1, a2, b2, ask, key, p3b } };
    } });

  add({ id:'similarsolids', domain:'Geometry and Trigonometry', skill:'Similar solids (scale)', tier:4, t:[100,190], trap:'Used k or k² where k³ belongs (or the reverse)',
    make(r){
      const kind = pick(r, ['cyl', 'prism', 'pyr']), k = pick(r, [2, 3, 4, 5]);
      if (kind === 'cyl'){
        const rA = pick(r, [2, 3, 4, 5]), hA = pick(r, [3, 4, 5, 6, 8]), VA = rA * rA * hA, VB = VA * k * k * k, n = 2 * k * k * (rA * rA + rA * hA);
        const prompt = `<table><tr><th></th><th>Volume (cubic units)</th></tr><tr><td>Right circular cylinder A</td><td>$${VA}\\pi$</td></tr><tr><td>Right circular cylinder B</td><td>$${VB}\\pi$</td></tr></table>The table shows the volumes of two similar right circular cylinders. The radius of cylinder A is ${rA} units. The total surface area of cylinder B is $n\\pi$ square units. What is the value of $n$? (The surface area of a cylinder with radius $r$ and height $h$ is $2\\pi r^{2} + 2\\pi rh$.)`;
        const expl = `Volume ratio $\\frac{${VB}}{${VA}} = ${k * k * k} = k^{3}$, so the scale factor is $k = ${k}$. Cylinder A: $\\pi(${rA})^{2}h = ${VA}\\pi$ gives $h = ${hA}$. Cylinder B: $r = ${k * rA}$, $h = ${k * hA}$. Surface area $= 2\\pi(${k * rA})^{2} + 2\\pi(${k * rA})(${k * hA}) = ${2 * k * k * rA * rA}\\pi + ${2 * k * k * rA * hA}\\pi = ${n}\\pi$, so $n = ${n}$.<br><br><b>Traps:</b> using the volume ratio (${k * k * k}) as the length ratio, or scaling A's surface area by ${k * k * k} instead of ${k * k}.`;
        return { prompt, choices:null, answer:[String(n)], explanation: expl, _p:{ kind, k, rA, hA, n } };
      }
      if (kind === 'prism'){
        const S1 = pick(r, [24, 36, 52, 59, 64, 96]), V1 = pick(r, [12, 20, 30, 45, 54, 80]), S2 = S1 * k * k, V2 = V1 * k * k * k, ask = pick(r, ['V2', 'sum']);
        const prompt = `Right rectangular prism X is similar to right rectangular prism Y. The surface area of X is ${S1} square centimeters, and the surface area of Y is ${S2.toLocaleString('en-US')} square centimeters. The volume of X is ${V1} cubic centimeters. What is ${ask === 'V2' ? 'the volume, in cubic centimeters, of prism Y' : 'the sum of the volumes, in cubic centimeters, of prisms X and Y'}?`;
        const key = ask === 'V2' ? V2 : V1 + V2;
        const expl = `Areas scale by $k^{2}$: $\\frac{${S2}}{${S1}} = ${k * k}$, so $k = ${k}$. Volumes scale by $k^{3} = ${k * k * k}$: volume of Y $= ${V1} \\times ${k * k * k} = ${V2}$.${ask === 'sum' ? ` Sum: $${V1} + ${V2} = ${V1 + V2}$.` : ''}<br><br><b>Traps:</b> multiplying the volume by the area ratio (${V1 * k * k}) or by $k$ (${V1 * k}).`;
        return { prompt, choices:null, answer:[String(key)], explanation: expl, _p:{ kind, k, S1, V1, key } };
      }
      const h = pick(r, [2, 3, 4, 5, 6, 8]), ratio = k * k * k;
      const prompt = `Two right square pyramids are similar. The volume of the larger pyramid is ${ratio} times the volume of the smaller pyramid. The height of the smaller pyramid is ${h} inches. What is the height, in inches, of the larger pyramid?`;
      const expl = `Volume ratio $= k^{3} = ${ratio}$, so $k = \\sqrt[3]{${ratio}} = ${k}$. Heights are lengths, so they scale by $k$: $${h} \\times ${k} = ${h * k}$.<br><br><b>Trap:</b> $${h} \\times ${ratio} = ${h * ratio}$ scales a length by the volume ratio.`;
      return { prompt, choices:null, answer:[String(h * k)], explanation: expl, _p:{ kind, k, h } };
    } });

  add({ id:'pyramidcone', domain:'Geometry and Trigonometry', skill:'Pyramids and cones', tier:4, t:[100,190], trap:'Mixed up slant height and height',
    make(r){
      const kind = pick(r, ['sqslant', 'tetra', 'cone', 'sqheight']);
      const T = pick(r, [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [20, 21, 29], [9, 40, 41], [12, 35, 37]]), m = pick(r, [1, 2, 3, 4, 6, 8]);
      if (kind === 'tetra'){ const e = pick(r, [6, 8, 12, 15, 24, 40, 48, 96]);
        const prompt = `A right triangular pyramid has exactly six edges. Each of these edges is ${e} centimeters long. If the surface area of the pyramid is $k\\sqrt{3}$ square centimeters, what is the value of $k$?`;
        const expl = `Six equal edges means all four faces are equilateral triangles with side ${e}. Each face has area $\\frac{\\sqrt{3}}{4}(${e})^{2}$, so the surface area is $4 \\cdot \\frac{\\sqrt{3}}{4} \\cdot ${e * e} = ${e * e}\\sqrt{3}$: $k = ${e * e}$.<br><br><b>Trap:</b> counting only the three side faces ($k = ${3 * e * e / 4}$).`;
        return { prompt, choices:null, answer:[String(e * e)], explanation: expl, _p:{ kind, e } }; }
      const [p, q, l] = T.map(v => v * m); // legs p, q; hypotenuse l
      if (kind === 'cone'){ // r = p, h = q, slant = l
        const V = p * p * q / 3; if (!Number.isInteger(V)) return null;
        const prompt = `A right circular cone has a volume of $${V}\\pi$ cubic centimeters, and the area of its base is $${p * p}\\pi$ square centimeters. What is the slant height, in centimeters, of this cone?`;
        const expl = `Base: $\\pi r^{2} = ${p * p}\\pi$, so $r = ${p}$. Volume: $\\frac{1}{3}(${p * p}\\pi)h = ${V}\\pi$, so $h = \\frac{3 \\cdot ${V}}{${p * p}} = ${q}$. The slant height is the hypotenuse of the right triangle with legs $r$ and $h$: $\\sqrt{${p}^{2} + ${q}^{2}} = ${l}$.<br><br><b>Traps:</b> answering the height (${q}), or forgetting the $\\frac{1}{3}$ (height ${q / 3}).`;
        return { prompt, choices:null, answer:[String(l)], explanation: expl, _p:{ kind, p, q, l } }; }
      // square pyramid: half base = p, height = q, slant = l -> base edge b = 2p
      const b = 2 * p, S = b * b + 2 * b * l;
      if (kind === 'sqslant'){
        const prompt = `A right square pyramid has a total surface area of ${S.toLocaleString('en-US')} square inches, which includes a base area of ${(b * b).toLocaleString('en-US')} square inches. What is the slant height, in inches, of this pyramid?`;
        const expl = `Base edge: $\\sqrt{${b * b}} = ${b}$. The four triangular faces make up $${S} - ${b * b} = ${S - b * b}$ square inches, so each is $${(S - b * b) / 4}$. A face is $\\frac{1}{2}(\\text{base edge})(\\text{slant height})$: $\\frac{1}{2}(${b})\\ell = ${(S - b * b) / 4}$, so $\\ell = ${l}$.<br><br><b>Traps:</b> dividing the lateral area by 4 and stopping (${(S - b * b) / 4}), or forgetting to subtract the base.`;
        return { prompt, choices:null, answer:[String(l)], explanation: expl, _p:{ kind, b, l, S } };
      }
      const prompt = `A right square pyramid has a base edge of ${b} meters and a slant height of ${l} meters. What is the height, in meters, of the pyramid?`;
      const expl = `The height, half the base edge, and the slant height form a right triangle (the slant height runs from the apex to the MIDPOINT of a base edge): $h^{2} + ${p}^{2} = ${l}^{2}$, so $h = \\sqrt{${l * l} - ${p * p}} = ${q}$.<br><br><b>Trap:</b> using the full base edge (${b}) as a leg.`;
      return { prompt, choices:null, answer:[String(q)], explanation: expl, _p:{ kind, b, l, q } };
    } });

  add({ id:'semicircomp', domain:'Geometry and Trigonometry', skill:'Composite area (circles)', tier:4, t:[100,190], fig:true, trap:'Used the full circle (or the diameter) instead of the semicircle radius',
    make(r){
      const L = 4 * ri(r, 3, 16), H = ri(r, 6, 30), cut = r() < 0.35, ask = pick(r, ['minus', 'plus']);
      const rad = L / 2, a = (rad * rad) / 2, rect = 2 * L * H, b = cut ? rect : rect, sign = cut ? -1 : 1;
      const W = 4, Hh = 2.2, fig = FIG({ w: 340, h: 260, box: [-0.6, 8.6, -0.6, 5.8], items: [{ t:'poly', p: [[0, 0], [2 * W, 0], [2 * W, Hh], [0, Hh]] }].concat(cut ? [{ t:'arc', c: [W / 2, Hh], r: W / 2, a0: 180, a1: 360 }] : [{ t:'arc', c: [W / 2, Hh], r: W / 2, a0: 0, a1: 180 }]).concat([{ t:'pt', p: [0, Hh], r: 2.5, lab:'N', at:'w' }, { t:'pt', p: [W, Hh], r: 2.5, lab:'P', at: cut ? 'n' : 'se' }, { t:'pt', p: [2 * W, Hh], r: 2.5, lab:'Q', at:'e' }, { t:'pt', p: [2 * W, 0], r: 2.5, lab:'R', at:'e' }, { t:'pt', p: [0, 0], r: 2.5, lab:'S', at:'w' }, { t:'pt', p: [W / 2, Hh], r: 2.5, lab:'O', at: cut ? 'n' : 's' }]), note: 'Note: Figure not drawn to scale.' });
      const area = cut ? `${rect} - ${a}\\pi` : `${a}\\pi + ${rect}`;
      const key = cut ? (ask === 'minus' ? rect - a : rect + a) : (ask === 'minus' ? a - rect : a + rect);
      const prompt = `${fig}In the figure, $NQRS$ is a rectangle, and $\\overline{NP}$ is the diameter of semicircle $O$${cut ? ', which is cut out of the rectangle' : ''}. Point $P$ is the midpoint of $\\overline{NQ}$. If $PQ = ${L}$ feet and $NS = ${H}$ feet, the area of the ${cut ? 'shaded region (the rectangle minus the semicircle)' : 'entire figure'} can be expressed as ${cut ? '$b - a\\pi$' : '$a\\pi + b$'} square feet, where $a$ and $b$ are integers. What is the value of ${ask === 'minus' ? (cut ? '$b - a$' : '$a - b$') : '$a + b$'}?`;
      const expl = `$P$ is the midpoint, so $NP = PQ = ${L}$ and $NQ = ${2 * L}$. Rectangle: $${2 * L} \\times ${H} = ${rect}$. The semicircle's diameter is $NP = ${L}$, so its radius is ${rad} and its area is $\\frac{1}{2}\\pi(${rad})^{2} = ${a}\\pi$. Total: $${area}$, so $a = ${a}$ and $b = ${rect}$. ${ask === 'minus' ? (cut ? `$b - a = ${rect - a}$` : `$a - b = ${a - rect}$`) : `$a + b = ${a + rect}$`}.<br><br><b>Traps:</b> radius ${L} instead of ${rad} (the diameter is $NP$, not $NQ$), and the full circle instead of half.`;
      return { prompt, choices:null, answer:[String(key)], explanation: expl, _p:{ L, H, cut, ask, a, rect, key } };
    } });

  add({ id:'cubesphere', domain:'Geometry and Trigonometry', skill:'Volume (composite)', tier:3, t:[80,160], trap:'Used the diameter as the radius',
    make(r){
      const E = pick(r, [10, 12, 20, 30, 40, 60, 82]), rad = pick(r, [3, 4, 5, 6, 10, 15, 20, 30, 41].filter(x => 2 * x <= E)); if (!rad) return null;
      const exact = E ** 3 - 4 / 3 * Math.PI * rad ** 3, key = Math.round(exact);
      const tr = [Math.round(E ** 3 - 4 / 3 * Math.PI * (rad / 2) ** 3), Math.round(E ** 3 - 4 * Math.PI * rad ** 3), Math.round(E ** 3 - 4 / 3 * Math.PI * rad ** 2), Math.round(4 / 3 * Math.PI * rad ** 3)].filter(v => v > 0 && v !== key);
      const o = mc(r, key.toLocaleString('en-US'), tr.map(v => v.toLocaleString('en-US'))); if (!o) return null;
      const prompt = `A cube has an edge length of ${E} inches. A solid sphere with a radius of ${rad} inches is inside the cube${2 * rad === E ? ', touching the center of each face of the cube' : ''}. To the nearest cubic inch, what is the volume of the space in the cube not taken up by the sphere?`;
      const expl = `The empty space is the cube's volume minus the sphere's volume.<br><br>Cube: edge cubed, $${E}^{3} = ${E ** 3}$ cubic inches.<br><br>Sphere: $\\frac{4}{3}\\pi r^{3} = \\frac{4}{3}\\pi(${rad})^{3} ≈ ${Math.round(4 / 3 * Math.PI * rad ** 3)}$ cubic inches (the sphere volume formula is on the reference sheet).<br><br>Difference: $${E ** 3} - ${Math.round(4 / 3 * Math.PI * rad ** 3)} ≈ ${key}$. Round only at the end.<br><br><b>Traps:</b> treating ${rad} as the diameter, dropping the $\\frac{4}{3}$'s denominator, or reporting the sphere's volume.`;
      return Object.assign({ prompt, explanation: expl, _p:{ E, rad, key } }, o);
    } });

  add({ id:'similartri2', domain:'Geometry and Trigonometry', skill:'Similar triangles (figure)', tier:4, t:[95,180], fig:true, trap:'Used part-to-part instead of part-to-whole (or forgot to square for area)',
    make(r){
      const kind = pick(r, ['de', 'bow', 'deArea']);
      if (kind === 'bow'){
        const a = pick(r, [4, 6, 8, 9, 10, 12]), b = pick(r, [6, 9, 14, 15, 16, 21]), K = pick(r, [16, 25, 36, 48, 54, 64]); if (a === b) return null;
        const [n, d] = frac(K * b * b, a * a);
        const L = [0, 3], M = [2.6, 3.4], R = [2.2, 1.9], s = b / a, Q = [R[0] + (R[0] - L[0]) * s, R[1] + (R[1] - L[1]) * s], P = [R[0] + (R[0] - M[0]) * s, R[1] + (R[1] - M[1]) * s];
        const xs = [L, M, Q, P].map(p => p[0]), ys = [L, M, Q, P].map(p => p[1]);
        const fig = FIG({ w: 340, h: 260, box: [Math.min(...xs) - 0.6, Math.max(...xs) + 0.6, Math.min(...ys) - 0.6, Math.max(...ys) + 0.6], items: [{ t:'seg', p: [L, Q] }, { t:'seg', p: [M, P] }, { t:'seg', p: [L, M] }, { t:'seg', p: [P, Q] }, { t:'pt', p: L, r: 2.5, lab:'L', at:'w' }, { t:'pt', p: M, r: 2.5, lab:'M', at:'n' }, { t:'pt', p: R, r: 2.5, lab:'R', at:'n' }, { t:'pt', p: Q, r: 2.5, lab:'Q', at:'e' }, { t:'pt', p: P, r: 2.5, lab:'P', at:'s' }], note: 'Note: Figure not drawn to scale.' });
        const prompt = `${fig}In the figure, $\\overline{LQ}$ intersects $\\overline{MP}$ at point $R$, and $\\overline{LM}$ is parallel to $\\overline{PQ}$. The lengths of $\\overline{LR}$ and $\\overline{RQ}$ are ${a} and ${b} units, respectively. The area of triangle $LMR$ is ${K} square units. What is the area, in square units, of triangle $PQR$?`;
        const expl = `$\\overline{LM} \\parallel \\overline{PQ}$ gives equal alternate angles, and the angles at $R$ are vertical, so triangle $LMR \\sim$ triangle $QPR$ with scale factor $\\frac{RQ}{LR} = \\frac{${b}}{${a}}$. Areas scale by the square: $${K} \\cdot \\left(\\frac{${b}}{${a}}\\right)^{2} = ${fracTex(K * b * b, a * a)}$.<br><br><b>Trap:</b> scaling the area by $\\frac{${b}}{${a}}$ only (${fracTex(K * b, a)}).`;
        const o = mc(r, `$${fracTex(K * b * b, a * a)}$`, [`$${fracTex(K * b, a)}$`, `$${fracTex(K * a * a, b * b)}$`, `$${fracTex(K * (a + b) * (a + b), a * a)}$`, `$${fracTex(K * a, b)}$`]);
        if (o && r() < 0.5) return Object.assign({ prompt, explanation: expl, _p:{ kind, a, b, K, v: n / d } }, o);
        return { prompt, choices:null, answer: sprKeys(n, d), explanation: expl, _p:{ kind, a, b, K, v: n / d } };
      }
      const AD = pick(r, [3, 4, 5, 6, 8, 9, 10, 12]), DB = pick(r, [2, 3, 4, 5, 6, 7, 9, 15]), DE = pick(r, [4, 5, 6, 7, 8, 10, 12]);
      const A = [1.2, 4], B = [0, 0], Cc = [6, 0], t = AD / (AD + DB), D = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t], E = [A[0] + (Cc[0] - A[0]) * t, A[1] + (Cc[1] - A[1]) * t];
      const fig = FIG({ w: 340, h: 250, box: [-0.6, 6.6, -0.7, 4.6], items: [{ t:'poly', p: [A, B, Cc] }, { t:'seg', p: [D, E] }, { t:'pt', p: A, r: 2.5, lab:'A', at:'n' }, { t:'pt', p: B, r: 2.5, lab:'B', at:'sw' }, { t:'pt', p: Cc, r: 2.5, lab:'C', at:'se' }, { t:'pt', p: D, r: 2.5, lab:'D', at:'w' }, { t:'pt', p: E, r: 2.5, lab:'E', at:'e' }], note: 'Note: Figure not drawn to scale.' });
      if (kind === 'de'){
        const [n, d] = frac(DE * (AD + DB), AD);
        const prompt = `${fig}In triangle $ABC$, point $D$ lies on $\\overline{AB}$, point $E$ lies on $\\overline{AC}$, and $\\overline{DE}$ is parallel to $\\overline{BC}$. If $AD = ${AD}$, $DB = ${DB}$, and $DE = ${DE}$, what is the length of $\\overline{BC}$?`;
        const expl = `$\\overline{DE} \\parallel \\overline{BC}$, so triangle $ADE \\sim$ triangle $ABC$ (shared angle $A$, corresponding angles). The ratio is part-to-WHOLE: $\\frac{AB}{AD} = \\frac{${AD + DB}}{${AD}}$. So $BC = ${DE} \\cdot \\frac{${AD + DB}}{${AD}} = ${fracTex(DE * (AD + DB), AD)}$.<br><br><b>Trap:</b> using $\\frac{DB}{AD}$ (part to part) gives ${fracTex(DE * DB, AD)}.`;
        return { prompt, choices:null, answer: sprKeys(n, d), explanation: expl, _p:{ kind, AD, DB, DE, v: n / d } };
      }
      const K = pick(r, [9, 12, 16, 18, 20, 25, 32]), [n, d] = frac(K * ((AD + DB) ** 2 - AD * AD), AD * AD);
      const prompt = `${fig}In triangle $ABC$, $\\overline{DE}$ is parallel to $\\overline{BC}$, with $D$ on $\\overline{AB}$ and $E$ on $\\overline{AC}$. $AD = ${AD}$, $DB = ${DB}$, and the area of triangle $ADE$ is ${K}. What is the area of quadrilateral $DBCE$?`;
      const expl = `Triangle $ADE \\sim$ triangle $ABC$ with scale factor $\\frac{AB}{AD} = \\frac{${AD + DB}}{${AD}}$. Area of $ABC = ${K} \\cdot \\frac{${(AD + DB) ** 2}}{${AD * AD}} = ${fracTex(K * (AD + DB) ** 2, AD * AD)}$. The quadrilateral is what's left: $${fracTex(K * (AD + DB) ** 2, AD * AD)} - ${K} = ${fracTex(K * ((AD + DB) ** 2 - AD * AD), AD * AD)}$.<br><br><b>Traps:</b> not squaring the ratio, and answering the area of triangle $ABC$ instead of the quadrilateral.`;
      return { prompt, choices:null, answer: sprKeys(n, d), explanation: expl, _p:{ kind:'deArea', AD, DB, K, v: n / d } };
    } });

  add({ id:'altitudehyp', domain:'Geometry and Trigonometry', skill:'Right triangles (altitude to the hypotenuse)', tier:4, t:[100,190], fig:true, trap:'Assumed D is the midpoint of the hypotenuse',
    make(r){
      const [a, b, c] = pick(r, [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [20, 21, 29], [9, 12, 15], [12, 16, 20]]), m = pick(r, [1, 2, 3]);
      const AB = a * m, BC = b * m, AC = c * m, ask = pick(r, ['BD', 'AD', 'ratio']);
      const A = [0, 3], B = [0, 0], C = [3 * b / a, 0], s = (A[1] * A[1]) / (A[1] * A[1] + C[0] * C[0]), D = [C[0] * s, A[1] * (1 - s)];
      const fig = FIG({ w: 360, h: 230, box: [-0.6, C[0] + 0.5, -0.6, 3.5], items: [{ t:'poly', p: [A, B, C] }, { t:'seg', p: [B, D], dash: 1 }, { t:'ang', v: B, a: A, b: C, right: true, r: 0.32 }, { t:'ang', v: D, a: B, b: C, right: true, r: 0.25 }, { t:'pt', p: A, r: 2.5, lab:'A', at:'n' }, { t:'pt', p: B, r: 2.5, lab:'B', at:'sw' }, { t:'pt', p: C, r: 2.5, lab:'C', at:'se' }, { t:'pt', p: D, r: 2.5, lab:'D', at:'ne' }], note: 'Note: Figure not drawn to scale.' });
      const key = ask === 'BD' ? frac(AB * BC, AC) : ask === 'AD' ? frac(AB * AB, AC) : frac(AB * AB, BC * BC);
      const prompt = `${fig}In right triangle $ABC$, angle $B$ is a right angle, $AB = ${AB}$, and $BC = ${BC}$. Point $D$ lies on $\\overline{AC}$ so that $\\overline{BD}$ is perpendicular to $\\overline{AC}$. What is the value of ${ask === 'BD' ? '$BD$' : ask === 'AD' ? '$AD$' : '$\\frac{AD}{DC}$'}?`;
      const expl = `$AC = \\sqrt{${AB}^{2} + ${BC}^{2}} = ${AC}$. The altitude to the hypotenuse makes three similar right triangles: $ABC \\sim ADB \\sim BDC$. ${ask === 'BD' ? `Area two ways: $\\frac{1}{2}(${AB})(${BC}) = \\frac{1}{2}(${AC})(BD)$, so $BD = \\frac{${AB * BC}}{${AC}} = ${fracTex(AB * BC, AC)}$.` : ask === 'AD' ? `From $ADB \\sim ABC$: $\\frac{AD}{AB} = \\frac{AB}{AC}$, so $AD = \\frac{${AB}^{2}}{${AC}} = ${fracTex(AB * AB, AC)}$.` : `$AD = \\frac{AB^{2}}{AC}$ and $DC = \\frac{BC^{2}}{AC}$, so $\\frac{AD}{DC} = \\frac{AB^{2}}{BC^{2}} = \\frac{${AB * AB}}{${BC * BC}} = ${fracTex(AB * AB, BC * BC)}$.`}<br><br><b>Trap:</b> treating $D$ as the midpoint of $\\overline{AC}$ (it only is when $AB = BC$).`;
      return { prompt, choices:null, answer: sprKeys(key[0], key[1]), explanation: expl, _p:{ AB, BC, AC, ask, v: key[0] / key[1] } };
    } });

  add({ id:'gridcircle', domain:'Geometry and Trigonometry', skill:'Circles (from three points)', tier:4, t:[100,190], fig:true, trap:'Used the distance between two points as the radius',
    make(r){
      const [R, offs] = pick(r, [[5, [[3, 4], [4, 3], [5, 0], [0, 5], [-3, 4], [-4, -3], [3, -4], [-5, 0], [0, -5], [4, -3], [-4, 3], [-3, -4]]], [10, [[6, 8], [8, 6], [10, 0], [0, 10], [-6, 8], [-8, -6], [6, -8], [-10, 0], [8, -6], [-6, -8]]], ]);
      const h = ri(r, 3, 11), k = ri(r, 3, 11);
      const pts = shuffle3(r, offs.map(o => [h + o[0], k + o[1]]).filter(p => p[0] >= 0 && p[0] <= 14 && p[1] >= 0 && p[1] <= 14)).slice(0, 3);
      if (pts.length < 3) return null;
      const ask = pick(r, ['circ', 'area', 'eq']);
      const fig = FIG({ w: 330, h: 330, box: [-1, 15, -1, 15], grid: { step: 1, label: 2 }, items: pts.map(p => ({ t:'pt', p, r: 4 })) });
      const key = ask === 'circ' ? 2 * R : ask === 'area' ? R * R : R * R;
      const prompt = `${fig}The three points shown in the $xy$-plane lie on a circle. ${ask === 'circ' ? 'The circumference of the circle is $k\\pi$, where $k$ is a constant. What is the value of $k$?' : ask === 'area' ? 'The area of the circle is $k\\pi$, where $k$ is a constant. What is the value of $k$?' : `An equation of the circle is $(x - ${h})^{2} + (y - ${k})^{2} = c$, where $c$ is a constant. What is the value of $c$?`}`;
      const expl = `Read the points: ${pts.map(p => `$(${p[0]}, ${p[1]})$`).join(', ')}. The center is the point the same distance from all three. Try $(${h}, ${k})$: ${pts.map(p => `$(${p[0] - h})^{2} + (${p[1] - k})^{2} = ${R * R}$`).join(', ')}. So the radius is ${R}${ask === 'circ' ? ` and the circumference is $2\\pi(${R}) = ${2 * R}\\pi$: $k = ${2 * R}$.` : ask === 'area' ? ` and the area is $${R * R}\\pi$: $k = ${R * R}$.` : `, and $c = r^{2} = ${R * R}$.`}<br><br><b>How to find the center without guessing:</b> the perpendicular bisector of any two points passes through the center. On a grid, look for two points level with each other (the center is straight above or below their midpoint).<br><b>Traps:</b> using the distance between two of the points as the radius; ${ask === 'eq' ? 'answering $r$ instead of $r^{2}$.' : 'mixing up $2r$ and $r^{2}$.'}`;
      return { prompt, choices:null, answer:[String(key)], explanation: expl, _p:{ h, k, R, pts, ask, key } };
    } });

  add({ id:'trigfig', domain:'Geometry and Trigonometry', skill:'Right-triangle trigonometry (figure)', tier:3, t:[70,140], fig:true, trap:'Used the adjacent side where the opposite belongs',
    make(r){
      const kind = pick(r, ['ratio', 'ratio', 'sp30', 'tanside']);
      const C0 = [0, 0];
      if (kind === 'sp30'){
        const s = pick(r, [7, 9, 11, 13, 17, 19, 23, 62]), ask = pick(r, ['tanA', 'sinA', 'cosC']);
        const A = [0, 3.2], B = [0, 0], C = [3.2 * Math.sqrt(3), 0];
        const fig = FIG({ w: 340, h: 220, box: [-0.8, 6.2, -0.7, 3.8], items: [{ t:'poly', p: [A, B, C] }, { t:'ang', v: B, a: A, b: C, right: true, r: 0.3 }, { t:'dim', p: [A, B], s: String(s), off: -0.4 }, { t:'dim', p: [A, C], s: String(2 * s), off: 0.35 }, { t:'pt', p: A, r: 2.5, lab:'A', at:'n' }, { t:'pt', p: B, r: 2.5, lab:'B', at:'sw' }, { t:'pt', p: C, r: 2.5, lab:'C', at:'se' }], note: 'Note: Figure not drawn to scale.' });
        const v = ask === 'tanA' ? Math.sqrt(3) : ask === 'sinA' ? Math.sqrt(3) / 2 : Math.sqrt(3) / 2;
        const prompt = `${fig}Right triangle $ABC$ is shown. What is the value of ${ask === 'tanA' ? '$\\tan A$' : ask === 'sinA' ? '$\\sin A$' : '$\\cos C$'}?`;
        const expl = `The hypotenuse (${2 * s}) is twice leg $AB$ (${s}): that's a 30°-60°-90° triangle with the short leg opposite the 30° angle. $AB$ is opposite angle $C$, so $C = 30°$ and $A = 60°$. Then $BC = ${s}\\sqrt{3}$. ${ask === 'tanA' ? `$\\tan A = \\frac{BC}{AB} = \\frac{${s}\\sqrt{3}}{${s}} = \\sqrt{3} ≈ 1.732$.` : ask === 'sinA' ? `$\\sin A = \\frac{BC}{AC} = \\frac{${s}\\sqrt{3}}{${2 * s}} = \\frac{\\sqrt{3}}{2} ≈ 0.866$.` : `$\\cos C = \\frac{BC}{AC} = \\frac{\\sqrt{3}}{2} ≈ 0.866$.`}<br><br><b>Trap:</b> mixing which angle is 30° (the short leg is OPPOSITE 30°). Type the decimal: 1.732 or .8660 / 0.866.`;
        return { prompt, choices:null, answer: decKeys(v), explanation: expl, _p:{ kind, s, ask, v } };
      }
      const [a, b, c] = pick(r, [[3, 4, 5], [4, 3, 5], [5, 12, 13], [12, 5, 13], [8, 15, 17], [15, 8, 17], [20, 21, 29], [21, 20, 29]]), m = pick(r, [1, 2, 3, 5]);
      const J = [0, 0], K = [3.2, 0], L = [3.2, 3.2 * b / a];
      if (kind === 'tanside'){
        const known = pick(r, ['JK', 'JL']), ask = known === 'JK' ? 'KL' : 'JK';
        const fig = FIG({ w: 340, h: 260, box: [-0.6, 4, -0.7, L[1] + 0.6], items: [{ t:'poly', p: [J, K, L] }, { t:'ang', v: K, a: J, b: L, right: true, r: 0.3 }, { t:'dim', p: known === 'JK' ? [J, K] : [L, J], s: String((known === 'JK' ? a : c) * m), off: known === 'JK' ? -0.35 : -0.45 }, { t:'pt', p: J, r: 2.5, lab:'J', at:'sw' }, { t:'pt', p: K, r: 2.5, lab:'K', at:'se' }, { t:'pt', p: L, r: 2.5, lab:'L', at:'n' }], note: 'Note: Figure not drawn to scale.' });
        const key = ask === 'KL' ? b * m : a * m;
        const prompt = `${fig}In right triangle $JKL$, the tangent of angle $J$ is $\\frac{${b}}{${a}}$. What is the length of $\\overline{${ask}}$?`;
        const expl = `$\\tan J = \\frac{\\text{opposite}}{\\text{adjacent}} = \\frac{KL}{JK} = \\frac{${b}}{${a}}$, so the sides are in the ratio $JK : KL : JL = ${a} : ${b} : ${c}$ (the hypotenuse from the Pythagorean theorem). ${known === 'JK' ? `$JK = ${a * m} = ${a} \\times ${m}$, so $KL = ${b} \\times ${m} = ${b * m}$.` : `$JL = ${c * m} = ${c} \\times ${m}$, so $JK = ${a} \\times ${m} = ${a * m}$.`}<br><br><b>Trap:</b> using the fraction's numbers directly as lengths (${known === 'JK' ? b : a}).`;
        const o = mc(r, String(key), [String(known === 'JK' ? b : a), String((known === 'JK' ? b : a) * m + m), String(c * m), String(Math.round((known === 'JK' ? a * m * a / b : c * m * b / c) * 100) / 100)]);
        if (o) return Object.assign({ prompt, explanation: expl, _p:{ kind, a, b, c, m, ask, key } }, o);
        return { prompt, choices:null, answer:[String(key)], explanation: expl, _p:{ kind, a, b, c, m, ask, key } };
      }
      const which = pick(r, ['sinJ', 'cosJ', 'tanL', 'sinL']);
      const fig = FIG({ w: 340, h: 260, box: [-0.6, 4, -0.7, L[1] + 0.6], items: [{ t:'poly', p: [J, K, L] }, { t:'ang', v: K, a: J, b: L, right: true, r: 0.3 }, { t:'dim', p: [J, K], s: String(a * m), off: -0.35 }, { t:'dim', p: [L, J], s: String(c * m), off: -0.45 }, { t:'pt', p: J, r: 2.5, lab:'J', at:'sw' }, { t:'pt', p: K, r: 2.5, lab:'K', at:'se' }, { t:'pt', p: L, r: 2.5, lab:'L', at:'n' }], note: 'Note: Figure not drawn to scale.' });
      const val = { sinJ: [b, c], cosJ: [a, c], tanL: [a, b], sinL: [a, c] }[which];
      const prompt = `${fig}In the right triangle shown, what is the value of ${{ sinJ:'$\\sin J$', cosJ:'$\\cos J$', tanL:'$\\tan L$', sinL:'$\\sin L$' }[which]}?`;
      const expl = `Missing leg: $KL = \\sqrt{${c * m}^{2} - ${a * m}^{2}} = ${b * m}$. ${which === 'sinJ' ? `$\\sin J = \\frac{\\text{opposite } J}{\\text{hypotenuse}} = \\frac{KL}{JL} = \\frac{${b * m}}{${c * m}} = ${fracTex(b, c)}$.` : which === 'cosJ' ? `$\\cos J = \\frac{JK}{JL} = ${fracTex(a, c)}$.` : which === 'tanL' ? `$\\tan L = \\frac{\\text{opposite } L}{\\text{adjacent } L} = \\frac{JK}{KL} = ${fracTex(a, b)}$.` : `$\\sin L = \\frac{\\text{opposite } L}{\\text{hypotenuse}} = \\frac{JK}{JL} = ${fracTex(a, c)}$.`}<br><br><b>Trap:</b> naming opposite/adjacent from the wrong angle. Stand at the angle: opposite is the side that doesn't touch it.`;
      return { prompt, choices:null, answer: sprKeys(val[0], val[1]), explanation: expl, _p:{ kind, a, b, c, m, which, v: val[0] / val[1] } };
    } });

  add({ id:'polyangle', domain:'Geometry and Trigonometry', skill:'Polygons (angles)', tier:3, t:[60,130], trap:'Used the exterior angle (or 360) where the interior belongs',
    make(r){
      const n = pick(r, [7, 9, 11, 12, 15, 18, 20, 24, 30, 36, 40, 45, 87, 100]), kind = pick(r, ['p', 'ext', 'sum']);
      if (kind === 'p'){ const [pn, pd] = frac(n - 2, n);
        const prompt = `A regular polygon has exactly ${n} sides. If the measure of each interior angle of the polygon is $(180p)°$, what is the value of $p$?`;
        const expl = `Sum of interior angles: $(n - 2) \\cdot 180 = ${n - 2} \\cdot 180$. Each of the ${n} equal angles: $\\frac{${n - 2} \\cdot 180}{${n}}$, so $180p = 180 \\cdot \\frac{${n - 2}}{${n}}$ and $p = ${fracTex(n - 2, n)}$${pd > 1 ? ' ≈ ' + trunc(pn / pd, 4) : ''}.<br><br><b>Trap:</b> $p = \\frac{2}{${n}}$ is the EXTERIOR angle's share.`;
        return { prompt, choices:null, answer: sprKeys(pn, pd), explanation: expl, _p:{ kind, n, v: pn / pd } }; }
      if (kind === 'ext'){ const e = 360 / n; if (!Number.isInteger(e * 10)) return null;
        const prompt = `Each exterior angle of a regular polygon measures ${num(e)}°. What is the sum, in degrees, of the measures of the interior angles of the polygon?`;
        const expl = `Exterior angles of any polygon add to 360°, so $n = \\frac{360}{${num(e)}} = ${n}$. Interior sum $= (${n} - 2)(180) = ${(n - 2) * 180}$.<br><br><b>Trap:</b> answering $n$, or one interior angle (${num(180 - e)}).`;
        return { prompt, choices:null, answer:[String((n - 2) * 180)], explanation: expl, _p:{ kind, n } }; }
      const S = (n - 2) * 180;
      const prompt = `The sum of the measures of the interior angles of a polygon is ${S.toLocaleString('en-US')}°. How many sides does the polygon have?`;
      const expl = `A polygon with $n$ sides can be cut into $n - 2$ triangles from one corner, and each triangle has 180°. So the interior angles add up to $(n - 2) \\cdot 180$.<br><br>$(n - 2) \\cdot 180 = ${S}$. Divide by 180: $n - 2 = ${n - 2}$. Add 2: $n = ${n}$.<br><br>Check: $(${n} - 2)(180) = ${S}$ ✓.<br><br><b>Trap:</b> dividing by 180 and stopping (${n - 2}).`;
      return { prompt, choices:null, answer:[String(n)], explanation: expl, _p:{ kind, n } };
    } });

  add({ id:'boxunits', domain:'Geometry and Trigonometry', skill:'Surface area (units)', tier:3, t:[80,160], trap:'Converted square units by 100 instead of 100²',
    make(r){
      const e = pick(r, [20, 24, 30, 36, 40, 48, 50, 60, 80, 120]), lid = r() < 0.5, faces = lid ? 6 : 5;
      const sqcm = faces * e * e, sqm = sqcm / 10000;
      const prompt = `The length of each edge of a box is ${e} centimeters. Each side of the box is in the shape of a square. The box ${lid ? 'is closed (it has a lid)' : 'does not have a lid'}. What is the exterior surface area, in square meters, of this box? (1 meter = 100 centimeters)`;
      const expl = `${faces} square faces of side ${e} cm: $${faces} \\times ${e}^{2} = ${sqcm}$ cm². One square meter is $100 \\times 100 = 10{,}000$ cm², so the area is $\\frac{${sqcm}}{10{,}000} = ${num(sqm)}$ m².<br><br><b>Traps:</b> dividing by 100 (${num(sqcm / 100)}); ${lid ? 'leaving off the lid (' + num(5 * e * e / 10000) + ')' : 'counting a lid (' + num(6 * e * e / 10000) + ')'}.`;
      const ans = num(sqm), keys = ans.length <= 5 ? [ans].concat(ans.startsWith('0.') ? [ans.slice(1)] : []) : decKeys(sqm);
      return { prompt, choices:null, answer: keys, explanation: expl + (ans.length > 5 ? ` On the test, enter ${keys[0]} (the answer box takes 5 characters for a positive answer).` : ''), _p:{ e, lid, v: sqm } };
    } });

  add({ id:'extangle', domain:'Geometry and Trigonometry', skill:'Triangle angles (exterior)', tier:4, t:[90,170], fig:true, trap:'Forgot that an exterior angle equals the sum of the two remote interior angles',
    make(r){
      const x = ri(r, 4, 20), a = ri(r, 2, 4), b = ri(r, -6, 12), c = ri(r, 2, 4), d = ri(r, -6, 12);
      const P = a * x + b, Q = c * x + d; if (P < 15 || Q < 15 || P + Q > 165) return null;
      const ext = P + Q, y = ext - x; if (y <= 0) return null;
      const R = 180 - ext, e = ri(r, 2, 5), f = R - e * y;
      const fx = (m, n, v) => `(${m}${v} ${n < 0 ? '- ' + (-n) : '+ ' + n})°`;
      const Pp = [1.4, 2.6], Qp = [0, 0], Rp = [3.2, 0], Sp = [5.4, 0];
      const fig = FIG({ w: 360, h: 220, box: [-0.6, 5.9, -0.6, 3.2], items: [{ t:'poly', p: [Pp, Qp, Rp] }, { t:'seg', p: [Rp, Sp] }, { t:'pt', p: Pp, r: 2.5, lab:'P', at:'n' }, { t:'pt', p: Qp, r: 2.5, lab:'Q', at:'sw' }, { t:'pt', p: Rp, r: 2.5, lab:'R', at:'s' }, { t:'pt', p: Sp, r: 2.5, lab:'S', at:'s' }, { t:'ang', v: Rp, a: Sp, b: Pp, r: 0.45, lab: `(x + y)°`, lr: 2.4 }], note: 'Note: Figure not drawn to scale.' });
      const prompt = `${fig}In triangle $PQR$, the measure of angle $P$ is $${fx(a, b, 'x')}$, the measure of angle $Q$ is $${fx(c, d, 'x')}$, and the measure of angle $R$ is $${fx(e, f, 'y')}$. Side $\\overline{QR}$ is extended through point $R$ to point $S$, and the measure of angle $PRS$ is $(x + y)°$. What is the value of $x + y$?`;
      const expl = `Two facts. (1) An exterior angle equals the sum of the two remote interior angles: $x + y = (${a}x ${b < 0 ? '- ' + (-b) : '+ ' + b}) + (${c}x ${d < 0 ? '- ' + (-d) : '+ ' + d})$, so $y = ${a + c - 1}x ${b + d < 0 ? '- ' + (-(b + d)) : '+ ' + (b + d)}$. (2) Angle $R$ and angle $PRS$ are supplementary: $${e}y ${f < 0 ? '- ' + (-f) : '+ ' + f} + x + y = 180$. Substitute: $${e + 1}(${a + c - 1}x ${b + d < 0 ? '- ' + (-(b + d)) : '+ ' + (b + d)}) + x ${f < 0 ? '- ' + (-f) : '+ ' + f} = 180$ gives $x = ${x}$ and $y = ${y}$, so $x + y = ${ext}$. Check: the angles are ${P}°, ${Q}°, ${R}°, which add to 180°.<br><br><b>Trap:</b> answering $x$ or $y$; the question asks for the exterior angle itself.`;
      return { prompt, choices:null, answer:[String(ext)], explanation: expl, _p:{ x, y, a, b, c, d, e, f, ext } };
    } });

  add({ id:'parabgraph', domain:'Advanced Math', skill:'Quadratic graphs', tier:3, t:[75,150], fig:true, trap:'Flipped the sign of the vertex coordinate',
    make(r){
      const h = ri(r, -4, 4), k = ri(r, -5, 5), a = pick(r, [1, -1, 2, -2, 0.5, -0.5]), dx = Math.abs(a) === 0.5 ? 2 : 1, px = h + dx * pick(r, [1, -1]) * (Math.abs(a) === 2 ? 1 : 2);
      const py = a * (px - h) ** 2 + k; if (Math.abs(py) > 8 || !Number.isInteger(py)) return null;
      const curve = []; for (let x = -7; x <= 7.001; x += 0.1) curve.push([+x.toFixed(2), +(a * (x - h) ** 2 + k).toFixed(3)]);
      const fig = FIG({ w: 330, h: 330, box: [-7, 7, -8, 8], grid: { step: 1, label: 2 }, items: [{ t:'curve', p: curve }] });
      const ask = pick(r, ['eq', 'b', 'f']);
      const A = a, B = -2 * a * h, Cc = a * h * h + k;
      const vf = (aa, hh, kk) => `y = ${aa === 1 ? '' : aa === -1 ? '-' : aa === 0.5 ? '\\frac{1}{2}' : aa === -0.5 ? '-\\frac{1}{2}' : aa}(x ${hh < 0 ? '+ ' + (-hh) : hh === 0 ? '' : '- ' + hh})^{2}${kk ? (kk < 0 ? ' - ' + (-kk) : ' + ' + kk) : ''}`.replace('(x )', 'x');
      if (ask === 'eq'){
        const key = `$${vf(a, h, k)}$`, traps = [`$${vf(a, -h, k)}$`, `$${vf(a, h, -k)}$`, `$${vf(a, -h, -k)}$`, `$${vf(a * 2 === 1 ? 2 : a / 2, h, k)}$`].filter(t => t !== key);
        if (h === 0 || k === 0) return null;
        const o = mc(r, key, traps); if (!o) return null;
        const prompt = `${fig}The graph of $y = f(x)$ is shown. Which equation could define $f$?`;
        const expl = `The vertex is $(${h}, ${k})$, and the graph passes through $(${px}, ${py})$. In vertex form $y = a(x - h)^{2} + k$: $(x - (${h}))$ ${h < 0 ? 'becomes $(x + ' + (-h) + ')$' : 'stays $(x - ' + h + ')$'}. Plug in $(${px}, ${py})$: $${py} = a(${px - h})^{2} + ${k}$, so $a = ${num(a)}$.<br><br><b>Traps:</b> the sign inside the parentheses is the OPPOSITE of the vertex's $x$-coordinate; the sign outside matches $y$. Check the steepness with a second point.`;
        return Object.assign({ prompt, explanation: expl, _p:{ a, h, k, px, py } }, o);
      }
      if (ask === 'b'){
        if (!Number.isInteger(B * 2)) return null;
        const prompt = `${fig}The graph of $y = ax^{2} + bx + c$, where $a$, $b$, and $c$ are constants, is shown. What is the value of $b$?`;
        const expl = `Vertex $(${h}, ${k})$; through $(${px}, ${py})$, so $a = ${num(a)}$. Expand $y = ${num(a)}(x - ${h})^{2} + ${k}$: $b = -2ah = -2(${num(a)})(${h}) = ${num(B)}$.<br><br><b>Trap:</b> $b$ is NOT the vertex's $x$-coordinate; $h = -\\frac{b}{2a}$.`;
        return { prompt, choices:null, answer: B === Math.round(B) ? [String(B)] : sprKeys(B * 2, 2), explanation: expl, _p:{ a, h, k, B } };
      }
      const x0 = pick(r, [h + 3, h - 3, h + 4, h - 5]), v = a * (x0 - h) ** 2 + k; if (!Number.isInteger(v * 2)) return null;
      const prompt = `${fig}The graph of the quadratic function $f$ is shown. What is the value of $f(${x0})$?`;
      const expl = `The point $(${x0}, f(${x0}))$ may be off the grid, so build the equation. Vertex $(${h}, ${k})$, through $(${px}, ${py})$: $a = ${num(a)}$, so $f(x) = ${num(a)}(x - ${h})^{2} + ${k}$ and $f(${x0}) = ${num(a)}(${x0 - h})^{2} + ${k} = ${num(v)}$.<br><br><b>Trap:</b> guessing from the picture; build it from two exact points.`;
      return { prompt, choices:null, answer: Number.isInteger(v) ? [String(v)] : sprKeys(v * 2, 2), explanation: expl, _p:{ a, h, k, x0, v } };
    } });

  add({ id:'linegraph2', domain:'Algebra', skill:'Linear graphs', tier:3, t:[75,150], fig:true, trap:'Used the slope where the negative reciprocal belongs',
    make(r){
      const x1 = ri(r, -6, -1), y1 = ri(r, -6, 6), dx = pick(r, [2, 3, 4, 5]), dy = pick(r, [1, 2, 3, -1, -2, -3]), x2 = x1 + 2 * dx, y2 = y1 + 2 * dy;
      if (Math.abs(y2) > 7 || x2 > 7 || gcd(dx, Math.abs(dy)) !== 1) return null;
      const fig = FIG({ w: 330, h: 330, box: [-7, 7, -7, 7], grid: { step: 1, label: 2 }, items: [{ t:'line', p: [[x1, y1], [x2, y2]] }, { t:'pt', p: [x1, y1], r: 3 }, { t:'pt', p: [x2, y2], r: 3 }] });
      const kind = pick(r, ['perp', 'xint', 'shift']);
      if (kind === 'perp'){
        const px = ri(r, -5, 5), py = ri(r, -5, 5); // perp slope -dx/dy through (px,py): intercept = py + (dx/dy) px
        const [bn, bd] = frac(py * dy + dx * px, dy);
        const prompt = `${fig}Line $k$ is perpendicular to the line shown and passes through the point $(${px}, ${py})$. What is the $y$-coordinate of the $y$-intercept of line $k$?`;
        const expl = `The shown line passes through $(${x1}, ${y1})$ and $(${x2}, ${y2})$: slope $= \\frac{${2 * dy}}{${2 * dx}} = ${fracTex(dy, dx)}$. Perpendicular slope: $${fracTex(-dx, dy)}$. Line $k$: $y - ${py} = ${fracTex(-dx, dy)}(x - ${px})$. At $x = 0$: $y = ${py} + ${fracTex(dx * px, dy)} = ${fracTex(bn, bd)}$.<br><br><b>Trap:</b> using the original slope, or the reciprocal without the sign change.`;
        return { prompt, choices:null, answer: sprKeys(bn, bd), explanation: expl, _p:{ x1, y1, dx, dy, px, py, v: bn / bd } };
      }
      if (kind === 'xint'){ // y - y1 = (dy/dx)(x - x1); y = 0 → x = x1 - y1*dx/dy
        const [n, d] = frac(x1 * dy - y1 * dx, dy);
        const prompt = `${fig}What is the $x$-coordinate of the $x$-intercept of the line shown?`;
        const expl = `Slope from the marked lattice points: $${fracTex(dy, dx)}$. Equation: $y - ${y1} = ${fracTex(dy, dx)}(x - ${x1})$. Set $y = 0$: $x = ${x1} - ${y1} \\cdot ${fracTex(dx, dy)} = ${fracTex(n, d)}$.<br><br><b>Trap:</b> reading the intercept off the grid when it isn't on a gridline.`;
        return { prompt, choices:null, answer: sprKeys(n, d), explanation: expl, _p:{ x1, y1, dx, dy, v: n / d } };
      }
      const sh = ri(r, 2, 5), up = ri(r, 1, 6); // g(x) = f(x - sh) + up ; g(0) = f(-sh) + up
      const [n, d] = frac((y1 * dx + dy * (-sh - x1)) + up * dx, dx);
      const prompt = `${fig}The graph of the linear function $f$ is shown. If $g(x) = f(x - ${sh}) + ${up}$, what is the value of $g(0)$?`;
      const expl = `$f$ has slope $${fracTex(dy, dx)}$ through $(${x1}, ${y1})$. $g(0) = f(0 - ${sh}) + ${up} = f(${-sh}) + ${up}$. $f(${-sh}) = ${y1} + ${fracTex(dy, dx)}(${-sh} - (${x1})) = ${fracTex(y1 * dx + dy * (-sh - x1), dx)}$, so $g(0) = ${fracTex(n, d)}$.<br><br><b>Trap:</b> evaluating $f(${sh})$ instead of $f(${-sh})$.`;
      return { prompt, choices:null, answer: sprKeys(n, d), explanation: expl, _p:{ x1, y1, dx, dy, sh, up, v: n / d } };
    } });

  add({ id:'dotplot2', domain:'Problem-Solving and Data Analysis', skill:'Data distributions (dot plots)', tier:3, t:[80,160], fig:true, trap:'Judged spread by the height of the stacks',
    make(r){
      const lo = pick(r, [0, 1, 2, 10]), n = 7, kind = pick(r, ['shift', 'spread', 'skew']);
      let A, Bc;
      if (kind === 'shift'){ A = [1, 2, 4, 2, 1, 0, 0]; const s = pick(r, [1, 2]); Bc = Array(n).fill(0); A.forEach((c, i) => { if (i + s < n) Bc[i + s] = c; }); }
      else if (kind === 'spread'){ A = [0, 1, 3, 4, 3, 1, 0]; Bc = [2, 2, 1, 2, 1, 2, 2]; }
      else { A = [1, 2, 4, 2, 1, 0, 0]; Bc = [4, 3, 2, 1, 1, 0, 1]; }
      if (r() < 0.5){ const t = A; A = Bc; Bc = t; }
      const vals = c => c.flatMap((k, i) => Array(k).fill(lo + i));
      const stats = c => { const v = vals(c).sort((x, y) => x - y), N = v.length, mean = v.reduce((a, b) => a + b, 0) / N, med = N % 2 ? v[(N - 1) / 2] : (v[N / 2 - 1] + v[N / 2]) / 2, sd = Math.sqrt(v.reduce((a, x) => a + (x - mean) ** 2, 0) / N), rng = v[N - 1] - v[0]; return { mean, med, sd, rng, N }; };
      const sA = stats(A), sB = stats(Bc), eq = (x, y, tol) => Math.abs(x - y) < (tol || 1e-9);
      const cand = [
        ['The mean of data set A is greater than the mean of data set B.', sA.mean > sB.mean + 0.05], ['The mean of data set B is greater than the mean of data set A.', sB.mean > sA.mean + 0.05], ['The means of the two data sets are equal.', eq(sA.mean, sB.mean)],
        ['The median of data set A is greater than the median of data set B.', sA.med > sB.med], ['The median of data set B is greater than the median of data set A.', sB.med > sA.med], ['The medians of the two data sets are equal.', eq(sA.med, sB.med)],
        ['The standard deviation of data set A is greater than the standard deviation of data set B.', sA.sd > sB.sd + 0.25], ['The standard deviation of data set B is greater than the standard deviation of data set A.', sB.sd > sA.sd + 0.25], ['The standard deviations of the two data sets are equal.', eq(sA.sd, sB.sd, 1e-6)],
        ['The ranges of the two data sets are equal.', sA.rng === sB.rng], ['The range of data set A is greater than the range of data set B.', sA.rng > sB.rng], ['The range of data set B is greater than the range of data set A.', sB.rng > sA.rng]];
      const amb = ([s, t]) => { if (/standard deviation/.test(s) && !t && Math.abs(sA.sd - sB.sd) > 1e-6 && Math.abs(sA.sd - sB.sd) < 0.25) return true; if (/mean/.test(s) && !t && Math.abs(sA.mean - sB.mean) > 1e-9 && Math.abs(sA.mean - sB.mean) <= 0.05) return true; if (/standard deviations of the two/.test(s) && !t && Math.abs(sA.sd - sB.sd) < 0.25) return true; return false; };
      const trues = cand.filter(c => c[1] && !amb(c)), falses = cand.filter(c => !c[1] && !amb(c));
      if (!trues.length || falses.length < 3) return null;
      const t1 = pick(r, trues); const fs = shuffle3(r, falses).slice(0, 3);
      const opts = [t1[0]].concat(fs.map(f => f[0])), ord = shuffle3(r, [0, 1, 2, 3]);
      const fig = FIG({ type:'dot', lo, hi: lo + n - 1, step: 1, sets: [{ name:'Data set A', counts: A }, { name:'Data set B', counts: Bc }] });
      const prompt = `${fig}The dot plots show the distributions of two data sets, A and B. Which of the following statements is true?`;
      const f2 = v => num(Math.round(v * 100) / 100);
      const expl = `Data set A: ${sA.N} values, mean ≈ ${f2(sA.mean)}, median ${num(sA.med)}, range ${sA.rng}, SD ≈ ${f2(sA.sd)}. Data set B: ${sB.N} values, mean ≈ ${f2(sB.mean)}, median ${num(sB.med)}, range ${sB.rng}, SD ≈ ${f2(sB.sd)}. Only “${t1[0]}” holds.<br><br><b>How to see it without computing:</b> ${kind === 'shift' ? 'one plot is the other slid sideways, so the shape (spread, range, SD) is identical while the center moves.' : kind === 'spread' ? 'the centers match, but one set piles up in the middle and the other spreads to the ends: more spread = larger SD.' : 'a long tail pulls the mean toward it more than the median.'} <b>Trap:</b> tall stacks don't mean more spread; spread is about distance from the center.`;
      return { prompt, choices: ord.map(i => opts[i]), answer: 'ABCD'[ord.indexOf(0)], explanation: expl, _p:{ A, Bc, lo, sA, sB, t: t1[0] } };
    } });

  add({ id:'residual2', domain:'Problem-Solving and Data Analysis', skill:'Scatterplots (residuals)', tier:3, t:[70,140], fig:true, trap:'Computed predicted minus actual (sign flipped)',
    make(r){
      const m = pick(r, [0.5, 0.75, 1.25, 1.5, -0.5, -0.75]), b = m > 0 ? pick(r, [1, 1.5, 2, 2.5]) : pick(r, [9, 10, 11]);
      const xs = [1, 2, 3, 4, 5, 6, 7, 8, 9]; const pts = xs.map(x => [x, Math.round((m * x + b + (r() - 0.5) * 2.2) * 2) / 2]);
      if (pts.some(p => p[1] < 0.5 || p[1] > 13.5)) return null;
      const ix = ri(r, 1, 7), P = pts[ix], pred = m * P[0] + b, res = P[1] - pred; if (Math.abs(res) < 0.5) return null;
      const fig = FIG({ w: 360, h: 340, box: [0, 10, 0, 14], grid: { step: 1, label: 1 }, items: pts.map((p, j) => ({ t:'pt', p, r: j === ix ? 5 : 4, hollow: j === ix, lab: j === ix ? 'P' : null, at:'nw' })).concat([{ t:'seg', p: [[0, b], [10, b + 10 * m]] }]) });
      const prompt = `${fig}The scatterplot shows 9 data points and the line of best fit, $y = ${num(m)}x + ${num(b)}$. What is the residual for the data point labeled $P$? (residual = actual $y$ − predicted $y$)`;
      const key = num(res), tr = [num(-res), num(pred), num(P[1]), num(res + m)];
      const o = mc(r, key, tr); if (!o) return null;
      const expl = `Read $P$: $(${P[0]}, ${num(P[1])})$. Predicted: $${num(m)}(${P[0]}) + ${num(b)} = ${num(pred)}$. Residual = actual − predicted $= ${num(P[1])} - ${num(pred)} = ${key}$. ${res > 0 ? 'Positive: the point is ABOVE the line.' : 'Negative: the point is BELOW the line.'}<br><br><b>Trap:</b> predicted − actual (${num(-res)}). Sanity check: above the line ⇒ positive residual.`;
      return Object.assign({ prompt, explanation: expl, _p:{ m, b, P, res } }, o);
    } });

  add({ id:'unitrad', domain:'Geometry and Trigonometry', skill:'Unit circle (radians)', tier:4, t:[90,170], trap:'Counted half-turns as full turns',
    make(r){
      const pos = pick(r, [[0, 1, '(0, 1)', 1], [-1, 0, '(-1, 0)', 2], [0, -1, '(0, -1)', 3]]); // quarter turns from (1,0)
      const q = pos[3]; // angle = q * pi/2 ; coterminal: q*pi/2 + 2*pi*n = (q + 4n) * pi/2
      const n = ri(r, 3, 7), good = q + 4 * n;
      const angT = k => k % 2 === 0 ? `${k / 2 === 1 ? '' : k / 2}\\pi` : `\\frac{${k}\\pi}{2}`;
      const traps = [good + 2, good + 1, good - 1].map(angT);
      const o = mc(r, `$${angT(good)}$`, traps.map(t => `$${t}$`)); if (!o) return null;
      const prompt = `Point $P$ lies on a unit circle in the $xy$-plane and has coordinates $(1, 0)$. Point $O$ is the center of the circle and has coordinates $(0, 0)$. Point $Q$ also lies on the circle and has coordinates $${pos[2]}$. Which of the following could be the measure, in radians, of angle $POQ$ (measured counterclockwise from $\\overline{OP}$)?`;
      const expl = `$Q = ${pos[2]}$ is ${q === 1 ? 'a quarter turn' : q === 2 ? 'a half turn' : 'three quarter turns'} counterclockwise from $P$: $${angT(q)}$. Any angle that ends at the same place differs by full turns, $2\\pi = \\frac{4\\pi}{2}$. So the measure is $\\frac{(${q} + 4n)\\pi}{2}$; with $n = ${n}$: $${angT(good)}$. Check each choice: subtract $2\\pi$ repeatedly until it's between 0 and $2\\pi$; only $${angT(good)}$ lands on $${angT(q)}$.<br><br><b>Trap:</b> a half turn ($\\pi$) brings you to the OPPOSITE point, not back to the same one.`;
      return Object.assign({ prompt, explanation: expl, _p:{ q, good } }, o);
    } });

  add({ id:'segmentleg', domain:'Geometry and Trigonometry', skill:'Right triangles (coordinate)', tier:4, t:[100,190], fig:true, trap:'Forgot the 1/2 in the triangle area',
    make(r){
      const dx = pick(r, [2, 3, 4, 6]), dy = pick(r, [2, 3, 4, 6]), x1 = ri(r, -6, 0), y1 = ri(r, -6, 0), x2 = x1 + dx, y2 = y1 + dy;
      const L2 = dx * dx + dy * dy, [sa, sb] = surd(L2); if (sb === 1) return null;
      const L = pick(r, [4, 6, 8, 10, 12, 16, 20]), coef = L * sa; if (coef % 2) return null; const Acoef = coef / 2;
      const fig = FIG({ w: 330, h: 330, box: [-7, 7, -7, 7], grid: { step: 1, label: 2 }, items: [{ t:'seg', p: [[x1, y1], [x2, y2]], w: 2.4 }, { t:'pt', p: [x1, y1], r: 3.5 }, { t:'pt', p: [x2, y2], r: 3.5 }] });
      const key = String(L), traps = [String(L * 2), String(L / 2), String(Acoef), String(Math.round(L * sa * Math.sqrt(sb) * 10) / 10)];
      const o = mc(r, key, traps); if (!o) return null;
      const prompt = `${fig}The line segment shown in the $xy$-plane is one of the legs of a right triangle. The area of this triangle is $${Acoef}\\sqrt{${sb}}$ square units. What is the length, in units, of the other leg of this triangle?`;
      const expl = `Segment length: $\\sqrt{${dx}^{2} + ${dy}^{2}} = \\sqrt{${L2}} = ${surdTex(L2)}$. The legs of a right triangle are its base and height: $\\frac{1}{2}(${surdTex(L2)})(\\text{other leg}) = ${Acoef}\\sqrt{${sb}}$, so other leg $= \\frac{2 \\cdot ${Acoef}\\sqrt{${sb}}}{${surdTex(L2)}} = ${L}$.<br><br><b>Traps:</b> dropping the $\\frac{1}{2}$ (${L / 2}) or doubling twice (${L * 2}).`;
      return Object.assign({ prompt, explanation: expl, _p:{ dx, dy, L, Acoef, sb, sa } }, o);
    } });

  add({ id:'congsuff', domain:'Geometry and Trigonometry', skill:'Congruence and similarity (sufficient information)', tier:4, t:[80,160], trap:'Accepted side-side-angle (SSA) as proof',
    make(r){
      const kind = pick(r, ['sas', 'aas', 'sss', 'simsas']);
      const NONE = 'No additional information is necessary to prove that the two triangles are ' + (kind === 'simsas' ? 'similar.' : 'congruent.');
      let given, good, bad, why;
      if (kind === 'sas'){ const s1 = ri(r, 5, 30), s2 = ri(r, 5, 30); given = `$AB = DE = ${s1}$ and $BC = EF = ${s2}$`; good = 'The measures of angle $B$ and angle $E$ are equal.'; bad = ['The measures of angle $A$ and angle $D$ are equal.', 'The measures of angle $C$ and angle $F$ are equal.'];
        why = `Two pairs of sides plus the angle BETWEEN them (angle $B$ sits between $\\overline{AB}$ and $\\overline{BC}$) is SAS. Angle $A$ or angle $C$ with these sides is SSA, which can fit two different triangles, so it proves nothing.`; }
      else if (kind === 'aas'){ const a1 = ri(r, 30, 70), a2 = ri(r, 30, 70); given = `angle $A$ and angle $D$ each measure ${a1}°, and angle $B$ and angle $E$ each measure ${a2}°`; good = `$\\overline{AC}$ and $\\overline{DF}$ have equal lengths.`; bad = [`$\\overline{AB}$ and $\\overline{EF}$ have equal lengths.`, `Angle $C$ and angle $F$ each measure ${180 - a1 - a2}°.`];
        why = `Two angles fix the shape (and the third angle comes free, so stating it adds nothing). A corresponding side fixes the size: $\\overline{AC}$ ↔ $\\overline{DF}$ gives AAS. $\\overline{AB}$ and $\\overline{EF}$ don't correspond ($\\overline{AB}$ ↔ $\\overline{DE}$).`; }
      else if (kind === 'sss'){ const s1 = ri(r, 5, 30), s2 = ri(r, 5, 30); given = `$AB = DE = ${s1}$ and $AC = DF = ${s2}$`; good = '$\\overline{BC}$ and $\\overline{EF}$ have equal lengths.'; bad = ['The measures of angle $B$ and angle $E$ are equal.', 'The measures of angle $C$ and angle $F$ are equal.'];
        why = `The third pair of sides gives SSS. Angle $B$ or angle $C$ is not between the two given sides (the included angle is $A$), so either one gives SSA, which isn't enough.`; }
      else { const ang = ri(r, 30, 80), AB = ri(r, 10, 40), AC = ri(r, 10, 40), k = pick(r, [2, 3, 4]); if (AB === AC) return null; given = `angle $A$ and angle $D$ each measure ${ang}°, $AB = ${AB}$, $AC = ${AC}$, and $DE = ${k * AB}$`; good = `$DF = ${k * AC}$`; bad = [`$DF = ${AC + (k - 1) * AB}$`, `$EF = ${k * AC}$`];
        why = `For SAS similarity you need the sides around the equal angle in the same ratio: $\\frac{DE}{AB} = \\frac{${k * AB}}{${AB}} = ${k}$, so $DF$ must be $${k} \\times ${AC} = ${k * AC}$. Adding the same amount to each side (${AC + (k - 1) * AB}) doesn't keep the ratio, and $\\overline{EF}$ isn't next to angle $D$.`; }
      const opts = [good].concat(bad), ord = shuffle3(r, [0, 1, 2]), ch = ord.map(i => opts[i]).concat([NONE]);
      const prompt = `In triangles $ABC$ and $DEF$, ${given}. Which additional piece of information is sufficient to prove that triangle $ABC$ is ${kind === 'simsas' ? 'similar' : 'congruent'} to triangle $DEF$?`;
      const expl = `${why}<br><br>“${NONE.replace(/\.$/, '')}” is wrong: what's given ${kind === 'aas' ? 'only proves the triangles are similar (same shape, any size)' : 'matches more than one triangle'}.`;
      return { prompt, choices: ch, answer: 'ABCD'[ord.indexOf(0)], explanation: expl, _p:{ kind } };
    } });

  /* ---------- Easier families (tiers 1–2): the foundations most students under 1200 need first ---------- */
  const sx = (c, first) => (c < 0 ? (first ? '-' : ' - ') : (first ? '' : ' + ')) + Math.abs(c);
  const mcOrSpr = (r, key, traps, p, prompt, expl, extra) => { if (r() < (p ?? .7)){ const o = mc(r, key, traps); if (o) return Object.assign({ prompt, explanation: expl }, o, extra || {}); } return Object.assign({ prompt, choices: null, answer: [key.replace(/\$/g, '')], explanation: expl }, extra || {}); };

  add({ id:'lin1', domain:'Algebra', skill:'Linear equations in one variable', tier:1, t:[40,80], trap:'Moved a number across the equals sign without changing its sign',
    make(r){
      const a = ri(r, 2, 9), x = ri(r, -6, 12), b = pick(r, [-1, 1]) * ri(r, 2, 19), c = a * x + b;
      const prompt = `$${a}x${sx(b)} = ${c}$<br><br>What value of $x$ is the solution to the given equation?`;
      const expl = `Undo the steps in reverse order. ${b > 0 ? `Subtract ${b}` : `Add ${-b}`} on both sides: $${a}x = ${c - b}$. Then divide both sides by ${a}: $x = ${x}$.<br><br><b>Check:</b> $${a}(${x})${sx(b)} = ${a * x}${sx(b)} = ${c}$ ✓<br><br><b>Traps:</b> ${num((c + b) / a)} comes from ${b > 0 ? 'adding' : 'subtracting'} ${Math.abs(b)} instead (the sign must flip when a number moves across). ${c - b} forgets to divide by ${a}.`;
      return mcOrSpr(r, String(x), [num((c + b) / a), String(c - b), num(c / a - b), String(x + 1)], .7, prompt, expl, { _p:{ a, b, c, x } });
    } });

  add({ id:'linword', domain:'Algebra', skill:'Linear equations (word problems)', tier:1, t:[50,95], trap:'Left out the one-time fee',
    make(r){
      const ctx = pick(r, [['A gym charges a one-time sign-up fee of', 'plus', 'for each class', 'classes'], ['A taxi ride costs a flat fee of', 'plus', 'for each mile', 'miles'], ['A phone plan charges', 'per month plus', 'for each gigabyte of data', 'gigabytes'], ['A bike rental costs', 'plus', 'for each hour', 'hours']]);
      const F = pick(r, [5, 8, 10, 12, 15, 20, 25, 30]), R = pick(r, [2, 3, 4, 5, 6, 7, 8, 9, 12, 15]), n = ri(r, 3, 14), T = F + R * n;
      const unit = ctx[3];
      const prompt = `${ctx[0]} ${F} dollars ${ctx[1]} ${R} dollars ${ctx[2]}. Ali paid a total of ${T} dollars. How many ${unit} did Ali pay for?`;
      const expl = `Write the total as an equation: $${F} + ${R}n = ${T}$, where $n$ is the number of ${unit}. Subtract the fee: $${R}n = ${T - F}$. Divide by ${R}: $n = ${n}$.<br><br><b>Check:</b> $${F} + ${R} \\cdot ${n} = ${T}$ ✓<br><br><b>Traps:</b> ${num(T / R)} divides the total by ${R} and ignores the ${F}-dollar fee. ${num((T + F) / R)} adds the fee instead of taking it away. ${T - F} is the cost of the ${unit}, not how many.`;
      return mcOrSpr(r, String(n), [num(Math.round(T / R * 10) / 10), num(Math.round((T + F) / R * 10) / 10), String(T - F), String(n + 2)], .75, prompt, expl, { _p:{ F, R, n, T } });
    } });

  add({ id:'slope2', domain:'Algebra', skill:'Linear functions (slope)', tier:1, t:[45,90], trap:'Divided the change in x by the change in y',
    make(r){
      const x1 = ri(r, -6, 6), y1 = ri(r, -8, 8); let dx = pick(r, [1, 2, 3, 4, 5, 6]) * pick(r, [-1, 1]), dy = ri(r, -12, 12); if (dy === 0 || Math.abs(dy) === Math.abs(dx)) dy = dy + 1 || 3;
      const x2 = x1 + dx, y2 = y1 + dy;
      const key = fracTex(dy, dx), inv = fracTex(dx, dy), neg = fracTex(-dy, dx), sum = fracTex(y2 + y1, x2 + x1 || 1);
      const prompt = `A line in the $xy$-plane passes through the points $(${x1}, ${y1})$ and $(${x2}, ${y2})$. What is the slope of the line?`;
      const expl = `Slope = change in $y$ ÷ change in $x$ = $\\frac{${y2} - (${y1})}{${x2} - (${x1})} = \\frac{${dy}}{${dx}} = ${key}$.<br><br><b>Traps:</b> $${inv}$ flips it (change in $x$ over change in $y$). $${neg}$ subtracts in a different order on top and bottom, which flips the sign. Keep the same point first in both.`;
      const ch = [key, inv, neg, sum === key || sum === inv || sum === neg ? fracTex(dy + 1, dx) : sum].map(v => '$' + v + '$');
      const o = mc(r, ch[0], ch.slice(1)); if (!o) return null;
      return Object.assign({ prompt, explanation: expl, _p:{ x1, y1, x2, y2 } }, o);
    } });

  add({ id:'evalfn', domain:'Algebra', skill:'Linear functions (evaluating)', tier:1, t:[35,70], trap:'Substituted into only part of the expression',
    make(r){
      const a = pick(r, [-4, -3, -2, 2, 3, 4, 5, 6, 7]), b = pick(r, [-1, 1]) * ri(r, 1, 15), k = pick(r, [-3, -2, -1, 2, 3, 4, 5, 6]);
      const v = a * k + b;
      const prompt = `$f(x) = ${a}x${sx(b)}$<br><br>For the function $f$ defined above, what is the value of $f(${k})$?`;
      const expl = `Replace every $x$ with $${k}$: $f(${k}) = ${a}(${k})${sx(b)} = ${a * k}${sx(b)} = ${v}$.<br><br><b>Traps:</b> ${a * k - b} ${b > 0 ? 'subtracts' : 'adds'} the ${Math.abs(b)} instead. ${a * (k + b)} multiplies ${a} by the whole $${k}${sx(b)}$. Use parentheses when you substitute a negative number.`;
      return mcOrSpr(r, String(v), [String(a * k - b), String(a * (k + b)), String(a + k + b), String(-v)], .7, prompt, expl, { _p:{ a, b, k } });
    } });

  add({ id:'sys1', domain:'Algebra', skill:'Systems of linear equations', tier:2, t:[55,110], trap:'Solved for the other variable',
    make(r){
      const x = ri(r, -4, 12), y = ri(r, -4, 12); if (x === y) return null;
      const form = pick(r, [0, 1]);
      const e1 = form ? `2x + y = ${2 * x + y}` : `x + y = ${x + y}`, e2 = `x - y = ${x - y}`;
      const prompt = `$${e1}$<br>$${e2}$<br><br>The solution to the given system of equations is $(x, y)$. What is the value of $x$?`;
      const expl = form ? `Add the two equations: the $y$ terms cancel, giving $3x = ${3 * x}$, so $x = ${x}$. (Then $y = ${y}$.)` : `Add the two equations: the $y$ terms cancel, giving $2x = ${2 * x}$, so $x = ${x}$. (Then $y = ${y}$.)`;
      return mcOrSpr(r, String(x), [String(y), String(form ? 2 * x + y + x - y : x + y + x - y), String(x + y), String(x - y)], .7, prompt, expl + `<br><br><b>Check:</b> put $x = ${x}$ and $y = ${y}$ into both equations; both work. <b>Trap:</b> ${y} is the value of $y$, not $x$. Reread what the question asks for before you answer.`, { _p:{ x, y, form } });
    } });

  add({ id:'ineq1', domain:'Algebra', skill:'Linear inequalities', tier:2, t:[50,100], trap:'Forgot to flip the inequality when dividing by a negative',
    make(r){
      const a = pick(r, [-5, -4, -3, -2, 2, 3, 4, 5]), bound = ri(r, -6, 8), b = pick(r, [-1, 1]) * ri(r, 1, 15);
      const c = a * bound + b; // a x + b <= c  ->  x <= bound (a>0) or x >= bound (a<0)
      const sol = x => a * x + b <= c;
      const prompt = `$${a}x${sx(b)} \\le ${c}$<br><br>Which of the following values of $x$ satisfies the given inequality?`;
      const good = a > 0 ? bound - ri(r, 0, 3) : bound + ri(r, 0, 3);
      const bad = []; for (let d = 1; bad.length < 3 && d < 30; d++){ const v = a > 0 ? bound + d : bound - d; if (!sol(v)) bad.push(String(v)); }
      const o = mc(r, String(good), bad); if (!o || !sol(good)) return null;
      const expl = `${b > 0 ? `Subtract ${b}` : `Add ${-b}`}: $${a}x \\le ${c - b}$. Divide by $${a}$${a < 0 ? ', and because you divided by a negative number, <b>flip the sign</b>' : ''}: $x ${a > 0 ? '\\le' : '\\ge'} ${bound}$. Of the choices, only ${good} fits.<br><br><b>Check:</b> $${a}(${good})${sx(b)} = ${a * good + b} \\le ${c}$ ✓<br><br><b>Trap:</b> ${a < 0 ? `forgetting to flip gives $x \\le ${bound}$, which picks the wrong side.` : 'the other choices are on the wrong side of ' + bound + '.'}`;
      return Object.assign({ prompt, explanation: expl, _p:{ a, b, c, bound } }, o);
    } });

  add({ id:'expo1', domain:'Advanced Math', skill:'Exponents', tier:1, t:[40,80], trap:'Multiplied exponents that should be added',
    make(r){
      const a = ri(r, 2, 9), b = ri(r, 2, 9), c = ri(r, 1, a + b - 1), k = a + b - c;
      const prompt = `Which expression is equivalent to $\\frac{x^{${a}} \\cdot x^{${b}}}{x^{${c}}}$, where $x \\gt 0$?`;
      const expl = `Multiplying powers of the same base adds the exponents: $x^{${a}} \\cdot x^{${b}} = x^{${a + b}}$. Dividing subtracts them: $x^{${a + b} - ${c}} = x^{${k}}$.<br><br><b>Traps:</b> $x^{${a * b - c}}$ multiplies ${a} and ${b} (that's for a power of a power, like $(x^{${a}})^{${b}}$). $x^{${a + b + c}}$ adds the bottom exponent instead of subtracting it.`;
      const ch = [k, a * b - c, a + b + c, Math.round((a + b) / c * 10) / 10].map(v => `$x^{${v}}$`);
      const o = mc(r, ch[0], ch.slice(1)); if (!o) return null;
      return Object.assign({ prompt, explanation: expl, _p:{ a, b, c } }, o);
    } });

  add({ id:'quadeval', domain:'Advanced Math', skill:'Quadratic functions (evaluating)', tier:1, t:[40,80], trap:'Squared a negative number and kept the minus sign',
    make(r){
      const b = pick(r, [-1, 1]) * ri(r, 1, 9), c = pick(r, [-1, 1]) * ri(r, 1, 12), k = -ri(r, 2, 6);
      const v = k * k + b * k + c, wrong = -k * k + b * k + c;
      const prompt = `$g(x) = x^{2}${b === 1 ? ' + x' : b === -1 ? ' - x' : coefX(b, 'x')}${sx(c)}$<br><br>What is the value of $g(${k})$?`;
      const expl = `Substitute with parentheses: $g(${k}) = (${k})^{2} + (${b})(${k})${sx(c)} = ${k * k}${sx(b * k)}${sx(c)} = ${v}$.<br><br><b>Trap:</b> $(${k})^{2} = ${k * k}$ is positive. Writing $${k}^{2} = ${-k * k}$ gives ${wrong}.`;
      return mcOrSpr(r, String(v), [String(wrong), String(k * k - b * k + c), String(2 * k + b * k + c), String(v + 2 * c)], .7, prompt, expl, { _p:{ b, c, k } });
    } });

  add({ id:'factroots', domain:'Advanced Math', skill:'Quadratic equations (factoring)', tier:2, t:[50,100], trap:'Flipped the signs of the roots',
    make(r){
      const p = ri(r, 1, 9), q = -ri(r, 1, 9); if (p === -q) return null;
      const s = p + q, pr = p * q;
      const prompt = `$x^{2}${s === 0 ? '' : s === -1 ? ' + x' : s === 1 ? ' - x' : coefX(-s, 'x')}${sx(pr)} = 0$<br><br>What is the positive solution to the given equation?`;
      const expl = `Find two numbers that multiply to ${pr} and add to ${-s}: ${-p} and ${-q}. So the equation factors as $(x - ${p})(x + ${-q}) = 0$, which gives $x = ${p}$ or $x = ${q}$. The positive solution is <b>${p}</b>.<br><br><b>Check:</b> $${p}^{2}${s === 0 ? '' : sx(-s) + ' \\cdot ' + p}${sx(pr)} = 0$ ✓<br><br><b>Trap:</b> the numbers in the factors have the opposite sign from the solutions: $(x + ${-q})$ means $x = ${q}$, not ${-q}.`;
      return mcOrSpr(r, String(p), [String(-q), String(-p), String(Math.abs(pr)), String(Math.abs(s) || p + 1)], .75, prompt, expl, { _p:{ p, q } });
    } });

  add({ id:'compfn', domain:'Advanced Math', skill:'Functions (composition)', tier:2, t:[50,100], trap:'Applied the functions in the wrong order',
    make(r){
      const a = pick(r, [2, 3, 4, 5]), b = pick(r, [-1, 1]) * ri(r, 1, 9), c = pick(r, [2, 3, 4]), d = ri(r, 1, 9), k = ri(r, 1, 5);
      const g = c * k - d, fg = a * g + b, gf = c * (a * k + b) - d;
      if (fg === gf) return null;
      const prompt = `$f(x) = ${a}x${sx(b)}$<br>$g(x) = ${c}x - ${d}$<br><br>What is the value of $f(g(${k}))$?`;
      const expl = `Work from the inside out. First $g(${k}) = ${c}(${k}) - ${d} = ${g}$. Then $f(${g}) = ${a}(${g})${sx(b)} = ${fg}$.<br><br><b>Traps:</b> ${gf} is $g(f(${k}))$: the inside function goes first. ${(a * k + b) * g} multiplies $f(${k})$ by $g(${k})$, which is a different thing.`;
      return mcOrSpr(r, String(fg), [String(gf), String((a * k + b) * g), String(a * k + b + g), String(fg + d)], .7, prompt, expl, { _p:{ a, b, c, d, k } });
    } });

  add({ id:'pctof', domain:'Problem-Solving and Data Analysis', skill:'Percentages', tier:1, t:[40,85], trap:'Gave the change instead of the new amount',
    make(r){
      const base = pick(r, [20, 40, 50, 60, 80, 120, 150, 200, 250, 400]), p = pick(r, [5, 10, 15, 20, 25, 30, 40, 50]), up = r() < .6;
      const ch = base * p / 100; if (!Number.isInteger(ch * 100)) return null;
      const nv = up ? base + ch : base - ch;
      const thing = pick(r, [['a jacket', 'price', 'dollars'], ['a town', 'population', 'people'], ['a store', 'number of visitors', 'visitors']]);
      if (thing[2] !== 'dollars' && !Number.isInteger(nv)) return null;
      const prompt = `The ${thing[1]} of ${thing[0]} was ${base} ${thing[2]}. It ${up ? 'increased' : 'decreased'} by ${p}%. What is the new ${thing[1]}, in ${thing[2]}?`;
      const expl = `${p}% of ${base} is $${p / 100} \\times ${base} = ${num(ch)}$. ${up ? 'Add' : 'Subtract'} it: $${base} ${up ? '+' : '-'} ${num(ch)} = ${num(nv)}$. (Shortcut: multiply by ${num(1 + (up ? p : -p) / 100)}.)<br><br><b>Traps:</b> ${num(ch)} is the change, not the new ${thing[1]}. ${num(up ? base - ch : base + ch)} goes the wrong direction.`;
      return mcOrSpr(r, num(nv), [num(ch), num(up ? base - ch : base + ch), num(base + (up ? p : -p))], .7, prompt, expl, { _p:{ base, p, up } });
    } });

  add({ id:'ratio1', domain:'Problem-Solving and Data Analysis', skill:'Ratios, rates and proportions', tier:1, t:[45,90], trap:'Set up the proportion upside down',
    make(r){
      const a = pick(r, [2, 3, 4, 5, 6]), b = a * pick(r, [3, 4, 5, 6, 8, 10, 12]), m = pick(r, [2, 3, 4, 5, 7]), units = b * m, want = a * m;
      const ctx = pick(r, [
        [`A recipe uses ${a} cups of flour for every ${b} muffins. At this rate, how many cups of flour are needed for ${units} muffins?`, 'cups'],
        [`One can of paint covers ${b} square meters of wall, and a painter uses ${a} cans for every ${b * a} square meters... `, 'skip'],
        [`A hiker walks ${b} kilometers in ${a} hours at a constant speed. At this speed, how many hours does it take to walk ${units} kilometers?`, 'hours'],
        [`A printer prints ${b} pages in ${a} minutes. At this rate, how many minutes does it take to print ${units} pages?`, 'minutes']].filter(x => x[1] !== 'skip'));
      const prompt = ctx[0];
      const upside = Math.round(b * units / a * 10) / 10;
      const expl = `Keep the same order on both sides of the proportion: $\\frac{${a}}{${b}} = \\frac{x}{${units}}$. Since ${units} is ${m} times ${b}, $x = ${m} \\times ${a} = ${want}$ ${ctx[1]}.<br><br><b>Check:</b> $\\frac{${want}}{${units}}$ simplifies to $\\frac{${a}}{${b}}$, the same rate ✓<br><br><b>Traps:</b> ${num(upside)} puts the proportion upside down. ${a + units - b} adds the difference instead of multiplying.`;
      return mcOrSpr(r, String(want), [num(upside), String(a + units - b), num(units / a), String(want + a)], .75, prompt, expl, { _p:{ a, b, m } });
    } });

  add({ id:'mean1', domain:'Problem-Solving and Data Analysis', skill:'Mean and median', tier:1, t:[45,90], trap:'Gave the median instead of the mean',
    make(r){
      const n = 5, vals = []; for (let i = 0; i < n; i++) vals.push(ri(r, 2, 40));
      const sum = vals.reduce((s, v) => s + v, 0); const fix = (5 - sum % 5) % 5; vals[ri(r, 0, 4)] += fix;
      const S = vals.reduce((s, v) => s + v, 0), mean = S / 5, sorted = vals.slice().sort((x, y) => x - y), median = sorted[2];
      if (mean === median) return null;
      const askMean = r() < .6;
      const prompt = `The list shows the number of books five students read last year: ${vals.join(', ')}. What is the ${askMean ? 'mean' : 'median'} of the list?`;
      const expl = askMean ? `The mean is the total divided by how many there are: $\\frac{${vals.join(' + ')}}{5} = \\frac{${S}}{5} = ${mean}$.<br><br><b>Trap:</b> ${median} is the median (the middle value once the list is in order: ${sorted.join(', ')}).`
        : `Put the list in order: ${sorted.join(', ')}. The median is the middle value: <b>${median}</b>.<br><br><b>Traps:</b> ${vals[2]} is the middle of the list as given, before sorting. ${mean} is the mean (total ÷ 5).`;
      const key = askMean ? num(mean) : String(median);
      return mcOrSpr(r, key, askMean ? [String(median), num(S / 4), String(S), String(sorted[4] - sorted[0])] : [String(vals[2]) === String(median) ? String(sorted[1]) : String(vals[2]), num(mean), String(sorted[4] - sorted[0]), String(sorted[3])], .7, prompt, expl, { _p:{ vals, askMean } });
    } });

  add({ id:'prob1', domain:'Problem-Solving and Data Analysis', skill:'Probability (two-way tables)', tier:2, t:[55,110], trap:'Divided by the wrong total',
    make(r){
      const a = ri(r, 4, 30), b = ri(r, 4, 30), c = ri(r, 4, 30), d = ri(r, 4, 30);
      const rows = pick(r, [['Grade 10', 'Grade 11'], ['Morning', 'Afternoon']]), cols = pick(r, [['Robotics', 'Debate'], ['Bus', 'Walk']]);
      const tot = a + b + c + d, cond = r() < .5;
      const table = `<table><tr><th></th><th>${cols[0]}</th><th>${cols[1]}</th><th>Total</th></tr><tr><th>${rows[0]}</th><td>${a}</td><td>${b}</td><td>${a + b}</td></tr><tr><th>${rows[1]}</th><td>${c}</td><td>${d}</td><td>${c + d}</td></tr><tr><th>Total</th><td>${a + c}</td><td>${b + d}</td><td>${tot}</td></tr></table>`;
      const keyF = cond ? [a, a + b] : [a, tot];
      const prompt = cond ? `The table shows ${tot} students by group. If one of the ${rows[0]} students is chosen at random, what is the probability that the student is in the ${cols[0]} column?` : `The table shows ${tot} students by group. If one of these ${tot} students is chosen at random, what is the probability that the student is in ${rows[0]} and in the ${cols[0]} column?`;
      const expl = cond ? `"One of the ${rows[0]} students" means only that row counts as the total: ${a + b}. Of those, ${a} are in ${cols[0]}. Probability = $${fracTex(a, a + b)}$.<br><br><b>Traps:</b> $${fracTex(a, tot)}$ divides by all ${tot} students. $${fracTex(a, a + c)}$ divides by the ${cols[0]} column total.` : `${a} students are in both ${rows[0]} and ${cols[0]}, out of ${tot} students in all: $${fracTex(a, tot)}$.<br><br><b>Traps:</b> $${fracTex(a, a + b)}$ uses only the ${rows[0]} row as the total. $${fracTex(a + c, tot)}$ counts the whole ${cols[0]} column.`;
      const vals = cond ? [[a, a + b], [a, tot], [a, a + c], [b, a + b]] : [[a, tot], [a, a + b], [a + c, tot], [a, a + c]];
      const ch = vals.map(([n, d2]) => '$' + fracTex(n, d2) + '$');
      if (new Set(ch).size < 4) return null;
      const o = mc(r, ch[0], ch.slice(1)); if (!o) return null;
      void keyF;
      return Object.assign({ prompt: table + '<br>' + prompt, explanation: expl, _p:{ a, b, c, d, cond } }, o);
    } });

  add({ id:'conv1', domain:'Problem-Solving and Data Analysis', skill:'Units and rates (conversions)', tier:1, t:[45,90], trap:'Divided where you should multiply',
    make(r){
      const k = pick(r, [0, 1, 2]);
      if (k === 0){ const ft = ri(r, 2, 9), inch = ri(r, 1, 11), v = ft * 12 + inch;
        return mcOrSpr(r, String(v), [String(ft + inch), String(ft * 10 + inch), String(ft * 12), String(v + 12)], .7, `A board is ${ft} feet ${inch} inches long. There are 12 inches in 1 foot. How long is the board, in inches?`, `Convert the feet: $${ft} \\times 12 = ${ft * 12}$ inches. Add the extra ${inch} inches: $${ft * 12} + ${inch} = ${v}$.<br><br><b>Traps:</b> ${ft * 10 + inch} uses 10 inches per foot. ${ft * 12} forgets the extra ${inch} inches.`, { _p:{ ft, inch } }); }
      if (k === 1){ const s = pick(r, [2, 3, 4, 5, 6, 8]), v = s * 60;
        return mcOrSpr(r, String(v), [num(Math.round(s / 60 * 1000) / 1000), String(s * 3600), String(s * 100)], .8, `A robot moves at a constant speed of ${s} meters per second. How many meters does it move in one minute?`, `One minute is 60 seconds, so the robot covers $${s} \\times 60 = ${v}$ meters.<br><br><b>Traps:</b> dividing by 60 makes the answer smaller, but more time means more distance. ${s * 3600} is meters per hour.`, { _p:{ s } }); }
      const L = pick(r, [1.5, 2, 2.5, 3, 4]), v = L * 1000;
      return mcOrSpr(r, num(v), [num(L * 100), num(L / 1000), num(L * 10)], .8, `A bottle holds ${num(L)} liters of water. There are 1,000 milliliters in 1 liter. How many milliliters does the bottle hold?`, `Multiply by 1,000: $${num(L)} \\times 1{,}000 = ${num(v)}$ milliliters.<br><br><b>Check:</b> milliliters are smaller than liters, so the number must get bigger.`, { _p:{ L } });
    } });

  add({ id:'pyth1', domain:'Geometry and Trigonometry', skill:'Right triangles (Pythagorean theorem)', tier:1, t:[45,90], trap:'Added the legs instead of their squares',
    make(r){
      const tr = pick(r, [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [6, 8, 10], [9, 12, 15]]), k = pick(r, [1, 1, 2, 3]);
      const [a, b, c] = tr.map(v => v * k), askHyp = r() < .6;
      const prompt = askHyp ? `A right triangle has legs of length ${a} and ${b}. What is the length of the hypotenuse?` : `A right triangle has a hypotenuse of length ${c} and one leg of length ${a}. What is the length of the other leg?`;
      const expl = askHyp ? `Use $a^{2} + b^{2} = c^{2}$: $${a}^{2} + ${b}^{2} = ${a * a} + ${b * b} = ${c * c}$, so $c = \\sqrt{${c * c}} = ${c}$.<br><br><b>Traps:</b> ${a + b} adds the legs. ${c * c} forgets the square root.` : `Use $a^{2} + b^{2} = c^{2}$: $${a}^{2} + b^{2} = ${c}^{2}$, so $b^{2} = ${c * c} - ${a * a} = ${b * b}$ and $b = ${b}$.<br><br><b>Traps:</b> ${c - a} subtracts the lengths instead of their squares. The hypotenuse is always the longest side, so the leg must be less than ${c}.`;
      return mcOrSpr(r, String(askHyp ? c : b), askHyp ? [String(a + b), String(c * c), String(c + 1)] : [String(c - a), String(b * b), String(c + a)], .7, prompt, expl, { _p:{ a, b, c, askHyp } });
    } });

  add({ id:'area1', domain:'Geometry and Trigonometry', skill:'Area and perimeter', tier:1, t:[40,85], trap:'Forgot the one-half in the triangle area formula',
    make(r){
      if (r() < .5){ const b = pick(r, [4, 6, 8, 10, 12, 14, 16, 18, 20]), h = ri(r, 3, 15), A = b * h / 2;
        return mcOrSpr(r, num(A), [String(b * h), String(b + h), String(2 * (b + h))], .75, `A triangle has a base of ${b} centimeters and a height of ${h} centimeters. What is the area of the triangle, in square centimeters?`, `Area of a triangle = $\\frac{1}{2} \\times \\text{base} \\times \\text{height} = \\frac{1}{2} \\times ${b} \\times ${h} = ${num(A)}$.<br><br><b>Trap:</b> ${b * h} forgets the $\\frac{1}{2}$ (that's the area of a rectangle with the same base and height).`, { _p:{ b, h } }); }
      const w = ri(r, 3, 12), l = w + ri(r, 1, 10), P = 2 * (l + w);
      return mcOrSpr(r, String(l * w), [String(P), String(l + w), String(l * w * 2)], .75, `A rectangle has a perimeter of ${P} meters. Its width is ${w} meters. What is its area, in square meters?`, `Perimeter = $2(\\text{length} + \\text{width})$, so $${P} = 2(L + ${w})$, giving $L + ${w} = ${P / 2}$ and $L = ${l}$. Area = $${l} \\times ${w} = ${l * w}$.<br><br><b>Trap:</b> ${P} is the perimeter you were given, not the area.`, { _p:{ w, l } });
    } });

  add({ id:'circle1', domain:'Geometry and Trigonometry', skill:'Circles (area and circumference)', tier:1, t:[40,85], trap:'Used the diameter as the radius',
    make(r){
      const rad = ri(r, 2, 12), useD = r() < .5, askArea = r() < .55, given = useD ? `diameter ${2 * rad}` : `radius ${rad}`;
      const key = askArea ? rad * rad : 2 * rad;
      const traps = askArea ? [4 * rad * rad, 2 * rad, rad] : [rad, 4 * rad, rad * rad];
      const prompt = `A circle has a ${given} centimeters. What is the ${askArea ? 'area of the circle, in square centimeters' : 'circumference of the circle, in centimeters'}?`;
      const expl = `${useD ? `The radius is half the diameter: ${rad}. ` : ''}${askArea ? `Area = $\\pi r^{2} = \\pi(${rad})^{2} = ${rad * rad}\\pi$.` : `Circumference = $2\\pi r = 2\\pi(${rad}) = ${2 * rad}\\pi$.`}<br><br><b>Traps:</b> ${askArea ? `$${4 * rad * rad}\\pi$ squares the diameter instead of the radius. $${2 * rad}\\pi$ is the circumference.` : `$${rad * rad}\\pi$ is the area. $${4 * rad}\\pi$ uses the diameter in $2\\pi r$.`}`;
      const ch = [key].concat(traps).map(v => `$${v}\\pi$`);
      const o = mc(r, ch[0], ch.slice(1)); if (!o) return null;
      return Object.assign({ prompt, explanation: expl, _p:{ rad, useD, askArea } }, o);
    } });

  add({ id:'angle1', domain:'Geometry and Trigonometry', skill:'Lines and angles (triangles)', tier:1, t:[35,75], trap:'Used 360 or 90 where 180 belongs',
    make(r){
      if (r() < .5){ const a = ri(r, 25, 80), b = ri(r, 25, 80); if (a + b >= 170) return null; const c = 180 - a - b;
        return mcOrSpr(r, String(c), [String(360 - a - b), String(90 - Math.min(a, b) > 0 ? 90 - Math.min(a, b) : a + 5), String(a + b)], .75, `In triangle $ABC$, angle $A$ measures ${a}° and angle $B$ measures ${b}°. What is the measure, in degrees, of angle $C$?`, `The angles of a triangle add up to 180°: $180 - ${a} - ${b} = ${c}$.<br><br><b>Traps:</b> ${360 - a - b} uses 360° (that's for the angles around a point or in a four-sided shape). ${a + b} is the sum of the two angles you were given.`, { _p:{ a, b } }); }
      const x = ri(r, 20, 160);
      return mcOrSpr(r, String(180 - x), [String(90 - x > 0 ? 90 - x : 360 - x), String(x), String(360 - x)], .75, `Two angles form a straight line. One angle measures ${x}°. What is the measure, in degrees, of the other angle?`, `Angles that form a straight line add up to 180°: $180 - ${x} = ${180 - x}$.<br><br><b>Trap:</b> ${90 - x > 0 ? 90 - x : 360 - x} uses ${90 - x > 0 ? '90° (that\'s for complementary angles)' : '360°'}.`, { _p:{ x } });
    } });

  add({ id:'boxvol', domain:'Geometry and Trigonometry', skill:'Volume (boxes and cubes)', tier:2, t:[45,95], trap:'Used the surface area or forgot a dimension',
    make(r){
      if (r() < .5){ const l = ri(r, 2, 12), w = ri(r, 2, 9), h = ri(r, 2, 9), V = l * w * h;
        return mcOrSpr(r, String(V), [String(2 * (l * w + l * h + w * h)), String(l * w), String(l + w + h)], .75, `A box shaped like a rectangular prism is ${l} inches long, ${w} inches wide and ${h} inches tall. What is its volume, in cubic inches?`, `Volume = length × width × height = $${l} \\times ${w} \\times ${h} = ${V}$.<br><br><b>Traps:</b> ${2 * (l * w + l * h + w * h)} is the surface area (the area of all six faces). ${l * w} is just the area of the base.`, { _p:{ l, w, h } }); }
      const s = ri(r, 2, 9), V = s * s * s;
      return mcOrSpr(r, String(s), [num(Math.round(V / 3 * 10) / 10), num(Math.round(Math.sqrt(V) * 10) / 10), String(s * s)], .75, `A cube has a volume of ${V} cubic centimeters. What is the length of one edge of the cube, in centimeters?`, `A cube's volume is $s^{3}$, so $s^{3} = ${V}$: you need the number that times itself three times makes ${V} (the cube root). Since $${s} \\times ${s} \\times ${s} = ${V}$, $s = ${s}$.<br><br><b>Traps:</b> ${num(Math.round(V / 3 * 10) / 10)} divides by 3 instead of taking the cube root. ${num(Math.round(Math.sqrt(V) * 10) / 10)} takes the square root.`, { _p:{ s } });
    } });
  /* ================= v1.7 (Dec 2026): graph, table and figure families at every level, mostly multiple choice like the real test ================= */
  const lineEq = (n, d, b) => 'y = ' + (n === 0 ? '' : (n < 0 ? '-' : '') + (d === 1 ? (Math.abs(n) === 1 ? '' : Math.abs(n)) : `\\frac{${Math.abs(n)}}{${d}}`) + 'x') + (b === 0 ? '' : (b < 0 ? ' - ' : ' + ') + Math.abs(b));
  const mcq = (r, prompt, key, traps, expl, _p) => { const o = mc(r, key, traps); return o ? Object.assign({ prompt, explanation: expl, _p }, o) : null; };
  const ptS = (x, y) => `$(${x}, ${y})$`;

  add({ id:'graphline', domain:'Algebra', skill:'Linear equations (graph)', tier:2, t:[50,100], fig:true, trap:'Swapped the slope and the y-intercept',
    make(r){
      const d = pick(r, [1, 1, 2, 3]), n = pick(r, [1, 2, 3, -1, -2, -3]), b = pick(r, [-4, -3, -2, -1, 1, 2, 3, 4]); if (gcd(n, d) !== 1 || (d === 1 && n === b)) return null;
      const m = n / d, f = x => m * x + b, p2 = [d, f(d)]; if (Math.abs(p2[1]) > 6) return null;
      const fig = FIG({ w: 330, h: 330, box: [-6, 6, -6, 6], grid: { step: 1, label: 2 }, items: [{ t:'line', p: [[0, b], p2] }, { t:'pt', p: [0, b], r: 4 }, { t:'pt', p: p2, r: 4 }] });
      const T4 = [lineEq(b, 1, n), lineEq(-n, d, b), d === 1 ? (Math.abs(n) === 1 ? lineEq(n, 1, -b) : lineEq(n < 0 ? -1 : 1, Math.abs(n), b)) : lineEq(n < 0 ? -d : d, Math.abs(n), b), lineEq(n, d, -b)].map(s => '$' + s + '$');
      return mcq(r, `${fig}The graph of a line is shown in the $xy$-plane. Which equation represents the line?`, '$' + lineEq(n, d, b) + '$', T4,
        `<b>Step 1: where does it cross the y-axis?</b> At $(0, ${b})$, so the $y$-intercept is ${b}.<br><b>Step 2: how steep is it?</b> From $(0, ${b})$ to $(${p2[0]}, ${num(p2[1])})$ the line goes ${d} to the right and ${Math.abs(n)} ${n > 0 ? 'up' : 'down'}, so the slope is $${fracTex(n, d)}$.<br><b>Step 3: put them together</b> in $y = mx + b$: $${lineEq(n, d, b)}$.<br><br><b>Check:</b> put in $x = ${p2[0]}$: you get ${num(p2[1])}, which matches the marked point ✓<br><b>Traps:</b> one choice swaps the slope and the intercept, and one ${n > 0 ? 'slopes down instead of up' : 'slopes up instead of down'}.`, { n, d, b });
    } });

  add({ id:'graphmean', domain:'Algebra', skill:'Linear functions (what the graph means)', tier:1, t:[45,90], fig:true, trap:'Mixed up the starting value and the rate',
    make(r){
      const m = pick(r, [1, 2]), b = pick(r, [2, 3, 4, 5]), askB = r() < .5;
      const C = pick(r, [['the total cost, in dollars, of renting a kayak for $x$ hours', 'The cost to start renting, before any time passes, is ' + b + ' dollars.', `The cost goes up by ${m} dollar${m > 1 ? 's' : ''} for each hour.`, `The cost goes up by ${b} dollars for each hour.`, `The rental can last at most ${b} hours.`, `The cost to start renting, before any time passes, is ${m} dollar${m > 1 ? 's' : ''}.`],
        ['the height, in centimeters, of a plant $x$ weeks after it was moved to a greenhouse', `The plant was ${b} centimeters tall when it was moved.`, `The plant grows ${m} centimeter${m > 1 ? 's' : ''} each week.`, `The plant grows ${b} centimeters each week.`, `The plant stops growing after ${b} weeks.`, `The plant was ${m} centimeter${m > 1 ? 's' : ''} tall when it was moved.`],
        ['the depth, in feet, of water in a pool $x$ hours after a hose is turned on', `The water was ${b} feet deep when the hose was turned on.`, `The water gets ${m} ${m > 1 ? 'feet' : 'foot'} deeper each hour.`, `The water gets ${b} feet deeper each hour.`, `The pool is full after ${b} hours.`, `The water was ${m} ${m > 1 ? 'feet' : 'foot'} deep when the hose was turned on.`]]);
      const xe = Math.min(7, (13 - b) / m), fig = FIG({ w: 300, h: 380, box: [0, 8, 0, 13], grid: { step: 1, label: 2 }, items: [{ t:'seg', p: [[0, b], [xe, b + m * xe]], w: 2.4 }, { t:'pt', p: [0, b], r: 4 }] });
      return mcq(r, `${fig}The graph shows $y$, ${C[0]}. ${askB ? `What is the best interpretation of the $y$-intercept of the graph?` : `What is the best interpretation of the slope of the graph?`}`, askB ? C[1] : C[2], askB ? [C[3], C[4], C[5]] : [C[3], C[1].replace(String(b), String(b)), C[4]],
        askB ? `The $y$-intercept is where the graph starts: $x = 0$, so nothing has happened yet. Here that's $(0, ${b})$. So: <b>${C[1]}</b><br><br><b>Trap:</b> “for each” and “each week” describe the <i>slope</i> (how fast it changes), and the slope here is ${m}, not ${b}.`
          : `The slope is how much $y$ changes when $x$ goes up by 1. From $(0, ${b})$ to $(1, ${b + m})$, $y$ goes up by ${m}. So: <b>${C[2]}</b><br><br><b>Trap:</b> ${b} is where the graph starts (the $y$-intercept), not how fast it rises.`, { m, b, askB });
    } });

  add({ id:'sysgraph', domain:'Algebra', skill:'Systems of equations (graph)', tier:1, t:[35,75], fig:true, trap:'Read the coordinates in the wrong order',
    make(r){
      const x0 = pick(r, [-3, -2, -1, 1, 2, 3, 4]), y0 = pick(r, [-3, -2, -1, 1, 2, 3, 4]); if (x0 === y0) return null;
      const [m1, m2] = pick(r, [[1, -1], [2, -1], [1, -2], [.5, -1], [2, .5], [-.5, 1]]), b1 = y0 - m1 * x0, b2 = y0 - m2 * x0; if (Math.abs(b1) > 7 || Math.abs(b2) > 7) return null;
      const fig = FIG({ w: 330, h: 330, box: [-6, 6, -6, 6], grid: { step: 1, label: 2 }, items: [{ t:'line', p: [[0, b1], [1, b1 + m1]] }, { t:'line', p: [[0, b2], [1, b2 + m2]] }] });
      return mcq(r, `${fig}The graph of a system of two linear equations is shown. What is the solution $(x, y)$ to the system?`, ptS(x0, y0), [ptS(y0, x0), ptS(0, num(b1)), ptS(0, num(b2)), ptS(-x0, y0)],
        `The solution is the point that's on <b>both</b> lines, so it's where they cross. Go from the origin ${Math.abs(x0)} to the ${x0 > 0 ? 'right' : 'left'} and ${Math.abs(y0)} ${y0 > 0 ? 'up' : 'down'}: $(${x0}, ${y0})$.<br><br><b>Traps:</b> $(${y0}, ${x0})$ has the numbers in the wrong order ($x$ always comes first). $(0, ${num(b1)})$ and $(0, ${num(b2)})$ are where each line crosses the $y$-axis, so each is on only one line.`, { x0, y0, m1, m2 });
    } });

  add({ id:'tablelin', domain:'Algebra', skill:'Linear functions (table)', tier:2, t:[55,110], fig:true, trap:'Matched only the first row',
    make(r){
      const m = pick(r, [-5, -4, -3, -2, 2, 3, 4, 5, 6]), b = ri(r, -9, 14), s = pick(r, [1, 2, 3]), x0 = pick(r, [1, 2, 3]); if (b === 0 || b === m) return null;
      const xs = [x0, x0 + s, x0 + 2 * s], f = x => m * x + b, eq = (mm, bb) => `$f(x) = ${lineEq(mm, 1, bb).slice(4)}$`;
      const table = `<table><tr><th>$x$</th>${xs.map(x => `<td>${x}</td>`).join('')}</tr><tr><th>$f(x)$</th>${xs.map(x => `<td>${f(x)}</td>`).join('')}</tr></table>`;
      const sm = m * s, traps = [eq(sm === m ? m + 1 : sm, f(x0) - (sm === m ? m + 1 : sm) * x0), eq(m, f(x0)), eq(b, m), eq(-m, f(x0) + m * x0)];
      return mcq(r, `${table}For the linear function $f$, the table shows three values of $x$ and their corresponding values of $f(x)$. Which equation defines $f(x)$?`, eq(m, b), traps,
        `<b>Slope:</b> from $x = ${xs[0]}$ to $x = ${xs[1]}$, $f(x)$ goes from ${f(xs[0])} to ${f(xs[1])}: a change of ${f(xs[1]) - f(xs[0])} over ${s}, so the slope is $${fracTex(m * s, s)}$.<br><b>Intercept:</b> $${f(xs[0])} = ${m}(${xs[0]}) + b$, so $b = ${b}$.<br><b>So</b> ${eq(m, b)}.<br><br><b>Check with a different row:</b> $x = ${xs[2]}$ gives $${m}(${xs[2]}) ${b < 0 ? '-' : '+'} ${Math.abs(b)} = ${f(xs[2])}$ ✓<br><b>Trap:</b> some choices work for the first column but not the others. Always test two columns${s > 1 ? `, and divide by the change in $x$ (${s}), not by 1` : ''}.`, { m, b, xs });
    } });

  add({ id:'linmodel', domain:'Algebra', skill:'Linear functions (in context)', tier:2, t:[45,95], trap:'Mixed up the starting value and the rate',
    make(r){
      const a = pick(r, [120, 150, 180, 240, 300, 360, 450]), k = pick(r, [3, 4, 5, 6, 8, 12, 15]), askK = r() < .55;
      const C = pick(r, [[`The function $f(t) = ${a} - ${k}t$ gives the number of pages Mina has left to read $t$ days after she starts a book.`, `The number of pages Mina reads each day`, `The number of pages in the book`, `The number of days it takes Mina to finish the book`, `The number of pages Mina has left after $t$ days`],
        [`The function $f(t) = ${a} - ${k}t$ gives the amount of water, in liters, left in a tank $t$ minutes after a valve is opened.`, `The number of liters that leave the tank each minute`, `The number of liters in the tank when the valve is opened`, `The number of minutes it takes the tank to empty`, `The number of liters left in the tank after $t$ minutes`],
        [`The function $f(t) = ${a} + ${k}t$ gives the number of members in a club $t$ months after it opened.`, `The number of members the club gains each month`, `The number of members the club had when it opened`, `The number of months the club has been open`, `The number of members the club has after $t$ months`]]);
      return mcq(r, `${C[0]} Which of the following is the best interpretation of ${askK ? k : a} in this context?`, askK ? C[1] : C[2], askK ? [C[2], C[3], C[4]] : [C[1], C[3], C[4]],
        askK ? `${k} is multiplied by $t$, so the total changes by ${k} every time $t$ goes up by 1. That makes it a <b>rate</b>: ${C[1].charAt(0).toLowerCase() + C[1].slice(1)}.<br><br><b>Trap:</b> ${a} is the starting value (what you get when $t = 0$), not the rate.`
          : `${a} stands alone, so it's the value when $t = 0$, before anything has changed. That makes it the <b>starting amount</b>: ${C[2].charAt(0).toLowerCase() + C[2].slice(1)}.<br><br><b>Trap:</b> ${k} is multiplied by $t$, so ${k} is the rate per unit of time.`, { a, k, askK });
    } });

  add({ id:'parabread', domain:'Advanced Math', skill:'Quadratic functions (graph)', tier:2, t:[45,95], fig:true, trap:'Gave the wrong point on the parabola',
    make(r){
      const h = pick(r, [-2, -1, 0, 1, 2]), up = r() < .6, w = pick(r, [1, 2]), k = up ? -w * w : w * w, a = up ? 1 : -1, f = x => a * (x - h) ** 2 + k, r1 = h - w, r2_ = h + w; if (h === 0 && w === 0) return null;
      const yi = f(0); if (Math.abs(yi) > 6 || (h === 0 && yi === k && false)) return null;
      const curve = []; for (let x = -6; x <= 6; x += .1) curve.push([+x.toFixed(2), +f(x).toFixed(3)]);
      const fig = FIG({ w: 330, h: 330, box: [-6, 6, -6, 6], grid: { step: 1, label: 2 }, items: [{ t:'curve', p: curve }] });
      const ask = pick(r, ['vertex', 'yint', 'roots', 'ext']); if (h === 0 && ask === 'yint') return null;
      const S = { vertex: [`Which of the following is the vertex of the graph?`, ptS(h, k), [ptS(k, h), ptS(0, yi), ptS(r2_, 0), ptS(-h, k)], `The vertex is the turning point, the very ${up ? 'bottom' : 'top'} of the curve: $(${h}, ${k})$.<br><br><b>Trap:</b> $(${r2_}, 0)$ is an $x$-intercept, where the curve crosses the $x$-axis.`],
        yint: [`What is the $y$-intercept of the graph?`, ptS(0, yi), [ptS(yi, 0), ptS(h, k), ptS(r1, 0), ptS(r2_, 0)], `The $y$-intercept is where the curve crosses the $y$-axis, so its $x$-coordinate is 0: $(0, ${yi})$.<br><br><b>Trap:</b> $(${h}, ${k})$ is the vertex.`],
        roots: [`For which values of $x$ does $f(x) = 0$?`, `$x = ${r1}$ and $x = ${r2_}$`, [`$x = ${-r1}$ and $x = ${-r2_}$`, `$x = ${h}$ and $x = ${k}$`, `$x = ${r1 - 1}$ and $x = ${r2_ + 1}$`, `$x = 0$ and $x = ${yi}$`], `$f(x) = 0$ means the height of the graph is 0, so look for where the curve touches the $x$-axis: at $x = ${r1}$ and $x = ${r2_}$.`],
        ext: [`What is the ${up ? 'minimum' : 'maximum'} value of $f(x)$?`, `$${k}$`, [`$${h}$`, `$${yi === k ? k + 1 : yi}$`, `$${r2_}$`, `$${-k}$`], `The ${up ? 'minimum' : 'maximum'} <b>value</b> of a function is a height (a $y$-value). The ${up ? 'lowest' : 'highest'} point is $(${h}, ${k})$, so the value is ${k}.<br><br><b>Trap:</b> ${h} is <i>where</i> it happens (the $x$-value), not the value itself.`] }[ask];
      return mcq(r, `${fig}The graph of the quadratic function $y = f(x)$ is shown. ${S[0]}`, S[1], S[2], S[3], { h, k, a, ask });
    } });

  add({ id:'funcread', domain:'Advanced Math', skill:'Functions (reading a graph)', tier:1, t:[35,75], fig:true, trap:'Went to the wrong axis first',
    make(r){
      const ys = []; let y = ri(r, 1, 6); for (let i = 0; i <= 8; i += 2){ ys.push(y); let n = y; while (n === y) n = ri(r, 1, 8); y = n; }
      const pts = ys.map((v, i) => [i * 2, v]), i = ri(r, 1, 4), x = i * 2, v = ys[i], back = ys.filter(z => z === v).length === 1 && r() < .4 && pts.every((p, j) => j === 0 || j === i || j === i + 1 || !((pts[j - 1][1] - v) * (p[1] - v) < 0)); if (x === v) return null;
      const fig = FIG({ w: 330, h: 330, box: [0, 9, 0, 9], grid: { step: 1, label: 1 }, items: [{ t:'curve', p: pts }].concat(pts.map(p => ({ t:'pt', p, r: 3.5 }))) });
      const other = ys[i === 4 ? i - 1 : i + 1], prompt = back ? `${fig}The graph of $y = f(x)$ is shown. For which marked point's $x$-value is $f(x) = ${v}$?` : `${fig}The graph of $y = f(x)$ is shown. What is the value of $f(${x})$?`;
      return back ? mcq(r, prompt, `$${x}$`, [`$${v}$`, `$${ys[v] && v <= 4 ? ys[v] : x + 1}$`, `$${x === 2 ? 4 : x - 2}$`, `$${x === 8 ? 6 : x + 2}$`], `$f(x) = ${v}$ means the <b>height</b> is ${v}. Find ${v} on the $y$-axis, go across to the marked point, then down to the $x$-axis: $x = ${x}$.<br><br><b>Trap:</b> ${v} is the $y$-value you were given.`, { x, v, back })
        : mcOrSpr(r, String(v), [String(x), String(other), String(ys[0] === v ? v + 1 : ys[0]), String(v + 2)], .8, prompt, `$f(${x})$ means: go to $x = ${x}$ on the horizontal axis, then up to the graph. The height there is ${v}, so $f(${x}) = ${v}$.<br><br><b>Trap:</b> don't look for ${x} on the $y$-axis. The number in the parentheses is always an $x$-value.`, { _p: { x, v, back } });
    } });

  add({ id:'expgraph', domain:'Advanced Math', skill:'Exponential functions (graph)', tier:3, t:[60,120], fig:true, trap:'Swapped the starting value and the growth factor',
    make(r){
      const a = pick(r, [1, 2, 3, 4]), b = pick(r, [2, 3]), grow = r() < .65; if (a === b) return null;
      const f = x => a * Math.pow(grow ? b : 1 / b, x), bx = grow ? String(b) : `\\left(\\frac{1}{${b}}\\right)`, box = grow ? [-4, 4, 0, 12] : [-3, 5, 0, 12], curve = []; for (let x = box[0]; x <= box[1]; x += .05) curve.push([+x.toFixed(2), +f(x).toFixed(4)]);
      const p1 = grow ? [1, a * b] : [-1, a * b], fig = FIG({ w: 300, h: 400, box, grid: { step: 1, label: 2 }, items: [{ t:'curve', p: curve }, { t:'pt', p: [0, a], r: 4 }, { t:'pt', p: p1, r: 4 }] }); if (a * b > 11) return null;
      const E = (c, base) => `$y = ${c === 1 ? '' : c}${base === null ? '' : (c === 1 ? '' : '(') + base + (c === 1 ? '' : ')')}^{x}$`, ek = `$y = ${a === 1 ? bx : a + (grow ? `(${b})` : bx)}^{x}$`;
      const traps = [`$y = ${b}(${a === 1 ? (grow ? 3 : 4) : a})^{x}$`, `$y = ${a === 1 ? '' : a}${grow ? `\\left(\\frac{1}{${b}}\\right)` : a === 1 ? b : `(${b})`}^{x}$`, `$y = ${b === 2 ? 3 : 2}^{x} + ${a}$`, `$y = ${a}x + ${b}$`]; void E;
      return mcq(r, `${fig}The graph of an exponential function is shown, with two of its points marked. Which equation could define this function?`, ek, traps,
        `<b>Start with $x = 0$.</b> Anything to the power 0 is 1, so at $x = 0$ the height is just the number in front. The graph crosses the $y$-axis at ${a}, so the number in front is ${a}.<br><b>Then use the other point.</b> At $x = ${p1[0]}$ the height is ${p1[1]}: ${grow ? `it was multiplied by ${b} for one step to the right, so the base is ${b}` : `going one step <i>right</i> from there divides the height by ${b}, so the base is $\\frac{1}{${b}}$`}.<br>So ${ek}.<br><br><b>Trap:</b> one choice puts ${b} in front and the starting value as the base. At $x = 0$ that would give ${b}, not ${a}.`, { a, b, grow });
    } });

  add({ id:'shiftgraph', domain:'Advanced Math', skill:'Functions (translations)', tier:3, t:[70,140], fig:true, trap:'Shifted the wrong way',
    make(r){
      const m = pick(r, [-2, -1, 1, 2]), b = pick(r, [-3, -2, -1, 1, 2, 3]), k = pick(r, [2, 3, 4, 5, -2, -3, -4, -5]), y0 = b, orig = b - k; if (Math.abs(orig) > 8 || orig === b || orig === 0) return null;
      const fig = FIG({ w: 330, h: 330, box: [-6, 6, -6, 6], grid: { step: 1, label: 2 }, items: [{ t:'line', p: [[0, y0], [1, y0 + m]] }] }), eq = (mm, bb) => `$f(x) = ${lineEq(mm, 1, bb).slice(4)}$`;
      return mcq(r, `${fig}The graph of $y = f(x) ${k > 0 ? '+' : '-'} ${Math.abs(k)}$ is shown. Which equation defines the function $f$?`, eq(m, orig), [eq(m, b + k), eq(m, b), eq(-m, orig), eq(m, -orig)],
        `Careful: the picture shows $f(x) ${k > 0 ? '+' : '-'} ${Math.abs(k)}$, not $f(x)$.<br><b>Step 1:</b> read the line in the picture: slope ${m}, $y$-intercept ${b}, so $f(x) ${k > 0 ? '+' : '-'} ${Math.abs(k)} = ${lineEq(m, 1, b).slice(4)}$.<br><b>Step 2:</b> ${k > 0 ? 'subtract' : 'add'} ${Math.abs(k)} ${k > 0 ? 'from' : 'to'} both sides: ${eq(m, orig)}.<br><br><b>Traps:</b> ${eq(m, b)} is the line in the picture. ${eq(m, b + k)} moves it ${k > 0 ? 'up' : 'down'} again instead of undoing the shift.`, { m, b, k });
    } });

  const scatter = (r, m, b, n, x0, x1, noise) => { const pts = []; for (let i = 0; i < n; i++){ const x = Math.round((x0 + (x1 - x0) * i / (n - 1)) * 2) / 2, y = Math.round((m * x + b + (r() - .5) * 2 * noise) * 5) / 5; pts.push([x, y]); } return pts; };
  add({ id:'scatterpred', domain:'Problem-Solving and Data Analysis', skill:'Scatterplots (line of best fit)', tier:2, t:[45,95], fig:true, trap:'Read a data point instead of the line',
    make(r){
      const up = r() < .6, m = pick(r, [.5, 1]) * (up ? 1 : -1), b = up ? pick(r, [1, 2, 3]) : pick(r, [10, 11, 12]), pts = scatter(r, m, b, 9, 1, 9, 1.3), x = pick(r, [2, 4, 6, 8]), v = m * x + b;
      const at = pts.find(p => p[0] === x); if (!at) return null; at[1] = v + pick(r, [-1.4, 1.4]); if (pts.some(p => p[1] < .3 || p[1] > 13.5)) return null;
      const ctx = pick(r, [['the ages, in years, of nine laptops and their values, in hundreds of dollars', 'value, in hundreds of dollars, of a laptop that is', 'years old'], ['the number of hours nine students practiced and the number of songs each learned', 'number of songs learned by a student who practices', 'hours'], ['the widths, in centimeters, and lengths, in centimeters, of nine leaves', 'length, in centimeters, of a leaf that is', 'centimeters wide']].slice(up ? 1 : 0, up ? 3 : 1));
      const fig = FIG({ w: 320, h: 420, box: [0, 10, 0, 14], grid: { step: 1, label: 2 }, items: pts.map(p => ({ t:'pt', p, r: 4 })).concat([{ t:'seg', p: [[0, b], [10, m * 10 + b]] }]) });
      return mcq(r, `${fig}The scatterplot shows ${ctx[0]}. A line of best fit is also shown. According to the line of best fit, what is the predicted ${ctx[1]} ${x} ${ctx[2]}?`, num(v), [num(+(at[1]).toFixed(1)), num(b), num(m * (x + 2) + b), num(x)],
        `“According to the <b>line</b>” means use the line, not the dots. Go to $x = ${x}$, up to the line, and across: about ${num(v)}.<br><br><b>Trap:</b> the dot at $x = ${x}$ is at ${num(+at[1].toFixed(1))}. That's what was actually measured, not what the line predicts.`, { m, b, x });
    } });

  add({ id:'scatterfit', domain:'Problem-Solving and Data Analysis', skill:'Scatterplots (choosing a model)', tier:2, t:[45,95], fig:true, trap:'Got the direction of the trend backwards',
    make(r){
      const up = r() < .5, s = pick(r, [.6, .8, 1.1]), m = up ? s : -s, b = up ? pick(r, [1.5, 2.2, 3.1]) : pick(r, [11.4, 12.3, 12.8]), pts = scatter(r, m, b, 10, .5, 9.5, .8); if (pts.some(p => p[1] < .2 || p[1] > 13.8)) return null;
      const fig = FIG({ w: 320, h: 420, box: [0, 10, 0, 14], grid: { step: 1, label: 2 }, items: pts.map(p => ({ t:'pt', p, r: 4 })) }), E = (mm, bb) => `$y = ${mm < 0 ? '-' : ''}${num(Math.abs(mm))}x ${bb < 0 ? '-' : '+'} ${num(Math.abs(bb))}$`;
      return mcq(r, `${fig}The scatterplot shows the relationship between two variables, $x$ and $y$. Which equation is the most appropriate linear model for the data?`, E(m, b), [E(-m, b), E(m, up ? -b : -b), E(-m, -b)],
        `Two quick checks settle it.<br><b>1. Direction:</b> as $x$ grows, the dots go ${up ? 'up' : 'down'}, so the slope must be ${up ? 'positive' : 'negative'}. That removes two choices.<br><b>2. Starting height:</b> follow the trend back to $x = 0$. It meets the $y$-axis a little above ${Math.floor(b)}, so the constant is ${num(b)}, not ${num(-b)}.<br><br>You never have to calculate a best-fit line by hand: the choices differ by sign.`, { m, b });
    } });

  add({ id:'bargap', domain:'Problem-Solving and Data Analysis', skill:'Reading a bar graph', tier:1, t:[35,75], fig:true, trap:'Compared the wrong pair of bars',
    make(r){
      const C = pick(r, [[['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], 'Books checked out', 'the number of books checked out of a school library on five days', 'books were checked out on'], [['Oak', 'Pine', 'Maple', 'Birch', 'Elm'], 'Number of trees', 'the number of trees of five types in a park', 'trees in the park are of the type'], [['Red', 'Blue', 'Green', 'White', 'Black'], 'Cars counted', 'the colors of the cars that passed a corner in one hour', 'cars were']]);
      const v = C[0].map(() => ri(r, 2, 14) * 5); if (new Set(v).size < 5) return null; const i = ri(r, 0, 4); let j = ri(r, 0, 4); if (i === j || v[i] <= v[j]) return null; const d = v[i] - v[j], k = [0, 1, 2, 3, 4].find(x => x !== i && x !== j && v[x] < v[i] && v[i] - v[x] !== d); if (k == null) return null;
      const chart = `<chart>${JSON.stringify({ type: 'bar', title: C[1], y: 'Number', yMin: 0, yMax: Math.ceil(Math.max(...v) / 10) * 10, yStep: 10, cats: C[0], series: [{ name: C[1], v }] })}</chart>`, nm = x => /cars were/.test(C[3]) ? C[0][x].toLowerCase() : /type/.test(C[3]) ? C[0][x].toLowerCase() : ({ Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday' })[C[0][x]];
      const q = /type/.test(C[3]) ? `How many more ${nm(i)} trees than ${nm(j)} trees are in the park?` : /cars were/.test(C[3]) ? `How many more ${nm(i)} cars than ${nm(j)} cars passed the corner?` : `How many more books were checked out on ${nm(i)} than on ${nm(j)}?`;
      return mcOrSpr(r, String(d), [String(v[i] + v[j]), String(v[i]), String(v[i] - v[k]), String(d + 5)], .75, `${chart}The bar graph shows ${C[2]}. ${q}`, `Read both bars: ${v[i]} and ${v[j]}. “How many more” means subtract: $${v[i]} - ${v[j]} = ${d}$.<br><br><b>Tip:</b> the gridlines go up by 10, so a bar that ends halfway between two lines is a 5.<br><b>Trap:</b> ${v[i] + v[j]} adds the two bars.`, { _p: { v, i, j } });
    } });

  add({ id:'linepct', domain:'Problem-Solving and Data Analysis', skill:'Percent change from a graph', tier:3, t:[70,140], fig:true, trap:'Divided by the new value instead of the old one',
    make(r){
      const p = pick(r, [20, 25, 40, 50, 60, 75]), base = pick(r, [20, 40, 60, 80]), up = r() < .6, nw = up ? base * (100 + p) / 100 : base * (100 - p) / 100; if (!Number.isInteger(nw) || nw % 5 || nw > 140 || nw < 10) return null;
      const y0 = pick(r, [2015, 2016, 2018]), cats = [0, 1, 2, 3, 4].map(i => String(y0 + i)), i = ri(r, 0, 2), j = ri(r, i + 1, 4), v = cats.map(() => ri(r, 2, 26) * 5); v[i] = base; v[j] = nw;
      const wrong = up ? Math.round(100 * (nw - base) / nw) : Math.round(100 * (base - nw) / nw), chart = `<chart>${JSON.stringify({ type: 'line', title: 'Visitors to a nature center', y: 'Visitors (hundreds)', yMin: 0, yMax: Math.ceil(Math.max(...v) / 20) * 20, yStep: 20, cats, series: [{ name: 'Visitors', v }] })}</chart>`;
      return mcq(r, `${chart}The line graph shows the number of visitors to a nature center, in hundreds, each year. By what percent did the number of visitors ${up ? 'increase' : 'decrease'} from ${cats[i]} to ${cats[j]}?`, p + '%', [wrong + '%', Math.abs(nw - base) + '%', (up ? 100 + p : 100 - p) + '%', p + 10 + '%'],
        `<b>Read the two points:</b> ${base} in ${cats[i]} and ${nw} in ${cats[j]}.<br><b>Percent change = change ÷ the starting value:</b> $\\frac{${Math.abs(nw - base)}}{${base}} = ${num(p / 100)}$, which is <b>${p}%</b>.<br><br><b>Traps:</b> ${wrong}% divides by the later value (${nw}) instead of the starting one. ${Math.abs(nw - base)}% is just the difference between the points, not a percent. ${up ? 100 + p : 100 - p}% compares the new value with the old one instead of giving the change.`, { base, nw });
    } });

  add({ id:'dotmed', domain:'Problem-Solving and Data Analysis', skill:'Dot plots (median and mean)', tier:2, t:[55,110], fig:true, trap:'Took the middle of the number line instead of the middle dot',
    make(r){
      const counts = Array.from({ length: 7 }, () => ri(r, 0, 4)), lo = ri(r, 0, 3), n = counts.reduce((a, b) => a + b, 0); if (n < 9 || n % 2 === 0) return null;
      const list = counts.flatMap((c, i) => Array(c).fill(lo + i)), med = list[(n - 1) / 2], mid = lo + 3, mode = lo + counts.indexOf(Math.max(...counts)), rng = list[n - 1] - list[0]; if (med === mid) return null;
      const fig = `<fig>${JSON.stringify({ type: 'dot', lo, hi: lo + 6, step: 1, sets: [{ name: 'Pets owned by each student', counts }], xlab: 'Number of pets' })}</fig>`;
      return mcq(r, `${fig}The dot plot shows the number of pets owned by each of ${n} students. What is the median number of pets?`, String(med), [String(mid), String(mode === med ? med + 2 : mode), String(rng === med ? med + 1 : rng), String((n + 1) / 2)],
        `Each dot is one student. There are ${n} students, so the median is the value of dot number $\\frac{${n} + 1}{2} = ${(n + 1) / 2}$, counting from the left.<br>Count up the columns: ${counts.map((c, i) => c ? `${lo + i} (${c} dot${c > 1 ? 's' : ''})` : '').filter(Boolean).join(', ')}. Dot ${(n + 1) / 2} is above <b>${med}</b>.<br><br><b>Traps:</b> ${mid} is the middle of the number line, which ignores where the dots are. ${(n + 1) / 2} is <i>which</i> dot to look at, not its value.`, { counts, lo });
    } });

  add({ id:'histcount', domain:'Problem-Solving and Data Analysis', skill:'Histograms and probability', tier:2, t:[55,110], fig:true, trap:'Left out a bar (or used the wrong total)',
    make(r){
      const c = Array.from({ length: 5 }, () => ri(r, 2, 9)), n = c.reduce((a, b) => a + b, 0), k = ri(r, 2, 3), top = c.slice(k).reduce((a, b) => a + b, 0), one = c[k], bins = [0, 1, 2, 3, 4].map(i => [i * 10, i * 10 + 10]);
      const fig = `<fig>${JSON.stringify({ type: 'hist', bins, counts: c, xlab: 'Minutes', ylab: 'Number of students' })}</fig>`, F = (a, b) => '$' + fracTex(a, b) + '$', key = F(top, n), traps = [F(one, n), F(n - top, n), F(c.slice(k + 1).reduce((a, b) => a + b, 0), n), F(top, n + top)]; if (new Set([key].concat(traps)).size < 4) return null;
      return mcq(r, `${fig}The histogram shows how many minutes each of ${n} students spent traveling to school. The first bar represents times of at least 0 minutes but less than 10 minutes, the second bar represents times of at least 10 but less than 20 minutes, and so on. If one of the students is selected at random, what is the probability that the student's travel time is at least ${k * 10} minutes?`, key, traps,
        `“At least ${k * 10}” means ${k * 10} <b>or more</b>, so include every bar from ${k * 10} on: $${c.slice(k).join(' + ')} = ${top}$ students, out of ${n}. The probability is ${key}.<br><br><b>Traps:</b> ${F(one, n)} counts only the bar that starts at ${k * 10}. ${F(n - top, n)} counts the students <i>below</i> ${k * 10} minutes.`, { c, k });
    } });

  add({ id:'trifig', domain:'Geometry and Trigonometry', skill:'Angles in a triangle (figure)', tier:1, t:[40,85], fig:true, trap:'Stopped at the inside angle',
    make(r){
      const A = ri(r, 35, 75), B = ri(r, 35, 75), Cc = 180 - A - B; if (Cc < 30 || Cc > 100 || A === B) return null; const ext = r() < .5, L = 6, ta = Math.tan(A * Math.PI / 180), tb = Math.tan(B * Math.PI / 180), px = L * tb / (ta + tb), py = px * ta;
      const P = [px, py], items = [{ t:'poly', p: [[0, 0], [L, 0], P] }, { t:'ang', v: [0, 0], a: [L, 0], b: P, r: .7, lab: A + '°', lr: 1.8 }];
      if (ext) items.push({ t:'seg', p: [[L, 0], [L + 2, 0]] }, { t:'ang', v: P, a: [0, 0], b: [L, 0], r: .6, lab: Cc + '°', lr: 2 }, { t:'ang', v: [L, 0], a: [L + 2, 0], b: P, r: .6, lab: 'x°', lr: 1.9 }); else items.push({ t:'ang', v: [L, 0], a: P, b: [0, 0], r: .7, lab: B + '°', lr: 1.8 }, { t:'ang', v: P, a: [0, 0], b: [L, 0], r: .6, lab: 'x°', lr: 2 });
      const fig = FIG({ w: 340, h: 250, box: [-.6, L + (ext ? 2.4 : .6), -.6, py + .6], items, note: 'Note: Figure not drawn to scale.' }), key = ext ? 180 - B : Cc;
      return mcOrSpr(r, String(key), ext ? [String(B), String(180 - A), String(Math.abs(90 - B) || 45)] : [String(A + B), String(180 - A), String(90 - Math.min(A, B))], .7, `${fig}${ext ? 'In the figure, one side of the triangle is extended to form the angle marked $x°$.' : 'In the triangle shown, two of the angle measures are given.'} What is the value of $x$?`,
        ext ? `<b>Find the third inside angle:</b> $180 - ${A} - ${Cc} = ${B}$.<br><b>Then use the straight line:</b> $x = 180 - ${B} = ${key}$.<br><br><b>Shortcut:</b> an outside angle equals the two far inside angles added together: $${A} + ${Cc} = ${key}$ ✓<br><b>Trap:</b> ${B} is the angle inside the triangle, not the one marked $x$.` : `The three angles of a triangle add up to 180°: $x = 180 - ${A} - ${B} = ${key}$.<br><br><b>Trap:</b> ${A + B} is only the sum of the two given angles.`, { _p: { A, B, ext } });
    } });

  add({ id:'parfig', domain:'Geometry and Trigonometry', skill:'Parallel lines (figure)', tier:1, t:[40,85], fig:true, trap:'Mixed up equal angles and angles that add to 180',
    make(r){
      const A = ri(r, 42, 78), same = r() < .5, t = Math.tan(A * Math.PI / 180), dx = 2.4 / t, L = 4, y1 = 1.2, y2 = -1.2, p1 = [y1 / t, y1], p2 = [y2 / t, y2]; if (A === 45 || Math.abs(dx) > 3) return null;
      const far = p => [p[0] + 3, p[1]], near = p => [p[0] - 3, p[1]], upP = [2.6 / t, 2.6], dnP = [-2.6 / t, -2.6];
      const items = [{ t:'line', p: [[-L, y1], [L, y1]], lab: 'ℓ', at: 'n' }, { t:'line', p: [[-L, y2], [L, y2]], lab: 'm', at: 'n' }, { t:'line', p: [dnP, upP] }, { t:'ang', v: p1, a: far(p1), b: upP, r: .55, lab: A + '°', lr: 2 }, same ? { t:'ang', v: p2, a: far(p2), b: p1, r: .55, lab: 'x°', lr: 2 } : { t:'ang', v: p2, a: p1, b: near(p2), r: .5, lab: 'x°', lr: 2 }];
      const fig = FIG({ w: 340, h: 260, box: [-L - .3, L + .3, -2.8, 2.8], items, note: 'Note: Figure not drawn to scale.' }), key = same ? A : 180 - A;
      return mcq(r, `${fig}In the figure, line $\\ell$ is parallel to line $m$. What is the value of $x$?`, String(key), [String(same ? 180 - A : A), String(90 - A > 0 ? 90 - A : A - 10), String(2 * A), String(key + 10)],
        same ? `The two marked angles are in the same position at each crossing (above the line, to the right). When the lines are parallel, those angles are <b>equal</b>: $x = ${A}$.<br><br><b>Rule that always works:</b> when a line crosses two parallel lines, every small angle is equal, every big angle is equal, and a small one plus a big one makes 180.` : `At the lower crossing, the angle to the right of the slanted line matches the ${A}° angle. The angle marked $x$ sits next to it on a straight line, so $x = 180 - ${A} = ${key}$.<br><br><b>Rule that always works:</b> every small angle is equal, every big angle is equal, and a small one plus a big one makes 180. Here ${A}° is small and $x$ is big.`, { A, same });
    } });

  add({ id:'trigfig2', domain:'Geometry and Trigonometry', skill:'Right-triangle trigonometry (figure)', tier:2, t:[50,100], fig:true, trap:'Used the side next to the angle instead of the one across from it',
    make(r){
      const [a, b, c] = pick(r, [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [20, 21, 29]]), flip = r() < .5, op = flip ? b : a, ad = flip ? a : b, fn = pick(r, ['sin', 'cos', 'tan']), W = 6 * Math.min(1, ad / op), Hh = W * op / ad, w = Math.max(2.2, W), h = Math.max(2.2, Hh);
      const fig = FIG({ w: 340, h: 270, box: [-.9, w + .9, -.9, h + .7], items: [{ t:'poly', p: [[0, 0], [w, 0], [0, h]] }, { t:'ang', v: [0, 0], a: [w, 0], b: [0, h], right: true, r: .5 }, { t:'pt', p: [0, 0], r: 2, lab: 'C', at: 'sw' }, { t:'pt', p: [w, 0], r: 2, lab: 'A', at: 'e' }, { t:'pt', p: [0, h], r: 2, lab: 'B', at: 'n' }, { t:'txt', p: [w / 2, -.55], s: String(ad) }, { t:'txt', p: [-.5, h / 2], s: String(op) }, { t:'txt', p: [w / 2 + .45, h / 2 + .3], s: String(c) }], note: 'Note: Figure not drawn to scale.' });
      const F = (x, y) => '$' + fracTex(x, y) + '$', key = fn === 'sin' ? F(op, c) : fn === 'cos' ? F(ad, c) : F(op, ad), all = [F(op, c), F(ad, c), F(op, ad), F(ad, op), F(c, op)].filter(x => x !== key);
      return mcq(r, `${fig}In the right triangle shown, what is the value of $\\${fn} A$?`, key, all, `Stand at angle $A$ and name the sides. <b>Across from $A$ (opposite):</b> ${op}. <b>Next to $A$ (adjacent):</b> ${ad}. <b>Longest side (hypotenuse):</b> ${c}.<br>${fn === 'sin' ? 'Sine is opposite ÷ hypotenuse' : fn === 'cos' ? 'Cosine is adjacent ÷ hypotenuse' : 'Tangent is opposite ÷ adjacent'}: ${key}.<br><br><b>Remember SOH-CAH-TOA.</b> The other choices are the right idea from the wrong angle or the wrong ratio.`, { op, ad, c, fn });
    } });

  add({ id:'arcfig', domain:'Geometry and Trigonometry', skill:'Circles (arc length, figure)', tier:2, t:[55,110], fig:true, trap:'Gave the whole circumference (or the area of the slice)',
    make(r){
      const deg = pick(r, [60, 72, 90, 120, 45]), rad = pick(r, [3, 4, 5, 6, 8, 9, 10, 12]), full = 2 * rad, arc = full * deg / 360, sec = rad * rad * deg / 360; if (!Number.isInteger(arc)) return null;
      const R = 3, q = a => [R * Math.cos(a * Math.PI / 180), R * Math.sin(a * Math.PI / 180)], fig = FIG({ w: 270, h: 260, box: [-3.6, 3.6, -3.5, 3.5], items: [{ t:'circle', c: [0, 0], r: R }, { t:'seg', p: [[0, 0], q(0)] }, { t:'seg', p: [[0, 0], q(deg)] }, { t:'ang', v: [0, 0], a: q(0), b: q(deg), r: .6, lab: deg + '°', lr: 2 }, { t:'pt', p: [0, 0], r: 2.5, lab: 'O', at: 'sw' }, { t:'pt', p: q(0), r: 2.5, lab: 'A', at: 'e' }, { t:'pt', p: q(deg), r: 2.5, lab: 'B', at: deg > 90 ? 'nw' : 'ne' }], note: 'Note: Figure not drawn to scale.' });
      const pi = x => x === 1 ? '$\\pi$' : `$${num(x)}\\pi$`; return mcq(r, `${fig}The circle shown has center $O$ and a radius of ${rad}. What is the length of minor arc $AB$?`, pi(arc), [pi(full), Number.isInteger(sec) ? pi(sec) : pi(arc + 2), pi(rad), pi(arc * 2), pi(arc + 1)],
        `The whole way around the circle is $2\\pi r = ${full}\\pi$. The angle is ${deg}° out of 360°, which is $${fracTex(deg, 360)}$ of the circle. So the arc is $${fracTex(deg, 360)} \\times ${full}\\pi = ${arc === 1 ? '' : arc}\\pi$.<br><br><b>Trap:</b> $${full}\\pi$ is the whole circumference. Arc length uses $2\\pi r$, and the area of a slice uses $\\pi r^{2}$.`, { deg, rad });
    } });

  add({ id:'lshape', domain:'Geometry and Trigonometry', skill:'Area (composite figure)', tier:2, t:[55,110], fig:true, trap:'Used the full rectangle without taking away the missing corner',
    make(r){
      const w = ri(r, 7, 14), h = ri(r, 6, 11), cw = ri(r, 2, w - 4), ch = ri(r, 2, h - 3), A = w * h - cw * ch, k = 6 / w, W = 6, Hh = h * k, a = cw * k, b = ch * k, per = 2 * (w + h);
      const fig = FIG({ w: 330, h: 290, box: [-.9, W + 1, -.8, Hh + .8], items: [{ t:'poly', p: [[0, 0], [W, 0], [W, Hh - b], [W - a, Hh - b], [W - a, Hh], [0, Hh]] }, { t:'txt', p: [W / 2, -.5], s: String(w) }, { t:'txt', p: [-.45, Hh / 2], s: String(h) }, { t:'txt', p: [W - a / 2, Hh - b + .28], s: String(cw) }, { t:'txt', p: [W - a + .32, Hh - b / 2 - .1], s: String(ch) }], note: 'Note: Figure not drawn to scale. All angles are right angles.' });
      return mcOrSpr(r, String(A), [String(w * h), String(cw * ch), String(per), String(w * h + cw * ch)], .75, `${fig}The figure shows the floor of a room, with all lengths in feet. What is the area of the floor, in square feet?`,
        `Imagine the full rectangle, then take away the missing corner.<br><b>Full rectangle:</b> $${w} \\times ${h} = ${w * h}$.<br><b>Missing corner:</b> $${cw} \\times ${ch} = ${cw * ch}$.<br><b>Floor:</b> $${w * h} - ${cw * ch} = ${A}$ square feet.<br><br><b>Traps:</b> ${w * h} forgets the missing corner. ${per} is the distance around the floor, not its area.`, { _p: { w, h, cw, ch } });
    } });

  add({ id:'simfig', domain:'Geometry and Trigonometry', skill:'Similar triangles (figure)', tier:2, t:[55,110], fig:true, trap:'Added the difference instead of multiplying by the ratio',
    make(r){
      const a = ri(r, 3, 9), b = ri(r, 4, 12), k = pick(r, [2, 3, 1.5, 2.5]), A = a * k, x = b * k; if (a === b || !Number.isInteger(A) || !Number.isInteger(x)) return null;
      const tri = (ox, s) => [[ox, 0], [ox + 2.6 * s, 0], [ox + .8 * s, 1.9 * s]], S = tri(0, 1), Lg = tri(4, 1.6), at = (p, q, dx, dy, s) => ({ t:'txt', p: [(p[0] + q[0]) / 2 + dx, (p[1] + q[1]) / 2 + dy], s: String(s) }), P = (p, l, w) => ({ t:'pt', p, r: 2, lab: l, at: w });
      const fig = FIG({ w: 400, h: 220, box: [-.7, 9, -.8, 3.7], items: [{ t:'poly', p: S }, { t:'poly', p: Lg }, P(S[0], 'A', 'w'), P(S[1], 'C', 'e'), P(S[2], 'B', 'n'), P(Lg[0], 'D', 'w'), P(Lg[1], 'F', 'e'), P(Lg[2], 'E', 'n'), at(S[0], S[2], -.35, .1, a), at(S[0], S[1], 0, -.42, b), at(Lg[0], Lg[2], -.42, .1, A), at(Lg[0], Lg[1], 0, -.42, 'x')], note: 'Note: Figures not drawn to scale.' });
      return mcOrSpr(r, String(x), [String(b + A - a), num(b / k), String(A + b), num(x + k)], .7, `${fig}Triangle $ABC$ is similar to triangle $DEF$, where $A$, $B$ and $C$ correspond to $D$, $E$ and $F$, respectively. What is the value of $x$?`,
        `Similar triangles have the same shape, so every side is multiplied by the same number.<br>$AB$ matches $DE$: $\\frac{${A}}{${a}} = ${num(k)}$, so every side of the big triangle is ${num(k)} times as long.<br>$AC$ matches $DF$: $x = ${num(k)} \\times ${b} = ${x}$.<br><br><b>Trap:</b> ${b + A - a} <i>adds</i> the difference ($${A} - ${a} = ${A - a}$). Similar figures scale by multiplying, never by adding.`, { _p: { a, b, k } });
    } });

  add({ id:'paramexp', domain:'Advanced Math', skill:'Equivalent expressions', tier:3, t:[60,120], trap:'Lost a sign when multiplying',
    make(r){
      const a = ri(r, 2, 5), b = pick(r, [-7, -5, -4, -3, -2, 2, 3, 4, 5, 7]), c = ri(r, 1, 4), d = pick(r, [-6, -5, -3, -1, 1, 2, 4, 6]), A = a * c, B = a * d + b * c, D = b * d, P = (x, y, z) => '$' + poly([[x, 2], [y, 1], [z, 0]], 'x') + '$'; if (B === 0 || a * d - b * c === 0) return null;
      const br = (m, n) => `(${m === 1 ? '' : m}x ${n < 0 ? '-' : '+'} ${Math.abs(n)})`;
      return mcq(r, `Which expression is equivalent to $${br(a, b)}${br(c, d)}$?`, P(A, B, D), [P(A, 0, D), P(A, a * d - b * c, D), P(A, B, -D), P(A, b + d, D)],
        `Multiply every term in the first bracket by every term in the second:<br>$${a === 1 ? '' : a}x \\cdot ${c === 1 ? '' : c}x = ${A}x^{2}$<br>$${a}x \\cdot (${d}) = ${a * d}x$ and $${b} \\cdot ${c === 1 ? '' : c}x = ${b * c}x$, which add to $${B}x$<br>$${b} \\cdot (${d}) = ${D}$<br>So the answer is ${P(A, B, D)}.<br><br><b>Fast check:</b> put in $x = 1$. The question gives $${a + b} \\cdot ${c + d < 0 ? '(' + (c + d) + ')' : c + d} = ${(a + b) * (c + d)}$, and the answer gives $${A} ${B < 0 ? '-' : '+'} ${Math.abs(B)} ${D < 0 ? '-' : '+'} ${Math.abs(D)} = ${A + B + D}$ ✓<br><b>Trap:</b> one choice multiplies only the first and last terms and leaves out the middle.`, { a, b, c, d });
    } });

  add({ id:'solcount', domain:'Algebra', skill:'Linear equations (number of solutions)', tier:3, t:[60,120], trap:'Mixed up "no solution" and "infinitely many"',
    make(r){
      const a = ri(r, 2, 6), b = ri(r, 1, 9), c = a * b, kind = pick(r, ['none', 'inf', 'one']), k = kind === 'inf' ? c : c + pick(r, [-3, -2, 2, 4, 5]), m = kind === 'one' ? a + pick(r, [-1, 1, 2]) : a; if (m === 0) return null;
      const names = { none: 'Zero', inf: 'Infinitely many', one: 'Exactly one' };
      return mcq(r, `$${a}(x + ${b}) = ${m === 1 ? '' : m}x ${k < 0 ? '-' : '+'} ${Math.abs(k)}$<br><br>How many solutions does the given equation have?`, names[kind], ['Exactly one', 'Exactly two', 'Infinitely many', 'Zero'].filter(x => x !== names[kind]),
        `Clean up the left side first: $${a}(x + ${b}) = ${a}x + ${c}$. Now compare it with the right side, $${m === 1 ? '' : m}x ${k < 0 ? '-' : '+'} ${Math.abs(k)}$.<br>${kind === 'inf' ? `They're exactly the same, so <b>every</b> number works: infinitely many solutions.` : kind === 'none' ? `The $x$ parts match (${a}$x$ on both sides) but the numbers don't (${c} and ${k}). Take away $${a}x$ and you get $${c} = ${k}$, which is never true: <b>zero</b> solutions.` : `The $x$ parts are different (${a} and ${m}), so the lines cross once: <b>exactly one</b> solution.`}<br><br><b>Rule:</b> different $x$ → one solution. Same $x$, different number → none. Same $x$, same number → infinitely many. A linear equation can never have exactly two.`, { a, b, m, k, kind });
    } });

  /* ---------- Basics (tier 1, basic:true): skills the SAT builds on. Only used by the Basics page practice, never mixed into SAT sets ---------- */
  const lcm = (a, b) => a / gcd(a, b) * b;
  const dec = x => num(Math.round(x * 1e6) / 1e6);
  const par = v => v < 0 ? '(' + v + ')' : String(v);

  add({ id:'fracop', domain:'Algebra', skill:'Basics: fractions', tier:1, basic:true, t:[30,75], trap:'Added the tops and the bottoms',
    make(r){
      const op = pick(r, ['+', '+', '-', '*', '/']);
      const b = pick(r, [2, 3, 4, 5, 6, 8]), d = pick(r, [2, 3, 4, 5, 6, 8, 10, 12]);
      const a = ri(r, 1, b - 1), c = ri(r, 1, d - 1);
      if (gcd(a, b) !== 1 || gcd(c, d) !== 1) return null;
      const L = lcm(b, d), A = a * (L / b), C = c * (L / d);
      let N, D, steps, traps;
      const F = (n, m) => fracTex(n, m);
      if (op === '+' || op === '-'){
        N = op === '+' ? A + C : A - C; D = L;
        steps = `To ${op === '+' ? 'add' : 'subtract'} fractions, they need the same bottom number (the denominator). The smallest number both ${b} and ${d} go into is ${L}.<br>` +
          `Rewrite each fraction with ${L} on the bottom: $\\frac{${a}}{${b}} = \\frac{${A}}{${L}}$ and $\\frac{${c}}{${d}} = \\frac{${C}}{${L}}$.<br>` +
          `Now ${op === '+' ? 'add' : 'subtract'} only the tops: $\\frac{${A} ${op} ${C}}{${L}} = \\frac{${N}}{${L}}$${gcd(Math.abs(N), L) > 1 ? `, which simplifies to $${F(N, D)}$` : ''}.`;
        traps = op === '+' ? [F(a + c, b + d), F(a + c, b * d), F(a * c, b * d), F(A + C + 1, L)] : [b !== d ? F(a - c, b - d) : F(a - c, b + d), F(A + C, L), F(a - c, b * d), F(C - A, L)];
      } else if (op === '*'){
        N = a * c; D = b * d;
        steps = `To multiply fractions, multiply the tops and multiply the bottoms: $\\frac{${a} \\times ${c}}{${b} \\times ${d}} = \\frac{${N}}{${D}}$${gcd(N, D) > 1 ? `, which simplifies to $${F(N, D)}$` : ''}. (No common denominator needed for multiplying.)`;
        traps = [F(a * d, b * c), F(a + c, b + d), F(A + C, L), F(a * c, b + d)];
      } else {
        N = a * d; D = b * c;
        steps = `To divide by a fraction, keep the first fraction, flip the second one, and multiply: $\\frac{${a}}{${b}} \\times \\frac{${d}}{${c}} = \\frac{${N}}{${D}}$${gcd(N, D) > 1 ? `, which simplifies to $${F(N, D)}$` : ''}.`;
        traps = [F(a * c, b * d), F(b * c, a * d), F(a + c, b + d), F(A - C || 1, L)];
      }
      const sym = { '+': '+', '-': '-', '*': '\\times', '/': '\\div' }[op];
      const key = F(N, D), val = N / D;
      const prompt = `What is the value of $\\frac{${a}}{${b}} ${sym} \\frac{${c}}{${d}}$?`;
      const expl = steps + `<br><br><b>Check with decimals:</b> $\\frac{${a}}{${b}} \\approx ${dec(Math.round(a / b * 1000) / 1000)}$ and $\\frac{${c}}{${d}} \\approx ${dec(Math.round(c / d * 1000) / 1000)}$; ${op === '+' ? 'their sum' : op === '-' ? 'their difference' : op === '*' ? 'their product' : 'dividing them gives'} about ${dec(Math.round(val * 1000) / 1000)}, and so does $${key}$.` +
        (op === '+' ? `<br><b>Trap:</b> $${F(a + c, b + d)}$ adds the tops and the bottoms. That never works: you only add the tops, after making the bottoms the same.` : op === '/' ? `<br><b>Trap:</b> $${F(a * c, b * d)}$ multiplies without flipping the second fraction.` : '');
      const ch = [key].concat(traps).map(v => '$' + v + '$');
      const o = mc(r, ch[0], ch.slice(1)); if (!o) return null;
      return Object.assign({ prompt, explanation: expl, _p:{ a, b, c, d, op } }, o);
    } });

  add({ id:'negops', domain:'Algebra', skill:'Basics: negative numbers', tier:1, basic:true, t:[25,60], trap:'Lost track of a minus sign',
    make(r){
      const f = ri(r, 0, 4), a = ri(r, 2, 15), b = ri(r, 2, 12);
      let expr, js, key, rule, traps;
      if (f === 0){ const x = pick(r, [-1, 1]) * a; expr = `${x} - (-${b})`; js = `${x} - (-${b})`; key = x + b; rule = `Subtracting a negative is the same as adding: $${x} - (-${b}) = ${x} + ${b} = ${key}$.`; traps = [x - b, -(x + b), -x + b]; }
      else if (f === 1){ const s1 = pick(r, [-1, 1]), s2 = s1 < 0 ? pick(r, [-1, 1]) : -1; const x = s1 * a, y = s2 * b; expr = `${par(x)} \\times ${par(y)}`; js = `(${x}) * (${y})`; key = x * y; rule = `Multiply the numbers: $${a} \\times ${b} = ${a * b}$. Then the sign: ${x < 0 && y < 0 ? 'negative times negative is <b>positive</b>' : 'one negative and one positive make a <b>negative</b>'}. So the answer is $${key}$.`; traps = [-key, x + y, s1 * s2 > 0 ? -(a + b) : a + b]; }
      else if (f === 2){ expr = `-${a} + ${b}`; js = `-${a} + ${b}`; key = b - a; rule = `Start at $-${a}$ on the number line and move ${b} to the right. That lands on $${key}$. (Another way: it's the same as $${b} - ${a}$.)`; traps = [a - b, -a - b, a + b]; }
      else if (f === 3){ expr = `-${a} - ${b}`; js = `-${a} - ${b}`; key = -a - b; rule = `Start at $-${a}$ and move ${b} more to the left: $-${a} - ${b} = ${key}$. Going further left makes the number more negative.`; traps = [a + b, b - a, a - b]; }
      else { const s1 = pick(r, [-1, 1]), s2 = s1 < 0 ? pick(r, [-1, 1]) : -1; const top = s1 * a * b, bot = s2 * b; expr = `${par(top)} \\div ${par(bot)}`; js = `(${top}) / (${bot})`; key = top / bot; rule = `Divide the numbers: $${a * b} \\div ${b} = ${a}$. Then the sign: ${top < 0 && bot < 0 ? 'negative divided by negative is <b>positive</b>' : 'one negative and one positive make a <b>negative</b>'}. So the answer is $${key}$.`; traps = [-key, top + bot, top * bot]; }
      const prompt = `What is the value of $${expr}$?`;
      const expl = rule + `<br><br><b>Sign rules to remember:</b> subtracting a negative = adding. Negative × negative = positive. Negative × positive = negative. (Division follows the same sign rules.)`;
      return mcOrSpr(r, String(key), traps.map(String), .75, prompt, expl, { _p:{ js } });
    } });

  add({ id:'orderops', domain:'Algebra', skill:'Basics: order of operations', tier:1, basic:true, t:[30,70], trap:'Worked left to right instead of following the order of operations',
    make(r){
      const f = ri(r, 0, 5), a = ri(r, 2, 12), b = ri(r, 2, 9), c = ri(r, 2, 9), d = ri(r, 2, 9);
      let expr, js, key, steps, wrong;
      if (f === 0){ expr = `${a} + ${b} \\times ${c}`; js = `${a} + ${b} * ${c}`; key = a + b * c; wrong = (a + b) * c; steps = `Multiply first: $${b} \\times ${c} = ${b * c}$. Then add: $${a} + ${b * c} = ${key}$.`; }
      else if (f === 1){ const big = a + b * c + ri(r, 1, 20); expr = `${big} - ${b} \\times ${c}`; js = `${big} - ${b} * ${c}`; key = big - b * c; wrong = (big - b) * c; steps = `Multiply first: $${b} \\times ${c} = ${b * c}$. Then subtract: $${big} - ${b * c} = ${key}$.`; }
      else if (f === 2){ expr = `(${a} + ${b}) \\times ${c} - ${d}`; js = `(${a} + ${b}) * ${c} - ${d}`; key = (a + b) * c - d; wrong = a + b * c - d; steps = `Parentheses first: $${a} + ${b} = ${a + b}$. Then multiply: $${a + b} \\times ${c} = ${(a + b) * c}$. Then subtract: $${(a + b) * c} - ${d} = ${key}$.`; }
      else if (f === 3){ const k = ri(r, 2, 9), cc = d * k; expr = `${a} \\times ${b} - ${cc} \\div ${d}`; js = `${a} * ${b} - ${cc} / ${d}`; key = a * b - k; wrong = (a * b - cc) / d; if (!Number.isInteger(wrong)) wrong = a * b - cc + d; steps = `Multiply and divide first: $${a} \\times ${b} = ${a * b}$ and $${cc} \\div ${d} = ${k}$. Then subtract: $${a * b} - ${k} = ${key}$.`; }
      else if (f === 4){ expr = `${a} + ${b}^{2}`; js = `${a} + ${b} ** 2`; key = a + b * b; wrong = (a + b) * (a + b); steps = `Exponent first: $${b}^{2} = ${b} \\times ${b} = ${b * b}$. Then add: $${a} + ${b * b} = ${key}$.`; }
      else { const big = a + 10; expr = `${big} - ${b} + ${c}`; js = `${big} - ${b} + ${c}`; key = big - b + c; wrong = big - (b + c); steps = `Adding and subtracting have the same rank, so go left to right: $${big} - ${b} = ${big - b}$, then $${big - b} + ${c} = ${key}$.`; }
      const traps = [wrong, key + 1 === wrong ? key - 2 : key + 1, f === 4 ? 2 * b + a : a * b + c, key - b === wrong ? key + b + 1 : key - b].map(String);
      const prompt = `What is the value of $${expr}$?`;
      const expl = steps + `<br><br><b>The order:</b> parentheses first, then exponents, then multiply and divide (left to right), then add and subtract (left to right).` + (wrong !== key ? `<br><b>Trap:</b> ${wrong} comes from doing the steps in the wrong order.` : '');
      return mcOrSpr(r, String(key), traps, .75, prompt, expl, { _p:{ js } });
    } });

  add({ id:'pctbasic', domain:'Problem-Solving and Data Analysis', skill:'Basics: percents', tier:1, basic:true, t:[30,70], trap:'Moved the decimal point the wrong number of places',
    make(r){
      const f = ri(r, 0, 2);
      if (f === 0){
        const P = pick(r, [10, 20, 25, 50, 75, 5, 30, 40, 60, 200]), N = pick(r, [20, 40, 60, 80, 120, 160, 200, 240, 300, 400]);
        const key = P * N / 100; if (!Number.isInteger(key)) return null;
        const prompt = `What is ${P}% of ${N}?`;
        const expl = `Percent means "out of 100", so ${P}% $= \\frac{${P}}{100} = ${dec(P / 100)}$. Multiply: $${dec(P / 100)} \\times ${N} = ${key}$.<br><br><b>Shortcuts:</b> 10% of a number = move the decimal point one place left (10% of ${N} is ${N / 10}). 50% = half. 25% = a quarter.<br><b>Check:</b> ${P < 100 ? `${P}% is less than all of it, so the answer must be less than ${N}` : `${P}% is more than all of it, so the answer must be more than ${N}`}. ${key} ✓`;
        return mcOrSpr(r, String(key), [num(P * N / 10), String(N - key), String(N + key), String(P + N)], .7, prompt, expl, { _p:{ f, P, N } });
      }
      if (f === 1){
        const P = pick(r, [3, 7, 12, 35, 45, 60, 8, 125, 150, 2.5]);
        const prompt = `Which of the following is equal to ${num(P)}%?`;
        const expl = `To turn a percent into a decimal, divide by 100: move the decimal point two places to the left. $${num(P)}\\% = ${dec(P / 100)}$.<br><br><b>Check:</b> 100% = 1, so ${num(P)}% should be ${P < 100 ? 'less than 1' : 'more than 1'}. ${dec(P / 100)} ✓<br><b>Traps:</b> ${dec(P / 10)} moves the point only one place; ${dec(P / 1000)} moves it three.`;
        const o = mc(r, dec(P / 100), [dec(P / 10), dec(P / 1000), num(P)]); if (!o) return null;
        return Object.assign({ prompt, explanation: expl, _p:{ f, P } }, o);
      }
      const P = pick(r, [10, 20, 25, 40, 50, 60, 75, 80]), B = pick(r, [20, 40, 60, 80, 120, 200, 400]), A = P * B / 100; if (!Number.isInteger(A)) return null;
      const prompt = `${A} is what percent of ${B}?`;
      const expl = `Divide the part by the whole, then multiply by 100: $\\frac{${A}}{${B}} = ${dec(A / B)}$, and $${dec(A / B)} \\times 100 = ${P}$. So ${A} is ${P}% of ${B}.<br><br><b>Check:</b> ${P}% of ${B} is $${dec(P / 100)} \\times ${B} = ${A}$ ✓`;
      const o = mc(r, P + '%', [dec(A / B) + '%', (100 - P) + '%', A + '%', (P * 10) + '%', (P / 2) + '%']); if (!o) return null;
      return Object.assign({ prompt, explanation: expl, _p:{ f, P, A, B } }, o);
    } });

  add({ id:'decfrac', domain:'Problem-Solving and Data Analysis', skill:'Basics: decimals and fractions', tier:1, basic:true, t:[30,70], trap:'Put the decimal point in the wrong place',
    make(r){
      const f = ri(r, 0, 2);
      if (f === 0){
        const b = pick(r, [4, 5, 8, 20, 25]), a = ri(r, 1, b - 1); if (gcd(a, b) !== 1) return null;
        const key = dec(a / b);
        const prompt = `Which decimal is equal to $\\frac{${a}}{${b}}$?`;
        const expl = `A fraction is a division: $\\frac{${a}}{${b}} = ${a} \\div ${b} = ${key}$. (Use the calculator if you like: it's allowed on the whole Math section.)<br><br><b>Check:</b> $${key} \\times ${b} = ${a}$ ✓<br><b>Trap:</b> ${dec(+('0.' + a + '' + b))} just writes the two numbers after the decimal point. That isn't how fractions work.`;
        const o = mc(r, key, [dec(+('0.' + a + '' + b)), dec(Math.round(b / a * 100) / 100), dec(a / b * 10), dec(a / b / 10)]); if (!o) return null;
        return Object.assign({ prompt, explanation: expl, _p:{ f, a, b } }, o);
      }
      if (f === 1){
        const m = ri(r, 2, 9), n = ri(r, 2, 9), key = dec(m * n / 100);
        const prompt = `What is the value of $${dec(m / 10)} \\times ${dec(n / 10)}$?`;
        const expl = `Multiply as if there were no decimal points: $${m} \\times ${n} = ${m * n}$. Now count the digits after the decimal points in the question: one in ${dec(m / 10)} and one in ${dec(n / 10)}, so two in total. Put the point two places from the right: ${key}.<br><br><b>Check:</b> both numbers are less than 1, so the answer must be smaller than each of them. ${key} ✓`;
        const o = mc(r, key, [dec(m * n / 10), dec(m * n / 1000), dec((m + n) / 10)]); if (!o) return null;
        return Object.assign({ prompt, explanation: expl, _p:{ f, m, n } }, o);
      }
      const A = ri(r, 11, 59), B = ri(r, 11, 99); if (A % 10 === 0 || B % 10 === 0) return null;
      const key = dec(A / 10 + B / 100);
      const prompt = `What is the value of $${dec(A / 10)} + ${dec(B / 100)}$?`;
      const expl = `Line up the decimal points (write ${dec(A / 10)} as ${(A / 10).toFixed(2)}):<br>${(A / 10).toFixed(2)} + ${(B / 100).toFixed(2)} = ${(A / 10 + B / 100).toFixed(2)}.<br><br><b>Trap:</b> ${dec((A + B) / 100)} adds the digits without lining up the decimal points.`;
      const o = mc(r, key, [dec((A + B) / 100), dec((A + B) / 10), dec(A / 100 + B / 10)]); if (!o) return null;
      return Object.assign({ prompt, explanation: expl, _p:{ f, A, B } }, o);
    } });

  add({ id:'onestep', domain:'Algebra', skill:'Basics: solving equations', tier:1, basic:true, t:[25,60], trap:'Did the same operation instead of the opposite one',
    make(r){
      const f = ri(r, 0, 4), x = ri(r, -8, 20), a = ri(r, 2, 12);
      let eq, lhs, rhs, steps, traps;
      if (f === 0){ const b = x + a; eq = `x + ${a} = ${b}`; lhs = `x + ${a}`; rhs = b; steps = `$x$ has ${a} added to it, so do the opposite: subtract ${a} from both sides. $x = ${b} - ${a} = ${x}$.`; traps = [b + a, a - b, b]; }
      else if (f === 1){ const b = x - a; eq = `x - ${a} = ${b}`; lhs = `x - ${a}`; rhs = b; steps = `$x$ has ${a} subtracted from it, so do the opposite: add ${a} to both sides. $x = ${b} + ${a} = ${x}$.`; traps = [b - a, -x, a]; }
      else if (f === 2){ const b = a * x; eq = `${a}x = ${b}`; lhs = `${a} * x`; rhs = b; steps = `$${a}x$ means ${a} times $x$, so do the opposite: divide both sides by ${a}. $x = ${b} \\div ${a} = ${x}$.`; traps = [b * a, b - a, b + a]; }
      else if (f === 3){ const xx = a * ri(r, -3, 6), b = xx / a; eq = `\\frac{x}{${a}} = ${b}`; lhs = `x / ${a}`; rhs = b; steps = `$x$ is divided by ${a}, so do the opposite: multiply both sides by ${a}. $x = ${b} \\times ${a} = ${xx}$.`; traps = [num(b / a), b + a, b - a]; return mcOrSpr(r, String(xx), traps.map(String), .75, `$${eq}$<br><br>What value of $x$ makes this equation true?`, steps + `<br><br><b>Check:</b> put it back in: $\\frac{${xx}}{${a}} = ${b}$ ✓<br><b>The idea:</b> whatever is being done to $x$, undo it by doing the opposite to both sides.`, { _p:{ lhs, rhs } }); }
      else { const b = a + x; eq = `${a} + x = ${b}`; lhs = `${a} + x`; rhs = b; steps = `Subtract ${a} from both sides: $x = ${b} - ${a} = ${x}$.`; traps = [b + a, a - b, a]; }
      const prompt = `$${eq}$<br><br>What value of $x$ makes this equation true?`;
      const expl = steps + `<br><br><b>Check:</b> put ${x} back in for $x$ and the two sides match.<br><b>The idea:</b> whatever is being done to $x$, undo it by doing the opposite to both sides.`;
      return mcOrSpr(r, String(x), traps.map(String), .75, prompt, expl, { _p:{ lhs, rhs } });
    } });

  const byId = Object.fromEntries(T.map(t => [t.id, t]));
  function make(tid, seed){
    const t = byId[tid]; if (!t) return null;
    for (let bump = 0; bump < 40; bump++){
      const r = rng(seed * 7919 + bump * 104729 + tid.length);
      let q = null; try { q = t.make(r); } catch(e){ q = null; }
      if (q) return Object.assign({ id: tid + ':' + seed, _set: '__gen', _setTitle: 'Generated', domain: t.domain, skill: t.skill, trap: t.trap, tier: t.tier, tSec: t.t[0], maxSec: t.t[1], gen: true, passage: '' }, q);
    }
    return null;
  }
  function fromId(qid){ const [tid, s] = String(qid).split(':'); return make(tid, +s); }
  function batch(n, opts){
    opts = opts || {};
    let pool = T.filter(t => (!t.basic || opts.basic) && (!opts.domain || t.domain === opts.domain) && (!opts.maxTier || t.tier <= opts.maxTier) && (!opts.minTier || t.tier >= opts.minTier) && (!opts.fig || t.fig));
    if (!pool.length) pool = T.filter(t => !t.basic && (!opts.domain || t.domain === opts.domain));
    const out = [], used = new Set(opts.avoid || []);
    // about 1 in 4 real math questions has a typed answer, so sets keep to that; and about 1 in 4 comes with a graph, table or figure
    let typed = Math.floor(n * .26 + Math.random()), figs = opts.fig ? 0 : Math.floor(n * .28 + Math.random());
    let guard = 0;
    // round-robin over shuffled templates so a batch has variety
    let order = [];
    while (out.length < n && guard++ < n * 30){
      if (!order.length) order = pool.slice().sort(() => Math.random() - .5);
      const t = order.pop(); if (t.fig && !opts.fig && figs <= 0 && guard < n * 18) continue;
      const seed = 1 + Math.floor(Math.random() * 2e9);
      const q = make(t.id, seed); if (!q || used.has(q.id)) continue;
      if (!q.choices && typed <= 0 && guard < n * 18) continue;
      if (!q.choices) typed--; if (t.fig) figs--;
      used.add(q.id); out.push(q);
    }
    return out;
  }
  return { templates: T, make, fromId, batch, BASIC: new Set(T.filter(t => t.basic).map(t => t.id)) };
})();

/* ---- exports for the site ---- */
window.SAT = Object.assign(window.SAT || {}, { esc, tex, rich, plain, promptHTML, chartSVG, figSVG, texSay, chartSay, figSay, GEN });
