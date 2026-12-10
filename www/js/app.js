import { EXERCISES, EQUIPMENT, MUSCLES, byId, availableFor, canTrack, alternatives } from './exercises.js';
import { Animator, staticThumb, isTall, frameThumb } from './animator.js';
import { PROGRAMS, programById, quickWorkout, estimateMinutes, FOCUS, buildWorkout, itemFor, prefs, GOALS, goalById, goalStatus, restDays, WEEKDAYS } from './programs.js';
import { REP_GOALS, suggestWeight, recommend, repRange, logSet, adjustStep, fmtLoad, epley1RM, progressOf, sessionsOf } from './weights.js';
import { scheduleAll, notifDefaults } from './notify.js';
import { quoteFor } from './quotes.js';
import { applyExLang, exLang, T } from './lang.js';
import { REGIONS, regionName, weeklySets, laggingMuscles, missions, pinMission, unpinMission, bodyMapSvg, exercisesFor, EX_REGIONS, WEEK_TARGET, weekStart, exerciseMapSvg, MAPCOL } from './muscles.js';
import { MEDIA, mediaHtml, loadMedia, hasMedia } from './media.js';
const thumb = (ex) => (hasMedia(ex.id) && MEDIA[ex.id].img ? `<img class="thumb-img" src="${MEDIA[ex.id].img}" alt="" loading="lazy">` : `<div class="thumb-ph">${(EQUIPMENT[ex.eq[0]] || EQUIPMENT.none).icon}</div>`);
applyExLang(state.settings.exLang);
const setExLang = (l) => { state.settings.exLang = l; save(); location.reload(); };
const CREDIT = '<a class="credit" href="https://pikselj.si/" target="_blank" rel="noopener">Izdelal <b>Pikselj</b> · pikselj.si</a>';
let notifTimer = null;
const reschedule = () => { clearTimeout(notifTimer); notifTimer = setTimeout(() => scheduleAll(), 1500); };
import { state, save, resetAll, today, daysBetween, addDays, levelInfo, streak, bestStreak, BADGES, checkBadges, totalCorrect, dailyKcal, SKILLS, TIERS, skillTier, skillMedals, caliRank } from './store.js';
import { runCoach } from './coach-ui.js';
import { AppBlocker, isNative, SOCIAL_PACKAGES, speak, vibrate, scheduleReminder } from './native.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const app = $('#app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtTime = (ts) => new Date(ts).toLocaleTimeString('sl-SI', { hour: '2-digit', minute: '2-digit' });
const fmtDate = (d) => new Date(d + 'T12:00').toLocaleDateString('sl-SI', { day: 'numeric', month: 'short' });
let animators = [];
const stopAnims = () => { animators.forEach((a) => a.stop()); animators = []; };
function mountAnims(root = app) {
  // prikaz vaje: 3D animacija lika (obarvane mišice); MuscledeX posnetek kot druga možnost
  $$('[data-anim]', root).forEach((el) => {
    const box = el.parentElement, id = el.dataset.anim, ex = byId[id], md = MEDIA[id];
    box.classList.add('has-media', 'has-3d');
    const show = (mode) => {
      animators = animators.filter((a) => { if (a._el === el) { a.stop(); return false; } return true; });
      box.querySelector('.still-tag')?.remove();
      if (mode === '3d' && ex?.anim) {
        el.innerHTML = '';
        import('./viewer3d.js').then(({ mount3D }) => {
          if (!el.isConnected) return;
          const lbl = box.querySelector('.anim-label');
          const c = mount3D(el, ex, { onPhase: (i, l) => { if (lbl) lbl.textContent = l ? T(l) : ''; } });
          c._el = el; animators.push(c);
        }).catch(() => show('media'));
      } else {
        el.innerHTML = md ? mediaHtml(id) : `<div class="media-ph">${(EQUIPMENT[ex?.eq[0]] || EQUIPMENT.none).icon}<small>${esc(ex?.name || '')}</small></div>`;
      }
      box.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === mode));
    };
    if (md && ex?.anim && !box.querySelector('.view-tg')) {
      const tg = document.createElement('div'); tg.className = 'view-tg';
      tg.innerHTML = '<button data-view="3d">3D</button><button data-view="media">Video</button>';
      tg.onclick = (e) => { const b = e.target.closest('[data-view]'); if (b) { e.stopPropagation(); show(b.dataset.view); } };
      box.appendChild(tg);
    }
    if (ex?.anim && !box.querySelector('.drag-hint')) { const h = document.createElement('span'); h.className = 'drag-hint'; h.textContent = '↔ povleci za obračanje'; box.appendChild(h); }
    show(ex?.anim ? '3d' : 'media');
  });
}

function toast(msg, ms = 2600) {
  const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = msg;
  document.body.appendChild(t); requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, ms);
}
function confetti() {
  const c = document.createElement('div'); c.className = 'confetti';
  for (let i = 0; i < 70; i++) {
    const s = document.createElement('i');
    s.style.left = Math.random() * 100 + '%'; s.style.background = ['#c6ff3d', '#3dd6ff', '#ff3d6e', '#ffd23d', '#b03dff'][i % 5];
    s.style.animationDelay = Math.random() * 0.6 + 's'; s.style.transform = `rotate(${Math.random() * 360}deg)`;
    c.appendChild(s);
  }
  document.body.appendChild(c); setTimeout(() => c.remove(), 3500);
}
function announceBadges() {
  for (const b of checkBadges()) { toast(`<b>${b.icon} Nov dosežek!</b><br>${b.name}`, 3500); confetti(); }
}

// ================= NAVIGACIJA =================
const NAV = [['home', '🏠', 'Domov'], ['programs', '📅', 'Programi'], ['scan', '📸', 'Skener'], ['progress', '📈', 'Napredek'], ['blocker', '🔒', 'Blokada']];
function shell(active, html) {
  return `<main class="page">${html}</main>
  <nav class="tabbar">${NAV.map(([id, ic, lb]) => `<a href="#${id}" class="${active === id ? 'on' : ''} ${id === 'scan' ? 'center' : ''}"><span>${ic}</span><small>${lb}</small></a>`).join('')}</nav>`;
}

const routes = {};
function route() {
  stopAnims();
  if (!state.onboarded) return onboarding();
  const [name, ...args] = (location.hash.slice(1) || 'home').split('/');
  (routes[name] || routes.home)(...args.map(decodeURIComponent));
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
const go = (h) => { if (location.hash === '#' + h) route(); else location.hash = h; };

// ================= ONBOARDING =================
let ob = { step: 0 };
function onboarding() {
  const p = state.profile;
  const steps = [
    () => `<div class="ob-hero"><div class="logo">FIT<span>PRO</span> AI</div>
      <h1>Tvoj osebni AI trener</h1>
      <div class="ob-credit">${CREDIT}</div>
      <div class="lang-pick"><small class="muted">Jezik vaj / Exercise language</small><div class="seg"><button data-lang="sl" class="${exLang === 'sl' ? 'on' : ''}">🇸🇮 Slovenščina</button><button data-lang="en" class="${exLang === 'en' ? 'on' : ''}">🇬🇧 English</button></div></div>
      <ul class="ob-feat"><li>📸 Poslikaj opremo – dobiš vaje zanjo</li><li>🤖 Kamera preveri, ali vajo delaš pravilno</li><li>👑 90-dnevni izziv in drugi programi</li><li>🔒 Družbena omrežja se odklenejo šele po treningu</li></ul></div>`,
    () => `<h2>Kaj je tvoj cilj?</h2>${choice('goal', [['lose', '🔥', 'Hujšanje', 'Kurjenje maščob in kondicija'], ['muscle', '💪', 'Mišična masa', 'Moč in večje mišice'], ['fit', '⚡', 'Biti v formi', 'Zdravje, energija, gibljivost']], p.goal)}`,
    () => `<h2>Tvoja raven?</h2>${choice('level', [[1, '🌱', 'Začetnik', 'Malo ali nič treninga'], [2, '🌿', 'Srednji', 'Treniram občasno'], [3, '🌳', 'Napreden', 'Redno treniram']], p.level)}`,
    () => `<h2>O tebi</h2><p class="muted">Za izračun kalorij in napredka.</p>
      <div class="seg" data-f="gender"><button data-v="m" class="${p.gender === 'm' ? 'on' : ''}">Moški</button><button data-v="f" class="${p.gender === 'f' ? 'on' : ''}">Ženska</button></div>
      <label class="field">Ime<input id="f-name" value="${esc(p.name)}" placeholder="Tvoje ime"></label>
      <div class="row3"><label class="field">Starost<input id="f-age" type="number" value="${p.age}"></label>
      <label class="field">Višina (cm)<input id="f-height" type="number" value="${p.height}"></label>
      <label class="field">Teža (kg)<input id="f-weight" type="number" value="${p.weight}"></label></div>`,
    () => `<h2>Katero opremo imaš?</h2><p class="muted">Lahko jo tudi kasneje poslikaš s skenerjem.</p>${eqPicker(state.equipment)}`,
    () => `<h2>Koliko dni na teden?</h2><div class="days-pick">${[2, 3, 4, 5, 6].map((n) => `<button data-days="${n}" class="${p.daysPerWeek === n ? 'on' : ''}">${n}</button>`).join('')}</div>
      <h2 style="margin-top:28px">Priporočen začetek</h2>
      <div class="card prog-mini" style="--c:#c6ff3d"><b>🎯 Moj split – vsak dan drug del telesa</b><p class="muted">Prsi, hrbet, noge, roke, ramena … Prilagojen tvoji opremi. Število vaj in serij lahko spremeniš kadarkoli.</p></div>`,
  ];
  app.innerHTML = `<div class="onboard"><div class="ob-prog"><i style="width:${((ob.step + 1) / steps.length) * 100}%"></i></div>
    <div class="ob-body">${steps[ob.step]()}</div>
    <div class="ob-actions">${ob.step ? '<button class="btn ghost" data-ob="back">Nazaj</button>' : ''}<button class="btn primary" data-ob="next">${ob.step === steps.length - 1 ? 'Začni 🚀' : 'Naprej'}</button></div></div>`;
  app.onclick = (e) => {
    const lg = e.target.closest('[data-lang]'); if (lg) { if (lg.dataset.lang !== exLang) setExLang(lg.dataset.lang); return; }
    const c = e.target.closest('[data-choice]');
    if (c) { const v = c.dataset.v; p[c.dataset.choice] = isNaN(+v) ? v : +v; save(); onboarding(); return; }
    const s = e.target.closest('.seg[data-f] button');
    if (s) { p[s.parentElement.dataset.f] = s.dataset.v; save(); onboarding(); return; }
    const eq = e.target.closest('[data-eq]');
    if (eq) { toggleEq(eq.dataset.eq); eq.classList.toggle('on'); return; }
    const d = e.target.closest('[data-days]');
    if (d) { p.daysPerWeek = +d.dataset.days; if (state.prefs) delete state.prefs.restDays; save(); onboarding(); return; }
    const a = e.target.closest('[data-ob]');
    if (!a) return;
    if (ob.step === 3) { p.name = $('#f-name').value.trim(); p.age = +$('#f-age').value || 30; p.height = +$('#f-height').value || 175; p.weight = +$('#f-weight').value || 75; if (!state.weights.length) state.weights.push({ date: today(), kg: p.weight }); }
    if (a.dataset.ob === 'back') ob.step--;
    else if (ob.step === steps.length - 1) {
      state.onboarded = true; state.activeProgram = { id: 'split', start: today(), done: {} }; state.setup = {}; save(); app.onclick = null; location.hash = 'setup'; route(); return;
    } else ob.step++;
    save(); onboarding();
  };
}
function choice(f, opts, cur) {
  return `<div class="choices">${opts.map(([v, ic, t, d]) => `<button class="choice ${String(cur) === String(v) ? 'on' : ''}" data-choice="${f}" data-v="${v}"><span class="ci">${ic}</span><span><b>${t}</b><small>${d}</small></span></button>`).join('')}</div>`;
}
function eqPicker(sel) {
  return `<div class="eq-grid">${Object.entries(EQUIPMENT).filter(([k]) => k !== 'none').map(([k, v]) => `<button class="eq ${sel.includes(k) ? 'on' : ''}" data-eq="${k}"><span>${v.icon}</span>${v.name}</button>`).join('')}</div>`;
}
function toggleEq(k) {
  const i = state.equipment.indexOf(k);
  if (i >= 0) state.equipment.splice(i, 1); else state.equipment.push(k);
  save();
}

// ================= PRVA NASTAVITEV: poslikaj fitnes → testni dan =================
const TEST_PRIORITY = [
  ['Noge', ['bb_squat', 'goblet_squat', 'squat']],
  ['Prsi', ['bb_bench', 'db_bench', 'pushup']],
  ['Hrbet', ['pullup', 'bb_row', 'db_row', 'superman']],
  ['Ramena', ['db_press', 'pike_pushup']],
  ['Biceps', ['bb_curl', 'db_curl', 'chin_up']],
  ['Triceps', ['bench_dip', 'db_overhead_ext', 'diamond_pushup']],
  ['Zadnjica', ['hip_thrust', 'glute_bridge']],
  ['Trebuh', ['plank']],
];
function testPlan() {
  const av = new Set(availableFor(state.equipment).map((e) => e.id));
  const items = [];
  for (const [, ids] of TEST_PRIORITY) {
    const id = ids.find((x) => av.has(x)); if (!id || items.some((i) => i.id === id)) continue;
    const ex = byId[id];
    items.push(ex.type === 'time' ? { id, sets: 1, sec: 60, rest: 120, test: true } : { id, sets: 1, reps: 15, rest: 120, test: true });
  }
  return items;
}
const setupDone = () => !!state.setup?.tested;
routes.setup = () => {
  state.setup = state.setup || {};
  const sc = !!state.setup.scanned, eq = state.equipment.filter((q) => q !== 'none');
  const plan = testPlan();
  app.innerHTML = `<main class="page setup">
    <div class="logo center" style="font-size:28px">FIT<span>PRO</span> AI</div>
    <h1 class="center">Nastavimo tvoj trening</h1>
    <p class="muted center">Da bodo teže in ponovitve res prave zate, potrebujem dve stvari.</p>
    <section class="card step ${sc ? 'done' : 'cur'}"><div class="step-n">${sc ? '✓' : '1'}</div><div><b>📸 Poslikaj svoj fitnes</b>
      <p class="muted small">Poslikaj vsako napravo in utež posebej (ročke, palico, drog, klop …). AI jih prepozna, tako da dobiš samo vaje, ki jih lahko narediš.</p>
      ${eq.length ? `<div class="tags">${eq.map((q) => `<span>${EQUIPMENT[q].icon} ${EQUIPMENT[q].name}</span>`).join('')}</div>` : ''}
      <a class="btn ${sc ? 'ghost' : 'primary'}" href="#scan/setup">${sc ? 'Dodaj še slike' : '📸 Slikaj ali naloži več slik'}</a>
      ${sc ? '' : '<button class="btn link" data-act="noeq">Treniram doma brez opreme</button>'}</div></section>
    <section class="card step ${sc ? (state.setup.tested ? 'done' : 'cur') : 'lock'}"><div class="step-n">${state.setup.tested ? '✓' : '2'}</div><div><b>📏 Testni dan</b>
      <p class="muted small">Pri ${plan.length} ključnih vajah narediš <b>eno serijo čim več pravilnih ponovitev</b>. Iz tega izračunam tvojo moč in prave teže za vsak trening. Traja ~20 min.</p>
      ${plan.length ? `<div class="tags">${plan.map((i) => `<span>${byId[i.id].name}</span>`).join('')}</div>` : ''}
      <button class="btn primary" data-act="test" ${sc ? '' : 'disabled'}>▶ Začni testni dan</button>
      <button class="btn link" data-act="skip">Preskoči (manj natančne teže)</button></div></section>
  </main>`;
  app.onclick = (e) => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'noeq') { state.setup.scanned = true; save(); routes.setup(); }
    if (a === 'test') startSession({ title: '📏 Testni dan', items: testPlan(), test: true }, true);
    if (a === 'skip') { state.setup.tested = true; state.setup.skipped = true; save(); go('home'); }
  };
};

