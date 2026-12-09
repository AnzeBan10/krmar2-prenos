// Pogon napredovanja: iz vpisanih serij izračuna težo in ponovitve za naslednji trening.
// Upošteva cilj, starost, izkušnje in varnostne omejitve (postopno povečevanje, olajšanje po neuspehih).
import { state, save, today, daysBetween } from './store.js';

export const REP_GOALS = {
  strength: { name: 'Moč', reps: 6, range: '4–6', lo: 4, hi: 6, sec: 30, rest: 120, desc: 'Težje uteži, manj ponovitev' },
  hyper: { name: 'Mišice', reps: 10, range: '8–12', lo: 8, hi: 12, sec: 40, rest: 75, desc: 'Največ mišične rasti' },
  endurance: { name: 'Vzdržljivost', reps: 15, range: '15–20', lo: 15, hi: 20, sec: 50, rest: 45, desc: 'Kondicija in definicija' },
};

// razpon ponovitev prilagojen starosti (mladi in starejši: več ponovitev, manjša teža)
export function repRange(goalKey = state.prefs?.repGoal || 'hyper') {
  const g = REP_GOALS[goalKey] || REP_GOALS.hyper, age = state.profile.age || 30;
  let lo = g.lo, hi = g.hi, note = '';
  if (age < 16) { lo = Math.max(lo, 10); hi = Math.max(hi, 15); note = 'Pod 16 let: več ponovitev z lažjo težo, tehnika na prvem mestu.'; }
  else if (age >= 65) { lo = Math.max(lo, 10); hi = Math.max(hi, 15); note = '65+: varnejši razpon 10–15 ponovitev.'; }
  else if (age >= 50) { lo = Math.max(lo, goalKey === 'strength' ? 6 : lo + 2); hi = Math.max(hi, goalKey === 'strength' ? 8 : hi + 3); note = '50+: malo več ponovitev za zdrave sklepe.'; }
  return { lo, hi, note };
}

const round = (kind, kg) => {
  if (kind === 'bb') return Math.max(20, Math.round(kg / 2.5) * 2.5);
  if (kind === 'kb') return Math.max(4, Math.round(kg / 4) * 4);
  if (kind === 'stack') return Math.max(5, Math.round(kg / 5) * 5);
  return kg < 10 ? Math.max(1, Math.round(kg)) : Math.round(kg / 2) * 2;
};
const plateStep = (kind, kg) => (kind === 'bb' ? 2.5 : kind === 'kb' ? 4 : kind === 'stack' ? 5 : kg < 10 ? 1 : 2);
export const epley1RM = (kg, reps) => kg * (1 + Math.min(reps, 15) / 30);
const fromRM = (rm, reps) => rm / (1 + reps / 30);

export function fmtLoad(kind, kg) {
  if (!kg) return 'lastna teža';
  if (kind === 'db') return `2 × ${kg} kg`;
  if (kind === 'db1') return `1 ročka ${kg} kg`;
  if (kind === 'bb') return `${kg} kg (palica + ploščice)`;
  if (kind === 'kb') return `girja ${kg} kg`;
  if (kind === 'stack') return `${kg} kg (naprava)`;
  return `${kg} kg`;
}

// zgodovina serij po treningih (najnovejši zadnji)
export function sessionsOf(exId) {
  const log = (state.loadLog || {})[exId] || [];
  const by = {};
  for (const l of log) (by[l.date] = by[l.date] || []).push(l);
  return Object.entries(by).sort((a, b) => a[0].localeCompare(b[0])).map(([date, sets]) => ({ date, sets }));
}
export function best1RM(exId) {
  let m = 0;
  for (const l of (state.loadLog || {})[exId] || []) if (l.kg) m = Math.max(m, epley1RM(l.kg, l.reps));
  const b = state.baseline?.[exId]; if (b?.rm) m = Math.max(m, b.rm);
  return m;
}

