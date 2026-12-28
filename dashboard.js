// Backpack sourcing model. The top half works out costs from your inputs. The bottom half reads imports.csv.
const LANDS = ['China', 'Vietnam', 'India'];
const COLOR = { China: '#c8263c', Vietnam: '#0c8f6b', India: '#2a6fdb' };
const BASE = 0.176, LIST3 = 0.25, LABOR = { China: 0.125, Vietnam: 0.125, India: 0.10 };
const FEE = { rate: 0.003464, min: 34.58, max: 670.86, harbor: 0.00125 }, SETUP = 2500;
// china: null means "use the legal rate"; a number is a what-if total tariff in %
const START = { China: 10, Vietnam: 10, India: 10, ship: 1.03, qty: 5000, exempt: 'no', china: null, viet: 0, pick: 'India', metric: 'tie', view: 'rate', period: '2026' };
let p = { ...START }, all = [], world;
const $$ = (q) => document.querySelectorAll(q), $ = (q) => document.querySelector(q);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, ms = calm ? 0 : 450;

const num = d3.format(',.0f'), usd = d3.format('$,.2f'), pct = (v) => d3.format('.1f')(v) + '%';
const big = (v) => (v >= 1e6 ? d3.format(',.1f')(v / 1e6) + 'M' : v >= 1e3 ? num(v / 1e3) + 'K' : num(v));
const signed = (v) => (v < 0 ? '−' : '') + usd(Math.abs(v));

// ---------- The cost model ----------
const legal = (c) => BASE + LABOR[c] + (c === 'China' && p.exempt === 'no' ? LIST3 : 0);
const rateOf = (c) => (c === 'China' && p.china != null ? p.china / 100 : legal(c) + (c === 'Vietnam' ? p.viet / 100 : 0));
const customs = (order) => Math.min(Math.max(order * FEE.rate, FEE.min), FEE.max);
function cost(c, rate = rateOf(c), quote = p[c]) {
  const tariff = quote * rate, fees = customs(quote * p.qty) / p.qty + quote * FEE.harbor;
  return { quote, ship: p.ship, tariff, fees, landed: quote + p.ship + tariff + fees };
}
// The quote at which country c costs exactly as much as China. The customs fee has a floor and a cap, so check each case.
function tieQuote(c, target) {
  const budget = (target - p.ship) * p.qty, k = 1 + rateOf(c) + FEE.harbor, order = budget / (k + FEE.rate);
  const v = order * FEE.rate < FEE.min ? (budget - FEE.min) / k : order * FEE.rate > FEE.max ? (budget - FEE.max) / k : order;
  return v / p.qty;
}
function model(c) {
  const china = cost('China').landed, me = cost(c), saving = c === 'China' ? null : china - me.landed;
  return { ...me, name: c, saving, tie: c === 'China' ? null : tieQuote(c, china), rate: 100 * rateOf(c),
    payback: saving == null ? null : saving > 0.005 ? Math.ceil(SETUP / saving - 1e-9) : Infinity, order: me.landed * p.qty };
}
const METRIC = {
  tie: ['Highest quote that ties with China', usd, (m) => m.tie], landed: ['Full cost per backpack', usd, (m) => m.landed], tariff: ['US tariff', pct, (m) => m.rate],
  saving: ['Saving per backpack against China', signed, (m) => m.saving], payback: ['Backpacks to earn back the setup cost', num, (m) => m.payback], order: ['Cost of the whole order', (v) => '$' + num(v), (m) => m.order]
};
const word = (v, f) => (v == null ? '–' : v === Infinity ? 'Never' : f(v));

// ---------- Import data ----------
const VIEW = {
  rate: ['Tariff paid, % of goods value', pct, (t) => 100 * t.tariff_paid / t.goods_value], value: ['Spending on backpacks', (v) => '$' + big(v), (t) => t.goods_value],
  bags: ['Backpacks imported', big, (t) => t.backpacks], shipping: ['Shipping, % of goods value', pct, (t) => 100 * (t.value_with_shipping / t.goods_value - 1)]
};
const inPeriod = (m) => p.period === 'all' || (m.startsWith(p.period) && +m.slice(5) <= 10);
const PERIOD = { 2025: 'January to October 2025', 2026: 'January to October 2026', all: 'January 2025 to October 2026' };
function actual(c, months = inPeriod) {
  const t = {}; for (const k of ['goods_value', 'value_with_shipping', 'tariff_paid', 'backpacks']) t[k] = d3.sum(all.filter((r) => r.country === c && months(r.month)), (r) => r[k]);
  return { name: c, ...t, price: t.goods_value / t.backpacks };
}