// ================= ZEMLJEVID MIŠIC =================
let mapSide = 'front', mapSel = null;
routes.muscles = () => {
  const ws = weeklySets(), lag = laggingMuscles(ws);
  const sel = mapSel;
  const pinned = (state.missions || []).some((m) => m.r === sel);
  app.innerHTML = shell('progress', `
    <header class="ph"><a href="javascript:history.back()" class="icon-btn">‹</a><h1>🗺️ Mišice ta teden</h1></header>
    <p class="muted small">Barva pove, koliko serij je dobila mišica od ponedeljka (cilj ${WEEK_TARGET}). Tapni mišico.</p>
    <div class="map-wrap"><div class="map-flip ${mapSide}">${bodyMapSvg(mapSide, ws, sel)}</div>
      <div class="legend">${[[0, '0'], [1, '1–2'], [2, '3–4'], [3, '5–7'], [4, '8–9'], [5, '10+']].map(([k, t]) => `<span><i style="background:${MAPCOL[k]}"></i>${t}</span>`).join('')}</div>
      <div class="seg"><button data-side="front" class="${mapSide === 'front' ? 'on' : ''}">Spredaj</button><button data-side="back" class="${mapSide === 'back' ? 'on' : ''}">Zadaj</button></div></div>
    ${sel ? `<section class="card"><div class="card-h"><h3>${regionName(sel, exLang)}</h3><b class="${ws[sel] >= WEEK_TARGET ? 'up' : ''}">${ws[sel]}/${WEEK_TARGET}</b></div>
      <button class="btn ${pinned ? 'ghost' : 'primary'}" data-pin="${sel}">${pinned ? '📌 Odpni misijo' : '📌 Pripni kot zaostalo mišico (misija)'}</button>
      ${itemList(exercisesFor(sel).map((id) => byId[id]).filter((e) => e && availableFor(state.equipment).includes(e)).map((e) => itemFor(e, 3, prefs().repGoal)))}</section>` : ''}
    ${missionCards()}
    <section class="card"><h3>Serije po mišicah</h3>${lag.slice().reverse().map(({ r, v }) => `<button class="mrow" data-region="${r}"><span>${regionName(r, exLang)}</span><div class="bar"><i style="width:${Math.min(100, (v / WEEK_TARGET) * 100)}%"></i></div><b>${v}</b></button>`).join('')}</section>`);
  app.onclick = (e) => {
    const sd = e.target.closest('[data-side]'); if (sd) { mapSide = sd.dataset.side; return routes.muscles(); }
    const rg = e.target.closest('[data-region]'); if (rg) { mapSel = rg.dataset.region; if (['rear_delts', 'lats', 'lower_back', 'triceps', 'glutes', 'hamstrings'].includes(mapSel)) mapSide = 'back'; else if (['chest', 'delts', 'biceps', 'abs', 'obliques', 'quads'].includes(mapSel)) mapSide = 'front'; return routes.muscles(); }
    const pn = e.target.closest('[data-pin]'); if (pn) { const r = pn.dataset.pin; if ((state.missions || []).some((m) => m.r === r)) unpinMission(r); else { pinMission(r); toast(`📌 Misija: ${regionName(r, exLang)} – ${WEEK_TARGET} serij ta teden`); } return routes.muscles(); }
  };
};

// ================= HITRO BELEŽENJE (teža × ponovitve, ✓) =================
let LG = null, restT = null;
function lastText(ex) {
  const ss = sessionsOf(ex.id), l = ss[ss.length - 1];
  if (!l) return 'Prvič – vpiši, kar narediš';
  return 'Zadnjič: ' + l.sets.map((x) => x.sec ? x.sec + ' s' : (x.kg ? x.kg + ' × ' : '') + x.reps).join(' · ');
}
function newLogItem(ex, n = prefs().sets) {
  const rc = recommend(ex, prefs().repGoal);
  const reps = rc.reps || (ex.type === 'time' ? 0 : REP_GOALS[prefs().repGoal].reps);
  return { id: ex.id, sets: [...Array(n)].map(() => ({ kg: ex.load ? rc.kg ?? 0 : null, reps: ex.type === 'time' ? null : reps, sec: ex.type === 'time' ? rc.sec || 30 : null, done: false })) };
}
function startLog(title, exs) { LG = { title, items: exs.map((e) => newLogItem(byId[e.id || e], e.sets)), start: Date.now() }; go('log'); }
routes.log = () => {
  if (!LG) LG = { title: 'Moj trening', items: [], start: Date.now() };
  const ms = missions().filter((m) => m.done < m.target);
  app.innerHTML = `<main class="page logger">
    <header class="ph"><button class="icon-btn" data-lg="close">✕</button><h1>📝 ${esc(LG.title)}</h1><span class="muted" id="lgtime"></span></header>
    ${ms.length ? missionCards(true) : ''}
    ${LG.items.map((it, i) => { const ex = byId[it.id]; const timed = ex.type === 'time';
      return `<section class="card lg-ex"><div class="lg-head"><div class="thumb">${thumb(ex)}</div><div><b>${ex.name}</b><small class="muted">${lastText(ex)}</small></div>
        <div class="item-act"><button class="mini" data-lg="swap" data-i="${i}">🔄</button><button class="mini" data-lg="del" data-i="${i}">✕</button></div></div>
        <div class="lg-row hdr"><span>#</span>${ex.load ? '<span>kg</span>' : ''}<span>${timed ? 's' : 'pon.'}</span><span></span></div>
        ${it.sets.map((st, j) => `<div class="lg-row ${st.done ? 'done' : ''}"><span>${j + 1}</span>
          ${ex.load ? `<input type="number" inputmode="decimal" step="0.5" value="${st.kg ?? ''}" data-f="kg" data-i="${i}" data-j="${j}">` : ''}
          <input type="number" inputmode="numeric" value="${timed ? st.sec ?? '' : st.reps ?? ''}" data-f="${timed ? 'sec' : 'reps'}" data-i="${i}" data-j="${j}">
          <button class="chk" data-lg="done" data-i="${i}" data-j="${j}">${st.done ? '✓' : '○'}</button></div>`).join('')}
        <div class="lg-foot"><button class="mini" data-lg="addset" data-i="${i}">＋ Serija</button><a class="mini" href="#exercise/${ex.id}">Kako?</a></div></section>`; }).join('')}
    <button class="btn ghost" data-lg="addex">＋ Dodaj vajo</button>
    ${LG.items.length ? '<button class="btn primary big" data-lg="finish">🏁 Končaj trening</button>' : ''}
    <div class="rest-bar" id="restbar" hidden><span>⏱ Počitek <b id="restleft"></b></span><button class="mini" data-lg="rest+">+15 s</button><button class="mini" data-lg="restx">Preskoči</button></div>
  </main>`;
  const tick = () => { const el = $('#lgtime'); if (!el) return; const s = Math.round((Date.now() - LG.start) / 1000); el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; setTimeout(tick, 1000); };
  tick();
  app.oninput = (e) => { const f = e.target.dataset.f; if (!f) return; const st = LG.items[+e.target.dataset.i].sets[+e.target.dataset.j]; st[f] = e.target.value === '' ? null : +e.target.value; };
  app.onclick = async (e) => {
    const ma = e.target.closest('[data-mission-add]');
    if (ma) { const r = ma.dataset.missionAdd; const ex = await pickExercise('Vaja za ' + regionName(r, exLang).toLowerCase(), exercisesFor(r).map((id) => byId[id]).filter((x) => availableFor(state.equipment).includes(x))); if (ex) LG.items.push(newLogItem(ex)); return routes.log(); }
    const b = e.target.closest('[data-lg]'); if (!b) return;
    const a = b.dataset.lg, i = +b.dataset.i, j = +b.dataset.j;
    if (a === 'close') { if (!LG.items.some((x) => x.sets.some((y) => y.done)) || confirm('Zapustim beleženje? Označene serije so že shranjene.')) { LG = null; go('home'); } return; }
    if (a === 'addex') { const ex = await pickExercise('Dodaj vajo', availableFor(state.equipment)); if (ex) LG.items.push(newLogItem(ex)); }
    if (a === 'swap') { const ex = await pickExercise('Zamenjaj', alternatives(byId[LG.items[i].id], state.equipment)); if (ex) LG.items[i] = newLogItem(ex, LG.items[i].sets.length); }
    if (a === 'del') LG.items.splice(i, 1);
    if (a === 'addset') { const last = LG.items[i].sets[LG.items[i].sets.length - 1]; LG.items[i].sets.push({ ...last, done: false }); }
    if (a === 'done') {
      const it = LG.items[i], st = it.sets[j], ex = byId[it.id];
      if (st.done) { toast('Serija je že shranjena'); return; }
      st.done = true;
      const tgt = recommend(ex, prefs().repGoal);
      logSet(ex.id, ex.type === 'time' ? { sec: st.sec || 0, targetSec: tgt.sec || st.sec } : { kg: st.kg || 0, reps: st.reps || 0, target: tgt.reps || st.reps, feel: 'ok' });
      updatePR(ex, st.sec || st.reps || 0);
      vibrate(30); startRest(state.settings.restSec || 75);
    }
    if (a === 'rest+') { restT && (restT.left += 15); return; }
    if (a === 'restx') { stopRest(); return; }
    if (a === 'finish') return finishLog();
    routes.log();
  };
  if (restT) showRest();
};
function startRest(sec) { stopRest(); restT = { left: sec }; restT.iv = setInterval(() => { restT.left--; if (restT.left <= 3 && restT.left > 0) vibrate(25); if (restT.left <= 0) { vibrate([120, 80, 120]); stopRest(); } else showRest(); }, 1000); showRest(); }
function showRest() { const bar = $('#restbar'); if (!bar || !restT) return; bar.hidden = false; $('#restleft').textContent = restT.left + ' s'; }
function stopRest() { if (restT) clearInterval(restT.iv); restT = null; const bar = $('#restbar'); if (bar) bar.hidden = true; }
function finishLog() {
  stopRest();
  const done = LG.items.flatMap((it) => it.sets.filter((s) => s.done).map((s) => ({ ...s, id: it.id })));
  if (!done.length) return toast('Označi vsaj eno serijo z ✓');
  const dur = Math.round((Date.now() - LG.start) / 1000);
  let kcal = 0, vol = 0;
  for (const s of done) { const ex = byId[s.id]; kcal += ex.met * state.profile.weight * (((s.sec || (s.reps || 0) * 3)) / 3600) * 1.15; vol += (s.kg || 0) * (s.reps || 0) * (ex.load?.kind === 'db' ? 2 : 1); }
  state.history.push({ date: today(), ts: Date.now(), title: LG.title, durationSec: dur, kcal: Math.round(kcal), verified: false, correctReps: 0, totalReps: done.reduce((a, s) => a + (s.reps || 0), 0), score: 0, volume: Math.round(vol),
    exercises: LG.items.map((it) => ({ id: it.id, sets: it.sets.filter((s) => s.done) })).filter((x) => x.sets.length), logged: true });
  const xp = 30 + done.length * 4; state.xp += xp;
  const ap = state.activeProgram, tp = todayPlan();
  if (LG.programDay != null && ap) ap.done[LG.programDay] = true;
  save(); reschedule();
  const ws = weeklySets();
  app.innerHTML = `<main class="page finish"><div class="trophy">💪</div><h1 class="center">Trening zabeležen!</h1><p class="center muted">${esc(LG.title)}</p>
    <div class="fin-grid"><div><b>${done.length}</b><small>serij</small></div><div><b>${Math.round(vol)} kg</b><small>skupna teža</small></div><div><b>${Math.floor(dur / 60)} min</b><small>čas</small></div><div><b>${Math.round(kcal)}</b><small>kcal</small></div></div>
    <div class="xp-gain">+${xp} XP</div>
    <div class="map-pair big">${bodyMapSvg('front', ws)}${bodyMapSvg('back', ws)}</div><p class="muted small center">Mišice ta teden – svetlejša barva = več serij</p>
    ${state.blocker.enabled ? '<div class="unlock no">🔒 Ročno zabeleženi treningi ne odklenejo omrežij – za odklep uporabi AI trenerja s kamero.</div>' : ''}
    <button class="btn primary big" onclick="location.hash='home'">Domov</button></main>`;
  LG = null; confetti(); setTimeout(announceBadges, 1000);
}

