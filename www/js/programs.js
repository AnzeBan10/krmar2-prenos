// Programi: split treningi po delih telesa, sestavljalnik, načrti do cilja in 30-dnevni izzivi
import { EXERCISES, byId, availableFor, canTrack } from './exercises.js';
import { state, SKILLS, addDays, today } from './store.js';
import { REP_GOALS } from './weights.js';

export const FOCUS = {
  chest: { name: 'Prsi', icon: '🫁', muscles: ['chest'] },
  back: { name: 'Hrbet', icon: '🔙', muscles: ['back'] },
  legs: { name: 'Noge', icon: '🦵', muscles: ['legs', 'glutes', 'calves'] },
  arms: { name: 'Roke', icon: '💪', muscles: ['biceps', 'triceps'] },
  shoulders: { name: 'Ramena', icon: '🏔️', muscles: ['shoulders'] },
  core: { name: 'Trebuh', icon: '🍫', muscles: ['core'] },
  glutes: { name: 'Zadnjica', icon: '🍑', muscles: ['glutes', 'legs'] },
  push: { name: 'Potisk (prsi, ramena, triceps)', short: 'Potisk', icon: '⬆️', muscles: ['chest', 'shoulders', 'triceps'] },
  pull: { name: 'Poteg (hrbet, biceps)', short: 'Poteg', icon: '⬇️', muscles: ['back', 'biceps'] },
  upper: { name: 'Zgornji del', icon: '🧍', muscles: ['chest', 'back', 'shoulders', 'biceps', 'triceps'] },
  armsh: { name: 'Roke + ramena', icon: '💪', muscles: ['shoulders', 'biceps', 'triceps'] },
  full: { name: 'Celo telo', icon: '🔥', muscles: ['legs', 'chest', 'back', 'shoulders', 'glutes', 'core'] },
  cardio: { name: 'Kardio / HIIT', icon: '❤️‍🔥', muscles: ['cardio', 'core', 'legs'], goal: 'endurance' },
};

// razpored po dnevih (split) glede na število treningov na teden
// vsak trening = en del telesa; deli se vrtijo po vrsti ne glede na število dni
export const SPLITS = {
  2: ['chest', 'back', 'legs', 'shoulders', 'arms'],
  3: ['chest', 'back', 'legs', 'shoulders', 'arms'],
  4: ['chest', 'back', 'legs', 'shoulders', 'arms'],
  5: ['chest', 'back', 'legs', 'shoulders', 'arms'],
  6: ['chest', 'back', 'legs', 'shoulders', 'arms', 'core'],
};
// ===== DNEVI POČITKA (izbere jih uporabnik) =====
export const WEEKDAYS = [[1, 'Pon'], [2, 'Tor'], [3, 'Sre'], [4, 'Čet'], [5, 'Pet'], [6, 'Sob'], [0, 'Ned']];
export function restDays() {
  const r = state.prefs?.restDays;
  if (Array.isArray(r) && r.length) return r;
  const n = Math.max(2, Math.min(6, state.profile.daysPerWeek || 4));
  const tr = TRAIN_DAYS[n].map((i) => (i + 1) % 7); // 0 = ponedeljek -> JS getDay
  return [0, 1, 2, 3, 4, 5, 6].filter((w) => !tr.includes(w));
}
const progStart = () => state.activeProgram?.start || today();
const weekdayOf = (d) => new Date(addDays(progStart(), d) + 'T12:00').getDay();
export const isRestDow = (d) => restDays().includes(weekdayOf(d));
// če si je uporabnik sam izbral dneve počitka, veljajo za vse programe
const userRest = (d) => (Array.isArray(state.prefs?.restDays) && state.prefs.restDays.length ? isRestDow(d) : null);
const TRAIN_DAYS = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5] };

export const prefs = () => ({ exCount: 5, sets: 3, repGoal: 'hyper', ...(state.prefs || {}) });
const avail = () => availableFor(state.equipment);
const score = (e) => (e.load ? 3 : 0) + (canTrack(e) ? 1 : 0) + e.level * 0.5; // težje/sestavljene vaje najprej

