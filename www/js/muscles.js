// Mišični zemljevid (spredaj/zadaj): serije na mišico v tem tednu + misije za zaostale mišice
import { state, save, today, addDays } from './store.js';

export const REGIONS = {
  chest: ['Prsi', 'Chest'], delts: ['Sprednje rame', 'Front delts'], rear_delts: ['Zadnje rame', 'Rear delts'], traps: ['Trapez', 'Traps'],
  lats: ['Široka hrbtna', 'Lats'], lower_back: ['Spodnji hrbet', 'Lower back'], biceps: ['Biceps', 'Biceps'], triceps: ['Triceps', 'Triceps'],
  forearms: ['Podlakti', 'Forearms'], abs: ['Trebušne', 'Abs'], obliques: ['Stranske trebušne', 'Obliques'], glutes: ['Zadnjica', 'Glutes'],
  quads: ['Sprednja stegna', 'Quads'], hamstrings: ['Zadnja stegna', 'Hamstrings'], calves: ['Meča', 'Calves'],
};
export const regionName = (r, lang = 'sl') => (REGIONS[r] ? REGIONS[r][lang === 'en' ? 1 : 0] : r);

// primarne (1 serija) in sekundarne (½ serije) mišice za vsako vajo
const R = (p, s = []) => ({ p, s });
export const EX_REGIONS = {
  squat: R(['quads', 'glutes'], ['hamstrings', 'lower_back']), pushup: R(['chest'], ['triceps', 'delts', 'abs']), lunge: R(['quads', 'glutes'], ['hamstrings']),
  plank: R(['abs'], ['obliques', 'delts']), glute_bridge: R(['glutes'], ['hamstrings']), crunch: R(['abs']), jumping_jack: R(['calves'], ['delts', 'quads']),
  high_knees: R(['quads'], ['abs', 'calves']), mountain_climber: R(['abs'], ['delts', 'quads']), wall_sit: R(['quads'], ['glutes']), calf_raise: R(['calves']),
  db_curl: R(['biceps'], ['forearms']), db_press: R(['delts'], ['triceps', 'traps']), db_lateral: R(['delts'], ['traps']), db_row: R(['lats'], ['rear_delts', 'biceps', 'traps']),
  goblet_squat: R(['quads', 'glutes'], ['abs']), db_rdl: R(['hamstrings', 'glutes'], ['lower_back']), db_bench: R(['chest'], ['triceps', 'delts']),
  bb_deadlift: R(['hamstrings', 'glutes', 'lower_back'], ['traps', 'forearms', 'quads']), bb_squat: R(['quads', 'glutes'], ['hamstrings', 'lower_back']),
  bb_bench: R(['chest'], ['triceps', 'delts']), bb_row: R(['lats'], ['rear_delts', 'biceps', 'traps']), kb_swing: R(['glutes', 'hamstrings'], ['lower_back', 'delts']),
  pullup: R(['lats'], ['biceps', 'rear_delts']), hanging_knee: R(['abs'], ['forearms']), bench_dip: R(['triceps'], ['chest', 'delts']), step_up: R(['quads', 'glutes']),
  muscle_up: R(['lats', 'triceps'], ['chest', 'biceps']), handstand: R(['delts'], ['triceps', 'traps', 'abs']), l_sit: R(['abs'], ['triceps', 'quads']),
  pistol: R(['quads', 'glutes'], ['abs']), bike: R(['quads'], ['calves']), treadmill_run: R(['quads'], ['calves', 'hamstrings']),
  wide_pushup: R(['chest'], ['delts', 'triceps']), diamond_pushup: R(['triceps'], ['chest']), incline_pushup: R(['chest'], ['triceps']), decline_pushup: R(['chest', 'delts'], ['triceps']),
  chin_up: R(['lats', 'biceps']), db_pullover: R(['lats'], ['chest', 'triceps']), superman: R(['lower_back'], ['glutes', 'rear_delts']), pike_pushup: R(['delts'], ['triceps']),
  db_front_raise: R(['delts']), hammer_curl: R(['biceps', 'forearms']), bb_curl: R(['biceps'], ['forearms']), db_overhead_ext: R(['triceps']), db_kickback: R(['triceps']),
  sumo_squat: R(['quads', 'glutes']), bulgarian: R(['quads', 'glutes'], ['hamstrings']), jump_squat: R(['quads', 'glutes'], ['calves']), hip_thrust: R(['glutes'], ['hamstrings']),
  donkey_kick: R(['glutes']), lat_pulldown: R(['lats'], ['biceps', 'rear_delts']), cable_row: R(['lats'], ['rear_delts', 'biceps', 'traps']),
  leg_press: R(['quads', 'glutes'], ['hamstrings']), leg_extension: R(['quads']), triceps_pushdown: R(['triceps']), leg_raise: R(['abs'], ['obliques']), dead_bug: R(['abs'], ['obliques']),
};Object.assign(EX_REGIONS, {
  db_single_row: R(['lats'], ['rear_delts', 'biceps', 'traps']), superman_hold: R(['lower_back'], ['glutes', 'hamstrings']),
  db_fly: R(['chest'], ['delts']), tempo_pushup: R(['chest'], ['triceps', 'delts', 'abs']), feet_up_wide_pushup: R(['chest', 'delts'], ['triceps']),
  arnold_press: R(['delts'], ['triceps', 'traps']), bb_ohp: R(['delts'], ['triceps', 'traps', 'abs']), lateral_hold: R(['delts'], ['traps']),
  zottman_curl: R(['biceps', 'forearms']), bb_reverse_curl: R(['forearms', 'biceps']), slow_curl: R(['biceps'], ['forearms']),
  close_bench: R(['triceps'], ['chest', 'delts']), slow_dip: R(['triceps'], ['chest', 'delts']),
  db_calf_raise: R(['calves']), slow_calf_raise: R(['calves']), reverse_lunge: R(['glutes', 'quads'], ['hamstrings']),
  db_sumo_squat: R(['glutes', 'quads'], ['hamstrings']), db_hip_thrust: R(['glutes'], ['hamstrings']),
  bicycle_crunch: R(['abs', 'obliques']), flutter_kicks: R(['abs'], ['quads']), plank_tap: R(['abs', 'obliques'], ['delts']),
});