// ================= DOMOV =================
function retestDue() {
  const b = Object.values(state.baseline || {}); if (!b.length) return false;
  const last = b.map((x) => x.date).sort().pop();
  return daysBetween(last, today()) >= 42;
}
function weekSummary() {
  const ws = weeklySets(), tot = Object.values(ws).reduce((a, b) => a + b, 0), hit = Object.values(ws).filter((v) => v >= WEEK_TARGET).length;
  const lag = laggingMuscles(ws)[0];
  return `${tot} serij · ${hit}/${Object.keys(REGIONS).length} mišic doseglo ${WEEK_TARGET}${lag ? ` · zaostaja: ${regionName(lag.r, exLang)}` : ''}`;
}
function missionCards(compact = false) {
  const ms = missions(); if (!ms.length) return '';
  return ms.map((m) => `<div class="card mission ${m.done >= m.target ? 'done' : ''}"><div class="m-top"><span>📌 MISIJA</span><b>${regionName(m.r, exLang)}</b><small>${m.done}/${m.target} serij ta teden</small></div>
    <div class="bar"><i style="width:${Math.min(100, (m.done / m.target) * 100)}%"></i></div>
    ${m.done >= m.target ? '<small class="up">✅ Opravljeno ta teden!</small>' : compact ? `<button class="mini" data-mission-add="${m.r}">＋ Dodaj vajo za ${regionName(m.r, exLang).toLowerCase()}</button>` : `<small class="muted">Še ${m.target - m.done} serij. Vaje: ${exercisesFor(m.r).filter((id) => availableFor(state.equipment).some((e) => e.id === id)).slice(0, 3).map((id) => byId[id].name).join(', ')}</small>`}</div>`).join('');
}
function todayPlan() {
  const ap = state.activeProgram; if (!ap) return null;
  const prog = programById[ap.id]; if (!prog) return null;
  let d = Math.max(0, daysBetween(ap.start, today()));
  // če je današnji dan že narejen, ostane prikazan kot opravljen
  if (d >= prog.days) return { prog, d: prog.days - 1, finished: true, plan: prog.day(prog.days - 1) };
  return { prog, d, plan: prog.day(d), done: !!ap.done[d] };
}
routes.home = () => {
  const p = state.profile, li = levelInfo(), st = streak(), tp = todayPlan();
  const h = new Date().getHours(), hi = h < 10 ? 'Dobro jutro' : h < 18 ? 'Dober dan' : 'Dober večer';
  const week = [...Array(7)].map((_, i) => { const d = addDays(today(), i - 6); return { d, n: state.history.filter((x) => x.date === d).length }; });
  const water = state.water[today()] || 0;
  const unlocked = state.blocker.unlockedUntil > Date.now();
  app.innerHTML = shell('home', `
    <header class="home-head"><div><small class="muted">${hi}${p.name ? ', ' + esc(p.name) : ''} 👋</small><h1>Pripravljen na trening?</h1></div>
      <a href="#profile" class="icon-btn">⚙️</a></header>
    ${!setupDone() ? `<a class="card setup-cta" href="#setup"><span>📏</span><div><b>Dokončaj nastavitev</b><small>${state.setup?.scanned ? 'Naredi testni dan za natančne teže in ponovitve' : 'Poslikaj svoj fitnes in naredi testni dan'}</small></div><span>›</span></a>` : retestDue() ? `<a class="card setup-cta" href="#" data-act="retest"><span>🔁</span><div><b>Čas za ponovni test</b><small>Minilo je 6 tednov – izmeri napredek in posodobi teže</small></div><span>›</span></a>` : ''}
    <section class="card quote"><small>💬 MISEL DNEVA</small><p>${quoteFor()}</p></section>
    <div class="stats-row">
      <div class="stat flame"><b>🔥 ${st}</b><small>dni zapored</small></div>
      <div class="stat"><b>Lv ${li.lvl}</b><small>${li.title}</small><div class="xpbar"><i style="width:${li.pct * 100}%"></i></div></div>
      <div class="stat"><b>${totalCorrect()}</b><small>AI ponovitev</small></div>
    </div>
    ${tp ? `<section class="card today" style="--c:${tp.prog.color}">
      <div class="today-top"><span class="pill">${tp.prog.emoji} ${tp.prog.name}</span><span class="muted">Dan ${tp.d + 1}/${tp.prog.days}</span></div>
      <div class="prog-bar"><i style="width:${((Object.keys(state.activeProgram.done).length) / tp.prog.days) * 100}%"></i></div>
      ${tp.plan.rest ? `<h2>😌 ${tp.plan.title}</h2><p class="muted">${tp.plan.note || 'Počitek je del napredka.'}</p><button class="btn ghost" data-act="quick">Vseeno naredi hiter trening</button><a class="btn link" href="#profile/rest">Spremeni dneve počitka</a>`
      : `<h2>${esc(tp.plan.title)}</h2><p class="muted">${tp.plan.items.length} vaj · ~${estimateMinutes(tp.plan.items)} min · ${tp.plan.items.filter((i) => canTrack(byId[i.id])).length} z AI preverjanjem</p>
        <div class="thumbs">${tp.plan.items.slice(0, 5).map((i) => `<div class="thumb">${thumb(byId[i.id])}</div>`).join('')}</div>
        ${tp.done ? '<div class="done-badge">✅ Današnji trening opravljen</div><button class="btn ghost" data-act="today">Ponovi trening</button>' : '<button class="btn primary big" data-act="today">▶ Začni današnji trening</button>'}`}
    </section>` : `<section class="card"><h2>Izberi program</h2><p class="muted">Začni 90-dnevni izziv ali kateri drug program.</p><a class="btn primary" href="#programs">Programi</a></section>`}
    ${state.blocker.enabled ? `<a href="#blocker" class="card lock-chip ${unlocked ? 'open' : ''}"><span>${unlocked ? '🔓' : '🔒'}</span><div><b>${unlocked ? 'Družbena omrežja odklenjena' : 'Družbena omrežja zaklenjena'}</b><small>${unlocked ? 'do ' + fmtTime(state.blocker.unlockedUntil) : isRestDay() ? `Dan počitka: ${state.blocker.restCount} ${REST_TASKS[state.blocker.restEx]} za odklep` : 'Opravi trening s pravilno tehniko za odklep'}</small></div></a>` : ''}
    ${missionCards()}
    <a class="card map-mini" href="#muscles"><div class="map-pair">${bodyMapSvg('front')}${bodyMapSvg('back')}</div><div><b>🗺️ Mišice ta teden</b><small class="muted">${weekSummary()}</small><span class="pill">Odpri zemljevid ›</span></div></a>
    <div class="quick">
      <a class="qa" href="#log"><span>📝</span>Beleži trening<small>hitro: teža × ponovitve</small></a>
      <a class="qa" href="#build"><span>🛠️</span>Sestavi trening<small>prsi, roke, noge …</small></a>
      <a class="qa" href="#scan"><span>📸</span>Skeniraj opremo<small>vaje zanjo</small></a>
      <a class="qa" href="#skills"><span>🏆</span>Izzivi<small>100 sklec, muscle-up …</small></a>

    </div>
    <section class="card"><div class="card-h"><h3>Ta teden</h3><a href="#progress" class="muted">Več ›</a></div>
      <div class="week">${week.map((w) => `<div class="wd ${w.n ? 'on' : ''} ${w.d === today() ? 'today' : ''}"><i></i><small>${'NPTSČPS'[new Date(w.d + 'T12:00').getDay()]}</small></div>`).join('')}</div></section>
    <section class="card water"><div class="card-h"><h3>💧 Voda</h3><span class="muted">${water}/8 kozarcev</span></div>
      <div class="glasses">${[...Array(8)].map((_, i) => `<button class="glass ${i < water ? 'on' : ''}" data-water="${i + 1}"></button>`).join('')}</div>
      <p class="muted small">Dnevni cilj kalorij: <b>${dailyKcal()} kcal</b> (${{ lose: 'hujšanje', muscle: 'pridobivanje mase', fit: 'vzdrževanje' }[p.goal]})</p></section>
  `);
  app.onclick = (e) => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'today') startSession({ title: tp.plan.title, items: tp.plan.items, programId: tp.prog.id, day: tp.d });
    if (a === 'quick') startSession({ title: 'Hitri trening', items: quickWorkout(state.equipment, 15) });
    if (a === 'retest') { e.preventDefault(); startSession({ title: '📏 Ponovni test', items: testPlan(), test: true }, true); }
    const w = e.target.closest('[data-water]');
    if (w) { const n = +w.dataset.water; state.water[today()] = (state.water[today()] || 0) === n ? n - 1 : n; save(); announceBadges(); reschedule(); routes.home(); }
  };
};

// ================= PROGRAMI =================
routes.programs = () => {
  app.innerHTML = shell('programs', `
    <header class="ph"><h1>Programi</h1><div class="seg"><button class="on">Programi</button><button onclick="location.hash='skills'">Izzivi</button><button onclick="location.hash='library'">Vaje</button></div></header>
    <a class="card build-cta" href="#build"><span>🛠️</span><div><b>Sestavi svoj trening</b><small class="muted">Izberi del telesa (prsi, roke, noge …), število vaj in serij. Predlagam težo.</small></div><span>›</span></a>
    ${(state.saved || []).length ? `<h3 class="sec-h">Moji treningi</h3>${state.saved.map((w, i) => `<div class="card saved"><div><b>${esc(w.name)}</b><small class="muted">${w.items.length} vaj · ~${estimateMinutes(w.items)} min</small></div><button class="btn primary sm" data-saved="${i}">▶</button><button class="btn ghost sm" data-delsaved="${i}">🗑</button></div>`).join('')}` : ''}
    <h3 class="sec-h">Programi (po delih telesa)</h3>
    ${PROGRAMS.filter((p) => !p.goal && !p.challenge).map(progCard).join('')}
    <h3 class="sec-h">Načrti do cilja</h3><p class="muted small" style="margin-top:-8px">Izberi, kaj želiš znati – načrt te tja pripelje postopoma.</p>
    ${PROGRAMS.filter((p) => p.goal).map(progCard).join('')}
    <h3 class="sec-h">Kratki izzivi</h3>
    ${PROGRAMS.filter((p) => p.challenge).map(progCard).join('')}`);
  app.onclick = (e) => {
    const sv = e.target.closest('[data-saved]'); if (sv) { e.preventDefault(); const w = state.saved[+sv.dataset.saved]; startSession({ title: w.name, items: w.items }); }
    const dl = e.target.closest('[data-delsaved]'); if (dl && confirm('Izbrišem ta trening?')) { state.saved.splice(+dl.dataset.delsaved, 1); save(); routes.programs(); }
  };
};
function progCard(p) {
  const active = state.activeProgram?.id === p.id, missing = (p.needs || []).filter((q) => !state.equipment.includes(q));
  let extra = '';
  if (p.goal) { const g = goalById[p.id], st = goalStatus(g); extra = `<span>rekord: ${st.M}${g.unit} / ${g.target}${g.unit}</span>${st.done ? '<span class="on">DOSEŽENO</span>' : `<span>~${st.weeks} ${st.weeks === 1 ? 'teden' : st.weeks < 5 ? 'tedne' : 'tednov'}</span>`}`; }
  else extra = `<span>${p.days} dni</span>`;
  return `<a class="card prog" href="#program/${p.id}" style="--c:${p.color}"><div class="prog-emoji">${p.emoji}</div><div><b>${p.name}</b><p class="muted">${p.desc}</p>
    <div class="tags">${extra}${active ? '<span class="on">AKTIVEN</span>' : ''}${missing.length ? `<span class="warn">potrebuješ: ${missing.map((m) => EQUIPMENT[m].name).join(', ')}</span>` : ''}</div></div></a>`;
}
routes.program = (id) => {
  const p = programById[id]; if (!p) return go('programs');
  const active = state.activeProgram?.id === id;
  const cur = active ? Math.max(0, daysBetween(state.activeProgram.start, today())) : -1;
  app.innerHTML = shell('programs', `
    <header class="ph"><a href="#programs" class="icon-btn">‹</a><h1>${p.emoji} ${p.name}</h1></header>
    <p class="muted">${p.desc}</p>
    ${active ? `<button class="btn ghost" data-act="stop">Prekini program</button>` : `<button class="btn primary big" data-act="start">Začni program danes</button>`}
    <a class="card rest-link" href="#profile/rest"><span>😌</span><div><b>Dnevi počitka: ${WEEKDAYS.filter(([w]) => restDays().includes(w)).map(([, l]) => l).join(', ')}</b><small class="muted">Tapni za spremembo – razpored se prilagodi</small></div></a>
    <div class="days">${[...Array(p.days)].map((_, d) => {
      const pl = p.day(d), done = active && state.activeProgram.done[d];
      return `<button class="day ${pl.rest ? 'rest' : ''} ${done ? 'done' : ''} ${d === cur ? 'cur' : ''}" data-day="${d}"><small>${d + 1}</small>${done ? '✅' : pl.rest ? '😌' : '🏋️'}</button>`;
    }).join('')}</div>
    <div id="day-detail"></div>`);
  const showDay = (d) => {
    const pl = p.day(d);
    $('#day-detail').innerHTML = `<section class="card"><h3>Dan ${d + 1}: ${esc(pl.title)}</h3>${pl.rest ? `<p class="muted">${pl.note || 'Počitek'}</p>` : `${itemList(pl.items)}<button class="btn primary" data-act="do" data-d="${d}">▶ Začni ta trening</button>`}</section>`;
  };
  showDay(Math.max(0, Math.min(p.days - 1, cur)));
  app.onclick = (e) => {
    const t = e.target.closest('[data-day]'); if (t) { showDay(+t.dataset.day); return; }
    const a = e.target.closest('[data-act]'); if (!a) return;
    if (a.dataset.act === 'start') { state.activeProgram = { id, start: today(), done: {} }; save(); toast('Program začet! 💪'); go('home'); }
    if (a.dataset.act === 'stop' && confirm('Res prekinem program? Napredek v programu bo izgubljen.')) { state.activeProgram = null; save(); routes.program(id); }
    if (a.dataset.act === 'do') { const d = +a.dataset.d, pl = p.day(d); startSession({ title: pl.title, items: pl.items, programId: active ? id : null, day: d }); }
  };
};
function exMusclesCard(ex) {
  const m = EX_REGIONS[ex.id]; if (!m) return '';
  return `<section class="card ex-mus"><div class="map-pair">${exerciseMapSvg(ex.id, 'front')}${exerciseMapSvg(ex.id, 'back')}</div>
    <div><h3>Mišice pri tej vaji</h3><div class="mus-list">${m.p.map((r) => `<span class="mp">● ${regionName(r, exLang)}</span>`).join('')}${m.s.map((r) => `<span class="ms">● ${regionName(r, exLang)}</span>`).join('')}</div>
    <small class="muted"><b class="mp">●</b> glavne · <b class="ms">●</b> pomožne</small></div></section>`;
}
function phasesHtml(ex) {
  return '';
  const fr = ex.anim.frames;
  if (fr.length > 6 || fr.every((f) => f.label === fr[0].label)) return '';
  return `<div class="phases">${fr.map((f, i) => `<div class="phase"><div class="ph-img">${frameThumb(ex, i)}</div><span><b>${i + 1}</b>${f.label || ''}</span></div>`).join('<i>→</i>')}</div>`;
}
const setTxt = (it) => (it.max ? (it.sec ? 'do odpovedi (čim dlje)' : 'do odpovedi (čim več)') : `${it.sets} × ${it.sec ? it.sec + ' s' : it.reps + ' ponovitev'}`);
function itemList(items) {
  return `<div class="items">${items.map((it) => { const ex = byId[it.id]; const w = !it.sec && suggestWeight(ex, it.reps); return `<a class="item" href="#exercise/${ex.id}"><div class="thumb">${thumb(ex)}</div><div><b>${ex.name}</b><small>${setTxt(it)}${w ? ` · ${w.text}` : ''}${it.note ? ` · ${esc(it.note)}` : ''}</small></div>${canTrack(ex) ? '<span class="ai">AI</span>' : ''}</a>`; }).join('')}</div>`;
}

// urejevalnik seznama vaj (menjava, odstrani, serije) – uporablja ga sestavljalnik in pregled pred treningom
function editorList(items) {
  return `<div class="items edit">${items.map((it, i) => { const ex = byId[it.id]; const w = !it.sec && suggestWeight(ex, it.reps);
    return `<div class="item"><div class="thumb">${thumb(ex)}</div><div class="item-main"><b>${ex.name}</b>
      <small>${it.max ? setTxt(it) : `<button class="mini" data-ed="sets-" data-i="${i}">−</button> ${it.sets} serije <button class="mini" data-ed="sets+" data-i="${i}">+</button> × ${it.sec ? it.sec + ' s' : it.reps + ' pon.'}`}</small>
      ${w ? `<small class="wt">🏋️ ${w.text}</small>` : ''}${it.note ? `<small class="muted">${esc(it.note)}</small>` : ''}</div>
      <div class="item-act"><button class="mini" data-ed="swap" data-i="${i}" title="Zamenjaj">🔄</button><button class="mini" data-ed="del" data-i="${i}" title="Odstrani">✕</button></div></div>`; }).join('')}
    <button class="btn ghost" data-ed="add">＋ Dodaj vajo</button></div>`;
}
// izbira vaje (za menjavo ali dodajanje)
function pickExercise(title, list) {
  return new Promise((resolve) => {
    const ov = $('#overlay');
    ov.innerHTML = `<div class="sheet"><div class="sheet-body left"><h2>${title}</h2>
      <div class="items">${list.map((e) => `<button class="item" data-pick="${e.id}"><div class="thumb">${thumb(e)}</div><div><b>${e.name}</b><small>${e.muscles.map((m) => MUSCLES[m]).join(' · ')} · ${e.eq.map((q) => EQUIPMENT[q].icon).join(' ') || '🤸'}</small></div>${canTrack(e) ? '<span class="ai">AI</span>' : ''}</button>`).join('') || '<p class="muted">Ni drugih vaj za to mišico s tvojo opremo. Dodaj opremo v profilu.</p>'}</div>
      <button class="btn ghost" data-pick="">Prekliči</button></div></div>`;
    ov.classList.add('show');
    ov.onclick = (e) => { const b = e.target.closest('[data-pick]'); if (!b) return; ov.onclick = null; ov.classList.remove('show'); ov.innerHTML = ''; resolve(b.dataset.pick ? byId[b.dataset.pick] : null); };
  });
}
async function editAction(items, a, i, goal) {
  const it = items[i];
  if (a === 'sets-' && it.sets > 1) it.sets--;
  if (a === 'sets+' && it.sets < 8) it.sets++;
  if (a === 'del') items.splice(i, 1);
  if (a === 'swap') { const ex = await pickExercise('Zamenjaj: ' + byId[it.id].name, alternatives(byId[it.id], state.equipment)); if (ex) items[i] = { ...itemFor(ex, it.sets, goal), rest: it.rest }; }
  if (a === 'add') { const ex = await pickExercise('Dodaj vajo', availableFor(state.equipment).filter((e) => !items.some((x) => x.id === e.id))); if (ex) items.push(itemFor(ex, prefs().sets, goal)); }
}

