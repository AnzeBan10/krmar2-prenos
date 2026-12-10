// Statistika in grafi napredka (SVG, temna podlaga, ena barva za količine, tap pokaže vrednost)
import { state, today, addDays } from './store.js';
import { byId, EXERCISES } from './exercises.js';
import { EX_REGIONS, REGIONS } from './muscles.js';
import { epley1RM } from './weights.js';

const ACC = '#c6ff3d';
const GRID = 'rgba(255,255,255,.08)', AX = '#8a93a3';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fmt = (n, d = 0) => Number(n).toLocaleString('sl-SI', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const kfmt = (n) => (n >= 10000 ? fmt(n / 1000, 1) + ' t' : fmt(n) + ' kg');
const dShort = (d) => { const x = new Date(d + 'T12:00'); return `${x.getDate()}. ${x.getMonth() + 1}.`; };
const mondayOf = (d) => { const x = new Date(d + 'T12:00'); const k = (x.getDay() + 6) % 7; return addDays(d, -k); };

export const PERIODS = { '4w': { name: '4 tedni', weeks: 4 }, '3m': { name: '3 meseci', weeks: 13 }, '1y': { name: 'Leto', weeks: 52 } };

// ---------- podatki ----------
function allSets() {
  const out = [];
  for (const [id, L] of Object.entries(state.loadLog || {})) for (const s of L) out.push({ id, ...s });
  return out;
}
const setVolume = (s) => (s.kg && s.reps ? s.kg * s.reps : 0);

export function weekly(weeks) {
  const start = addDays(mondayOf(today()), -7 * (weeks - 1));
  const W = [...Array(weeks)].map((_, i) => ({ start: addDays(start, 7 * i), vol: 0, reps: 0, sets: 0, workouts: 0, min: 0 }));
  const idx = (d) => { const k = Math.floor((new Date(d + 'T12:00') - new Date(start + 'T12:00')) / (7 * 864e5)); return k >= 0 && k < weeks ? k : -1; };
  for (const s of allSets()) { const k = idx(s.date); if (k < 0) continue; W[k].vol += setVolume(s); W[k].reps += s.reps || 0; W[k].sets++; }
  for (const h of state.history) { const k = idx(h.date); if (k < 0) continue; W[k].workouts++; W[k].min += Math.round((h.durationSec || 0) / 60); }
  return W;
}

export function compareWeeks() {
  const W = weekly(2), [a, b] = W; // a = prejšnji, b = ta teden
  const row = (label, cur, prev, unit, f = fmt) => {
    const pct = prev ? Math.round(((cur - prev) / prev) * 100) : cur ? 100 : 0;
    const dir = cur > prev ? 'up' : cur < prev ? 'down' : 'eq';
    return `<div class="cmp-row"><span>${label}</span><b>${f(cur)}${unit}</b><em class="${dir}">${dir === 'up' ? '▲' : dir === 'down' ? '▼' : '•'} ${dir === 'eq' ? 'enako' : Math.abs(pct) + ' %'}</em><small class="muted">prej ${f(prev)}${unit}</small></div>`;
  };
  return row('Treningi', b.workouts, a.workouts, '') + row('Volumen', b.vol, a.vol, ' kg') + row('Serije', b.sets, a.sets, '') + row('Minute', b.min, a.min, ' min');
}

// glavna vrednost vaje na trening: ocena 1RM (uteži), največ ponovitev ali sekund
export function exerciseSeries(exId) {
  const ex = byId[exId]; if (!ex) return null;
  const byDate = {};
  for (const s of (state.loadLog || {})[exId] || []) (byDate[s.date] = byDate[s.date] || []).push(s);
  const mode = ex.type === 'time' ? 'sec' : Object.values(byDate).flat().some((s) => s.kg > 0) ? '1rm' : 'reps';
  const pts = Object.entries(byDate).sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, ss]) => {
    const v = mode === 'sec' ? Math.max(...ss.map((s) => s.sec || 0)) : mode === '1rm' ? Math.max(...ss.map((s) => (s.kg ? epley1RM(s.kg, s.reps || 0) : 0))) : Math.max(...ss.map((s) => s.reps || 0));
    const best = mode === '1rm' ? ss.reduce((b, s) => (s.kg * 1e3 + (s.reps || 0) > b.kg * 1e3 + (b.reps || 0) ? s : b), ss[0]) : null;
    return { date, v: Math.round(v * 10) / 10, sets: ss.length, best };
  }).filter((p) => p.v > 0);
  let mx = -Infinity; for (const p of pts) { p.pr = p.v > mx; if (p.pr) mx = p.v; }
  return { ex, mode, pts, unit: mode === 'sec' ? 's' : mode === '1rm' ? 'kg' : 'pon.', label: mode === 'sec' ? 'Najdaljše zadrževanje' : mode === '1rm' ? 'Ocena največjega dviga (1RM)' : 'Največ ponovitev v seriji' };
}
export const loggedExercises = () => Object.keys(state.loadLog || {}).filter((id) => byId[id] && exerciseSeries(id)?.pts.length).sort((a, b) => (state.loadLog[b].length - state.loadLog[a].length));