export function itemFor(ex, sets, goalKey, override = {}) {
  const g = REP_GOALS[goalKey] || REP_GOALS.hyper;
  if (ex.type === 'time') return { id: ex.id, sets, sec: override.sec ?? g.sec, rest: Math.min(60, g.rest) };
  let reps = override.reps ?? g.reps;
  if (!ex.load && goalKey === 'strength') reps = Math.max(reps, 8); // brez uteži: malo več ponovitev
  if (ex.muscles[0] === 'cardio') reps = Math.max(reps, 15);
  return { id: ex.id, sets, reps, rest: ex.load ? g.rest : Math.min(g.rest, 75) };
}

// sestavi trening za izbrani del telesa
export function buildWorkout(focusKey, opt = {}) {
  const P = { ...prefs(), ...opt };
  const F = FOCUS[focusKey] || FOCUS.full;
  const goal = F.goal || P.repGoal;
  const seed = opt.seed || 0;
  const list = avail().filter((e) => e.muscles.some((m) => F.muscles.includes(m)) && e.anim && !e.skill);
  const pools = F.muscles.map((m) => list.filter((e) => e.muscles[0] === m).sort((a, b) => score(b) - score(a)));
  const picked = [];
  const n = Math.max(1, P.exCount);
  let round = 0;
  while (picked.length < n && round < 12) {
    for (let i = 0; i < pools.length && picked.length < n; i++) {
      const pool = pools[i].filter((e) => !picked.includes(e));
      if (!pool.length) continue;
      picked.push(pool[(seed + round) % Math.min(pool.length, round === 0 ? 2 : pool.length)] || pool[0]);
    }
    round++;
  }
  // če ni dovolj vaj z glavno mišico, dodaj tiste, ki jo trenirajo sekundarno
  for (const e of list.sort((a, b) => score(b) - score(a))) { if (picked.length >= n) break; if (!picked.includes(e)) picked.push(e); }
  if (F.finisher && picked.length < n + 1 && P.exCount >= 4) {
    const fin = avail().find((e) => e.muscles[0] === F.finisher && !picked.includes(e) && !e.skill);
    if (fin && picked.length >= n) picked[picked.length - 1] = fin;
  }
  return picked.map((e) => itemFor(e, P.sets, goal));
}

export function quickWorkout(eqList, minutes = 20) {
  const list = availableFor(eqList).filter((e) => e.eq.some((q) => eqList.includes(q)));
  const base = (list.length ? list : availableFor(eqList)).filter((e) => !e.skill).sort((a, b) => score(b) - score(a));
  const n = Math.max(3, Math.min(6, Math.round(minutes / 4)));
  return base.slice(0, n).map((e) => itemFor(e, prefs().sets, prefs().repGoal));
}

export function estimateMinutes(items) {
  let s = 0;
  for (const it of items) s += it.sets * ((it.sec || it.reps * 3) + (it.rest || 60));
  return Math.max(1, Math.round(s / 60));
}

function splitDay(d, goalOverride, weekOffset = 0) {
  if (isRestDow(d)) return { rest: true, title: 'Dan počitka', note: 'Mišice rastejo med počitkom. Lahek sprehod ali raztezanje.' };
  const R = restDays(), nTrain = 7 - R.length;
  const split = SPLITS[Math.max(2, Math.min(6, nTrain))];
  let k = 0; for (let j = 0; j < d; j++) if (!R.includes(weekdayOf(j))) k++;
  const week = Math.floor(d / 7) + weekOffset;
  const key = split[k % split.length];
  const F = FOCUS[key];
  return { title: `${F.icon} ${F.short || F.name}`, focus: key, items: buildWorkout(key, { seed: week, repGoal: goalOverride || prefs().repGoal }) };
}