// ================= SESTAVLJALNIK TRENINGA =================
let B = null;
routes.build = () => {
  const P = prefs();
  if (!B) B = { focus: 'chest', exCount: P.exCount, sets: P.sets, goal: P.repGoal, seed: 0, items: null };
  if (!B.items) B.items = buildWorkout(B.focus, { exCount: B.exCount, sets: B.sets, repGoal: B.goal, seed: B.seed });
  app.innerHTML = shell('programs', `
    <header class="ph"><a href="#programs" class="icon-btn">‹</a><h1>Sestavi trening</h1></header>
    <section class="card"><h3>1. Kaj danes treniraš?</h3><div class="focus-grid">${Object.entries(FOCUS).map(([k, f]) => `<button class="focus ${B.focus === k ? 'on' : ''}" data-focus="${k}"><span>${f.icon}</span>${f.short || f.name}</button>`).join('')}</div></section>
    <section class="card"><h3>2. Koliko?</h3>
      <div class="stepper"><span>Število vaj</span><button data-st="ex-">−</button><b>${B.exCount}</b><button data-st="ex+">+</button></div>
      <div class="stepper"><span>Serij na vajo</span><button data-st="sets-">−</button><b>${B.sets}</b><button data-st="sets+">+</button></div>
      <h3 style="margin-top:12px">3. Cilj</h3>
      <div class="goal-pick">${Object.entries(REP_GOALS).map(([k, g]) => `<button class="${B.goal === k ? 'on' : ''}" data-goal="${k}"><b>${g.name}</b><small>${g.range} pon.</small></button>`).join('')}</div>
      <p class="muted small">${REP_GOALS[B.goal].desc}. Počitek med serijami ~${REP_GOALS[B.goal].rest} s.</p>
    </section>
    <section class="card"><div class="card-h"><h3>Tvoj trening · ~${estimateMinutes(B.items)} min</h3><button class="mini" data-st="shuffle">🎲 Druge vaje</button></div>
      ${editorList(B.items)}
      <p class="muted small">🔄 = zamenjaj vajo z drugo za isto mišico · 🏋️ = predlagana teža (zadnji 2 ponovitvi naj bosta težki)</p></section>
    <button class="btn primary big" data-st="go">▶ Začni trening</button>
    <button class="btn ghost" data-st="save">💾 Shrani med »Moji treningi«</button>
    <button class="btn link" data-st="default">Nastavi kot privzeto za programe (${B.exCount} vaj, ${B.sets} serije, ${REP_GOALS[B.goal].name.toLowerCase()})</button>`);
  app.onclick = async (e) => {
    const f = e.target.closest('[data-focus]'); if (f) { B.focus = f.dataset.focus; B.items = null; return routes.build(); }
    const g = e.target.closest('[data-goal]'); if (g) { B.goal = g.dataset.goal; B.items = null; return routes.build(); }
    const ed = e.target.closest('[data-ed]'); if (ed) { await editAction(B.items, ed.dataset.ed, +ed.dataset.i, B.goal); return routes.build(); }
    const st = e.target.closest('[data-st]')?.dataset.st; if (!st) return;
    if (st === 'ex-' && B.exCount > 1) { B.exCount--; B.items = null; }
    if (st === 'ex+' && B.exCount < 10) { B.exCount++; B.items = null; }
    if (st === 'sets-' && B.sets > 1) { B.sets--; B.items.forEach((i) => (i.sets = B.sets)); }
    if (st === 'sets+' && B.sets < 8) { B.sets++; B.items.forEach((i) => (i.sets = B.sets)); }
    if (st === 'shuffle') { B.seed++; B.items = null; }
    if (st === 'go') return startSession({ title: (FOCUS[B.focus].icon + ' ' + (FOCUS[B.focus].short || FOCUS[B.focus].name)), items: B.items.map((i) => ({ ...i })) }, true);
    if (st === 'save') { const name = prompt('Ime treninga:', FOCUS[B.focus].name + ' – moj trening'); if (name) { (state.saved = state.saved || []).push({ name, items: B.items.map((i) => ({ ...i })) }); save(); toast('Shranjeno med »Moji treningi« ✅'); } return; }
    if (st === 'default') { state.prefs = { exCount: B.exCount, sets: B.sets, repGoal: B.goal }; save(); toast('Programi bodo uporabljali te nastavitve ✅'); return; }
    routes.build();
  };
};


// ================= IZZIVI SPRETNOSTI =================
routes.skills = () => {
  const med = skillMedals();
  app.innerHTML = shell('programs', `
    <header class="ph"><h1>Izzivi</h1><div class="seg"><button onclick="location.hash='programs'">Programi</button><button class="on">Izzivi</button><button onclick="location.hash='library'">Vaje</button></div></header>
    <section class="card rank"><div><small class="muted">Tvoj rang</small><h2>${caliRank()}</h2><small class="muted">Vse v <b>eni seriji</b>, šteje samo, kar AI prizna kot pravilno.</small></div>
      <div class="medal-sum"><span>🥇 ${med.gold}</span><span>🥈 ${med.silver}</span><span>🥉 ${med.bronze}</span></div></section>
    ${SKILLS.map((sk) => {
      const ex = byId[sk.ex], best = state.skills[sk.id]?.best || 0, t = skillTier(sk), next = sk.tiers[t];
      const prev = t ? sk.tiers[t - 1] : 0, pct = next ? Math.min(100, ((best - prev) / (next - prev)) * 100) : 100;
      const needs = ex.eq.filter((q) => !state.equipment.includes(q));
      return `<section class="card skill ${t === 3 ? 'gold' : ''}">
        <div class="skill-top"><div class="thumb">${thumb(ex)}</div><div class="skill-info"><b>${sk.icon} ${sk.name}</b><small class="muted">${sk.desc}</small>
          <div class="medals">${sk.tiers.map((v, i) => `<span class="${i < t ? 'on' : ''}">${TIERS[i].icon}<small>${v}${sk.unit || ''}</small></span>`).join('')}</div></div></div>
        <div class="skill-prog"><div class="bar"><i style="width:${pct}%"></i></div><small>Rekord: <b>${best}${sk.unit || ''}</b>${next ? ` · do ${TIERS[t].name.toLowerCase()}a še ${next - best}${sk.unit || ''}` : ' · 👑 vse medalje!'}</small></div>
        ${needs.length ? `<small class="warn-txt">Potrebuješ: ${needs.map((q) => EQUIPMENT[q].name).join(', ')}</small>` : ''}
        <div class="skill-btns"><a class="btn ghost" href="#exercise/${ex.id}">Kako?</a><button class="btn primary" data-skill="${sk.id}">🎯 Poskusi z AI</button></div>
        ${GOALS.find((g) => g.skill === sk.id) ? `<a class="btn link plan-link" href="#program/${GOALS.find((g) => g.skill === sk.id).id}">📈 Načrt treningov, da to dosežeš ›</a>` : ''}
      </section>`;
    }).join('')}`);
  app.onclick = async (e) => {
    const b = e.target.closest('[data-skill]'); if (!b) return;
    const sk = SKILLS.find((x) => x.id === b.dataset.skill), ex = byId[sk.ex];
    const before = state.skills[sk.id]?.best || 0, tBefore = skillTier(sk);
    const target = before >= sk.tiers[2] ? Math.max(sk.tiers[2], before) + 50 : sk.tiers[2];
    const r = await runCoach({ ex, target, setLabel: `Izziv: ${sk.name} · rekord ${before}${sk.unit || ''}` });
    if (r.cancelled) return routes.skills();
    const val = r.hold ? r.okSec : r.correct;
    if (r.reps || r.okSec) recordPractice(ex, r);
    let newTiers = [];
    if (val > before) {
      state.skills[sk.id] = { best: val, date: today() };
      const tAfter = skillTier(sk);
      for (let i = tBefore; i < tAfter; i++) { newTiers.push(TIERS[i]); state.xp += TIERS[i].xp; }
      save();
    }
    routes.skills();
    const ov = $('#overlay');
    ov.innerHTML = `<div class="sheet"><div class="sheet-body">
      <div class="big-medal">${newTiers.length ? newTiers[newTiers.length - 1].icon : val > before ? '🏆' : '💪'}</div>
      <h2>${newTiers.length ? `${newTiers[newTiers.length - 1].name}na medalja!` : val > before ? 'Nov osebni rekord!' : 'Dobra serija!'}</h2>
      <p><b style="font-size:28px">${val}${sk.unit || ''}</b><br><span class="muted">${r.hold ? 'sekund pravilne drže' : `pravilnih od ${r.reps} ponovitev`} · rekord: ${Math.max(val, before)}${sk.unit || ''}</span></p>
      ${newTiers.length ? `<div class="xp-gain">+${newTiers.reduce((a, t) => a + t.xp, 0)} XP</div>` : ''}
      ${r.tips && r.tips.length ? `<div class="tips"><b>Popravi:</b>${r.tips.slice(0, 3).map((t) => `<div>⚠️ ${T(t.m)} <small>(${t.n}×)</small></div>`).join('')}</div>` : ''}
      ${r.recUrl ? `<video src="${r.recUrl}" controls playsinline class="replay"></video>` : ''}
      <button class="btn ghost" data-share-skill>📤 Deli</button>
      <button class="btn primary big" data-ok>Nadaljuj</button></div></div>`;
    ov.classList.add('show');
    if (newTiers.length || val > before) { confetti(); speak(newTiers.length ? `${newTiers[newTiers.length - 1].name}na medalja!` : 'Nov rekord!', true); }
    $('[data-ok]', ov).onclick = () => { ov.classList.remove('show'); ov.innerHTML = ''; announceBadges(); };
    $('[data-share-skill]', ov).onclick = async () => {
      const text = `${sk.icon} ${sk.name}: ${val}${sk.unit || ''} v eni seriji – preverjeno z AI v FitPro AI! Rang: ${caliRank()}`;
      try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('Kopirano'); } } catch { /* */ }
    };
  };
};