export const exercisesFor = (region) => [...Object.entries(EX_REGIONS).filter(([, v]) => v.p.includes(region)), ...Object.entries(EX_REGIONS).filter(([, v]) => v.s.includes(region))].map(([id]) => id);

export const WEEK_TARGET = 10; // priporočeno: ~10 serij na mišico na teden
export function weekStart(d = today()) {
  const dt = new Date(d + 'T12:00'); const dow = (dt.getDay() + 6) % 7; // pon = 0
  return addDays(d, -dow);
}
export function weeklySets(from = weekStart()) {
  const out = Object.fromEntries(Object.keys(REGIONS).map((k) => [k, 0]));
  for (const [exId, log] of Object.entries(state.loadLog || {})) {
    const m = EX_REGIONS[exId]; if (!m) continue;
    for (const l of log) {
      if (l.date < from || l.test && false) continue;
      for (const r of m.p) out[r] += 1;
      for (const r of m.s) out[r] += 0.5;
    }
  }
  for (const k in out) out[k] = Math.round(out[k] * 2) / 2;
  return out;
}
export function laggingMuscles(sets = weeklySets()) {
  return Object.entries(sets).sort((a, b) => a[1] - b[1]).map(([r, v]) => ({ r, v }));
}

// ---- misije
export function missions() {
  const wk = weekStart();
  return (state.missions || []).map((m) => ({ ...m, done: weeklySets(wk)[m.r] || 0, target: m.target || WEEK_TARGET }));
}
export function pinMission(r) {
  state.missions = state.missions || [];
  if (!state.missions.some((m) => m.r === r)) state.missions.push({ r, target: WEEK_TARGET, since: today() });
  save();
}
export function unpinMission(r) { state.missions = (state.missions || []).filter((m) => m.r !== r); save(); }