// ===== NAČRTI DO CILJA (postopno napredovanje) =====
const best = (skillId) => state.skills?.[skillId]?.best || 0;
const prOf = (exId) => state.prs?.[exId] || 0;
const has = (q) => state.equipment.includes(q);
const weeksTo = (cur, target, rate = 0.12) => (cur >= target ? 0 : Math.max(1, Math.ceil(Math.log(target / Math.max(1, cur)) / Math.log(1 + rate))));
const maxSet = (id, M, note) => ({ id, sets: 1, reps: Math.max(M + 2, 3), rest: 120, max: true, skill: note });
const pct = (id, M, ps, rest = 90) => ps.map((p) => ({ id, sets: 1, reps: Math.max(2, Math.round(M * p)), rest }));
const acc = (muscle, n, goal = 'hyper') => avail().filter((e) => e.muscles[0] === muscle && e.type === 'reps').sort((a, b) => score(b) - score(a)).slice(0, n).map((e) => itemFor(e, 3, goal));
const merge = (items) => { const out = []; for (const it of items) { const p = out.find((o) => o.id === it.id && !o.max && !it.max && o.reps === it.reps); if (p) p.sets += it.sets; else out.push({ ...it }); } return out; };

export const GOALS = [
  { id: 'g_push', skill: 'pushup', icon: '💪', name: '100 sklec v eni seriji', unit: '', target: 100, cur: () => Math.max(best('pushup'), prOf('pushup'), 5),
    day: (M) => merge([...pct('pushup', M, [0.6, 0.7, 0.6, 0.5]), maxSet('pushup', M, 'pushup'), ...acc('triceps', 1), ...acc('chest', 1).filter((i) => i.id !== 'pushup')]) },
  { id: 'g_pull', skill: 'pullup', icon: '🧗', name: '30 zgibov', unit: '', target: 30, need: ['pullup_bar'], cur: () => Math.max(best('pullup'), prOf('pullup'), 1),
    day: (M) => merge([...pct('pullup', M, [0.6, 0.6, 0.5, 0.5], 120), maxSet('pullup', M, 'pullup'), ...acc('back', 2).filter((i) => i.id !== 'pullup'), ...acc('biceps', 1)]) },
  { id: 'g_mu', skill: 'muscleup', icon: '🦅', name: 'Prvi muscle-up (in 5 zapored)', unit: '', target: 5, need: ['pullup_bar'], cur: () => best('muscleup'),
    stage: () => { const p = Math.max(best('pullup'), prOf('pullup')); return best('muscleup') >= 1 ? 3 : p >= 12 ? 2 : 1; },
    stageNames: ['', 'Moč: 12 zgibov in potiski', 'Eksplozivni zgibi', 'Muscle-up'],
    day: (M, st) => {
      const P = Math.max(best('pullup'), prOf('pullup'), 2);
      if (st === 1) return merge([...pct('pullup', P, [0.6, 0.6, 0.5, 0.5], 120), maxSet('pullup', P, 'pullup'), { id: 'bench_dip', sets: 4, reps: 15, rest: 75 }, ...acc('core', 1)]);
      if (st === 2) return [{ id: 'pullup', sets: 6, reps: 4, rest: 120, note: 'EKSPLOZIVNO – prsi do droga' }, { id: 'bench_dip', sets: 4, reps: 15, rest: 75 }, { id: 'hanging_knee', sets: 3, reps: 10, rest: 60 }, { id: 'muscle_up', sets: 3, reps: 1, rest: 150, max: true, skill: 'muscleup', note: 'Poskus' }];
      return [{ id: 'muscle_up', sets: 4, reps: Math.max(1, M), rest: 180 }, maxSet('muscle_up', M, 'muscleup'), { id: 'pullup', sets: 3, reps: 6, rest: 90 }, { id: 'bench_dip', sets: 3, reps: 15, rest: 75 }];
    } },
  { id: 'g_squat', skill: 'squat', icon: '🦵', name: '200 počepov v eni seriji', unit: '', target: 200, cur: () => Math.max(best('squat'), prOf('squat'), 15),
    day: (M) => merge([...pct('squat', M, [0.5, 0.6, 0.5]), maxSet('squat', M, 'squat'), ...acc('glutes', 1), { id: 'calf_raise', sets: 3, reps: 20, rest: 45 }]) },
  { id: 'g_pistol', skill: 'pistol', icon: '🔫', name: 'Pistol počep (20)', unit: '', target: 20, cur: () => best('pistol'),
    stage: () => (best('pistol') >= 1 ? 2 : 1), stageNames: ['', 'Moč in ravnotežje na eni nogi', 'Pistol počepi'],
    day: (M, st) => st === 1 ? [{ id: 'bulgarian', sets: 3, reps: 10, rest: 75 }, { id: 'lunge', sets: 3, reps: 12, rest: 60 }, { id: 'squat', sets: 3, reps: 20, rest: 60 }, { id: 'pistol', sets: 3, reps: 2, rest: 90, max: true, skill: 'pistol', note: 'Poskus (lahko se držiš za podboj)' }]
      : [{ id: 'pistol', sets: 3, reps: Math.max(2, Math.round(M * 0.7)), rest: 90 }, maxSet('pistol', M, 'pistol'), { id: 'bulgarian', sets: 3, reps: 10, rest: 75 }] },
  { id: 'g_hs', skill: 'handstand', icon: '🤸', name: 'Stoja na rokah 60 s', unit: 's', target: 60, cur: () => best('handstand'),
    day: (M) => [{ id: 'pike_pushup', sets: 3, reps: 8, rest: 90 }, { id: 'handstand', sets: 3, sec: Math.max(10, M + 5), rest: 90, maxSec: true, skill: 'handstand' }, { id: 'plank', sets: 2, sec: 45, rest: 45 }, { id: 'db_press', sets: 3, reps: 10, rest: 75 }].filter((i) => byId[i.id] && availableFor(state.equipment).includes(byId[i.id])) },
  { id: 'g_lsit', skill: 'lsit', icon: '📐', name: 'L-sed 30 s', unit: 's', target: 30, cur: () => best('lsit'),
    day: (M) => [{ id: 'leg_raise', sets: 3, reps: 12, rest: 60 }, { id: 'l_sit', sets: 4, sec: Math.max(5, M + 3), rest: 90, maxSec: true, skill: 'lsit' }, { id: 'bench_dip', sets: 3, reps: 12, rest: 60 }, { id: 'plank', sets: 2, sec: 45, rest: 45 }] },
  { id: 'g_plank', skill: 'plank', icon: '🧱', name: '5 minut deske', unit: 's', target: 300, cur: () => Math.max(best('plank'), prOf('plank'), 30),
    day: (M) => [{ id: 'plank', sets: 3, sec: Math.round(M * 0.6), rest: 60 }, { id: 'plank', sets: 1, sec: M + 15, rest: 60, maxSec: true, skill: 'plank' }, { id: 'dead_bug', sets: 3, reps: 12, rest: 45 }, { id: 'leg_raise', sets: 3, reps: 10, rest: 45 }] },
];
export const goalById = Object.fromEntries(GOALS.map((g) => [g.id, g]));
export function goalStatus(g) {
  const M = g.cur();
  const st = g.stage ? g.stage() : 0;
  const done = (state.skills?.[g.skill]?.best || 0) >= g.target;
  return { M, st, stageName: g.stageNames ? g.stageNames[st] : '', weeks: done ? 0 : g.stage && st < 3 && g.id === 'g_mu' ? 4 * (3 - st) + 2 : weeksTo(M || 1, g.target, g.unit === 's' ? 0.15 : 0.12), done };
}