// ================= KNJIŽNICA VAJ =================
let libFilter = { q: '', eq: 'all', mu: 'all' };
routes.library = () => {
  const list = EXERCISES.filter((e) => (libFilter.eq === 'all' || (libFilter.eq === 'mine' ? availableFor(state.equipment).includes(e) : libFilter.eq === 'none' ? e.eq.length === 0 : e.eq.includes(libFilter.eq)))
    && (libFilter.mu === 'all' || e.muscles.includes(libFilter.mu)) && e.name.toLowerCase().includes(libFilter.q.toLowerCase()));
  app.innerHTML = shell('programs', `
    <header class="ph"><h1>Vaje</h1><div class="seg"><button onclick="location.hash='programs'">Programi</button><button onclick="location.hash='skills'">Izzivi</button><button class="on">Vaje</button></div></header>
    <div class="lib-top"><input class="search" placeholder="🔍 Išči vajo…" value="${esc(libFilter.q)}" id="q"><button class="mini" data-lang="${exLang === 'sl' ? 'en' : 'sl'}">${exLang === 'sl' ? '🇬🇧 EN' : '🇸🇮 SL'}</button></div>
    <div class="chips">${[['all', 'Vse'], ['mine', '✓ Moja oprema'], ...Object.entries(EQUIPMENT).filter(([k]) => k !== 'mat').map(([k, v]) => [k, v.icon + ' ' + v.name])].map(([k, n]) => `<button data-feq="${k}" class="${libFilter.eq === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div class="chips">${[['all', 'Vse mišice'], ...Object.entries(MUSCLES)].map(([k, n]) => `<button data-fmu="${k}" class="${libFilter.mu === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div class="lib">${list.map((e) => `<a class="lib-card" href="#exercise/${e.id}"><div class="thumb">${thumb(e)}</div><b>${e.name}</b><small>${e.muscles.map((m) => MUSCLES[m]).slice(0, 2).join(' · ')}</small>${canTrack(e) ? '<span class="ai">AI</span>' : ''}</a>`).join('') || '<p class="muted">Ni zadetkov.</p>'}</div>`);
  $('#q').oninput = (e) => { libFilter.q = e.target.value; const pos = e.target.selectionStart; routes.library(); const q = $('#q'); q.focus(); q.setSelectionRange(pos, pos); };
  app.onclick = (e) => {
    const lg = e.target.closest('[data-lang]'); if (lg) return setExLang(lg.dataset.lang);
    const a = e.target.closest('[data-feq]'); if (a) { libFilter.eq = a.dataset.feq; routes.library(); }
    const m = e.target.closest('[data-fmu]'); if (m) { libFilter.mu = m.dataset.fmu; routes.library(); }
  };
};
routes.exercise = (id) => {
  const e = byId[id]; if (!e) return go('library');
  const pr = state.prs[id];
  app.innerHTML = shell('programs', `
    <header class="ph"><a href="javascript:history.back()" class="icon-btn">‹</a><h1>${e.name}</h1></header>
    <div class="anim-box"><div class="anim" data-anim="${e.id}"></div><div class="anim-label"></div><div class="anim-ctrl"><button data-speed="0.5">0.5×</button><button data-speed="1" class="on">1×</button></div></div>
    ${phasesHtml(e)}
    ${exMusclesCard(e)}
    <div class="tags">${e.muscles.map((m) => `<span>${MUSCLES[m]}</span>`).join('')}<span>${'★'.repeat(e.level)}${'☆'.repeat(3 - e.level)}</span>${e.eq.map((q) => `<span>${EQUIPMENT[q].icon} ${EQUIPMENT[q].name}</span>`).join('') || '<span>🤸 Brez opreme</span>'}</div>
    ${canTrack(e) ? `<button class="btn primary big" data-act="ai">🤖 Preizkusi z AI trenerjem</button><p class="muted small center">Kamera: ${e.cam === 'front' ? 'od spredaj' : 'bočno'} · AI šteje ${e.type === 'time' ? 'čas s pravilno držo' : 'samo pravilne ponovitve'}</p>` : '<p class="muted small">Ta vaja nima AI preverjanja (kardio naprava).</p>'}
    ${pr ? `<div class="card pr">🏆 Osebni rekord: <b>${pr} ${e.type === 'time' ? 's' : 'ponovitev'}</b></div>` : ''}
    ${progressCard(e)}
    ${e.load ? `<div class="card weight"><small class="muted">PREDLAGANA TEŽA (${REP_GOALS[prefs().repGoal].range} ponovitev)</small><div class="wrow"><b>${suggestWeight(e, REP_GOALS[prefs().repGoal].reps).text}</b></div><small class="muted">${suggestWeight(e, REP_GOALS[prefs().repGoal].reps).why}</small></div>` : ''}
    <section class="card howto"><h3>Kako pravilno</h3><ol class="steps">${e.steps.map((s) => `<li>${s}</li>`).join('')}</ol></section>
    ${alternatives(e, state.equipment).length ? `<section class="card"><h3>Podobne vaje (alternative)</h3>${itemList(alternatives(e, state.equipment).slice(0, 5).map((x) => itemFor(x, 3, prefs().repGoal)))}</section>` : ''}
    <section class="card"><h3>⚠️ Pogoste napake</h3><ul class="mistakes">${e.mistakes.map((s) => `<li>${s}</li>`).join('')}</ul></section>`);
  mountAnims();
  app.onclick = async (ev) => {
    const sp = ev.target.closest('[data-speed]');
    if (sp) { animators.forEach((a) => (a.speed = +sp.dataset.speed)); $$('[data-speed]').forEach((b) => b.classList.toggle('on', b === sp)); }
    if (ev.target.closest('[data-act="ai"]')) {
      stopAnims();
      const target = e.type === 'time' ? 30 : 10;
      const r = await runCoach({ ex: e, target, setLabel: 'Prosti trening' });
      if (!r.cancelled && (r.reps || r.okSec)) recordPractice(e, r);
      routes.exercise(id);
      if (!r.cancelled) showSetResult(e, r, null);
    }
  };
};
function lineChart(pts, unit) {
  if (pts.length < 2) return '';
  const vs = pts.map((p) => p.v), mn = Math.min(...vs), mx = Math.max(...vs), rg = mx - mn || 1;
  const P = pts.map((p, i) => [12 + (i / (pts.length - 1)) * 276, 82 - ((p.v - mn) / rg) * 64]);
  return `<svg viewBox="0 0 300 100" class="wchart"><polyline points="${P.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#c6ff3d" stroke-width="2.5" stroke-linejoin="round"/>${P.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="#c6ff3d"/>${i === 0 || i === P.length - 1 ? `<text x="${p[0]}" y="${p[1] - 8}" fill="#aab" font-size="10" text-anchor="middle">${pts[i].v}</text>` : ''}`).join('')}<text x="290" y="97" fill="#667" font-size="9" text-anchor="end">${unit}</text></svg>`;
}
function progressCard(ex) {
  const pg = progressOf(ex), ss = sessionsOf(ex.id).slice(-6).reverse();
  if (!pg) return '';
  const rc = recommend(ex, prefs().repGoal);
  return `<section class="card"><div class="card-h"><h3>📈 Tvoj napredek</h3><span class="${pg.pct >= 0 ? 'up' : 'down'}">${pg.pct >= 0 ? '+' : ''}${pg.pct}%</span></div>
    ${lineChart(pg.pts, pg.unit)}
    ${ss.map((x) => `<div class="pr-row"><small class="muted">${fmtDate(x.date)}${x.sets.some((y) => y.test) ? ' · test' : ''}</small><small>${x.sets.map((y) => y.sec ? y.sec + ' s' : (y.kg ? y.kg + ' kg × ' : '') + y.reps).join(' · ')}</small></div>`).join('')}
    <div class="next-rec">🎯 Naslednjič: <b>${rc.kg ? fmtLoad(rc.kind, rc.kg) + ' × ' + rc.reps : rc.sec ? rc.sec + ' s' : rc.reps ? rc.reps + ' ponovitev' : '–'}</b><br><small class="muted">${rc.why || ''}</small></div></section>`;
}
function recordPractice(ex, r) {
  const correct = r.hold ? 0 : r.correct;
  logSet(ex.id, r.hold ? { sec: r.okSec, targetSec: r.okSec } : { kg: 0, reps: correct, target: correct });
  const entry = { date: today(), ts: Date.now(), title: 'Vadba: ' + ex.name, durationSec: r.hold ? r.okSec + r.badSec : r.reps * 3, kcal: Math.round((ex.met * state.profile.weight * ((r.hold ? r.okSec : r.reps * 3) / 3600))), verified: true, correctReps: correct, totalReps: r.hold ? 0 : r.reps, score: r.score, exercises: [{ id: ex.id, sets: [{ reps: r.reps, correct, sec: r.okSec }] }], practice: true };
  state.history.push(entry);
  state.xp += correct * 2 + (r.okSec || 0);
  updatePR(ex, r.hold ? r.okSec : correct);
  save(); announceBadges();
}
function updatePR(ex, v) { if (v && v > (state.prs[ex.id] || 0)) { const had = state.prs[ex.id]; state.prs[ex.id] = v; if (had) toast(`🏆 Nov osebni rekord: ${ex.name} – ${v}`); } }

// ================= TRENING (seja) =================
let S = null;
function startSession({ title, items, programId = null, day = null, test = false }, skipIntro = false) {
  if (!items || !items.length) return toast('Za ta trening ni na voljo vaj s tvojo opremo.');
  S = { title, items: items.map((i) => ({ ...i })), programId, day, test, idx: 0, set: 0, results: [], start: null, kg: {} };
  if (skipIntro) beginSession(); else go('intro');
}
function beginSession() {
  S.results = S.items.map((i) => ({ id: i.id, sets: [] }));
  S.start = Date.now();
  go('session');
}
routes.intro = () => {
  if (!S) return go('home');
  app.innerHTML = `<main class="page session">
    <header class="ph"><button class="icon-btn" data-act="back">‹</button><h1>${esc(S.title)}</h1></header>
    <p class="muted">${S.items.length} vaj · ~${estimateMinutes(S.items)} min. Vaje lahko zamenjaš, odstraniš ali dodaš in spremeniš število serij.</p>
    ${editorList(S.items)}
    <button class="btn primary big" data-act="go">▶ Začni (z AI trenerjem in navodili)</button>
    <button class="btn ghost" data-act="log">📝 Samo hitro beleženje (teža × ponovitve)</button></main>`;
  app.onclick = async (e) => {
    const ed = e.target.closest('[data-ed]'); if (ed) { await editAction(S.items, ed.dataset.ed, +ed.dataset.i, prefs().repGoal); return routes.intro(); }
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'back') history.back();
    if (a === 'go') { if (!S.items.length) return toast('Dodaj vsaj eno vajo'); beginSession(); }
    if (a === 'log') { const s0 = S; S = null; LG = { title: s0.title, items: s0.items.map((it) => newLogItem(byId[it.id], it.sets)), start: Date.now(), programDay: s0.programId && state.activeProgram?.id === s0.programId ? s0.day : null }; go('log'); }
  };
};
routes.session = () => {
  if (!S) return go('home');
  if (S.idx >= S.items.length) return finishSession();
  if (!S.start) return go('intro');
  const it = S.items[S.idx], ex = byId[it.id];
  S.rec = S.rec || {};
  if (!S.rec[S.idx + ':' + it.id]) {
    const rc = recommend(ex, prefs().repGoal);
    S.rec[S.idx + ':' + it.id] = rc;
    if (!it.max && !it.test) { if (rc.reps) it.reps = rc.reps; if (rc.sec) it.sec = rc.sec; }
    if (rc.kg != null && S.kg[it.id] == null) S.kg[it.id] = rc.kg;
  }
  const rc = S.rec[S.idx + ':' + it.id];
  const tgt = it.test ? (it.sec ? 'TEST: čim dlje' : 'TEST: čim več ponovitev') : it.max ? (it.sec ? 'čim dlje (do odpovedi)' : 'čim več (do odpovedi)') : it.sec ? `${it.sec} s` : `${it.reps} ponovitev`;
  const w = ex.load && S.kg[it.id] != null ? { kind: ex.load.kind, why: it.test ? 'Testna teža: naredi čim več pravilnih ponovitev (največ ~15). Ustavi se, ko tehnika popusti.' : rc.why } : null;
  app.innerHTML = `<main class="page session">
    <header class="ph"><button class="icon-btn" data-act="quit">✕</button><div class="sess-prog"><i style="width:${(S.idx / S.items.length) * 100}%"></i></div><span class="muted">${S.idx + 1}/${S.items.length}</span></header>
    <div class="anim-box big"><div class="anim" data-anim="${ex.id}"></div><div class="anim-label"></div></div>
    ${phasesHtml(ex)}
    ${exMusclesCard(ex)}
    <div class="ex-head"><h1>${ex.name}</h1><button class="mini" data-act="swap">🔄 Zamenjaj</button></div>
    <p class="center set-info">Serija <b>${S.set + 1}/${it.sets}</b> · <b>${tgt}</b>${it.note ? `<br><small class="muted">${esc(it.note)}</small>` : ''}</p>
    ${!w && rc.why && !it.test ? `<p class="muted small center">💡 ${rc.why}</p>` : ''}
    ${it.test ? '<div class="card test-note">📏 <b>Testni dan:</b> ogrej se 5 min, nato naredi <b>eno serijo čim več pravilnih ponovitev</b>. Ne do bolečine – ustavi se, ko tehnika popusti.</div>' : ''}
    ${w ? `<div class="card weight"><div><small class="muted">${it.test ? 'TESTNA TEŽA' : 'PREDLAGANA TEŽA'}${rc.lo ? ` · razpon ${rc.lo}–${rc.hi}` : ''}</small><div class="wrow"><button class="mini" data-act="kg-">−</button><b>${fmtLoad(w.kind, S.kg[it.id])}</b><button class="mini" data-act="kg+">+</button></div><small class="muted">${w.why}</small></div></div>` : ''}
    <section class="card howto"><h3>Kako pravilno</h3><ol class="steps">${ex.steps.map((s) => `<li>${s}</li>`).join('')}</ol></section>
    <div class="set-dots">${[...Array(it.sets)].map((_, i) => { const r = S.results[S.idx].sets[i]; return `<i class="${r ? (r.verified ? 'v' : 'm') : ''} ${i === S.set ? 'cur' : ''}"></i>`; }).join('')}</div>
    ${canTrack(ex) ? `<button class="btn primary big" data-act="ai">🤖 Začni z AI trenerjem</button>` : ''}
    ${ex.type === 'time' ? `<button class="btn ${canTrack(ex) ? 'ghost' : 'primary big'}" data-act="timer">⏱ Odštevaj ${it.sec} s (brez kamere)</button>` : `<button class="btn ghost" data-act="manual">✔ Opravil brez kamere</button>`}
    ${canTrack(ex) ? '<p class="muted small center">Za odklep družbenih omrežij štejejo samo ponovitve, preverjene s kamero.</p>' : ''}
    <details class="card"><summary>⚠️ Pogoste napake</summary><ul class="mistakes">${ex.mistakes.map((s) => `<li>${s}</li>`).join('')}</ul></details>
    <button class="btn link" data-act="skip">Preskoči vajo ›</button>
  </main>`;
  mountAnims();
  app.onclick = async (e) => {
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'quit') { if (confirm('Končam trening? Opravljene serije bodo shranjene.')) finishSession(); }
    if (a === 'skip') { S.idx++; S.set = 0; routes.session(); }
    if (a === 'swap') { const nx = await pickExercise('Zamenjaj: ' + ex.name, alternatives(ex, state.equipment)); if (nx) { S.items[S.idx] = { ...itemFor(nx, it.sets, prefs().repGoal), rest: it.rest, test: it.test }; S.results[S.idx] = { id: nx.id, sets: [] }; S.set = 0; } return routes.session(); }
    if (a === 'kg-' || a === 'kg+') { S.kg[it.id] = adjustStep(ex, S.kg[it.id], a === 'kg+' ? 1 : -1); return routes.session(); }
    if (a === 'manual') { stopAnims(); const L = await logSheet(ex, it, { reps: it.test || it.max ? null : it.reps }); if (!L) return routes.session(); recordSet({ reps: L.reps, correct: 0, verified: false, kg: L.kg, feel: L.feel }); }
    if (a === 'timer') { stopAnims(); await timerScreen(it.sec, ex); const L = await logSheet(ex, it, { sec: it.sec }); recordSet({ sec: L ? L.sec : it.sec, verified: false, feel: L?.feel }); }
    if (a === 'ai') {
      stopAnims();
      const target = it.max || it.test ? 999 : it.sec || it.reps;
      const r = await runCoach({ ex, target, setLabel: `Serija ${S.set + 1}/${it.sets}${it.max || it.test ? ' · čim več – pritisni »Končaj«, ko ne moreš več' : ''}` });
      if (r.cancelled) return routes.session();
      const setRes = r.hold ? { sec: r.okSec, verified: true, score: r.score, correct: 0 } : { reps: r.reps, correct: r.correct, verified: true, score: r.score };
      await showSetResult(ex, r, setRes);
      const L = await logSheet(ex, it, r.hold ? { sec: r.okSec, ai: `AI: ${r.okSec} s pravilne drže` } : { reps: r.correct, ai: `AI je preštel ${r.correct} pravilnih od ${r.reps}` });
      if (L) { setRes.kg = L.kg; setRes.feel = L.feel; if (L.reps != null) setRes.loggedReps = L.reps; if (L.sec != null) setRes.sec = L.sec; }
      recordSet(setRes);
    }
  };
};
// vpis serije: ponovitve, teža in občutek → osnova za izračun naslednjega treninga
function logSheet(ex, it, pre = {}) {
  return new Promise((resolve) => {
    const ov = $('#overlay');
    const timed = !!it.sec || ex.type === 'time';
    let n = timed ? (pre.sec ?? it.sec ?? 30) : (pre.reps ?? it.reps ?? 10);
    let kg = ex.load ? (S.kg[it.id] ?? 0) : null;
    let feel = 'ok';
    const render = () => {
      ov.innerHTML = `<div class="sheet"><div class="sheet-body"><h2>Vpiši serijo</h2><p class="muted">${ex.name} · serija ${S.set + 1}/${it.sets}${pre.ai ? `<br><b class="ai-note">🤖 ${pre.ai}</b>` : ''}</p>
        <small class="muted">${timed ? 'SEKUND' : 'PONOVITEV'}${!timed && !it.test && !it.max ? ` (cilj ${it.reps})` : ''}</small>
        <div class="wrow big"><button class="mini" data-r="n-">−</button><b>${n}</b><button class="mini" data-r="n+">+</button></div>
        ${ex.load ? `<small class="muted">TEŽA</small><div class="wrow"><button class="mini" data-r="k-">−</button><b>${fmtLoad(ex.load.kind, kg)}</b><button class="mini" data-r="k+">+</button></div>` : ''}
        <small class="muted">KAKO TEŽKO JE BILO?</small>
        <div class="feel">${[['easy', '😌', 'Lahko', 'še 4+ ponovitve'], ['ok', '💪', 'Ravno prav', 'še 1–3'], ['hard', '🥵', 'Do odpovedi', 'nič več']].map(([k, ic, t, d]) => `<button class="${feel === k ? 'on' : ''}" data-f="${k}"><span>${ic}</span><b>${t}</b><small>${d}</small></button>`).join('')}</div>
        <button class="btn primary big" data-r="ok">💾 Shrani serijo</button></div></div>`;
    };
    render(); ov.classList.add('show');
    ov.onclick = (e) => {
      const f = e.target.closest('[data-f]'); if (f) { feel = f.dataset.f; return render(); }
      const r = e.target.closest('[data-r]')?.dataset.r; if (!r) return;
      const st = timed ? 5 : 1;
      if (r === 'n-') n = Math.max(0, n - st); if (r === 'n+') n += st;
      if (r === 'k-') kg = adjustStep(ex, kg, -1); if (r === 'k+') kg = adjustStep(ex, kg, 1);
      if (r === 'ok') { ov.onclick = null; ov.classList.remove('show'); ov.innerHTML = ''; if (kg != null) S.kg[it.id] = kg; return resolve(timed ? { sec: n, kg, feel } : { reps: n, kg, feel }); }
      render();
    };
  });
}
function recordSet(res) {
  const it = S.items[S.idx], ex = byId[it.id];
  const doneReps = res.loggedReps ?? (res.verified ? res.correct : res.reps);
  if (res.kg == null && S.kg[it.id] != null && ex.load) res.kg = S.kg[it.id];
  logSet(ex.id, it.sec || ex.type === 'time' ? { sec: res.sec || 0, targetSec: it.test ? 0 : it.sec, feel: res.feel, test: !!it.test } : { kg: res.kg || 0, reps: doneReps || 0, target: it.test || it.max ? doneReps : it.reps, feel: res.feel, test: !!it.test });
  if (it.test) {
    state.baseline = state.baseline || {};
    state.baseline[ex.id] = ex.type === 'time' ? { sec: res.sec || 0, date: today() } : ex.load ? { rm: Math.round(epley1RM(res.kg || 0, doneReps || 0) * 10) / 10, kg: res.kg, reps: doneReps, date: today() } : { reps: doneReps || 0, date: today() };
    save();
  }
  S.results[S.idx].sets.push(res);
  updatePR(ex, res.sec || doneReps || 0);
  // serija do odpovedi, preverjena z AI → posodobi rekord za cilj/izziv
  const skillId = it.skill;
  if (skillId && res.verified) {
    const v = res.sec || res.correct || 0, b = state.skills[skillId]?.best || 0;
    if (v > b) { state.skills[skillId] = { best: v, date: today() }; save(); toast(`🏆 Nov rekord: ${v}${it.sec ? ' s' : ''}! Načrt se prilagodi.`); }
  }
  S.set++;
  const last = S.set >= it.sets;
  if (last) { S.idx++; S.set = 0; }
  if (S.idx >= S.items.length) return finishSession();
  restScreen(last ? S.items[S.idx] : it, it.rest ?? state.settings.restSec);
}
function showSetResult(ex, r, setRes) {
  return new Promise((resolve) => {
    const ov = $('#overlay');
    const good = r.score >= 70;
    ov.innerHTML = `<div class="sheet"><div class="sheet-body">
      <div class="score-ring ${good ? 'good' : 'bad'}" style="--p:${r.score}"><b>${r.score}%</b><small>tehnika</small></div>
      <h2>${good ? 'Odlična serija! 💪' : 'Dobro, a lahko bolje'}</h2>
      ${r.hold ? `<p><b>${r.okSec} s</b> pravilne drže · ${r.badSec} s napačne</p>` : `<p><b>${r.correct}</b> pravilnih od <b>${r.reps}</b> ponovitev</p>`}
      ${r.tips && r.tips.length ? `<div class="tips"><b>Popravi:</b>${r.tips.slice(0, 3).map((t) => `<div>⚠️ ${T(t.m)} <small>(${t.n}×)</small></div>`).join('')}</div>` : ''}
      ${r.recUrl ? `<video src="${r.recUrl}" controls playsinline class="replay"></video><a class="btn ghost" download="fitpro-${ex.id}.webm" href="${r.recUrl}">💾 Shrani posnetek</a>` : ''}
      <button class="btn primary big" data-ok>Nadaljuj</button></div></div>`;
    ov.classList.add('show');
    if (good) confetti();
    $('[data-ok]', ov).onclick = () => { ov.classList.remove('show'); ov.innerHTML = ''; resolve(); };
  });
}
function timerScreen(sec, ex) {
  return new Promise((resolve) => {
    const ov = $('#overlay');
    ov.innerHTML = `<div class="sheet"><div class="sheet-body"><h2>${ex.name}</h2><div class="anim-box"><div class="anim" data-anim="${ex.id}"></div><div class="anim-label"></div></div><div class="timer-big">${sec}</div><button class="btn ghost" data-stop>Končaj</button></div></div>`;
    ov.classList.add('show'); mountAnims(ov);
    let left = sec;
    const iv = setInterval(() => {
      left--; $('.timer-big', ov).textContent = left;
      if (left <= 3 && left > 0) { speak(String(left), true); vibrate(30); }
      if (left <= 0) done();
    }, 1000);
    const done = () => { clearInterval(iv); stopAnims(); speak('Konec', true); ov.classList.remove('show'); ov.innerHTML = ''; resolve(); };
    $('[data-stop]', ov).onclick = done;
  });
}
function restScreen(nextIt, sec) {
  const ex = byId[nextIt.id];
  app.innerHTML = `<main class="page session rest-screen"><h2 class="center muted">Počitek</h2>
    <div class="rest-ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" class="bg"/><circle cx="50" cy="50" r="44" class="fg" id="rr"/></svg><b id="rt">${sec}</b></div>
    <div class="rest-btns"><button class="btn ghost" data-r="15">+15 s</button><button class="btn primary" data-r="skip">Preskoči</button></div>
    <section class="card next"><small class="muted">NASLEDNJE</small><div class="item"><div class="thumb">${thumb(ex)}</div><div><b>${ex.name}</b><small>${nextIt.sec ? nextIt.sec + ' s' : nextIt.reps + ' ponovitev'}</small></div></div></section></main>`;
  let total = sec, left = sec;
  const C = 2 * Math.PI * 44;
  const upd = () => { $('#rt').textContent = left; $('#rr').style.strokeDasharray = C; $('#rr').style.strokeDashoffset = C * (1 - left / total); };
  upd();
  const iv = setInterval(() => { left--; if (left <= 3 && left > 0) vibrate(25); if (left <= 0) { end(); return; } upd(); }, 1000);
  const end = () => { clearInterval(iv); if (location.hash === '#session') routes.session(); };
  app.onclick = (e) => { const r = e.target.closest('[data-r]')?.dataset.r; if (r === 'skip') end(); if (r === '15') { left += 15; total += 15; upd(); } };
  const onHash = () => { clearInterval(iv); window.removeEventListener('hashchange', onHash); };
  window.addEventListener('hashchange', onHash);
}
async function finishSession() {
  const s = S; S = null;
  const dur = Math.round((Date.now() - s.start) / 1000);
  let correct = 0, total = 0, verifiedSets = 0, allSets = 0, kcal = 0;
  for (const r of s.results) {
    const ex = byId[r.id];
    for (const st of r.sets) {
      allSets++; if (st.verified) verifiedSets++;
      correct += st.correct || 0; if (st.verified && st.reps) total += st.reps;
      const secs = st.sec || (st.reps || 0) * 3;
      kcal += ex.met * state.profile.weight * (secs / 3600) * 1.15;
    }
  }
  if (!allSets) { go('home'); return; }
  const holdScore = s.results.flatMap((r) => r.sets).filter((x) => x.verified && x.sec).map((x) => x.score);
  const score = total ? Math.round((correct / total) * 100) : holdScore.length ? Math.round(holdScore.reduce((a, b) => a + b, 0) / holdScore.length) : 0;
  const verified = verifiedSets > 0;
  if (s.test) { state.setup = { ...(state.setup || {}), scanned: true, tested: true }; }
  const entry = { date: today(), ts: Date.now(), programId: s.programId, day: s.day, title: s.title, durationSec: dur, kcal: Math.round(kcal), verified, correctReps: correct, totalReps: total, score, exercises: s.results.filter((r) => r.sets.length) };
  state.history.push(entry);
  const xp = 50 + correct * 2 + verifiedSets * 5;
  state.xp += xp;
  if (s.programId && state.activeProgram?.id === s.programId) {
    state.activeProgram.done[s.day] = true;
    const prog = programById[s.programId];
    const workDays = [...Array(prog.days).keys()].filter((d) => !prog.day(d).rest);
    if (workDays.every((d) => state.activeProgram.done[d]) || s.day >= prog.days - 1) {
      if (prog.days >= 90) state.badges._c90 = today(); else state.badges._c30 = today();
      toast(`👑 Program »${prog.name}« zaključen!`, 4000);
    }
  }
  // odklep družbenih omrežij
  const B = state.blocker;
  let unlockMsg = '';
  if (B.enabled) {
    const holdSec = s.results.flatMap((r) => r.sets).filter((x) => x.verified && x.sec).reduce((t, x) => t + x.sec, 0);
    // ponovitve s kamero ALI (za vaje drže) sekunde pravilne drže: 1 ponovitev = 2 s
    const pass = score >= B.minScore && (correct >= B.minCorrectReps || (!total && holdSec >= B.minCorrectReps * 2));
    if (pass) {
      await grantUnlock();
      unlockMsg = `<div class="unlock ok">🔓 Družbena omrežja odklenjena do <b>${fmtTime(B.unlockedUntil)}</b></div>`;
    } else {
      unlockMsg = `<div class="unlock no">🔒 Za odklep potrebuješ vsaj <b>${B.minCorrectReps}</b> pravilnih ponovitev (preverjenih s kamero) in ${B.minScore}% tehniko. Ta trening: ${correct} pravilnih, ${score}%.</div>`;
    }
  }
  save();
  app.innerHTML = `<main class="page finish">
    <div class="trophy">🏆</div><h1 class="center">Trening opravljen!</h1><p class="center muted">${esc(s.title)}</p>
    <div class="fin-grid"><div><b>${Math.floor(dur / 60)}:${String(dur % 60).padStart(2, '0')}</b><small>čas</small></div><div><b>${Math.round(kcal)}</b><small>kcal</small></div>
      <div><b>${correct}</b><small>pravilnih ponovitev</small></div><div><b>${verified ? score + '%' : '–'}</b><small>tehnika</small></div></div>
    <div class="xp-gain">+${xp} XP</div>
    ${s.test ? `<section class="card left"><h3>📏 Tvoji rezultati</h3>${s.results.filter((r) => state.baseline?.[r.id]).map((r) => { const ex = byId[r.id], b = state.baseline[r.id], rc = recommend(ex, prefs().repGoal);
      return `<div class="pr-row"><span><b>${ex.name}</b><br><small class="muted">${b.rm ? `${b.kg} kg × ${b.reps} → moč (1RM) ≈ <b>${b.rm} kg</b>` : b.sec ? `${b.sec} s` : `${b.reps} ponovitev`}</small></span><small class="muted right">naslednjič:<br><b>${rc.kg ? fmtLoad(rc.kind, rc.kg) + ' × ' + rc.reps : rc.sec ? rc.sec + ' s' : (rc.reps || '–') + ' pon.'}</b></small></div>`; }).join('')}
      <p class="muted small">Teže in ponovitve se po vsakem treningu samodejno prilagajajo. Ponovni test čez 6 tednov.</p></section>` : ''}
    ${verified ? '<div class="verified">🤖 Trening preverjen z AI</div>' : '<div class="unverified">Trening ni bil preverjen s kamero</div>'}
    ${unlockMsg}
    <button class="btn primary big" onclick="location.hash='home'">Domov</button>
    <button class="btn ghost" data-share>📤 Deli rezultat</button></main>`;
  confetti(); speak('Trening opravljen! Bravo!', true); reschedule();
  setTimeout(announceBadges, 1200);
  $('[data-share]').onclick = async () => {
    const text = `Pravkar sem opravil trening »${s.title}« v FitPro AI 💪 ${correct} pravilnih ponovitev, ${score}% tehnika, ${Math.round(kcal)} kcal. 🔥 Niz: ${streak()} dni`;
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('Kopirano v odložišče'); } } catch { /* */ }
  };
}