export function muscleSets(weeks) {
  const from = addDays(today(), -7 * weeks + 1), c = {};
  for (const s of allSets()) {
    if (s.date < from) continue;
    const r = EX_REGIONS[s.id]; if (!r) continue;
    for (const m of r.p) c[m] = (c[m] || 0) + 1;
    for (const m of r.s) c[m] = (c[m] || 0) + 0.5;
  }
  return Object.entries(c).map(([k, v]) => ({ k, name: REGIONS[k]?.[0] || k, v })).sort((a, b) => b.v - a.v);
}

export function recentPRs(n = 8) {
  const ev = [];
  for (const id of Object.keys(state.loadLog || {})) { const S = exerciseSeries(id); if (!S) continue; S.pts.forEach((p, i) => { if (p.pr && i > 0) ev.push({ id, name: S.ex.name, date: p.date, v: p.v, unit: S.unit, prev: S.pts.slice(0, i).reduce((m, q) => Math.max(m, q.v), 0) }); }); }
  return ev.sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, n);
}

// ---------- grafi ----------
// navpični stolpci; data = [{label, v, tip}]
export function barChart(data, { h = 150, unit = '', fmtV = fmt, id = 'bc' } = {}) {
  const W = 320, top = 14, bot = 22, left = 30, n = data.length, max = Math.max(1, ...data.map((d) => d.v));
  const nice = niceMax(max), ch = h - top - bot, bw = (W - left - 4) / n, gap = Math.min(6, bw * 0.3);
  const grid = [0, 0.5, 1].map((f) => { const y = top + ch - f * ch; return `<line x1="${left}" x2="${W}" y1="${y}" y2="${y}" stroke="${GRID}"/><text x="${left - 4}" y="${y + 3}" fill="${AX}" font-size="9" text-anchor="end">${short(nice * f)}</text>`; }).join('');
  const every = Math.ceil(n / 7);
  const bars = data.map((d, i) => {
    const x = left + i * bw + gap / 2, w = bw - gap, bh = (d.v / nice) * ch, y = top + ch - bh, r = Math.min(4, w / 2, bh);
    const path = bh > 0 ? `M${x},${top + ch} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${top + ch} Z` : '';
    return `<g class="hit" data-tip="${esc(d.tip || `${d.label}: ${fmtV(d.v)}${unit}`)}"><rect x="${left + i * bw}" y="${top}" width="${bw}" height="${ch}" fill="transparent"/>${path ? `<path d="${path}" fill="${d.hl ? ACC : 'rgba(198,255,61,.55)'}"/>` : `<line x1="${x}" x2="${x + w}" y1="${top + ch}" y2="${top + ch}" stroke="rgba(198,255,61,.35)" stroke-width="2"/>`}</g>${i % every === 0 || i === n - 1 ? `<text x="${x + w / 2}" y="${h - 6}" fill="${AX}" font-size="9" text-anchor="middle">${esc(d.label)}</text>` : ''}`;
  }).join('');
  return `<div class="chart" id="${id}"><svg viewBox="0 0 ${W} ${h}" role="img">${grid}${bars}</svg><div class="tip" hidden></div></div>`;
}

