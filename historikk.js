/* Historikk: velg en post i adressen, for eksempel /historikk.html#forsvar. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const D = JSON.parse($('h-data').textContent), P = D.poster, years = D.aar, last = years.length - 1;
  const S = { post: 'forsvar', from: 0, measure: 'fast', price: 'uten', off: new Set() };
  const nf = (n, d = 0) => n.toLocaleString('nb-NO', { minimumFractionDigits: d, maximumFractionDigits: d });
  const signed = n => (Math.round(n) > 0 ? '+' : '') + nf(Math.round(n) || 0) + '\u00a0%';
  const reduce = v => v >= 1e3 ? [nf(v / 1e3, 1), 'milliarder kroner'] : [nf(v), 'millioner kroner'];
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // Beløp er i millioner kroner.
  const real = (v, i) => v * D.kpi[last] / D.kpi[i];
  const MEASURES = {
    fast: { of: real, unit: `Milliarder kroner, regnet om til ${years[last]}-priser`, show: v => reduce(v).join('\u00a0').replace('milliarder kroner', 'mrd. kr').replace('millioner kroner', 'mill. kr'), axis: 1e3 },
    lop: { of: v => v, unit: 'Milliarder kroner, slik de ble ført det året', axis: 1e3 },
    bnp: { of: (v, i) => 100 * v / D.bnpLopende[i], unit: 'Prosent av BNP for Fastlands-Norge', show: v => nf(v, 2) + '\u00a0%', axis: 1 },
    hode: { of: (v, i) => real(v, i) * 1e6 / D.folk[i], unit: `Kroner per innbygger, regnet om til ${years[last]}-priser`, show: v => nf(v) + '\u00a0kr', axis: 1 }
  };
  MEASURES.lop.show = MEASURES.fast.show;
  const productivity = D.produktivitet.reduce((a, p, i) => [...a, i ? a[i - 1] * (1 + p / 100) : 1], []);
  const LINES = {
    uten: [['bnp', 'Økonomien (BNP)', '--s3', D.bnpLopende.map(real)], ['lonn', 'Reallønn', '--s2', D.lonn.map(real)], ['prod', 'Produktivitet', '--s1', productivity]],
    med: [['bnp', 'Økonomien (BNP)', '--s3', D.bnpLopende], ['lonn', 'Lønn', '--s2', D.lonn], ['kpi', 'Prisene', '--s9', D.kpi]]
  };
  const change = (s, a) => 100 * (s[last] / s[a] - 1);

  function ticks(lo, hi, count) {
    const raw = (hi - lo) / count, mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].find(m => m * mag >= raw) * mag, out = [];
    for (let t = Math.floor(lo / step) * step; t < hi + step * .999; t += step) out.push(+t.toPrecision(12));
    return out;
  }
  function frame(host, box, lo, hi, format, label) {
    const { w, h, l, r, t, b } = box, marks = ticks(lo, hi, h > 300 ? 5 : 4), min = marks[0], max = marks.at(-1);
    const y = v => t + (h - t - b) * (1 - (v - min) / (max - min));
    const grid = marks.map(m => `<line class="${m === 0 ? 'zero' : 'grid'}" x1="${l}" x2="${w - r}" y1="${y(m)}" y2="${y(m)}"/><text x="${l - 9}" y="${y(m) + 4.5}" text-anchor="end">${format(m)}</text>`).join('');
    const svg = inner => {
      host.innerHTML = `<svg viewBox="0 0 ${w} ${h}" height="${h}" role="img" tabindex="0" aria-label="${esc(label)}">${grid}${inner}</svg><div class="h-tip" hidden></div>`;
      return host.firstChild;
    };
    return { y, svg };
  }
  /* Samme oppførsel for mus, finger og piltaster: finn året, vis verdiene. */
  function explore(host, svg, x, start, content, mark) {
    const tip = host.querySelector('.h-tip');
    let at = null;
    const show = i => {
      at = i = Math.max(start, Math.min(last, i));
      tip.innerHTML = content(i); tip.hidden = false;
      const left = x(i), width = tip.offsetWidth, full = host.clientWidth;
      tip.style.left = Math.max(0, Math.min(full - width, left < full / 2 ? left + 16 : left - width - 16)) + 'px';
      mark(i);
    };
    const hide = () => { tip.hidden = true; at = null; mark(null); };
    const move = e => { const p = e.clientX - svg.getBoundingClientRect().left; show(start + Math.round((p - x(start)) / ((x(last) - x(start)) / (last - start)))); };
    svg.onpointermove = svg.onpointerdown = move;
    svg.onpointerleave = e => { if (e.pointerType === 'mouse') hide(); };
    svg.onblur = hide;
    svg.onkeydown = e => {
      if (e.key === 'Escape') return hide();
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (step) { e.preventDefault(); show(at === null ? last : at + step); }
    };
  }
  const yearLabels = (x, start, w, y) => {
    const room = (x(last) - x(start)) / (last - start), every = room > 44 ? 1 : room > 22 ? 2 : room * 5 > 44 ? 5 : 10;
    return years.map((n, i) => i < start || (every < 5 ? (last - i) % every : n % 5 && i !== last) ? '' : `<text x="${x(i)}" y="${y}" text-anchor="middle"${i === last ? ' class="strong"' : ''}>${n}</text>`).join('');
  };

  function bars(post, start) {
    const host = $('h-bars'), M = MEASURES[S.measure], v = post.v.map((n, i) => n === null ? null : M.of(n, i));
    const w = host.clientWidth, h = w < 600 ? 270 : 360, box = { w, h, l: w < 600 ? 44 : 56, r: 4, t: post.brudd.length ? 34 : 14, b: 28 };
    const hi = Math.max(...v.slice(start)), slot = (w - box.l - box.r) / (last - start + 1);
    const x = i => box.l + slot * (i - start + .5), wide = Math.min(slot - 2, 46);
    const f = frame(host, box, 0, hi, m => { const n = m / M.axis; return nf(n, Number.isInteger(n) ? 0 : n * 10 % 1 ? 2 : 1); }, `${post.navn}: ${M.show(v[start])} i ${years[start]} og ${M.show(v[last])} i ${years[last]}. ${M.unit}. Bruk piltastene for å gå fra år til år.`);
    const cols = v.map((n, i) => i < start ? '' : `<rect class="bar" data-i="${i}" x="${x(i) - wide / 2}" width="${wide}" y="${f.y(n)}" height="${Math.max(0, f.y(0) - f.y(n))}"/>`).join('');
    let edge = -99;
    const flags = shown(post, start).map(([y], n) => { const i = years.indexOf(y), a = x(i) - slot / 2, m = edge = Math.max(a, edge + 23); return `<g class="brk"><line x1="${a}" x2="${a}" y1="20" y2="${f.y(0)}"/><rect x="${m - 10}" y="0" width="20" height="20"/><text x="${m}" y="14.5" text-anchor="middle">${n + 1}</text></g>`; }).join('');
    const svg = f.svg(cols + flags + yearLabels(x, start, w, h - 7) + `<rect width="${w}" height="${h}" fill="transparent"/>`);
    explore(host, svg, x, start, i => `<strong>${years[i]}</strong>${M.show(v[i])}`, i => svg.querySelectorAll('.bar').forEach(b => b.classList.toggle('on', +b.dataset.i === i)));
    $('h-u1').textContent = M.unit;
  }
  const shown = (post, start) => post.brudd.filter(([y]) => y > years[start]);

  function lines(post, start) {
    const host = $('h-lines'), nominal = S.price === 'med';
    const all = [['post', post.navn, '--ink', post.v.map((n, i) => n === null ? null : nominal ? n : real(n, i))], ...LINES[S.price]];
    const set = all.map(([id, name, color, s]) => ({ id, name, color, v: s.map((n, i) => i < start ? null : 100 * (n / s[start] - 1)) }));
    $('h-legend').innerHTML = set.map(l => `<button type="button" data-id="${l.id}" aria-pressed="${!S.off.has(l.id)}"><i style="background:var(${l.color})"></i><span>${esc(l.name)}</span> ${signed(l.v[last])}</button>`).join('');
    const on = set.filter(l => !S.off.has(l.id)), values = on.flatMap(l => l.v.slice(start));
    const w = host.clientWidth, small = w < 600, h = small ? 290 : 400, box = { w, h, l: small ? 58 : 70, r: small ? 8 : 172, t: 12, b: 28 };
    const x = i => box.l + (w - box.l - box.r) * (i - start) / (last - start);
    const f = frame(host, box, Math.min(0, ...values), Math.max(10, ...values), signed, `Vekst siden ${years[start]}: ` + on.map(l => `${l.name} ${signed(l.v[last])}`).join(', ') + '. Bruk piltastene for å gå fra år til år.');
    const drawn = [...on].reverse().map(l => `<path class="ln ${l.id}" style="stroke:var(${l.color})" d="M${l.v.map((n, i) => i < start ? '' : x(i).toFixed(1) + ' ' + f.y(n).toFixed(1)).filter(Boolean).join('L')}"/>`).join('');
    let names = '';
    if (!small) {
      const ends = on.map(l => ({ l, y: f.y(l.v[last]) })).sort((a, b) => a.y - b.y);
      for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 19);
      const over = Math.max(0, (ends.at(-1)?.y || 0) - (h - box.b));
      for (let i = ends.length - 1, max = h - box.b; over && i >= 0; i--, max -= 19) ends[i].y = Math.min(ends[i].y, max);
      names = ends.map(({ l, y }) => `<circle cx="${w - box.r + 13}" cy="${y}" r="5" style="fill:var(${l.color})"/><text x="${w - box.r + 24}" y="${y + 4.5}"${l.id === 'post' ? ' class="strong"' : ''}>${esc(l.name.length > 21 ? 'Posten' : l.name)}</text>`).join('');
    }
    const svg = f.svg(drawn + names + yearLabels(x, start, w, h - 7) + `<g class="hover"></g><rect width="${w - box.r + 6}" height="${h}" fill="transparent"/>`);
    const hover = svg.querySelector('.hover');
    explore(host, svg, x, start, i => `<strong>${years[i]}</strong>` + [...on].sort((a, b) => b.v[i] - a.v[i]).map(l => `<div><span>${esc(l.name)}</span><b>${signed(l.v[i])}</b></div>`).join(''),
      i => { hover.innerHTML = i === null ? '' : `<line class="cross" x1="${x(i)}" x2="${x(i)}" y1="${box.t}" y2="${h - box.b}"/>` + on.map(l => `<circle class="dot" cx="${x(i)}" cy="${f.y(l.v[i])}" r="5.5" style="fill:var(${l.color})"/>`).join(''); });
    $('h-u2').textContent = `Endring i prosent siden ${years[start]}. ` + (nominal ? 'Prisveksten er med i alle linjene.' : 'Prisveksten er trukket fra.');
  }

  function table(post, start) {
    const cols = ['lop', 'fast', 'bnp', 'hode'].map(k => MEASURES[k]);
    const digits = v => nf(v / 1e3, 2);
    $('h-table').innerHTML = `<table><thead><tr><th scope="col">År</th><th scope="col">Uten justering, mrd. kr</th><th scope="col">${years[last]}-kroner, mrd. kr</th><th scope="col">Andel av BNP</th><th scope="col">Per innbygger, ${years[last]}-kroner</th></tr></thead><tbody>` +
      years.map((y, i) => i < start ? '' : `<tr><th scope="row">${y}</th>${cols.map((c, n) => { const v = c.of(post.v[i], i); return `<td>${n < 2 ? digits(v) : n === 2 ? c.show(v) : nf(v)}</td>`; }).join('')}</tr>`).reverse().join('') + '</tbody></table>';
  }

  function answer(post, start) {
    const now = post.v[last], then = real(post.v[start], start), grew = Math.round(100 * (now / then - 1)), gdp = Math.round(change(D.bnpLopende.map(real), start));
    const verb = post.side === 'ut' ? 'brukte' : 'fikk inn', y = years[start], gap = grew - gdp;
    const share = i => nf(MEASURES.bnp.of(post.v[i], i), 1);
    const size = grew > 0 ? `<b>${nf(grew)} prosent mer</b> enn i ${y}` : grew < 0 ? `<b>${nf(-grew)} prosent mindre</b> enn i ${y}` : `<b>like mye</b> som i ${y}`;
    const economy = Math.abs(gap) <= 3 ? 'Økonomien vokste omtrent like mye.' : grew < 0 ? `Økonomien vokste med ${nf(gdp)} prosent.` : `Økonomien vokste ${gap > 0 ? 'mindre' : 'mer'}, med ${nf(gdp)} prosent.`;
    const [a, b] = [share(start), share(last)];
    return `Staten ${verb} ${reduce(now).join(' ')} i ${years[last]}. Det er ${size} når prisveksten er trukket fra. ${economy} ` + (a === b ? `Andelen av BNP er omtrent den samme, ${b} prosent.` : `Andelen av BNP gikk fra ${a} til ${b} prosent.`) + (post.flyttet > y ? ' <span>Penger er flyttet inn i eller ut av posten underveis, så tallene kan ikke sammenlignes direkte. Se merkene i diagrammet.</span>' : '');
  }

  function draw() {
    const post = P[S.post], start = Math.max(S.from, post.v.findIndex(n => n !== null));
    bars(post, start); lines(post, start);
    return [post, start];
  }
  function render() {
    const [post, start] = draw();
    $('h-name').textContent = post.navn;
    $('h-about').textContent = post.om;
    $('h-answer').innerHTML = answer(post, start);
    $('h-t2').textContent = 'Sammenlignet med økonomien';
    $('h-breaks').innerHTML = shown(post, start).map(([y, text], n) => `<li><i>${n + 1}</i><span><strong>${y}:</strong> ${esc(text)}</span></li>`).join('');
    $('h-link').innerHTML = { regnskap: `<a href="/regnskap.html">Se hele regnskapet for ${years[last]}</a>`, temaer: `<a href="/temaer.html">Søk i alle temaene for ${years[last]}</a>` }[post.lenke] || `<a href="/${post.lenke}.html">Se hva pengene ${post.side === 'ut' ? 'gikk til' : 'kom fra'} i ${years[last]}</a>`;
    table(post, start);
    $('h-post').value = S.post;
    $('h-list-from').textContent = 'fra ' + years[S.from];
    document.querySelectorAll('.h-list a').forEach(a => {
      const id = a.hash.slice(1), s = P[id].v, i = Math.max(S.from, s.findIndex(n => n !== null));
      if (id === S.post) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      a.querySelector('b').textContent = signed(100 * (s[last] / real(s[i], i) - 1)) + (P[id].flyttet > years[i] ? '*' : '');
    });
  }
  const press = (group, value) => group.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === value)));
  for (const [id, key] of [['h-measure', 'measure'], ['h-price', 'price']]) $(id).onclick = e => {
    const b = e.target.closest('button');
    if (b) { S[key] = b.dataset.v; press($(id), S[key]); draw(); }
  };
  $('h-legend').onclick = e => {
    const id = e.target.closest('button')?.dataset.id;
    if (!id) return;
    if (!S.off.delete(id)) S.off.add(id);
    draw();
    $('h-legend').querySelector(`[data-id="${id}"]`).focus();
  };
  $('h-from').onchange = e => { S.from = years.indexOf(+e.target.value); render(); };
  $('h-post').onchange = e => { location.hash = e.target.value; };
  const route = () => { const id = location.hash.slice(1); if (Object.hasOwn(P, id)) { S.post = id; render(); return true; } };
  addEventListener('hashchange', () => { if (route()) $('h-name').scrollIntoView({ block: 'nearest' }); });
  $('h-app').hidden = false;
  if (!route()) render();
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; draw(); } });
})();