// ================= SKENER OPREME =================
routes.scan = (mode) => {
  const setupMode = mode === 'setup';
  app.innerHTML = shell('scan', `
    <header class="ph">${setupMode ? '<a href="#setup" class="icon-btn">‹</a>' : ''}<h1>📸 ${setupMode ? 'Poslikaj svoj fitnes' : 'Skener opreme'}</h1></header>
    ${setupMode ? `<div class="card setup-scan"><p style="margin:0"><b>Korak 1/2</b> · Slikaj napravo za napravo ali naloži več slik iz galerije. Vse prepoznano se shrani v tvojo opremo, ko tapneš <b>Končal sem</b>.</p>
      <div class="tags" id="mineq">${state.equipment.map((q) => `<span>${EQUIPMENT[q].icon} ${EQUIPMENT[q].name}</span>`).join('') || '<span>še nič</span>'}</div>
      <button class="btn primary" data-setup-next>✅ Končal sem – naprej na testni dan</button></div>` : ''}
    <p class="muted">Poslikaj vsako napravo v fitnesu ali izberi <b>več slik iz galerije naenkrat</b>. AI pregleda vse slike in sestavi seznam opreme, ki jo imaš – nato ti predlaga samo vaje zanjo.</p>
    <div class="scan-box"><video playsinline muted autoplay id="sv"></video><div class="scan-frame"></div><canvas id="sc" hidden></canvas><img id="si" hidden></div>
    <div class="scan-btns"><label class="btn ghost">🖼 Dodaj slike iz galerije<input type="file" accept="image/*" id="sf" multiple hidden></label><button class="btn primary big" id="shot">📸 Poslikaj</button></div>
    <p class="muted small" id="scan-cnt">Dodaš lahko poljubno slik – vse se seštejejo v en seznam opreme.</p>
    <div class="scan-thumbs" id="sth"></div><div id="scan-res"></div>`);
  let stream = null;
  const v = $('#sv');
  navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'environment' }, audio: false }).then((s) => { stream = s; v.srcObject = s; }).catch(() => { $('.scan-box').classList.add('nocam'); });
  const stop = () => stream && stream.getTracks().forEach((t) => t.stop());
  const onHash = () => { stop(); window.removeEventListener('hashchange', onHash); };
  window.addEventListener('hashchange', onHash);
  // vse slike te seje se seštevajo: AI sestavi skupen seznam opreme v fitnesu
  const S = { best: {}, raw: [], n: 0, busy: Promise.resolve() };
  const th = $('#sth');
  const addThumb = (url) => { const i = S.n++; th.insertAdjacentHTML('beforeend', `<div class="sth" id="sth${i}"><img src="${url}"><span>…</span></div>`); return i; };
  const runOne = async (i, src) => {
    const res = $('#scan-res');
    const prog = (t) => { let el = $('#sp'); if (!el && res) { res.innerHTML = `<div class="card center"><div class="spinner"></div><p id="sp"></p></div>`; el = $('#sp'); } if (el) el.textContent = t; };
    prog(`Analiziram sliko ${i + 1}…`);
    const { classifyImage } = await import('./scanner.js');
    const out = await classifyImage(src, (p) => prog(`Prenašam AI model (samo prvič)… ${Math.round(p * 100)} %`));
    for (const f of out.found) if (!S.best[f.eq] || S.best[f.eq].score < f.score) S.best[f.eq] = f;
    S.raw.push(...out.raw);
    const tag = th.querySelector(`#sth${i} span`);
    if (tag) { tag.textContent = out.found.length ? out.found.map((f) => EQUIPMENT[f.eq].icon).join('') : '–'; tag.parentElement.classList.add(out.found.length ? 'ok' : 'no'); }
  };
  const queue = (i, src) => {
    S.busy = S.busy.then(() => runOne(i, src)).then(() => {
      state.badges._scan = today(); save(); announceBadges();
      if (!$('#scan-res')?.isConnected) return;
      $('#scan-cnt').textContent = `${S.n} ${S.n === 1 ? 'slika' : S.n < 5 ? 'slike' : 'slik'} · ${Object.keys(S.best).length} kosov opreme`;
      showScanResult({ found: Object.values(S.best).sort((a, b) => b.score - a.score), raw: [...S.raw].sort((a, b) => b.score - a.score) });
    }).catch((err) => { const res = $('#scan-res'); if (!res?.isConnected) return; res.innerHTML = `<div class="card"><p>⚠️ ${esc(err.message)}</p>${manualEq(Object.keys(S.best))}<div id="scan-ex"></div></div>`; bindScan(Object.keys(S.best)); });
  };
  $('[data-setup-next]') && ($('[data-setup-next]').onclick = () => {
    for (const k of Object.keys(S.best)) if (!state.equipment.includes(k)) state.equipment.push(k);
    state.setup = { ...(state.setup || {}), scanned: true }; save(); stop(); go('setup');
  });
  $('#shot').onclick = () => {
    if (!v.videoWidth) { toast('Kamera ni na voljo – izberi slike iz galerije'); return; }
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
    vibrate(30); queue(addThumb(c.toDataURL('image/jpeg', 0.7)), c);
    toast('Slika dodana – slikaj naslednjo napravo');
  };
  $('#sf').onchange = async (e) => {
    const files = [...e.target.files]; e.target.value = ''; if (!files.length) return;
    for (const f of files) {
      const url = URL.createObjectURL(f), i = addThumb(url);
      const img = th.querySelector(`#sth${i} img`);
      queue(i, img);
    }
  };
};
function manualEq(sel) {
  return `<h3>Izberi/popravi opremo</h3><div class="eq-grid small">${Object.entries(EQUIPMENT).filter(([k]) => !['none'].includes(k)).map(([k, v]) => `<button class="eq ${sel.includes(k) ? 'on' : ''}" data-seq="${k}"><span>${v.icon}</span>${v.name}</button>`).join('')}</div>`;
}
function showScanResult(out) {
  const sel = out.found.map((f) => f.eq);
  $('#scan-res').innerHTML = `<section class="card">
    ${out.found.length ? `<h3>✅ Prepoznano</h3><div class="found">${out.found.map((f) => `<div class="found-it"><span>${EQUIPMENT[f.eq].icon}</span><b>${EQUIPMENT[f.eq].name}</b><small>${Math.round(f.score * 100)} %</small></div>`).join('')}</div>`
    : `<h3>🤔 Opreme nisem prepoznal</h3><p class="muted small">Videl sem: ${out.raw.slice(0, 3).map((r) => esc(r.label)).join(', ')}. Poskusi z boljšo svetlobo ali izberi ročno.</p>`}
    ${manualEq(sel)}
    <div id="scan-ex"></div></section>`;
  bindScan(sel);
}
function bindScan(sel) {
  const render = () => {
    const exs = EXERCISES.filter((e) => e.eq.length && e.eq.every((q) => sel.includes(q) || state.equipment.includes(q)) && e.eq.some((q) => sel.includes(q)));
    $('#scan-ex').innerHTML = sel.length ? `<h3>Vaje za to opremo (${exs.length})</h3>${exs.length ? itemList(exs.map((e) => ({ id: e.id, sets: 3, reps: 12, sec: e.type === 'time' ? 60 : 0 }))) : '<p class="muted">Za to kombinacijo še ni vaj.</p>'}
      <button class="btn primary" data-sact="save">💾 Dodaj v mojo opremo</button>${exs.length ? '<button class="btn ghost" data-sact="go">▶ Začni trening s to opremo</button>' : ''}` : '';
  };
  render();
  $('#scan-res').onclick = (e) => {
    const b = e.target.closest('[data-seq]');
    if (b) { const k = b.dataset.seq, i = sel.indexOf(k); if (i >= 0) sel.splice(i, 1); else sel.push(k); b.classList.toggle('on'); render(); return; }
    const a = e.target.closest('[data-sact]')?.dataset.sact;
    if (a === 'save') { for (const k of sel) if (!state.equipment.includes(k)) state.equipment.push(k); save(); toast('Oprema shranjena ✅ Slikaj naslednjo napravo.'); const m = $('#mineq'); if (m) m.innerHTML = state.equipment.map((q) => `<span>${EQUIPMENT[q].icon} ${EQUIPMENT[q].name}</span>`).join(''); }
    if (a === 'go') { for (const k of sel) if (!state.equipment.includes(k)) state.equipment.push(k); save(); startSession({ title: 'Trening: ' + sel.map((k) => EQUIPMENT[k].name).join(' + '), items: quickWorkout(sel, 20) }); }
  };
}

