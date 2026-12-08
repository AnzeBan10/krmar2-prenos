// Predlog teže za največji učinek: ocena iz telesne teže/ravni, nato samodejno napredovanje glede na zadnji trening
import { state, save, today } from './store.js';

export const REP_GOALS = {
  strength: { name: 'Moč', reps: 6, range: '4–6', sec: 30, rest: 120, desc: 'Težje uteži, manj ponovitev' },
  hyper: { name: 'Mišice', reps: 10, range: '8–12', sec: 40, rest: 75, desc: 'Največ mišične rasti' },
  endurance: { name: 'Vzdržljivost', reps: 15, range: '15–20', sec: 50, rest: 45, desc: 'Kondicija in definicija' },
};

const round = (kind, kg) => {
  if (kind === 'bb') return Math.max(20, Math.round(kg / 2.5) * 2.5);
  if (kind === 'kb') return Math.max(4, Math.round(kg / 4) * 4);
  return kg < 10 ? Math.max(1, Math.round(kg)) : Math.round(kg / 2) * 2;
};
const step = (kind, kg) => (kind === 'bb' ? 2.5 : kind === 'kb' ? 4 : kg < 10 ? 1 : 2);
const epley1RM = (kg, reps) => kg * (1 + reps / 30);
const fromRM = (rm, reps) => rm / (1 + reps / 30);

export function fmtLoad(kind, kg) {
  if (kind === 'db') return `2 × ${kg} kg`;
  if (kind === 'db1') return `1 ročka ${kg} kg`;
  if (kind === 'bb') return `${kg} kg (palica + ploščice)`;
  if (kind === 'kb') return `girja ${kg} kg`;
  return `${kg} kg`;
}

// vrne { kg, kind, text, why } ali null za vaje brez uteži
export function suggestWeight(ex, reps) {
  if (!ex.load) return null;
  const { kind, ratio } = ex.load;
  const log = (state.loadLog || {})[ex.id] || [];
  if (log.length) {
    const lastDate = log[log.length - 1].date;
    const last = log.filter((l) => l.date === lastDate);
    const kg = last[last.length - 1].kg;
    const allOk = last.every((l) => l.reps >= l.target);
    const bigMiss = last.some((l) => l.reps < l.target - 2);
    const lastTarget = last[0].target || reps;
    let next = kg, why = 'Enako kot zadnjič – cilj: vse ponovitve s pravilno tehniko.';
    if (allOk) { next = kg + step(kind, kg); why = `Zadnjič si zmogel vse ponovitve s ${fmtLoad(kind, kg)} → malo težje.`; }
    else if (bigMiss) { next = Math.max(0, kg - step(kind, kg)); why = 'Zadnjič je bilo pretežko → malo lažje za pravilno tehniko.'; }
    if (lastTarget !== reps) next = fromRM(epley1RM(next, lastTarget), reps);
    next = round(kind, next);
    return { kg: next, kind, text: fmtLoad(kind, next), why };
  }
  const p = state.profile;
  const lvl = [0.55, 0.8, 1.05][Math.max(0, Math.min(2, (p.level || 1) - 1))];
  const lower = ex.muscles.some((m) => ['legs', 'glutes'].includes(m)) && !ex.muscles.includes('chest');
  const gender = p.gender === 'f' ? (lower ? 0.75 : 0.6) : 1;
  const rm = ratio * (p.weight || 75) * lvl * gender;
  // 2 ponovitvi v rezervi (zadnji 2 ponovitvi težki, a tehnika ostane pravilna)
  const kg = round(kind, fromRM(rm, reps + 2));
  return { kg, kind, text: fmtLoad(kind, kg), why: 'Ocena glede na tvojo težo in raven. Zadnji 2 ponovitvi naj bosta težki, a tehnično pravilni.' };
}

export function logLoad(exId, kg, reps, target) {
  if (kg == null) return;
  state.loadLog = state.loadLog || {};
  (state.loadLog[exId] = state.loadLog[exId] || []).push({ date: today(), kg, reps, target });
  if (state.loadLog[exId].length > 60) state.loadLog[exId].splice(0, state.loadLog[exId].length - 60);
  save();
}

export function adjustStep(ex, kg, dirn) {
  const kind = ex.load?.kind || 'db';
  return Math.max(0, round(kind, kg + dirn * step(kind, kg)));
}
