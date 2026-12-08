// Preveri animacije: komolci/kolena ne smejo »skočiti« na drugo stran (preklop smeri upogiba)
import { solve } from '../www/js/animator.js';
import { EXERCISES } from '../www/js/exercises.js';
function interp(a, b, t) {
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * t;
  if (Array.isArray(a) && Array.isArray(b)) return a.map((v, i) => interp(v, b[i], t));
  if (a && b && typeof a === 'object' && typeof b === 'object') { const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = k in a && k in b ? interp(a[k], b[k], t) : t < 0.5 ? (a[k] ?? b[k]) : (b[k] ?? a[k]); return o; }
  return t < 0.5 ? a : b;
}
const J = ['elN', 'elF', 'elL', 'elR', 'knN', 'knF', 'knL', 'knR', 'wrN', 'anN'];
let bad = 0;
for (const ex of EXERCISES) {
  const fr = ex.anim.frames;
  for (let i = 0; i < fr.length; i++) {
    const A = fr[i].p, B = fr[(i + 1) % fr.length].p;
    let prev = null;
    for (let k = 0; k <= 60; k++) {
      const j = solve(interp(A, B, k / 60));
      if (prev) for (const n of J) if (j[n] && prev[n]) {
        const d = Math.hypot(j[n][0] - prev[n][0], j[n][1] - prev[n][1]);
        if (d > 6) { console.log(`SKOK ${ex.id} frame ${i}->${(i + 1) % fr.length} ${n} ${d.toFixed(1)}px @${k}`); bad++; break; }
      }
      prev = j;
    }
  }
}
console.log(bad ? `${bad} težav` : 'Vse animacije gladke');
process.exit(bad ? 1 : 0);