// črta s točkami; pts = [{x:label, v, tip, pr}]
export function lineChart(pts, { h = 170, unit = '', id = 'lc', avg = null } = {}) {
  const W = 320, top = 16, bot = 22, left = 34, right = 8;
  if (!pts.length) return '';
  const vs = pts.map((p) => p.v).concat(avg ? avg.filter((x) => x != null) : []);
  let mn = Math.min(...vs), mx = Math.max(...vs); if (mx - mn < 1e-6) { mn -= 1; mx += 1; }
  const pad = (mx - mn) * 0.15; mn -= pad; mx += pad;
  const ch = h - top - bot, cw = W - left - right;
  const X = (i) => left + (pts.length === 1 ? cw / 2 : (i / (pts.length - 1)) * cw), Y = (v) => top + ch - ((v - mn) / (mx - mn)) * ch;
  const grid = [0, 0.5, 1].map((f) => { const v = mn + (mx - mn) * f, y = Y(v); return `<line x1="${left}" x2="${W - right}" y1="${y}" y2="${y}" stroke="${GRID}"/><text x="${left - 4}" y="${y + 3}" fill="${AX}" font-size="9" text-anchor="end">${short(v)}</text>`; }).join('');
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(p.v).toFixed(1)}`).join('');
  const avgLine = avg ? avg.map((v, i) => (v == null ? '' : `${avg.slice(0, i).some((q) => q != null) ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`)).join('') : '';
  const every = Math.ceil(pts.length / 5);
  const labels = pts.map((p, i) => (i % every === 0 || i === pts.length - 1 ? `<text x="${X(i)}" y="${h - 6}" fill="${AX}" font-size="9" text-anchor="middle">${esc(p.x)}</text>` : '')).join('');
  const dots = pts.map((p, i) => `<g class="hit" data-tip="${esc(p.tip || `${p.x}: ${fmt(p.v, 1)} ${unit}`)}" data-x="${X(i)}"><rect x="${X(i) - cw / pts.length / 2}" y="${top}" width="${Math.max(12, cw / pts.length)}" height="${ch}" fill="transparent"/><circle cx="${X(i)}" cy="${Y(p.v)}" r="${p.pr ? 5 : 3.5}" fill="${p.pr ? ACC : '#11151b'}" stroke="${ACC}" stroke-width="2"/></g>`).join('');
  const last = pts[pts.length - 1];
  return `<div class="chart" id="${id}"><svg viewBox="0 0 ${W} ${h}" role="img">${grid}${avgLine ? `<path d="${avgLine}" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="2" stroke-dasharray="4 4"/>` : ''}<path d="${line}" fill="none" stroke="${ACC}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${dots}<line class="xh" x1="0" x2="0" y1="${top}" y2="${top + ch}" stroke="rgba(255,255,255,.35)" style="display:none"/><text x="${Math.min(X(pts.length - 1), W - right - 2)}" y="${Y(last.v) - 9}" fill="#e8ecf1" font-size="10" font-weight="700" text-anchor="end">${fmt(last.v, 1)} ${unit}</text></svg><div class="tip" hidden></div></div>`;
}

// vodoravni stolpci (mišice)
export function hBars(rows, { unit = '', target = null } = {}) {
  const max = Math.max(1, target || 0, ...rows.map((r) => r.v));
  return `<div class="hbars">${rows.map((r) => `<div class="hb" data-tip="${esc(`${r.name}: ${fmt(r.v, 1)} ${unit}`)}"><span>${esc(r.name)}</span><div class="hb-t"><i style="width:${(r.v / max) * 100}%"></i>${target ? `<u style="left:${(target / max) * 100}%"></u>` : ''}</div><b>${fmt(r.v, 1)}</b></div>`).join('')}</div>`;
}

// toplotni koledar (zadnjih N tednov, vrstice = dnevi v tednu)
export function heatmap(weeks = 17) {
  const start = addDays(mondayOf(today()), -7 * (weeks - 1));
  const mins = {};
  for (const h of state.history) mins[h.date] = (mins[h.date] || 0) + Math.round((h.durationSec || 0) / 60);
  const lvl = (m) => (!m ? 0 : m < 15 ? 1 : m < 30 ? 2 : m < 50 ? 3 : 4);
  const C = ['#1b2027', '#3b4a1c', '#5f7d1f', '#92c02a', ACC];
  const cs = 15, g = 3, left = 18, W = left + weeks * (cs + g), H = 7 * (cs + g) + 16;
  let cells = '';
  for (let w = 0; w < weeks; w++) for (let d = 0; d < 7; d++) {
    const date = addDays(start, w * 7 + d); if (date > today()) continue;
    const m = mins[date] || 0;
    cells += `<rect class="hit" data-tip="${esc(`${dShort(date)} · ${m ? m + ' min' : 'brez treninga'}`)}" x="${left + w * (cs + g)}" y="${d * (cs + g)}" width="${cs}" height="${cs}" rx="3" fill="${C[lvl(m)]}"/>`;
  }
  const dl = ['P', '', 'S', '', 'P', '', 'N'].map((t, d) => `<text x="0" y="${d * (cs + g) + 11}" fill="${AX}" font-size="9">${t}</text>`).join('');
  const ml = [...Array(weeks)].map((_, w) => { const d = addDays(start, w * 7); return new Date(d + 'T12:00').getDate() <= 7 ? `<text x="${left + w * (cs + g)}" y="${H - 3}" fill="${AX}" font-size="9">${new Date(d + 'T12:00').toLocaleDateString('sl-SI', { month: 'short' })}</text>` : ''; }).join('');
  const legend = `<div class="hm-leg"><small class="muted">manj</small>${C.map((c) => `<i style="background:${c}"></i>`).join('')}<small class="muted">več minut</small></div>`;
  return `<div class="chart" id="hm"><svg viewBox="0 0 ${W} ${H}" role="img">${dl}${cells}${ml}</svg><div class="tip" hidden></div></div>${legend}`;
}