// ================= NAPREDEK =================
routes.progress = () => {
  const H = state.history, li = levelInfo();
  const mins = Math.round(H.reduce((t, h) => t + h.durationSec, 0) / 60), kcal = H.reduce((t, h) => t + (h.kcal || 0), 0);
  const days = [...Array(14)].map((_, i) => addDays(today(), i - 13));
  const perDay = days.map((d) => Math.round(H.filter((h) => h.date === d).reduce((t, h) => t + h.durationSec, 0) / 60));
  const maxD = Math.max(10, ...perDay);
  const now = new Date(), y = now.getFullYear(), m = now.getMonth();
  const first = (new Date(y, m, 1).getDay() + 6) % 7, nd = new Date(y, m + 1, 0).getDate();
  const doneDays = new Set(H.map((h) => h.date));
  const W = state.weights.slice(-20);
  let wChart = '<p class="muted small">Vpiši težo za graf.</p>';
  if (W.length >= 2) {
    const ks = W.map((w) => w.kg), mn = Math.min(...ks) - 1, mx = Math.max(...ks) + 1;
    const pts = W.map((w, i) => [10 + (i / (W.length - 1)) * 280, 90 - ((w.kg - mn) / (mx - mn)) * 75]);
    wChart = `<svg viewBox="0 0 300 100" class="wchart"><polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#c6ff3d" stroke-width="2.5" stroke-linejoin="round"/>${pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="#c6ff3d"/>${i === pts.length - 1 || i === 0 ? `<text x="${p[0]}" y="${p[1] - 8}" fill="#aab" font-size="10" text-anchor="middle">${W[i].kg}</text>` : ''}`).join('')}</svg>
      <p class="muted small">Sprememba: <b>${(W[W.length - 1].kg - W[0].kg > 0 ? '+' : '') + (W[W.length - 1].kg - W[0].kg).toFixed(1)} kg</b></p>`;
  }
  app.innerHTML = shell('progress', `
    <header class="ph"><h1>Napredek</h1></header>
    <a class="card map-mini" href="#muscles"><div class="map-pair">${bodyMapSvg('front')}${bodyMapSvg('back')}</div><div><b>🗺️ Mišice ta teden</b><small class="muted">${weekSummary()}</small><span class="pill">Odpri ›</span></div></a>
    <section class="card level"><div class="lv-badge">${li.lvl}</div><div><b>${li.title}</b><div class="xpbar"><i style="width:${li.pct * 100}%"></i></div><small class="muted">${state.xp} XP · še ${li.toNext} XP do naslednjega nivoja</small></div></section>
    <div class="tiles"><div><b>${H.length}</b><small>treningov</small></div><div><b>${totalCorrect()}</b><small>AI ponovitev</small></div><div><b>${mins}</b><small>minut</small></div><div><b>${kcal}</b><small>kcal</small></div><div><b>🔥 ${streak()}</b><small>trenutni niz</small></div><div><b>${bestStreak()}</b><small>najdaljši niz</small></div></div>
    <section class="card"><h3>Zadnjih 14 dni (min)</h3><div class="bars">${perDay.map((v, i) => `<div class="b"><i style="height:${(v / maxD) * 100}%"></i><small>${new Date(days[i] + 'T12:00').getDate()}</small></div>`).join('')}</div></section>
    <section class="card"><h3>${now.toLocaleDateString('sl-SI', { month: 'long', year: 'numeric' })}</h3><div class="cal">${['P', 'T', 'S', 'Č', 'P', 'S', 'N'].map((d) => `<small>${d}</small>`).join('')}${'<span></span>'.repeat(first)}${[...Array(nd)].map((_, i) => { const d = today(new Date(y, m, i + 1)); return `<span class="${doneDays.has(d) ? 'on' : ''} ${d === today() ? 'today' : ''}">${i + 1}</span>`; }).join('')}</div></section>
    <section class="card"><div class="card-h"><h3>⚖️ Teža</h3></div>${wChart}<div class="inline"><input type="number" step="0.1" id="wkg" placeholder="kg" value="${state.profile.weight}"><button class="btn primary" id="wadd">Vpiši</button></div></section>
    <section class="card"><h3>🏅 Dosežki (${BADGES.filter((b) => state.badges[b.id]).length}/${BADGES.length})</h3><div class="badges">${BADGES.map((b) => `<div class="badge ${state.badges[b.id] ? 'on' : ''}" title="${b.desc}"><span>${b.icon}</span><b>${b.name}</b><small>${b.desc}</small></div>`).join('')}</div></section>
    ${(() => { const L = EXERCISES.map((e) => ({ e, p: progressOf(e) })).filter((x) => x.p && x.p.pts.length).sort((a, b) => b.p.pct - a.p.pct);
      return L.length ? `<section class="card"><h3>💪 Napredek pri vajah</h3>${L.map(({ e, p }) => `<a class="pr-row" href="#exercise/${e.id}"><span>${e.name}<br><small class="muted">${p.first} → ${p.last} ${p.unit}</small></span><b class="${p.pct >= 0 ? 'up' : 'down'}">${p.pct >= 0 ? '+' : ''}${p.pct}%</b></a>`).join('')}</section>` : ''; })()}
    <section class="card"><h3>🏆 Osebni rekordi</h3>${Object.keys(state.prs).length ? Object.entries(state.prs).map(([id, v]) => `<div class="pr-row"><span>${byId[id]?.name || id}</span><b>${v} ${byId[id]?.type === 'time' ? 's' : '×'}</b></div>`).join('') : '<p class="muted small">Še ni rekordov.</p>'}</section>
    <section class="card"><h3>Zgodovina</h3>${H.length ? H.slice().reverse().slice(0, 30).map((h) => `<div class="hist"><div><b>${esc(h.title)}</b><small>${fmtDate(h.date)} · ${Math.round(h.durationSec / 60)} min · ${h.kcal} kcal</small></div>${h.verified ? `<span class="ai">${h.score}%</span>` : '<span class="muted small">ročno</span>'}</div>`).join('') : '<p class="muted small">Še ni treningov. Začni danes! 💪</p>'}</section>`);
  $('#wadd').onclick = () => {
    const kg = parseFloat($('#wkg').value); if (!kg) return;
    const ex = state.weights.find((w) => w.date === today());
    if (ex) ex.kg = kg; else state.weights.push({ date: today(), kg });
    state.profile.weight = kg; save(); announceBadges(); routes.progress();
  };
};

// ================= BLOKADA DRUŽBENIH OMREŽIJ =================
const SICK_MAX = 5;
const REST_TASKS = { pushup: 'sklec', squat: 'počepov', jumping_jack: 'poskokov (jumping jacks)', crunch: 'trebušnjakov', lunge: 'izpadnih korakov' };
const monthKey = () => today().slice(0, 7);
const sickLeft = () => { const k = state.blocker.sick || {}; return SICK_MAX - (k.month === monthKey() ? k.used : 0); };
const isLocked = () => state.blocker.enabled && !(state.blocker.unlockedUntil > Date.now());
function isRestDay() { const tp = todayPlan(); return !!(tp && tp.plan && tp.plan.rest && !tp.finished); }
async function grantUnlock(untilEndOfDay = false) {
  const B = state.blocker, now = Date.now();
  if (untilEndOfDay || B.mode === 'day') { const e = new Date(); e.setHours(23, 59, 59, 0); B.unlockedUntil = Math.max(B.unlockedUntil, e.getTime()); }
  else B.unlockedUntil = Math.max(now, B.unlockedUntil) + B.minutes * 60000;
  save(); await syncBlocker();
}

async function syncBlocker() {
  const B = state.blocker;
  try { await AppBlocker.configure({ enabled: !!B.enabled, packages: B.apps, unlockedUntil: B.unlockedUntil || 0 }); } catch (e) { console.warn(e); }
}
routes.blocker = async () => {
  const B = state.blocker;
  let apps = [], P = { enabled: false, available: false, usage: false, overlay: false };
  try { P = { ...P, ...(await AppBlocker.isAccessibilityEnabled()) }; } catch { /* */ }
  const acc = P.enabled;
  const ready = !isNative || acc || (P.usage && P.overlay);
  const unlocked = B.unlockedUntil > Date.now();
  const locked = B.enabled && !unlocked, rest = isRestDay();
  const restDone = B.restProg?.date === today() ? B.restProg.count : 0;
  app.innerHTML = shell('blocker', `
    <header class="ph"><h1>🔒 Blokada omrežij</h1></header>
    <section class="card lock-hero ${B.enabled ? (unlocked ? 'open' : 'locked') : ''}">
      <div class="lock-ic">${!B.enabled ? '📱' : unlocked ? '🔓' : '🔒'}</div>
      <h2>${!B.enabled ? 'Blokada je izklopljena' : unlocked ? 'Odklenjeno' : 'Zaklenjeno'}</h2>
      <p class="muted">${!B.enabled ? 'Vklopi in izbrane aplikacije se odklenejo šele po pravilno opravljenem treningu.' : unlocked ? `Aplikacije lahko uporabljaš do <b>${fmtTime(B.unlockedUntil)}</b> <span id="cd"></span>` : rest ? `Danes je <b>dan počitka</b> 😌 Za odklep naredi <b>${B.restCount} ${REST_TASKS[B.restEx]}</b> (preverjeno s kamero, lahko v več serijah).` : `Opravi današnji trening z vsaj <b>${B.minCorrectReps}</b> pravilnimi ponovitvami (preverjeno s kamero) in ${B.minScore}% tehniko.`}</p>
      ${locked && rest ? `<div class="rest-prog"><div class="bar"><i style="width:${Math.min(100, (restDone / B.restCount) * 100)}%"></i></div><small>${restDone} / ${B.restCount} ${REST_TASKS[B.restEx]}</small></div><button class="btn primary big" id="brest">🤖 Naredi ${B.restCount - restDone} ${REST_TASKS[B.restEx]} z AI</button>` : ''}
      ${locked && !rest ? '<a href="#home" class="btn primary">▶ Na trening</a>' : ''}
      ${locked ? `<button class="btn ghost" id="bsick" ${sickLeft() <= 0 ? 'disabled' : ''}>🤒 Bolan sem – odkleni danes (še ${sickLeft()}/${SICK_MAX} ta mesec)</button>` : ''}
    </section>
    ${locked ? '<p class="muted small center">🔒 Med zaklepom blokade ni mogoče izklopiti ali omiliti pravil. Spremembe so možne, ko je odklenjeno.</p>' : ''}
    <div class="toggle-row card"><div><b>Vklopi blokado</b><small class="muted">Blokira izbrane aplikacije</small></div><label class="switch"><input type="checkbox" id="ben" ${B.enabled ? 'checked' : ''}><i></i></label></div>
    ${isNative ? `<section class="card perm ${ready ? 'ok' : ''}">
      <b>${ready ? '✅ Blokada ima vsa dovoljenja' : '⚠️ Blokada potrebuje 2 dovoljenji'}</b>
      ${acc ? '<p class="muted small">Uporablja se storitev dostopnosti.</p>' : `
      <div class="perm-row"><span>${P.usage ? '✅' : '1️⃣'} Dostop do podatkov o uporabi<small>da vidi, katera aplikacija je odprta</small></span>${P.usage ? '' : '<button class="btn primary sm" data-perm="usage">Dovoli</button>'}</div>
      <div class="perm-row"><span>${P.overlay ? '✅' : '2️⃣'} Prikaz čez druge aplikacije<small>za zaklepni zaslon</small></span>${P.overlay ? '' : '<button class="btn primary sm" data-perm="overlay">Dovoli</button>'}</div>
      <p class="muted small">V nastavitvah poišči <b>FitPro AI</b> in vklopi. Podatki ne zapustijo telefona.</p>
      <div class="perm-row"><span>🔋 Xiaomi/Samsung: dovoli <b>samodejni zagon</b> in baterijo <b>brez omejitev</b><small>sicer telefon blokado ugasne</small></span><button class="btn ghost sm" data-perm="app">Odpri</button></div>
      ${P.available ? '<p class="muted small">Ali pa (bolj zanesljivo): <a href="#" data-perm="acc" style="color:var(--acc)">vklopi storitev dostopnosti</a>.</p>' : ''}`}
    </section>` : '<section class="card perm"><p class="muted small">ℹ️ Blokada deluje v Android aplikaciji. V brskalniku je prikazan samo predogled.</p></section>'}
    <section class="card"><h3>Pravila odklepa</h3>
      <div class="seg" id="bmode"><button data-v="minutes" class="${B.mode === 'minutes' ? 'on' : ''}">Čas za trening</button><button data-v="day" class="${B.mode === 'day' ? 'on' : ''}">Do konca dneva</button></div>
      ${B.mode === 'minutes' ? `<label class="field">Minut odklepa na trening <b id="bmv">${B.minutes}</b><input type="range" min="15" max="240" step="15" value="${B.minutes}" id="bmin"></label>` : ''}
      <label class="field">Najmanj pravilnih ponovitev <b id="brv">${B.minCorrectReps}</b><input type="range" min="5" max="100" step="5" value="${B.minCorrectReps}" id="breps"></label>
      <label class="field">Najmanjša ocena tehnike <b id="bsv">${B.minScore}%</b><input type="range" min="50" max="100" step="5" value="${B.minScore}" id="bscore"></label>
      <h3 style="margin-top:14px">Dan počitka 😌</h3>
      <p class="muted small">Na dneve počitka v tvojem programu zadostuje kratek izziv.</p>
      <div class="row2"><label class="field">Vaja<select id="brex">${Object.entries(REST_TASKS).map(([k, v]) => `<option value="${k}" ${B.restEx === k ? 'selected' : ''}>${byId[k].name}</option>`).join('')}</select></label>
      <label class="field">Število <b id="brcv">${B.restCount}</b><input type="range" min="10" max="150" step="5" value="${B.restCount}" id="brc"></label></div>
      <p class="muted small">🤒 Bolniški odklep: največ ${SICK_MAX}-krat na mesec (ta mesec še ${sickLeft()}).</p>
    </section>
    <section class="card"><h3>Aplikacije za blokado</h3><div id="apps"><div class="spinner"></div></div></section>`);
  try { apps = (await AppBlocker.getInstalledApps()).apps || []; } catch { apps = []; }
  apps.sort((a, b) => (SOCIAL_PACKAGES.includes(b.packageName) - SOCIAL_PACKAGES.includes(a.packageName)) || a.label.localeCompare(b.label));
  if (!B.apps.length) { B.apps = apps.filter((a) => SOCIAL_PACKAGES.includes(a.packageName)).map((a) => a.packageName); save(); }
  const appsEl = $('#apps');
  if (appsEl) appsEl.innerHTML = apps.map((a) => `<label class="app-row"><span class="app-ic">${a.icon ? `<img src="data:image/png;base64,${a.icon}">` : '📱'}</span><span>${esc(a.label)}${SOCIAL_PACKAGES.includes(a.packageName) ? ' <small class="pill">družbeno</small>' : ''}</span><input type="checkbox" data-pkg="${a.packageName}" ${B.apps.includes(a.packageName) ? 'checked' : ''}></label>`).join('') || '<p class="muted">Ni aplikacij.</p>';
  if (unlocked) {
    const tick = () => { const el = $('#cd'); if (!el) return; const s = Math.max(0, Math.round((B.unlockedUntil - Date.now()) / 1000)); el.textContent = `(še ${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}min)`; setTimeout(tick, 30000); };
    tick();
  }
  const upd = async () => { save(); await syncBlocker(); };
  // med zaklepom: ni izklopa in pravila se lahko le zaostrijo
  const guard = (msg = 'Med zaklepom tega ni mogoče spremeniti – najprej opravi trening.') => { toast('🔒 ' + msg); routes.blocker(); };
  $('#ben').onchange = async (e) => {
    if (!e.target.checked && locked) return guard('Blokade ni mogoče izklopiti, dokler je zaklenjeno. Opravi trening ali uporabi bolniški dan.');
    B.enabled = e.target.checked;
    if (B.enabled && isNative && !ready) { toast('Dovoli še obe dovoljenji spodaj 👇'); }
    await upd(); announceBadges(); routes.blocker();
  };
  $$('[data-perm]').forEach((b) => b.onclick = (e) => {
    e.preventDefault();
    const k = b.dataset.perm;
    if (k === 'usage') AppBlocker.openUsageSettings();
    if (k === 'overlay') AppBlocker.openOverlaySettings();
    if (k === 'app') AppBlocker.openAppSettings();
    if (k === 'acc') AppBlocker.openAccessibilitySettings();
  });
  $('#bmode').onclick = async (e) => { const b = e.target.closest('button'); if (!b) return; if (locked && b.dataset.v === 'day') return guard(); B.mode = b.dataset.v; await upd(); routes.blocker(); };
  const stricter = (el, key, label, fmt = (v) => v, higherIsStricter = true) => el && (el.oninput = (e) => {
    const v = +e.target.value;
    if (locked && (higherIsStricter ? v < B[key] : v > B[key])) { e.target.value = B[key]; toast('🔒 Med zaklepom lahko pravila samo zaostriš'); return; }
    B[key] = v; $(label).textContent = fmt(v); save();
  });
  stricter($('#bmin'), 'minutes', '#bmv', (v) => v, false);
  stricter($('#breps'), 'minCorrectReps', '#brv');
  stricter($('#bscore'), 'minScore', '#bsv', (v) => v + '%');
  stricter($('#brc'), 'restCount', '#brcv');
  $('#brex').onchange = (e) => { if (locked) return guard(); B.restEx = e.target.value; save(); };
  appsEl && (appsEl.onchange = async (e) => {
    const p = e.target.dataset.pkg; if (!p) return;
    if (e.target.checked) { if (!B.apps.includes(p)) B.apps.push(p); }
    else { if (locked) { e.target.checked = true; return toast('🔒 Med zaklepom aplikacij ni mogoče odstraniti s seznama'); } B.apps = B.apps.filter((x) => x !== p); }
    await upd();
  });
  $('#bsick') && ($('#bsick').onclick = async () => {
    if (sickLeft() <= 0) return toast('Ta mesec si porabil vseh 5 bolniških dni.');
    if (!confirm(`Res si bolan? Omrežja se odklenejo do konca dneva.\nTa mesec ti ostane še ${sickLeft() - 1} bolniških dni.`)) return;
    const k = B.sick && B.sick.month === monthKey() ? B.sick : { month: monthKey(), used: 0 };
    k.used++; B.sick = k;
    await grantUnlock(true);
    toast('🤒 Odklenjeno do konca dneva. Hitro okrevanje!');
    routes.blocker();
  });
  $('#brest') && ($('#brest').onclick = async () => {
    const ex = byId[B.restEx];
    const done0 = B.restProg?.date === today() ? B.restProg.count : 0;
    stopAnims();
    const r = await runCoach({ ex, target: B.restCount - done0, setLabel: `Dan počitka · ${done0}/${B.restCount}` });
    if (!r.cancelled && r.correct) {
      B.restProg = { date: today(), count: done0 + r.correct };
      recordPractice(ex, r);
      if (B.restProg.count >= B.restCount) { await grantUnlock(); confetti(); toast(`🔓 Odklenjeno do ${fmtTime(B.unlockedUntil)}!`); }
      else { save(); toast(`Še ${B.restCount - B.restProg.count} ${REST_TASKS[B.restEx]} do odklepa 💪`); }
    }
    routes.blocker();
  });
};

// ================= DNEVI POČITKA =================
function restPicker() {
  const R = restDays(), n = 7 - R.length;
  return `<div class="rest-pick"><div class="wd-row">${WEEKDAYS.map(([w, l]) => `<button data-rd="${w}" class="${R.includes(w) ? 'on' : ''}">${l}<small>${R.includes(w) ? '😌' : '🏋️'}</small></button>`).join('')}</div>
    <p class="small"><b>${n}</b> ${n === 1 ? 'trening' : n < 5 ? 'treningi' : 'treningov'} na teden · <b>${R.length}</b> ${R.length === 1 ? 'dan' : 'dni'} počitka</p></div>`;
}
function toggleRest(w) {
  const R = [...restDays()], i = R.indexOf(w);
  if (i >= 0) { if (R.length <= 1) { toast('Vsaj en dan počitka na teden je nujen za napredek.'); return; } R.splice(i, 1); }
  else { if (R.length >= 5) { toast('Vsaj 2 treninga na teden.'); return; } R.push(w); }
  state.prefs = { ...(state.prefs || {}), restDays: R.sort() };
  state.profile.daysPerWeek = Math.max(2, Math.min(6, 7 - R.length));
  save(); reschedule();
}

// ================= PROFIL / NASTAVITVE =================
routes.profile = (sec) => {
  if (sec) setTimeout(() => document.getElementById(sec + '-card')?.scrollIntoView({ block: 'start' }), 60);
  const p = state.profile, st = state.settings, N = notifDefaults();
  app.innerHTML = shell('home', `
    <header class="ph"><a href="#home" class="icon-btn">‹</a><h1>Profil in nastavitve</h1></header>
    <section class="card"><h3>Profil</h3>
      <label class="field">Ime<input id="p-name" value="${esc(p.name)}"></label>
      <div class="row3"><label class="field">Starost<input id="p-age" type="number" value="${p.age}"></label><label class="field">Višina<input id="p-height" type="number" value="${p.height}"></label><label class="field">Teža<input id="p-weight" type="number" value="${p.weight}"></label></div>
      <label class="field">Cilj<select id="p-goal"><option value="lose" ${p.goal === 'lose' ? 'selected' : ''}>Hujšanje</option><option value="muscle" ${p.goal === 'muscle' ? 'selected' : ''}>Mišična masa</option><option value="fit" ${p.goal === 'fit' ? 'selected' : ''}>Biti v formi</option></select></label>
      <label class="field">Raven<select id="p-level"><option value="1" ${p.level == 1 ? 'selected' : ''}>Začetnik</option><option value="2" ${p.level == 2 ? 'selected' : ''}>Srednji</option><option value="3" ${p.level == 3 ? 'selected' : ''}>Napreden</option></select></label>
    </section>
    <section class="card" id="rest-card"><h3>😌 Dnevi počitka</h3>
      <p class="muted small">Izberi, katere dni v tednu počivaš. Na te dni ni treninga, za odklep družbenih omrežij pa narediš samo nalogo za dan počitka. Ostali dnevi so treningi – vsak za en del telesa.</p>
      ${restPicker()}
    </section>
    <section class="card"><h3>Moji treningi (privzeto)</h3>
      <div class="row3"><label class="field">Vaj na trening<select id="p-ex">${[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<option ${prefs().exCount === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="field">Serij<select id="p-sets">${[1, 2, 3, 4, 5, 6].map((n) => `<option ${prefs().sets === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="field">Cilj<select id="p-rg">${Object.entries(REP_GOALS).map(([k, g]) => `<option value="${k}" ${prefs().repGoal === k ? 'selected' : ''}>${g.name} (${g.range})</option>`).join('')}</select></label></div>
      <p class="muted small">Vsak trening je za <b>en del telesa</b> (prsi → hrbet → noge → ramena → roke${'…'}) z izbranim številom različnih vaj.</p>
    </section>
    <section class="card"><h3>Moja oprema</h3>${eqPicker(state.equipment)}</section>
    <section class="card"><h3>🌐 Jezik vaj</h3><p class="muted small">Imena vaj, navodila, napake in glasovni popravki AI trenerja.</p>
      <div class="seg"><button data-lang="sl" class="${exLang === 'sl' ? 'on' : ''}">🇸🇮 Slovenščina</button><button data-lang="en" class="${exLang === 'en' ? 'on' : ''}">🇬🇧 English</button></div></section>
    <section class="card"><h3>Nastavitve</h3>
      <div class="toggle-row"><span>🔊 Glasovni trener</span><label class="switch"><input type="checkbox" id="s-voice" ${st.voice ? 'checked' : ''}><i></i></label></div>
      <div class="toggle-row"><span>📳 Vibracija</span><label class="switch"><input type="checkbox" id="s-vib" ${st.vibrate ? 'checked' : ''}><i></i></label></div>
      <div class="toggle-row"><span>⏺ Samodejno snemaj serije</span><label class="switch"><input type="checkbox" id="s-rec" ${st.record ? 'checked' : ''}><i></i></label></div>
      <label class="field">Privzeti počitek (s)<input id="s-rest" type="number" value="${st.restSec}"></label>
    </section>
    <section class="card"><h3>🔔 Obvestila</h3>
      <div class="toggle-row"><span>💧 Opomniki za vodo</span><label class="switch"><input type="checkbox" id="n-water" ${N.water ? 'checked' : ''}><i></i></label></div>
      <div class="row3"><label class="field">Od<select id="n-wf">${[6, 7, 8, 9, 10, 11].map((h) => `<option value="${h}" ${N.waterFrom === h ? 'selected' : ''}>${h}:00</option>`).join('')}</select></label>
        <label class="field">Do<select id="n-wt">${[18, 19, 20, 21, 22, 23].map((h) => `<option value="${h}" ${N.waterTo === h ? 'selected' : ''}>${h}:00</option>`).join('')}</select></label>
        <label class="field">Vsakih<select id="n-we">${[1, 2, 3].map((h) => `<option value="${h}" ${N.waterEvery === h ? 'selected' : ''}>${h} h</option>`).join('')}</select></label></div>
      <div class="toggle-row"><span>🏋️ Opomnik za trening<small class="muted" style="display:block">Pove, kaj je danes na sporedu</small></span><label class="switch"><input type="checkbox" id="n-work" ${N.workout ? 'checked' : ''}><i></i></label></div>
      <label class="field">Ura treninga<input id="n-wtime" type="time" value="${N.workoutTime}"></label>
      <div class="toggle-row"><span>💬 Misel dneva</span><label class="switch"><input type="checkbox" id="n-quote" ${N.quote ? 'checked' : ''}><i></i></label></div>
      <label class="field">Ura<input id="n-qtime" type="time" value="${N.quoteTime}"></label>
    </section>
    <button class="btn primary big" id="psave">Shrani</button>
    <button class="btn link danger" id="preset">Izbriši vse podatke</button>
    <p class="muted small center">FitPro AI · Vsi podatki ostanejo na tvoji napravi.</p>
    <div class="center">${CREDIT}</div>`);
  app.onclick = (e) => {
    const lg = e.target.closest('[data-lang]'); if (lg) { if (lg.dataset.lang !== exLang) setExLang(lg.dataset.lang); return; }
    const rd = e.target.closest('[data-rd]'); if (rd) { toggleRest(+rd.dataset.rd); $('#rest-card .rest-pick').outerHTML = restPicker(); return; }
    const eq = e.target.closest('[data-eq]'); if (eq) { toggleEq(eq.dataset.eq); eq.classList.toggle('on'); } };
  $('#psave').onclick = async () => {
    Object.assign(p, { name: $('#p-name').value.trim(), age: +$('#p-age').value, height: +$('#p-height').value, weight: +$('#p-weight').value, goal: $('#p-goal').value, level: +$('#p-level').value });
    state.prefs = { ...(state.prefs || {}), exCount: +$('#p-ex').value, sets: +$('#p-sets').value, repGoal: $('#p-rg').value };
    Object.assign(st, { voice: $('#s-voice').checked, vibrate: $('#s-vib').checked, record: $('#s-rec').checked, restSec: +$('#s-rest').value || 45 });
    state.notif = { water: $('#n-water').checked, waterFrom: +$('#n-wf').value, waterTo: +$('#n-wt').value, waterEvery: +$('#n-we').value, workout: $('#n-work').checked, workoutTime: $('#n-wtime').value || '17:30', quote: $('#n-quote').checked, quoteTime: $('#n-qtime').value || '08:00' };
    save();
    if (isNative) { const ok = await scheduleAll(); if (!ok) toast('Obvestila niso dovoljena – vklopi jih v nastavitvah telefona'); }
    toast('Shranjeno ✅');
  };
  $('#preset').onclick = () => { if (isLocked()) return toast('🔒 Med zaklepom blokade podatkov ni mogoče izbrisati. Najprej se odkleni.'); if (confirm('Res izbrišem vse podatke? Tega ni mogoče razveljaviti.')) resetAll(); };
};

// ================= ZAGON =================
await loadMedia();
route();
syncBlocker();
setTimeout(() => scheduleAll(), 2500);
// ko se uporabnik vrne iz nastavitev, osveži dovoljenja in znova zaženi blokado
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  syncBlocker();
  if (location.hash === '#blocker') routes.blocker();
});