// ---- zemljevid telesa (SVG)
// lestvica kot MuscledeX: 0 = bel model, malo serij = rdeča → rumena → zelena (cilj dosežen)
export const MAPCOL = ['#e4e7eb', '#ef5b4c', '#f39a3d', '#e9c93a', '#9fd14a', '#3fc96b'];
const col = (v, t = WEEK_TARGET) => { const k = v / t; return v <= 0 ? MAPCOL[0] : k < 0.25 ? MAPCOL[1] : k < 0.5 ? MAPCOL[2] : k < 0.75 ? MAPCOL[3] : k < 1 ? MAPCOL[4] : MAPCOL[5]; };
const FRONT = {
  traps: 'M92 56 L78 66 L92 64 Z',
  delts: 'M78 64 C64 64 56 74 56 88 C62 90 70 86 76 80 C80 74 82 68 78 64 Z',
  chest: 'M98 70 L80 70 C74 76 72 88 74 100 C82 108 92 108 98 104 Z',
  biceps: 'M58 92 C54 104 54 120 58 132 C64 134 70 130 72 120 C74 108 72 96 66 90 Z',
  forearms: 'M56 136 C50 150 48 166 50 182 C54 184 58 182 60 178 C64 164 68 150 70 136 Z',
  abs: 'M88 110 H98 V122 H88 Z M88 124 H98 V136 H88 Z M88 138 H98 V150 H88 Z M89 152 H98 V166 H90 Z',
  obliques: 'M86 108 L76 106 C74 124 76 146 80 166 L86 168 Z',
  quads: 'M78 176 C70 200 68 230 72 262 C78 270 88 268 92 262 C96 236 98 206 98 180 Z',
  calves: 'M74 280 C70 300 70 330 74 352 C78 356 84 354 86 348 C88 326 88 300 86 280 Z',
};
const BACK = {
  traps: 'M100 52 L84 64 L76 70 L88 76 L100 100 Z',
  rear_delts: 'M78 64 C64 64 56 74 56 88 C62 90 70 86 76 80 C80 74 82 68 78 64 Z',
  lats: 'M98 104 L80 78 C74 88 74 106 80 124 C86 136 94 142 98 146 Z',
  lower_back: 'M98 148 L86 142 C84 152 84 162 86 170 L98 172 Z',
  triceps: 'M58 92 C54 104 54 120 58 132 C64 134 70 130 72 120 C74 108 72 96 66 90 Z',
  forearms: 'M56 136 C50 150 48 166 50 182 C54 184 58 182 60 178 C64 164 68 150 70 136 Z',
  glutes: 'M98 176 C86 174 76 180 76 196 C78 210 90 214 98 210 Z',
  hamstrings: 'M78 216 C72 232 72 252 76 266 C82 270 90 270 94 264 C98 246 98 228 96 216 Z',
  calves: 'M74 280 C68 296 68 318 74 336 C80 342 86 340 88 332 C90 312 90 294 86 280 Z',
};
const SKIN = '#d9dde2';
function silhouette() {
  // osnova: glava, vrat, dlani, kolena, stopala
  return `<circle cx="100" cy="32" r="19" fill="${SKIN}"/><rect x="92" y="48" width="16" height="14" rx="5" fill="${SKIN}"/>
    <ellipse cx="50" cy="192" rx="7" ry="10" fill="${SKIN}"/><ellipse cx="150" cy="192" rx="7" ry="10" fill="${SKIN}"/>
    <ellipse cx="82" cy="272" rx="10" ry="9" fill="${SKIN}"/><ellipse cx="118" cy="272" rx="10" ry="9" fill="${SKIN}"/>
    <ellipse cx="80" cy="366" rx="9" ry="7" fill="${SKIN}"/><ellipse cx="120" cy="366" rx="9" ry="7" fill="${SKIN}"/>
    <path d="M80 166 L98 170 L102 170 L120 166 L122 180 L100 184 L78 180 Z" fill="${SKIN}"/>`;
}
export function bodyMapSvg(side = 'front', sets = weeklySets(), highlight = null) {
  const map = side === 'front' ? FRONT : BACK;
  let s = silhouette();
  for (const [r, d] of Object.entries(map)) {
    const v = sets[r] || 0, c = col(v), hl = highlight === r;
    const attrs = `fill="${c}" stroke="${hl ? '#111' : '#9aa1aa'}" stroke-width="${hl ? 2.2 : 0.8}" data-region="${r}" class="mreg${v >= WEEK_TARGET ? ' full' : ''}"`;
    s += `<path d="${d}" ${attrs}/><path d="${d}" transform="translate(200 0) scale(-1 1)" ${attrs}/>`;
  }
  return `<svg viewBox="40 8 120 370" class="bodymap" xmlns="http://www.w3.org/2000/svg">${s}</svg>`;
}

// mišice ene vaje: glavne (koralno rdeče) in pomožne (svetlejše)
export function exerciseMapSvg(exId, side = 'front') {
  const m = EX_REGIONS[exId] || { p: [], s: [] }, map = side === 'front' ? FRONT : BACK;
  let s = silhouette();
  for (const [r, d] of Object.entries(map)) {
    const role = m.p.includes(r) ? 'p' : m.s.includes(r) ? 's' : '';
    const fill = role === 'p' ? '#22c55e' : role === 's' ? '#9be8b4' : '#e4e7eb';
    const a = `fill="${fill}" stroke="#9aa1aa" stroke-width=".8"`;
    s += `<path d="${d}" ${a}/><path d="${d}" transform="translate(200 0) scale(-1 1)" ${a}/>`;
  }
  return `<svg viewBox="40 8 120 370" class="bodymap" xmlns="http://www.w3.org/2000/svg">${s}</svg>`;
}