function goalProgram(g) {
  return {
    id: g.id, goal: true, name: g.name, emoji: g.icon, days: 84, color: '#3dd6ff', needs: g.need,
    desc: 'Načrt se sproti prilagaja tvojemu rekordu: zadnja serija vsakega treninga je »do odpovedi« in AI posodobi tvoj rekord.',
    day(d) {
      if (userRest(d) ?? ![0, 2, 4].includes(d % 7)) return { rest: true, title: 'Počitek', note: 'Za napredek je počitek enako pomemben kot trening.' };
      const s = goalStatus(g);
      const items = g.day(s.M, s.st).filter((i) => byId[i.id]);
      return { title: `${g.icon} ${s.stageName || 'Trening do cilja'} · rekord ${s.M}${g.unit}`, items };
    },
  };
}

export const PROGRAMS = [
  {
    id: 'split', name: 'Moj split (po delih telesa)', emoji: '🎯', days: 56, color: '#3dffb0',
    desc: 'Vsak dan drug del telesa: prsi, hrbet, noge, roke, ramena … Število vaj, serij in cilj (moč/mišice) nastaviš sam. Teža se samodejno stopnjuje.',
    day: (d) => splitDay(d),
  },
  {
    id: 'c90', name: '90-dnevna preobrazba', emoji: '👑', days: 90, color: '#c6ff3d',
    desc: '3 faze po 30 dni na split razporedu: 1) vzdržljivost (15 ponovitev), 2) mišice (8–12), 3) moč (4–6). Teže se samodejno povečujejo.',
    day(d) {
      const phase = Math.floor(d / 30), goal = ['endurance', 'hyper', 'strength'][phase];
      const r = splitDay(d, goal);
      if (!r.rest) r.title = `${['Faza 1', 'Faza 2', 'Faza 3'][phase]} · ${r.title}`;
      return r;
    },
  },
  ...GOALS.map(goalProgram),
  {
    id: 'squat30', name: '30-dnevni izziv počepov', emoji: '🍑', days: 30, color: '#ff8a3d', challenge: true,
    desc: 'Od nekaj počepov do več kot 100 na dan. AI preverja globino vsakega počepa.',
    day(d) {
      if (userRest(d) ?? d % 4 === 3) return { rest: true, title: 'Počitek' };
      const r = Math.round((10 + d * 1.6) * [0.7, 1, 1.3][(state.profile.level || 1) - 1]);
      return { title: `Dan ${d + 1}: ${r * 3} počepov`, items: [{ id: 'squat', sets: 3, reps: r, rest: 40 }] };
    },
  },
  {
    id: 'push30', name: '30-dnevni izziv sklec', emoji: '💪', days: 30, color: '#3dd6ff', challenge: true,
    desc: 'Zgradi moč prsi in rok.',
    day(d) {
      if (userRest(d) ?? d % 4 === 3) return { rest: true, title: 'Počitek' };
      const r = Math.max(3, Math.round((5 + d * 0.7) * [0.7, 1, 1.3][(state.profile.level || 1) - 1]));
      return { title: `Dan ${d + 1}: ${r * 4} sklec`, items: [{ id: 'pushup', sets: 4, reps: r, rest: 60 }] };
    },
  },
  {
    id: 'plank28', name: '28-dnevni izziv deske', emoji: '🧱', days: 28, color: '#b03dff', challenge: true,
    desc: 'Od 20 sekund do več kot 2 minut.',
    day(d) {
      if (userRest(d) ?? d % 7 === 6) return { rest: true, title: 'Počitek' };
      const s = Math.round((20 + d * 4.5) * [0.7, 1, 1.3][(state.profile.level || 1) - 1]);
      return { title: `Dan ${d + 1}: deska ${s} s`, items: [{ id: 'plank', sets: 2, sec: s, rest: 60 }] };
    },
  },
  {
    id: 'hiit21', name: '21-dnevni HIIT', emoji: '🔥', days: 21, color: '#ff3d6e', challenge: true,
    desc: 'Kratki intenzivni krožni treningi za kurjenje kalorij.',
    day(d) {
      if (userRest(d) ?? (d % 7 === 3 || d % 7 === 6)) return { rest: true, title: 'Aktivni počitek' };
      return { title: `HIIT krog ${d + 1}`, items: buildWorkout('cardio', { seed: d, sets: 3, exCount: 5 }) };
    },
  },
];
export const programById = Object.fromEntries(PROGRAMS.map((p) => [p.id, p]));
export { EXERCISES, SKILLS };
