// Programi in izzivi (generirani dnevni treningi)
import { EXERCISES, availableFor, canTrack } from './exercises.js';
import { state } from './store.js';

const avail = () => availableFor(state.equipment);
function pick(muscle, n, seed, opts = {}) {
  let list = avail().filter((e) => e.muscles.includes(muscle) && e.type === (opts.type || e.type) && !(opts.exclude || []).includes(e.id));
  if (opts.maxLevel) list = list.filter((e) => e.level <= opts.maxLevel);
  list.sort((a, b) => (canTrack(b) - canTrack(a)) || a.id.localeCompare(b.id));
  if (!list.length) return [];
  const out = [];
  for (let i = 0; i < n && i < list.length; i++) out.push(list[(seed + i * 3) % list.length]);
  return [...new Set(out)];
}
const item = (ex, sets, reps, rest = 45) => (ex.type === 'time' ? { id: ex.id, sets, sec: reps, rest } : { id: ex.id, sets, reps, rest });
const lvlMul = () => [0.7, 1, 1.3][Math.max(0, Math.min(2, (state.profile.level || 1) - 1))];

function fullBody(seed, phase, week) {
  const m = lvlMul() * (1 + phase * 0.25 + week * 0.03);
  const sets = 2 + Math.min(2, phase);
  const used = [];
  const grab = (mu, opts = {}) => { const e = pick(mu, 1, seed, { ...opts, exclude: used })[0]; if (e) used.push(e.id); return e; };
  const exs = [grab('legs', { type: 'reps' }), grab('chest', { type: 'reps' }), grab('back', { type: 'reps' }), grab('glutes', { type: 'reps' }), grab('core')].filter(Boolean);
  return exs.map((e) => item(e, sets, e.type === 'time' ? Math.round(30 * m) : Math.round(10 * m)));
}
function lower(seed, phase, week) {
  const m = lvlMul() * (1 + phase * 0.25 + week * 0.03), sets = 3 + (phase > 1 ? 1 : 0);
  const exs = [...pick('legs', 3, seed, { type: 'reps' }), ...pick('glutes', 1, seed + 1, { type: 'reps' }), ...pick('calves', 1, seed)];
  return [...new Map(exs.map((e) => [e.id, e])).values()].map((e) => item(e, sets, Math.round(12 * m)));
}
function upper(seed, phase, week) {
  const m = lvlMul() * (1 + phase * 0.25 + week * 0.03), sets = 3 + (phase > 1 ? 1 : 0);
  const exs = [...pick('chest', 1, seed, { type: 'reps' }), ...pick('back', 1, seed, { type: 'reps' }), ...pick('shoulders', 1, seed + 2, { type: 'reps' }), ...pick('biceps', 1, seed), ...pick('triceps', 1, seed + 1, { type: 'reps' })];
  return [...new Map(exs.map((e) => [e.id, e])).values()].map((e) => item(e, sets, Math.round(10 * m)));
}
function hiit(seed, phase, week) {
  const m = lvlMul() * (1 + phase * 0.2 + week * 0.03);
  const exs = [...pick('cardio', 3, seed, { type: 'reps' }), ...pick('legs', 1, seed + 5, { type: 'reps' }), ...pick('core', 1, seed + 2)];
  return [...new Map(exs.map((e) => [e.id, e])).values()].map((e) => item(e, 3, e.type === 'time' ? Math.round(30 * m) : Math.round(15 * m), 20));
}
function core(seed, phase, week) {
  const m = lvlMul() * (1 + phase * 0.25 + week * 0.03);
  const exs = [...pick('core', 4, seed), ...pick('cardio', 1, seed, { type: 'reps' })];
  return [...new Map(exs.map((e) => [e.id, e])).values()].map((e) => item(e, 3, e.type === 'time' ? Math.round(30 * m) : Math.round(14 * m), 30));
}