// ---------- Controls ----------
const draws = {};
let quick = false; // no bar animation while dragging
function redraw() {
  $$('[data-param]').forEach((b) => b.setAttribute('aria-pressed', String(p[b.dataset.param]) === b.dataset.value));
  $$('.kpi').forEach((b) => b.setAttribute('aria-pressed', p.metric === b.dataset.metric));
  $('.reset').disabled = Object.keys(START).every((k) => p[k] === START[k]);
  $$('[data-num]').forEach((i) => { if (i !== document.activeElement) i.value = p[i.dataset.num]; });
  $('[data-range=china]').value = 100 * rateOf('China'); $('[data-range=viet]').value = p.viet;
  for (const k in draws) $$(`[data-draw="${k}"]`).forEach((el) => draws[k](el));
}
const set = (o, fast = false) => { p = { ...p, ...o }; quick = fast; redraw(); quick = false; };
$$('[data-param]').forEach((b) => b.addEventListener('click', () => {
  const k = b.dataset.param, v = typeof START[k] === 'number' ? +b.dataset.value : b.dataset.value;
  set(k === 'exempt' ? { exempt: v, china: null } : { [k]: v });
}));
$$('.kpi').forEach((b) => b.addEventListener('click', () => set({ metric: b.dataset.metric })));
$('.reset').addEventListener('click', () => { document.activeElement.blur(); set({ ...START }); });
$$('[data-num]').forEach((i) => {
  i.addEventListener('input', () => { const v = i.valueAsNumber; if (v >= 1 && v <= 500) set({ [i.dataset.num]: v }, true); });
  i.addEventListener('blur', () => { i.value = p[i.dataset.num]; });
});
$('[data-range=china]').addEventListener('input', (e) => set({ china: +e.target.value }, true));
$('[data-range=viet]').addEventListener('input', (e) => set({ viet: +e.target.value }, true));

// ---------- Text and numbers ----------
const list = (a) => (a.length < 2 ? a[0] : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));
draws.lead = (el) => {
  const m = LANDS.map(model).sort((a, b) => a.landed - b.landed);
  el.innerHTML = 'Delivered to the US, one backpack costs ' + list(m.map((d) => `<b>${usd(d.landed)}</b> from ${d.name}`)) + '.';
};
const live = new WeakMap();
function count(el, to, fmt) {
  const was = live.get(el); cancelAnimationFrame(was?.raf);
  if (to == null || to === Infinity) { live.delete(el); el.textContent = word(to, fmt); return; }
  const me = { now: was?.now ?? to, raf: 0 }, from = me.now, t0 = performance.now(); live.set(el, me);
  if (calm || quick || from === to || document.hidden) { me.now = to; el.textContent = fmt(to); return; }
  const step = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / 450)); me.now = k === 1 ? to : from + (to - from) * d3.easeCubicOut(k); el.textContent = fmt(me.now); if (k < 1) me.raf = requestAnimationFrame(step); };
  me.raf = requestAnimationFrame(step);
}
for (const k in METRIC) draws['m_' + k] = (el) => count(el, METRIC[k][2](model(p.pick)), METRIC[k][1]);
draws.metricName = (el) => { el.textContent = METRIC[p.metric][0]; };
draws.trendName = (el) => { el.textContent = VIEW[p.view][0]; };
draws.periodName = (el) => { el.textContent = PERIOD[p.period]; };
draws.chinaRate = (el) => { el.textContent = pct(100 * rateOf('China')); };
draws.vietRate = (el) => { el.textContent = '+' + p.viet + '%'; };
const evenRate = (c) => rateOf('China') + (cost(c).landed - cost('China').landed) / p.China;
draws.verdict = (el) => {
  const m = LANDS.map(model), low = d3.min(m, (d) => d.landed), win = m.filter((d) => d.landed - low < 0.005).map((d) => d.name);
  el.textContent = (win.length > 1 ? `${list(win)} tie for cheapest. ` : `${win[0]} is cheapest. `) + (() => {
    const t = Math.min(evenRate('Vietnam'), evenRate('India'));
    return t > 0 ? `China wins if its tariff is below ${pct(100 * t)}.` : 'China can’t win on tariffs alone at these quotes.';
  })();
};