function niceMax(v) { const p = 10 ** Math.floor(Math.log10(v)); const f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }
function short(v) { return v >= 10000 ? fmt(v / 1000, 0) + 'k' : v >= 1000 ? fmt(v / 1000, 1) + 'k' : fmt(v, v < 10 ? 1 : 0); }

// tap / premik nad grafom pokaže vrednost
export function bindCharts(root) {
  root.querySelectorAll('.chart, .hbars').forEach((ch) => {
    const tip = ch.querySelector('.tip') || (() => { const t = document.createElement('div'); t.className = 'tip'; t.hidden = true; ch.style.position = 'relative'; ch.appendChild(t); return t; })();
    const xh = ch.querySelector('.xh');
    const show = (e) => {
      const g = e.target.closest('[data-tip]'); if (!g || !ch.contains(g)) return;
      tip.textContent = g.dataset.tip; tip.hidden = false;
      const r = ch.getBoundingClientRect(), pr = g.getBoundingClientRect();
      tip.style.left = Math.max(4, Math.min(r.width - tip.offsetWidth - 4, pr.left - r.left + pr.width / 2 - tip.offsetWidth / 2)) + 'px';
      tip.style.top = Math.max(0, pr.top - r.top - 34) + 'px';
      ch.querySelectorAll('.sel').forEach((x) => x.classList.remove('sel')); g.classList.add('sel');
      if (xh && g.dataset.x) { xh.setAttribute("x1", g.dataset.x); xh.setAttribute("x2", g.dataset.x); xh.style.display = ""; }
    };
    ch.addEventListener('pointerdown', show); ch.addEventListener('pointermove', show);
    ch.addEventListener("pointerleave", () => { tip.hidden = true; if (xh) xh.style.display = "none"; });
  });
}