const PHASES = ['Osnove', 'Moč', 'Vrh'];
export const PROGRAMS = [
  {
    id: 'c90', name: '90-dnevni izziv preobrazbe', emoji: '👑', days: 90, color: '#c6ff3d',
    desc: '3 faze po 30 dni: Osnove → Moč → Vrh. 5 treningov na teden s postopnim stopnjevanjem, prilagojeno tvoji opremi.',
    day(d) {
      const phase = Math.floor(d / 30), week = Math.floor((d % 30) / 7), dow = d % 7;
      const plan = [['Celo telo A', fullBody], ['Kardio + trebuh', hiit], ['Spodnji del telesa', lower], null, ['Zgornji del telesa', upper], ['HIIT kurilec', hiit], null][dow];
      if (!plan) return { rest: true, title: 'Dan počitka / aktivna regeneracija', note: 'Sprehod 30 min ali raztezanje.' };
      return { title: `${PHASES[phase]} · ${plan[0]}`, items: plan[1](d, phase, week) };
    },
  },
  {
    id: 'squat30', name: '30-dnevni izziv počepov', emoji: '🍑', days: 30, color: '#ff8a3d',
    desc: 'Od nekaj počepov do več kot 100 na dan. AI preverja globino vsakega počepa.',
    day(d) {
      if (d % 4 === 3) return { rest: true, title: 'Počitek', note: 'Mišice rastejo med počitkom.' };
      const r = Math.round((10 + d * 1.6) * lvlMul());
      return { title: `Dan ${d + 1}: ${r * 3} počepov`, items: [{ id: 'squat', sets: 3, reps: r, rest: 40 }] };
    },
  },
  {
    id: 'push30', name: '30-dnevni izziv sklec', emoji: '💪', days: 30, color: '#3dd6ff',
    desc: 'Zgradi moč prsi in rok. Na koncu boš naredil 2–3x več sklec kot danes.',
    day(d) {
      if (d % 4 === 3) return { rest: true, title: 'Počitek' };
      const r = Math.max(3, Math.round((5 + d * 0.7) * lvlMul()));
      return { title: `Dan ${d + 1}: ${r * 4} sklec`, items: [{ id: 'pushup', sets: 4, reps: r, rest: 60 }] };
    },
  },
  {
    id: 'plank28', name: '28-dnevni izziv deske', emoji: '🧱', days: 28, color: '#b03dff',
    desc: 'Od 20 sekund do več kot 2 minut. Kamera šteje samo čas s pravilno držo.',
    day(d) {
      if (d % 7 === 6) return { rest: true, title: 'Počitek' };
      const s = Math.round((20 + d * 4.5) * lvlMul());
      return { title: `Dan ${d + 1}: deska ${s} s`, items: [{ id: 'plank', sets: 2, sec: s, rest: 60 }] };
    },
  },
  {
    id: 'hiit21', name: '21-dnevni HIIT kurilec maščob', emoji: '🔥', days: 21, color: '#ff3d6e',
    desc: 'Kratki, intenzivni krožni treningi za kurjenje kalorij – brez opreme.',
    day(d) {
      if (d % 7 === 3 || d % 7 === 6) return { rest: true, title: 'Aktivni počitek' };
      return { title: `HIIT krog ${d + 1}`, items: hiit(d, Math.floor(d / 7) > 1 ? 1 : 0, d % 7) };
    },
  },
  {
    id: 'db6', name: '6 tednov moči z ročkami', emoji: '🏋️', days: 42, color: '#ffd23d', needs: ['dumbbell'],
    desc: '3 treningi na teden (zgornji/spodnji del) za moč in mišično maso doma.',
    day(d) {
      const dow = d % 7, wk = Math.floor(d / 7);
      if (![0, 2, 4].includes(dow)) return { rest: true, title: 'Počitek' };
      const A = (Math.floor(d / 7) * 3 + [0, 2, 4].indexOf(dow)) % 2 === 0;
      return { title: A ? `Teden ${wk + 1} · Zgornji del` : `Teden ${wk + 1} · Spodnji del`, items: A ? upper(d, wk > 2 ? 1 : 0, wk) : lower(d, wk > 2 ? 1 : 0, wk) };
    },
  },
  {
    id: 'mine', name: 'Moj osebni načrt', emoji: '🎯', days: 28, color: '#3dffb0',
    desc: 'Samodejno sestavljen glede na tvoj cilj, raven, opremo in število dni na teden.',
    day(d) {
      const n = state.profile.daysPerWeek || 4, dow = d % 7;
      const trainDays = [[0, 3], [0, 2, 4], [0, 1, 3, 5], [0, 1, 2, 4, 5], [0, 1, 2, 3, 4, 5]][Math.max(0, Math.min(4, n - 2))];
      if (!trainDays.includes(dow)) return { rest: true, title: 'Počitek' };
      const g = state.profile.goal, wk = Math.floor(d / 7), i = trainDays.indexOf(dow);
      const plans = g === 'lose' ? [['HIIT', hiit], ['Celo telo', fullBody], ['Kardio + trebuh', core]] : g === 'muscle' ? [['Zgornji del', upper], ['Spodnji del', lower], ['Celo telo', fullBody]] : [['Celo telo', fullBody], ['HIIT', hiit], ['Spodnji del', lower], ['Zgornji del', upper]];
      const p = plans[i % plans.length];
      return { title: `Teden ${wk + 1} · ${p[0]}`, items: p[1](d, wk > 1 ? 1 : 0, wk) };
    },
  },
];
export const programById = Object.fromEntries(PROGRAMS.map((p) => [p.id, p]));

export function quickWorkout(eqList, minutes = 20) {
  const list = availableFor(eqList).filter((e) => eqList.length === 0 || e.eq.some((q) => eqList.includes(q)) || e.eq.length === 0);
  const prefer = list.filter((e) => e.eq.some((q) => eqList.includes(q)));
  const base = [...prefer, ...list.filter((e) => !prefer.includes(e))];
  const n = Math.max(3, Math.min(6, Math.round(minutes / 4)));
  return base.slice(0, n).map((e) => item(e, 3, e.type === 'time' ? 40 : 12));
}

export function estimateMinutes(items) {
  let s = 0;
  for (const it of items) s += it.sets * ((it.sec || it.reps * 3) + (it.rest || 45));
  return Math.max(1, Math.round(s / 60));
}

export { EXERCISES };