// ---------- Charts ----------
function begin(el, h, label) {
  el.replaceChildren(); const w = Math.max(240, el.clientWidth);
  return [d3.select(el).append('svg').attr('width', w).attr('height', h).attr('role', 'img').attr('aria-label', label), w];
}
function tip(el) {
  const t = document.createElement('div'); t.className = 'tip'; t.hidden = true; el.append(t);
  return { hide() { t.hidden = true; }, show(s, x, y) { t.hidden = false; t.textContent = s; t.style.left = Math.max(0, Math.min(x + 14, el.clientWidth - t.offsetWidth)) + 'px'; t.style.top = (y > t.offsetHeight + 12 ? y - t.offsetHeight - 10 : y + 18) + 'px'; } };
}
function spread(items, gap) { // push labels apart so they never overlap
  items.sort((a, b) => a.y - b.y); for (let i = 1; i < items.length; i++) items[i].y = Math.max(items[i].y, items[i - 1].y + gap); return items;
}
const old = new Map(); const last = (k, v) => { const o = old.get(k) ?? 0; old.set(k, v); return quick ? v : o; };

draws.evenChart = (el) => {
  const small = el.clientWidth < 560, h = small ? 300 : 380, L = 48, R = small ? 92 : 126, B = 44;
  const [svg, w] = begin(el, h, 'Full cost per backpack as China’s tariff changes');
  const at = (r) => cost('China', r / 100).landed, now = 100 * rateOf('China'), flat = ['Vietnam', 'India'].map(model);
  const lo = Math.min(at(0), ...flat.map((d) => d.landed)), hi = Math.max(at(80), ...flat.map((d) => d.landed));
  const x = d3.scaleLinear([0, 80], [L, w - R]), y = d3.scaleLinear([lo, hi], [h - B, 18]).nice(5);
  const ax = svg.append('g');
  y.ticks(5).forEach((t) => { ax.append('line').attr('x1', L).attr('x2', w - R).attr('y1', y(t)).attr('y2', y(t)).attr('stroke', '#e4e7ed'); ax.append('text').attr('x', L - 8).attr('y', y(t) + 5).attr('text-anchor', 'end').text('$' + t); });
  x.ticks(small ? 4 : 8).forEach((t) => ax.append('text').attr('x', x(t)).attr('y', h - B + 22).attr('text-anchor', 'middle').text(t + '%'));
  ax.append('text').attr('x', (L + w - R) / 2).attr('y', h - 2).attr('text-anchor', 'middle').text('China’s total tariff');
  const best = 100 * Math.min(evenRate('Vietnam'), evenRate('India'));
  if (best > 0) svg.insert('rect', 'g').attr('x', L).attr('width', x(Math.min(best, 80)) - L).attr('y', 18).attr('height', h - B - 18).attr('fill', '#c8263c').attr('fill-opacity', 0.07);
  if (best > (small ? 34 : 14)) svg.append('text').attr('class', 'on').attr('x', L + 10).attr('y', 38).text('China wins');
  flat.forEach((d) => svg.append('line').attr('x1', L).attr('x2', w - R).attr('y1', y(d.landed)).attr('y2', y(d.landed)).attr('stroke', COLOR[d.name]).attr('stroke-width', p.pick === d.name ? 4 : 2.5));
  svg.append('line').attr('x1', x(0)).attr('y1', y(at(0))).attr('x2', x(80)).attr('y2', y(at(80))).attr('stroke', COLOR.China).attr('stroke-width', p.pick === 'China' ? 4 : 3).attr('stroke-linecap', 'round');
  flat.forEach((d) => { const t = 100 * evenRate(d.name); if (t >= 0 && t <= 80) svg.append('circle').attr('cx', x(t)).attr('cy', y(d.landed)).attr('r', 6).attr('fill', '#fff').attr('stroke', COLOR[d.name]).attr('stroke-width', 3); });
  spread([...flat.map((d) => ({ n: d.name, y: y(d.landed) + 5, s: `${d.name} ${usd(d.landed)}` })), { n: 'China', y: y(at(80)) + 5, s: 'China' }], 19)
    .forEach((d) => svg.append('text').attr('class', 'on').attr('x', w - R + 8).attr('y', d.y).style('fill', COLOR[d.n]).style('font-size', small ? '13px' : null).text(small ? d.n : d.s));
  const cx = x(Math.min(80, now)), cy = y(at(Math.min(80, now)));
  svg.append('line').attr('x1', cx).attr('x2', cx).attr('y1', cy).attr('y2', h - B).attr('stroke', COLOR.China).attr('stroke-dasharray', '3 5');
  const left = cx > w - R - 150;
  svg.append('text').attr('class', 'on').attr('x', cx + (left ? -20 : 0)).attr('y', cy - (left ? 8 : 22)).attr('text-anchor', left ? 'end' : 'middle').attr('paint-order', 'stroke').attr('stroke', '#fff').attr('stroke-width', 5).text(`China ${usd(at(now))} at ${pct(now)}`);
  svg.append('circle').attr('class', 'handle').attr('cx', cx).attr('cy', cy).attr('r', 13).attr('fill', COLOR.China).attr('stroke', '#fff').attr('stroke-width', 4).style('filter', 'drop-shadow(0 3px 6px rgba(29,32,39,.35))');
  // the whole chart listens, because the dot itself is redrawn on every move
  el.onpointerdown = (e) => { const [a, b] = d3.pointer(e, el); if (e.button || Math.hypot(a - cx, b - cy) > 40) return; el.setPointerCapture(e.pointerId); el.onpointermove = drag; };
  el.onpointerup = el.onpointercancel = () => { el.onpointermove = null; };
  const drag = (e) => { const r = Math.max(0, Math.min(80, x.invert(d3.pointer(e, el)[0]))); set({ china: Math.round(r * 10) / 10 }, true); };
};