// ---------- celotna stran ----------
export function statsHtml(period = '4w', exSel = null) {
  const P = PERIODS[period] || PERIODS['4w'];
  const W = weekly(P.weeks);
  const totVol = W.reduce((t, w) => t + w.vol, 0), totW = W.reduce((t, w) => t + w.workouts, 0), totSets = W.reduce((t, w) => t + w.sets, 0);
  const wl = (w) => dShort(w.start);
  const volChart = barChart(W.map((w, i) => ({ label: wl(w), v: w.vol, hl: i === W.length - 1, tip: `Teden od ${wl(w)}: ${kfmt(w.vol)} · ${w.workouts} ${w.workouts === 1 ? 'trening' : 'treningov'} · ${w.sets} serij` })), { id: 'ch-vol', unit: ' kg', fmtV: (v) => fmt(v) });
  const cntChart = barChart(W.map((w, i) => ({ label: wl(w), v: w.workouts, hl: i === W.length - 1, tip: `Teden od ${wl(w)}: ${w.workouts} ${w.workouts === 1 ? 'trening' : 'treningov'}, ${w.min} min` })), { id: 'ch-cnt', h: 120 });
  const exs = loggedExercises();
  const sel = exSel && exs.includes(exSel) ? exSel : exs[0];
  let exBlock = '<p class="muted small">Ko vpišeš serije pri vajah, se tu pokaže graf moči za vsako vajo.</p>';
  if (sel) {
    const S = exerciseSeries(sel);
    const first = S.pts[0].v, last = S.pts[S.pts.length - 1].v, best = Math.max(...S.pts.map((p) => p.v));
    const pct = first ? Math.round(((last - first) / first) * 100) : 0;
    exBlock = `<select id="st-ex">${exs.map((id) => `<option value="${id}" ${id === sel ? 'selected' : ''}>${esc(byId[id].name)}</option>`).join('')}</select>
      <p class="muted small" style="margin:6px 0 0">${S.label} na trening · polne pike = nov osebni rekord</p>
      ${lineChart(S.pts.map((p) => ({ x: dShort(p.date), v: p.v, pr: p.pr, tip: `${dShort(p.date)}: ${fmt(p.v, 1)} ${S.unit}${p.best ? ` (${fmt(p.best.kg, 1)} kg × ${p.best.reps})` : ''}${p.pr ? ' · rekord' : ''}` })), { id: 'ch-ex', unit: S.unit })}
      <div class="mini-tiles"><div><b>${fmt(first, 1)}</b><small>prvič</small></div><div><b>${fmt(last, 1)}</b><small>zadnjič</small></div><div><b>${fmt(best, 1)}</b><small>rekord</small></div><div><b class="${pct >= 0 ? 'up' : 'down'}">${pct >= 0 ? '▲' : '▼'} ${Math.abs(pct)} %</b><small>napredek</small></div></div>`;
  }
  const ms = muscleSets(Math.min(P.weeks, 4));
  const per = Math.min(P.weeks, 4);
  const muscles = ms.length ? hBars(ms.map((r) => ({ ...r, v: Math.round((r.v / per) * 10) / 10 })), { unit: 'serij / teden', target: 10 }) + `<p class="muted small">Povprečje serij na teden (zadnjih ${per} ${per === 1 ? 'teden' : 'tedne'}). Črtica = priporočenih ~10 serij na mišico na teden.</p>` : '<p class="muted small">Še ni vpisanih serij.</p>';
  const prs = recentPRs();
  const prList = prs.length ? prs.map((e) => `<a class="pr-row" href="#exercise/${e.id}"><span>🏆 ${esc(e.name)}<br><small class="muted">${dShort(e.date)} · prej ${fmt(e.prev, 1)} ${e.unit}</small></span><b class="up">${fmt(e.v, 1)} ${e.unit}</b></a>`).join('') : '<p class="muted small">Ko premagaš svoj najboljši rezultat, se rekord pokaže tukaj.</p>';
  const WT = state.weights.slice(-40);
  const avg = WT.map((_, i) => { const s = WT.slice(Math.max(0, i - 6), i + 1); return s.length >= 3 ? Math.round((s.reduce((t, w) => t + w.kg, 0) / s.length) * 10) / 10 : null; });
  const wChart = WT.length >= 2 ? lineChart(WT.map((w) => ({ x: dShort(w.date), v: w.kg, tip: `${dShort(w.date)}: ${fmt(w.kg, 1)} kg` })), { id: 'ch-w', unit: 'kg', avg, h: 150 }) + `<p class="muted small">Črtkano = povprečje zadnjih 7 vpisov · sprememba <b>${(WT[WT.length - 1].kg - WT[0].kg > 0 ? '+' : '') + fmt(WT[WT.length - 1].kg - WT[0].kg, 1)} kg</b></p>` : '<p class="muted small">Vpiši težo vsaj dvakrat za graf.</p>';
  return `
    <div class="seg" id="st-period">${Object.entries(PERIODS).map(([k, p]) => `<button data-per="${k}" class="${k === period ? 'on' : ''}">${p.name}</button>`).join('')}</div>
    <section class="card"><h3>📅 Ta teden (doslej) proti prejšnjemu</h3><div class="cmp">${compareWeeks()}</div></section>
    <section class="card"><h3>🏋️ Volumen na teden</h3><p class="muted small" style="margin:0 0 6px">Teža × ponovitve, vse vaje · skupaj ${kfmt(totVol)} v ${totW} ${totW === 1 ? 'treningu' : 'treningih'} (${totSets} serij)</p>${volChart}</section>
    <section class="card"><h3>✅ Treningi na teden</h3>${cntChart}</section>
    <section class="card"><h3>📈 Moč pri vaji</h3>${exBlock}</section>
    <section class="card"><h3>💪 Serije po mišicah</h3>${muscles}</section>
    <section class="card"><h3>🔥 Aktivnost (zadnjih 17 tednov)</h3>${heatmap(17)}</section>
    <section class="card"><h3>🏆 Zadnji osebni rekordi</h3>${prList}</section>
    <section class="card"><div class="card-h"><h3>⚖️ Telesna teža</h3></div>${wChart}<div class="inline"><input type="number" step="0.1" id="wkg" placeholder="kg" value="${state.profile.weight}"><button class="btn primary" id="wadd">Vpiši</button></div></section>`;
}
export { EXERCISES };
