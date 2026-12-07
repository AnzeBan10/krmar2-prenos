// Shranjevanje stanja (localStorage) + XP, nivoji, nizi, dosežki
const KEY = 'fitpro_state_v1';

const DEFAULT = {
  onboarded: false,
  profile: { name: '', gender: 'm', age: 30, height: 175, weight: 75, goal: 'fit', level: 1, daysPerWeek: 4, minutes: 30 },
  equipment: [],
  activeProgram: null, // { id, start: 'YYYY-MM-DD', done: { dayIndex: true } }
  history: [], // { date, ts, programId, day, title, durationSec, kcal, verified, correctReps, totalReps, score, exercises:[{id, sets:[{reps, correct, sec}]}] }
  weights: [], // { date, kg }
  measures: [], // { date, waist, chest, arm, hip }
  water: {}, // date -> glasses
  xp: 0,
  badges: {}, // id -> date
  prs: {}, // exId -> best reps/sec
  settings: { voice: true, vibrate: true, reminder: null, frontCam: true, record: false, restSec: 45 },
  blocker: { enabled: false, apps: [], mode: 'minutes', minutes: 60, minCorrectReps: 20, minScore: 70, unlockedUntil: 0 },
};

function merge(def, val) {
  if (Array.isArray(def)) return Array.isArray(val) ? val : def;
  if (def && typeof def === 'object') {
    const o = { ...def };
    if (val && typeof val === 'object') for (const k in val) o[k] = k in def ? merge(def[k], val[k]) : val[k];
    return o;
  }
  return val === undefined ? def : val;
}

export const state = (() => {
  try { return merge(DEFAULT, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { return structuredClone(DEFAULT); }
})();

export function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.error(e); } }
export function resetAll() { localStorage.removeItem(KEY); location.reload(); }

export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 86400000);
export const addDays = (d, n) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return today(x); };

export const LEVELS = ['Začetnik', 'Rekrut', 'Športnik', 'Borec', 'Atlet', 'Šampion', 'Titan', 'Legenda', 'Olimpijec', 'Bog fitnesa'];
export function levelInfo(xp = state.xp) {
  const lvl = Math.floor(Math.sqrt(xp / 120)) + 1;
  const cur = 120 * (lvl - 1) ** 2, next = 120 * lvl ** 2;
  return { lvl, title: LEVELS[Math.min(LEVELS.length - 1, Math.floor((lvl - 1) / 2))], pct: (xp - cur) / (next - cur), toNext: next - xp };
}

export function streak() {
  const days = new Set(state.history.map((h) => h.date));
  let s = 0, d = today();
  if (!days.has(d)) d = addDays(d, -1);
  while (days.has(d)) { s++; d = addDays(d, -1); }
  return s;
}
export function bestStreak() {
  const days = [...new Set(state.history.map((h) => h.date))].sort();
  let best = 0, cur = 0, prev = null;
  for (const d of days) { cur = prev && daysBetween(prev, d) === 1 ? cur + 1 : 1; best = Math.max(best, cur); prev = d; }
  return best;
}

export const BADGES = [
  { id: 'first', icon: '🎉', name: 'Prvi korak', desc: 'Zaključi prvi trening', test: () => state.history.length >= 1 },
  { id: 'w10', icon: '🔟', name: 'Deset', desc: '10 treningov', test: () => state.history.length >= 10 },
  { id: 'w50', icon: '🏅', name: 'Vztrajnež', desc: '50 treningov', test: () => state.history.length >= 50 },
  { id: 's3', icon: '🔥', name: 'Na ognju', desc: '3 dni zapored', test: () => bestStreak() >= 3 },
  { id: 's7', icon: '⚡', name: 'Teden moči', desc: '7 dni zapored', test: () => bestStreak() >= 7 },
  { id: 's30', icon: '🌋', name: 'Neustavljiv', desc: '30 dni zapored', test: () => bestStreak() >= 30 },
  { id: 'r100', icon: '🤖', name: 'AI odobreno', desc: '100 pravilnih ponovitev (preverjeno s kamero)', test: () => totalCorrect() >= 100 },
  { id: 'r1000', icon: '🦾', name: 'Stroj', desc: '1000 pravilnih ponovitev', test: () => totalCorrect() >= 1000 },
  { id: 'perfect', icon: '💎', name: 'Popolna tehnika', desc: 'Trening s 100 % pravilnimi ponovitvami (vsaj 20)', test: () => state.history.some((h) => h.totalReps >= 20 && h.correctReps === h.totalReps) },
  { id: 'scan', icon: '📸', name: 'Detektiv', desc: 'Poslikaj opremo s skenerjem', test: () => !!state.badges._scan },
  { id: 'early', icon: '🌅', name: 'Ranoranec', desc: 'Trening pred 7:00', test: () => state.history.some((h) => new Date(h.ts).getHours() < 7) },
  { id: 'night', icon: '🌙', name: 'Nočna ptica', desc: 'Trening po 22:00', test: () => state.history.some((h) => new Date(h.ts).getHours() >= 22) },
  { id: 'blocker', icon: '🔒', name: 'Digitalni detoks', desc: 'Vklopi blokado družbenih omrežij', test: () => state.blocker.enabled },
  { id: 'c30', icon: '🏆', name: 'Izziv opravljen', desc: 'Zaključi 30-dnevni izziv', test: () => !!state.badges._c30 },
  { id: 'c90', icon: '👑', name: '90 dni preobrazbe', desc: 'Zaključi 90-dnevni izziv', test: () => !!state.badges._c90 },
  { id: 'weight', icon: '⚖️', name: 'Merim napredek', desc: 'Vpiši težo 5-krat', test: () => state.weights.length >= 5 },
  { id: 'water', icon: '💧', name: 'Hidriran', desc: '8 kozarcev vode v enem dnevu', test: () => Object.values(state.water).some((v) => v >= 8) },
];
export function totalCorrect() { return state.history.reduce((t, h) => t + (h.correctReps || 0), 0); }
export function checkBadges() {
  const newly = [];
  for (const b of BADGES) if (!state.badges[b.id] && b.test()) { state.badges[b.id] = today(); newly.push(b); }
  if (newly.length) save();
  return newly;
}

export function bmr() {
  const p = state.profile;
  return Math.round(10 * p.weight + 6.25 * p.height - 5 * p.age + (p.gender === 'f' ? -161 : 5));
}
export function dailyKcal() {
  const act = 1.2 + Math.min(6, state.profile.daysPerWeek) * 0.06;
  const base = bmr() * act;
  return Math.round(state.profile.goal === 'lose' ? base - 450 : state.profile.goal === 'muscle' ? base + 300 : base);
}