draws.metricBars = (el) => {
  const [title, fmt, get] = METRIC[p.metric], H = 62, data = LANDS.map((c) => ({ name: c, v: get(model(c)) })).filter((d) => d.name !== 'China' || d.v != null || p.metric === 'tie');
  data.forEach((d) => { if (p.metric === 'tie' && d.name === 'China') { d.v = p.China; d.note = 'China’s quote'; } });
  const [svg, w] = begin(el, data.length * H + 4, `${title} by country`), top = d3.max(data, (d) => (Number.isFinite(d.v) ? Math.max(0, d.v) : 0)) || 1, x = d3.scaleLinear([0, top], [0, w - 84 - 92]);
  const g = svg.selectAll('g').data(data).join('g').attr('transform', (d, i) => `translate(0,${i * H})`).attr('class', 'hit').on('click', (e, d) => set({ pick: d.name }));
  g.append('rect').attr('width', w).attr('height', H - 6).attr('rx', 10).attr('fill', (d) => (p.pick === d.name ? '#fff1e5' : 'transparent'));
  g.append('text').attr('class', 'on').attr('x', 10).attr('y', H / 2 + 2).text((d) => d.name);
  const len = (d) => (Number.isFinite(d.v) && d.v > 0 ? Math.max(3, x(d.v)) : 0);
  g.append('rect').attr('x', 84).attr('y', 12).attr('height', H - 30).attr('rx', 8).attr('fill', (d) => COLOR[d.name]).attr('fill-opacity', (d) => (d.note ? 0.4 : 1)).attr('width', (d) => last('bar' + d.name, len(d))).transition().duration(quick ? 0 : ms).attr('width', len);
  g.append('text').attr('class', 'on').attr('x', (d) => 84 + len(d) + 9).attr('y', (d) => H / 2 + (d.note ? -6 : 2)).text((d) => word(d.v, fmt));
  g.filter((d) => d.note).append('text').attr('x', (d) => 84 + len(d) + 9).attr('y', H / 2 + 12).style('font-size', '13px').text((d) => d.note);
};