function estimateRM(ex) {
  const b = state.baseline?.[ex.id];
  if (b?.rm) return { rm: b.rm, src: 'testnega dne' };
  const p = state.profile;
  const lvl = [0.55, 0.8, 1.05][Math.max(0, Math.min(2, (p.level || 1) - 1))];
  const lower = ex.muscles.some((m) => ['legs', 'glutes'].includes(m)) && !ex.muscles.includes('chest');
  const gender = p.gender === 'f' ? (lower ? 0.75 : 0.6) : 1;
  const ageF = p.age >= 60 ? 0.75 : p.age >= 50 ? 0.85 : p.age < 16 ? 0.5 : 1;
  return { rm: ex.load.ratio * (p.weight || 75) * lvl * gender * ageF, src: 'tvoje teže, ravni in starosti' };
}

// največje dovoljeno povečanje teže na trening (delež)
function maxIncrease(ex) {
  const p = state.profile, lower = ex.muscles.some((m) => ['legs', 'glutes', 'back'].includes(m));
  let f = lower ? 0.075 : 0.05;
  if ((p.level || 1) === 1) f *= 1.5; // začetniki napredujejo hitreje
  if (p.age >= 50) f *= 0.6;
  if (p.age < 16) f *= 0.5;
  return f;
}

/**
 * Priporočilo za naslednji trening.
 * vrne { kg, kind, reps, lo, hi, sec, text, why, trend }
 */
export function recommend(ex, goalKey) {
  const { lo, hi, note } = repRange(goalKey);
  const sessions = sessionsOf(ex.id).filter((s) => s.sets.some((x) => !x.test) || s.sets.length);
  const last = sessions[sessions.length - 1], prev = sessions[sessions.length - 2];
  // ---- vaje na čas
  if (ex.type === 'time') {
    const base = state.baseline?.[ex.id]?.sec || 0;
    if (!last || last.sets.every((x) => x.test)) return { sec: base ? Math.max(15, Math.round(base * 0.7)) : null, why: base ? `70 % tvojega rekorda (${base} s).` : '' };
    const allOk = last.sets.every((x) => (x.sec || 0) >= (x.targetSec || 0));
    const t = Math.max(...last.sets.map((x) => x.targetSec || x.sec || 0));
    return { sec: allOk ? t + 5 : t, why: allOk ? 'Zadnjič si zdržal vse serije → +5 s.' : 'Enako kot zadnjič, dokler ne zdržiš vseh serij.' };
  }
  // ---- lastna teža
  if (!ex.load) {
    const base = state.baseline?.[ex.id]?.reps || state.prs?.[ex.id] || 0;
    if (!last || last.sets.every((x) => x.test)) {
      if (!base) return { reps: null, why: '' };
      const r = Math.max(3, Math.round(base * 0.7));
      return { reps: r, why: `≈70 % tvojega maksimuma (${base}) – dovolj za več kakovostnih serij.` };
    }
    const target = Math.max(...last.sets.map((x) => x.target || 0)) || lo;
    const allOk = last.sets.every((x) => x.reps >= x.target);
    const easy = last.sets.every((x) => x.feel === 'easy');
    const hard = last.sets.some((x) => x.feel === 'hard') || last.sets.some((x) => x.reps < x.target - 2);
    if (allOk) return { reps: target + (easy ? 2 : 1), why: `Zadnjič vse serije po ${target} → ${easy ? '+2' : '+1'} ponovitev.` };
    if (hard) return { reps: Math.max(3, target - 1), why: 'Zadnjič je bilo pretežko → ena ponovitev manj, tehnika naj ostane čista.' };
    return { reps: target, why: 'Enako kot zadnjič – cilj so vse serije s pravilno tehniko.' };
  }
  // ---- z utežmi (dvojno napredovanje)
  const { kind } = ex.load;
  if (!last) {
    const e = estimateRM(ex);
    const reps = Math.min(hi, lo + 2);
    const kg = round(kind, fromRM(e.rm, reps + 2)); // 2 ponovitvi v rezervi
    return { kg, kind, reps, lo, hi, text: fmtLoad(kind, kg), why: `Ocena iz ${e.src}. Zadnji 2 ponovitvi naj bosta težki, a tehnično pravilni.${note ? ' ' + note : ''}` };
  }
  const work = last.sets.filter((x) => !x.test);
  const sets = work.length ? work : last.sets;
  const kg0 = Math.max(...sets.map((x) => x.kg || 0));
  const lastTarget = Math.max(...sets.map((x) => x.target || lo));
  const topAll = sets.every((x) => x.reps >= hi);
  const okAll = sets.every((x) => x.reps >= Math.min(lastTarget, hi));
  const easy = sets.every((x) => x.feel === 'easy');
  const below = sets.some((x) => x.reps < lo);
  const prevBelow = prev && prev.sets.some((x) => x.reps < lo);
  const inc = Math.max(plateStep(kind, kg0), Math.min(kg0 * maxIncrease(ex), plateStep(kind, kg0) * 2));
  let kg = kg0, reps = Math.min(hi, Math.max(lo, lastTarget)), why;
  if (last.sets.every((x) => x.test)) {
    const rm = Math.max(...last.sets.map((x) => epley1RM(x.kg, x.reps)));
    reps = Math.min(hi, lo + 2); kg = round(kind, fromRM(rm, reps + 2));
    why = `Iz testa: ocena največje teže (1RM) ≈ ${Math.round(rm)} kg.`;
  } else if (topAll || (okAll && easy)) {
    kg = round(kind, kg0 + inc); reps = lo;
    why = topAll ? `Vse serije do vrha razpona (${hi}) → +${+(kg - kg0).toFixed(1)} kg in spet od ${lo} ponovitev.` : `Bilo je lahko → +${+(kg - kg0).toFixed(1)} kg.`;
  } else if (okAll) {
    reps = Math.min(hi, lastTarget + 1);
    why = `Ista teža, +1 ponovitev (${reps}). Ko narediš ${hi} v vseh serijah, dvignemo težo.`;
  } else if (below && prevBelow) {
    kg = round(kind, kg0 * 0.9); reps = lo + 1;
    why = 'Dvakrat zapored premalo ponovitev → olajšanje −10 %, da se telo spočije in spet napreduje.';
  } else if (below) {
    reps = lo; why = `Zadnjič premalo ponovitev – ista teža, cilj ${lo}. Če ne gre, se teža zmanjša.`;
  } else {
    why = 'Ista teža in ponovitve – utrdi napredek.';
  }
  // varnostna meja: največ +10 % glede na zadnja 2 tedna
  const recent = ((state.loadLog || {})[ex.id] || []).filter((l) => daysBetween(l.date, today()) <= 14 && l.kg).map((l) => l.kg);
  if (recent.length) { const cap = round(kind, Math.max(...recent) * 1.1); if (kg > cap) { kg = cap; why += ' (omejeno na +10 % v 2 tednih)'; } }
  if (note) why += ' ' + note;
  return { kg, kind, reps, lo, hi, text: fmtLoad(kind, kg), why };
}

