// Test pogona napredovanja (teža/ponovitve)
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] ?? null; }, setItem(k, v) { this._d[k] = v; }, removeItem(k) { delete this._d[k]; } };
const { state } = await import('../www/js/store.js');
const { recommend } = await import('../www/js/weights.js');
const { byId } = await import('../www/js/exercises.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
state.profile = { ...state.profile, weight: 80, age: 25, level: 2, gender: 'm' }; state.prefs = { repGoal: 'hyper', sets: 3, exCount: 5 };
const ex = byId.db_bench;
let r = recommend(ex, 'hyper'); console.log(' brez podatkov:', r.text, r.reps, '|', r.why); ok(r.kg > 0 && r.reps >= 8, 'ocena brez podatkov');
// vse serije do vrha razpona -> več teže
state.loadLog = { db_bench: [12, 12, 12].map((x) => ({ date: day(3), kg: 20, reps: x, target: 10 })) };
r = recommend(ex, 'hyper'); console.log(' 3x12 @20:', r.text, r.reps, '|', r.why); ok(r.kg === 22 && r.reps === 8, 'vrh razpona -> +teža, nazaj na 8');
// dosežen cilj, ne vrh -> +1 ponovitev
state.loadLog = { db_bench: [10, 10, 10].map((x) => ({ date: day(3), kg: 20, reps: x, target: 10 })) };
r = recommend(ex, 'hyper'); ok(r.kg === 20 && r.reps === 11, 'cilj dosežen -> +1 ponovitev (' + r.reps + ')');
// 2x zapored premalo -> olajšanje
state.loadLog = { db_bench: [...[6, 5, 5].map((x) => ({ date: day(6), kg: 24, reps: x, target: 8 })), ...[6, 6, 5].map((x) => ({ date: day(3), kg: 24, reps: x, target: 8 }))] };
r = recommend(ex, 'hyper'); console.log(' deload:', r.text, '|', r.why); ok(r.kg < 24, 'olajšanje po 2 neuspehih');
// starejši: manjši korak in višji razpon
state.profile.age = 60; state.loadLog = { bb_squat: [15, 15, 15].map((x) => ({ date: day(3), kg: 60, reps: x, target: 12 })) };
r = recommend(byId.bb_squat, 'hyper'); console.log(' 60 let:', r.text, r.lo + '-' + r.hi, '|', r.why); ok(r.hi >= 15 && r.kg <= 62.5, '60 let: razpon 10-15+, majhen korak');
state.profile.age = 25;
// test dan -> izračun iz 1RM
state.loadLog = { bb_bench: [{ date: day(1), kg: 60, reps: 10, target: 10, test: true }] };
r = recommend(byId.bb_bench, 'hyper'); console.log(' po testu:', r.text, r.reps, '|', r.why); ok(r.kg >= 55 && r.kg <= 65, 'po testu smiselna teža');
// lastna teža
state.loadLog = { pushup: [20, 20, 20].map((x) => ({ date: day(2), kg: 0, reps: x, target: 20, feel: 'easy' })) };
r = recommend(byId.pushup, 'hyper'); ok(r.reps === 22, 'lastna teža lahko -> +2 (' + r.reps + ')');
process.exit(fails ? 1 : 0);