draws.partsBars = (el) => {
  const H = 62, data = LANDS.map(model), KEYS = [['quote', '#c9cdd6', 'Quote'], ['ship', '#7d8494', 'Shipping'], ['tariff', '#ff7a1a', 'Tariff'], ['fees', '#1d2027', 'Customs fees']];
  const [svg, w] = begin(el, data.length * H + 4, 'Cost per backpack split into quote, shipping, tariff and fees'), x = d3.scaleLinear([0, d3.max(data, (d) => d.landed)], [0, w - 84 - 74]), t = tip(el);
  data.forEach((d, i) => {
    const g = svg.append('g').attr('transform', `translate(0,${i * H})`).attr('class', 'hit').on('click', () => set({ pick: d.name }))
      .on('pointermove', (e) => { const [a, b] = d3.pointer(e, el); t.show(d.name + '\n' + KEYS.map(([k, , n]) => `${n}: ${usd(d[k])}`).join('\n'), a, b); }).on('pointerleave', t.hide);
    g.append('rect').attr('width', w).attr('height', H - 6).attr('rx', 10).attr('fill', p.pick === d.name ? '#fff1e5' : 'transparent');
    g.append('text').attr('class', 'on').attr('x', 10).attr('y', H / 2 + 2).text(d.name);
    let at = 84;
    KEYS.forEach(([k, c]) => {
      const len = x(d[k]), from = last('px' + d.name + k, at), was = last('pw' + d.name + k, len);
      g.append('rect').attr('y', 12).attr('height', H - 30).attr('fill', c).attr('x', from || at).attr('width', was).transition().duration(quick ? 0 : ms).attr('x', at).attr('width', Math.max(0, len - 1.5));
      if (len > 46 && k !== 'ship') g.append('text').attr('class', 'on').attr('x', at + len / 2).attr('y', H / 2 + 2).attr('text-anchor', 'middle').attr('pointer-events', 'none').style('fill', '#1d1005').text(usd(d[k]));
      at += len;
    });
    g.append('text').attr('class', 'on').attr('x', at + 9).attr('y', H / 2 + 2).text(usd(d.landed));
  });
};