// združljivost s starejšim API-jem
export function suggestWeight(ex, reps) {
  if (!ex.load) return null;
  const r = recommend(ex);
  return { kg: r.kg, kind: r.kind, text: r.text, why: r.why, reps: r.reps };
}

export function logSet(exId, entry) {
  state.loadLog = state.loadLog || {};
  (state.loadLog[exId] = state.loadLog[exId] || []).push({ date: today(), ...entry });
  if (state.loadLog[exId].length > 200) state.loadLog[exId].splice(0, state.loadLog[exId].length - 200);
  save();
}
export function logLoad(exId, kg, reps, target) { logSet(exId, { kg, reps, target }); }

export function adjustStep(ex, kg, dirn) {
  const kind = ex.load?.kind || 'db';
  return Math.max(0, round(kind, kg + dirn * plateStep(kind, kg)));
}

// napredek: prva in zadnja vrednost (1RM ocena za uteži, največ ponovitev za lastno težo)
export function progressOf(ex) {
  const ss = sessionsOf(ex.id);
  if (!ss.length) return null;
  const val = (s) => (ex.load ? Math.max(...s.sets.map((x) => (x.kg ? epley1RM(x.kg, x.reps) : 0))) : ex.type === 'time' ? Math.max(...s.sets.map((x) => x.sec || 0)) : Math.max(...s.sets.map((x) => x.reps || 0)));
  const pts = ss.map((s) => ({ date: s.date, v: Math.round(val(s) * 10) / 10 })).filter((p) => p.v > 0);
  if (!pts.length) return null;
  const first = pts[0].v, lastV = pts[pts.length - 1].v;
  return { pts, first, last: lastV, pct: first ? Math.round(((lastV - first) / first) * 100) : 0, unit: ex.load ? 'kg (1RM)' : ex.type === 'time' ? 's' : 'pon.' };
}