draws.mapChart = (el) => {
  const [title, fmt, get] = VIEW[p.view], W = el.clientWidth, small = W < 600, h = Math.round(Math.max(250, Math.min(470, W * 0.42)));
  const [svg, w] = begin(el, h, `Map: ${title}, ${PERIOD[p.period]}`);
  const proj = d3.geoNaturalEarth1().rotate([-172, 0]).fitExtent([[small ? 10 : 40, 26], [w - (small ? 10 : 40), h - 26]], { type: 'MultiPoint', coordinates: [[70, 8], [-74, 50], [105, 52], [-100, 2]] }), path = d3.geoPath(proj);
  svg.selectAll('path').data(world.features.filter((f) => f.properties.name !== 'Antarctica')).join('path').attr('d', path).attr('stroke', '#d3d9e4').attr('stroke-width', 0.7)
    .attr('fill', (f) => COLOR[f.properties.name] ?? (f.properties.name === 'United States of America' ? '#1d2027' : '#f8f9fb')).attr('fill-opacity', (f) => (COLOR[f.properties.name] ? (p.pick === f.properties.name ? 0.95 : 0.4) : 1));
  const spot = { China: [113, 30], Vietnam: [107, 14], India: [79, 21] }, us = proj([-112, 38]), data = LANDS.map((c) => ({ name: c, v: get(actual(c)) })), top = d3.max(data, (d) => d.v), t = tip(el), lift = { China: 0.42, Vietnam: 0.12, India: -0.2 };
  data.forEach((d) => {
    const a = proj(spot[d.name]), mx = (a[0] + us[0]) / 2, my = (a[1] + us[1]) / 2 - lift[d.name] * h * 0.75, on = p.pick === d.name;
    svg.append('path').attr('d', `M${a}Q${mx},${my} ${us}`).attr('fill', 'none').attr('stroke', COLOR[d.name]).attr('stroke-linecap', 'round').attr('stroke-width', 2 + (small ? 9 : 16) * d.v / top).attr('stroke-opacity', on ? 0.9 : 0.45)
      .attr('class', 'hit').on('click', () => set({ pick: d.name })).on('pointermove', (e) => { const [q, r] = d3.pointer(e, el), s = actual(d.name); t.show(`${d.name}\n$${big(s.goods_value)} spent\n${big(s.backpacks)} backpacks\n${pct(VIEW.rate[2](s))} tariff paid`, q, r); }).on('pointerleave', t.hide);
    const lab = svg.append('g').attr('class', 'hit').on('click', () => set({ pick: d.name })), s = `${d.name} ${fmt(d.v)}`, tw = s.length * 7.6 + 22;
    const lx = Math.max(4, a[0] - (d.name === 'India' ? tw * 0.6 : tw * 0.75)), ly = d.name === 'China' ? a[1] - 30 : d.name === 'India' ? a[1] - 4 : a[1] + 22;
    lab.append('rect').attr('x', lx).attr('y', ly - 14).attr('width', tw).attr('height', 28).attr('rx', 14).attr('fill', on ? COLOR[d.name] : '#fff').attr('stroke', COLOR[d.name]).attr('stroke-width', 1.5);
    lab.append('text').attr('class', 'on').attr('x', lx + tw / 2).attr('y', ly + 5).attr('text-anchor', 'middle').style('fill', on ? '#fff' : '#1d2027').text(s);
  });
  svg.append('circle').attr('cx', us[0]).attr('cy', us[1]).attr('r', 9).attr('fill', '#ff7a1a').attr('stroke', '#fff').attr('stroke-width', 3);
};

draws.trendChart = (el) => {
  const [title, fmt, get] = VIEW[p.view], small = el.clientWidth < 560, h = small ? 280 : 330, L = 54, R = small ? 18 : 84, B = 30, months = [...new Set(all.map((r) => r.month))];
  const [svg, w] = begin(el, h, title + ' by month'), day = d3.utcParse('%Y-%m'), nice = d3.utcFormat('%b %Y');
  const lines = LANDS.map((c) => ({ name: c, pts: months.map((m) => get(actual(c, (q) => q === m))) }));
  const x = d3.scalePoint(months, [L, w - R]), y = d3.scaleLinear([0, d3.max(lines, (l) => d3.max(l.pts))], [h - B, 14]).nice(5);
  const out = months.filter((m) => !inPeriod(m)), step = x.step();
  y.ticks(5).forEach((t) => { svg.append('line').attr('x1', L).attr('x2', w - R).attr('y1', y(t)).attr('y2', y(t)).attr('stroke', '#e4e7ed'); svg.append('text').attr('x', L - 8).attr('y', y(t) + 5).attr('text-anchor', 'end').text(p.view === 'rate' || p.view === 'shipping' ? t + '%' : (p.view === 'value' ? '$' : '') + (t ? t / 1e6 + 'M' : 0)); });
  months.forEach((m, i) => { if (i % (small ? 6 : 3) === 0) svg.append('text').attr('x', x(m)).attr('y', h - 6).attr('text-anchor', 'middle').text(d3.utcFormat(small ? '%b %y' : '%b %Y')(day(m))); });
  lines.sort((a, b) => (a.name === p.pick) - (b.name === p.pick)).forEach((l) => svg.append('path').attr('d', d3.line((v, i) => x(months[i]), y)(l.pts)).attr('fill', 'none').attr('stroke', COLOR[l.name]).attr('stroke-width', l.name === p.pick ? 4 : 2.5).attr('stroke-linejoin', 'round').attr('stroke-opacity', l.name === p.pick ? 1 : 0.65));
  out.forEach((m) => svg.append('rect').attr('x', Math.max(L, x(m) - step / 2)).attr('width', Math.min(step, x(m) + step / 2 - L)).attr('y', 10).attr('height', h - B - 8).attr('fill', '#fff').attr('fill-opacity', 0.62));
  if (!small) spread(lines.map((l) => ({ n: l.name, y: y(l.pts.at(-1)) + 5 })), 18).forEach((d) => svg.append('text').attr('class', 'on').attr('x', w - R + 10).attr('y', Math.min(d.y, h - B + 5)).style('fill', COLOR[d.n]).text(d.n));
  const t = tip(el), rule = svg.append('line').attr('y1', 10).attr('y2', h - B).attr('stroke', '#1d2027').attr('stroke-dasharray', '3 4').attr('visibility', 'hidden');
  svg.append('rect').attr('x', L - 10).attr('width', w - L - R + 20).attr('height', h - B).attr('fill', 'transparent').on('pointermove', (e) => {
    const [a, b] = d3.pointer(e, el), i = Math.max(0, Math.min(months.length - 1, Math.round((a - L) / step)));
    rule.attr('x1', x(months[i])).attr('x2', x(months[i])).attr('visibility', 'visible'); t.show(nice(day(months[i])) + '\n' + LANDS.map((c) => `${c}: ${fmt(lines.find((l) => l.name === c).pts[i])}`).join('\n'), a, b);
  }).on('pointerleave', () => { t.hide(); rule.attr('visibility', 'hidden'); });
};

draws.rows = (body) => {
  d3.select(body).selectAll('tr').data(LANDS).join('tr').attr('class', (c) => (c === p.pick ? 'on' : null)).on('click', (e, c) => set({ pick: c })).each(function (c) {
    const m = model(c), a = actual(c);
    this.replaceChildren(...[c, pct(m.rate), usd(m.landed), word(m.tie, usd), pct(VIEW.rate[2](a)), '$' + big(a.goods_value), big(a.backpacks), usd(a.price), pct(VIEW.shipping[2](a))].map((v, i) => {
      const td = document.createElement('td'); if (!i) { const s = document.createElement('i'); s.className = 'dot ' + c; td.append(s, ' '); s.style.display = 'inline-block'; } td.append(v); return td;
    }));
  });
};

// ---------- Size check ----------
const LIMIT = { h: [35, 75, 'height'], w: [19, 34, 'width'], d: [5, 26, 'depth'] };
function size() {
  const bad = [], v = Object.keys(LIMIT).map((k) => $(`[data-size=${k}]`).valueAsNumber);
  Object.values(LIMIT).forEach(([a, b, n], i) => { if (!(v[i] >= a && v[i] <= b)) bad.push(n); });
  const time = $('#in-time').checked, empty = v.some(Number.isNaN);
  $('#size-answer').textContent = empty ? 'Fill in all three sizes.' : bad.length ? `Doesn’t qualify. The ${list(bad)} ${bad.length > 1 ? 'are' : 'is'} outside the range.` : time ? 'Qualifies. China’s tariff is 30.1% instead of 55.1%.' : 'The size fits, but it has to arrive by January 9, 2027.';
  return !empty && !bad.length && time;
}
$$('[data-size], #in-time').forEach((i) => i.addEventListener('input', size)); size();
$('#size-apply').addEventListener('click', () => { set({ exempt: size() ? 'yes' : 'no', china: null }); $('#break-even').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }); });

// ---------- Videos play only while on screen ----------
if (!calm) {
  const watch = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? e.target.play().catch(() => {}) : e.target.pause())), { threshold: 0.45 });
  $$('video').forEach((v) => watch.observe(v));
}

Promise.all([d3.csv('imports.csv', (r) => ({ month: r.month, country: r.country, goods_value: +r.goods_value, value_with_shipping: +r.value_with_shipping, tariff_paid: +r.tariff_paid, backpacks: +r.backpacks })), d3.json('world.json'), document.fonts.ready])
  .then(([rows, w]) => {
    all = rows; world = topojson.feature(w, w.objects.countries); redraw();
    let t, wide = innerWidth; addEventListener('resize', () => { if (innerWidth === wide) return; wide = innerWidth; clearTimeout(t); t = setTimeout(redraw, 120); });
  })
  .catch((e) => { console.error(e); $$('.chart').forEach((el) => { el.textContent = 'The data could not load. Open this page through a web server (see README).'; }); });
