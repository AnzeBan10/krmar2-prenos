import { EX_REGIONS } from './muscles.js';
// Animator: 2D skeletna animacija z direktno in inverzno kinematiko (SVG)
// Kot 0° = navzdol, 90° = naprej (desno), 180° = gor, -90° = nazaj (levo)

const L = { torso: 52, neck: 9, head: 10, ua: 28, fa: 26, th: 38, sh: 36, foot: 12 };
export const GROUND = 180;

const rad = (d) => (d * Math.PI) / 180;
const dir = (a, len) => [Math.sin(rad(a)) * len, Math.cos(rad(a)) * len];
const add = (p, v) => [p[0] + v[0], p[1] + v[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const lerp = (a, b, t) => a + (b - a) * t;

function ik(p, t, a, b, bend) {
  const dx = t[0] - p[0], dy = t[1] - p[1];
  let d = Math.hypot(dx, dy);
  d = Math.max(Math.abs(a - b) + 0.01, Math.min(a + b - 0.01, d));
  const base = Math.atan2(dy, dx);
  const A = Math.acos((a * a + d * d - b * b) / (2 * a * d));
  const ang = base + (bend >= 0 ? -A : A);
  const j = [p[0] + Math.cos(ang) * a, p[1] + Math.sin(ang) * a];
  const e = [p[0] + Math.cos(base) * d, p[1] + Math.sin(base) * d];
  return [j, e];
}

function limb(root, spec, la, lb, named) {
  if (!spec) spec = { a: 0, b: 0 };
  if (spec.el) return [spec.el, spec.wr]; // neposredni položaji (pogled pod kotom, npr. potisk na klopi)
  if (spec.t !== undefined) {
    let t = spec.t;
    if (typeof t === 'string') t = named[t];
    return ik(root, t, la, lb, spec.bend ?? 1);
  }
  const j = add(root, dir(spec.a, la));
  return [j, add(j, dir(spec.b, lb))];
}

// Izračun sklepov za stransko ali frontalno postavitev
export function solve(p) {
  const out = {};
  if (p.view === 'front') {
    const hip = p.hip;
    const neckBase = [hip[0], hip[1] - L.torso];
    out.hipL = [hip[0] - 9, hip[1]];
    out.hipR = [hip[0] + 9, hip[1]];
    out.shL = [hip[0] - 15, neckBase[1] + 3];
    out.shR = [hip[0] + 15, neckBase[1] + 3];
    out.neck = neckBase;
    out.head = [hip[0], neckBase[1] - L.neck - L.head + 2];
    const mir = (s) => {
      if (!s) return s;
      if (s.t !== undefined && typeof s.t !== 'string') return { t: [2 * hip[0] - s.t[0], s.t[1]], bend: -(s.bend ?? 1) };
      return { a: -s.a, b: -s.b };
    };
    [out.elL, out.wrL] = limb(out.shL, p.armL, L.ua, L.fa, out);
    [out.elR, out.wrR] = limb(out.shR, mir(p.armR || p.armL), L.ua, L.fa, out);
    [out.knL, out.anL] = limb(out.hipL, p.legL, L.th, L.sh, out);
    [out.knR, out.anR] = limb(out.hipR, mir(p.legR || p.legL), L.th, L.sh, out);
    out.toeL = add(out.anL, [-6, 3]);
    out.toeR = add(out.anR, [6, 3]);
    if (p.ground !== false) {
      const maxY = Math.max(out.anL[1], out.anR[1]);
      const dy = GROUND - 3 - maxY + (p.lift || 0) * -1;
      for (const k in out) out[k] = [out[k][0], out[k][1] + dy];
    }
    return out;
  }
  const hip = p.hip;
  out.hip = hip;
  out.sh = add(hip, dir(p.torso ?? 180, L.torso));
  const ha = p.headA ?? p.torso ?? 180;
  out.neck = add(out.sh, dir(ha, L.neck));
  out.head = add(out.sh, dir(ha, L.neck + L.head));
  out.chest = add(hip, dir(p.torso ?? 180, L.torso * 0.72));
  out.chest = add(out.chest, dir((p.torso ?? 180) - 90, 9));
  out.hipF = add(hip, [8, 0]);
  [out.knN, out.anN] = limb(hip, p.legN, L.th, L.sh, out);
  [out.knF, out.anF] = limb(hip, p.legF || p.legN, L.th, L.sh, out);
  out.toeN = add(out.anN, dir(p.footN ?? 90, L.foot));
  out.toeF = add(out.anF, dir(p.footF ?? p.footN ?? 90, L.foot));
  [out.elN, out.wrN] = limb(out.sh, p.armN, L.ua, L.fa, out);
  [out.elF, out.wrF] = limb(out.sh, p.armF || p.armN, L.ua, L.fa, out);
  return out;
}

// Interpolacija poljubnih (gnezdenih) številskih struktur
function interp(a, b, t) {
  if (typeof a === 'number' && typeof b === 'number') return lerp(a, b, t);
  if (Array.isArray(a) && Array.isArray(b)) return a.map((v, i) => interp(v, b[i], t));
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const o = {};
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (k in a && k in b) o[k] = interp(a[k], b[k], t);
      else o[k] = t < 0.5 ? (k in a ? a[k] : b[k]) : (k in b ? b[k] : a[k]);
    }
    return o;
  }
  return t < 0.5 ? a : b;
}

const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

const C = {
  body: '#e8ecf3', far: '#7d8597', joint: '#c6ff3d', head: '#e8ecf3',
  iron: '#9aa3b5', plate: '#3a4152', plateEdge: '#c6ff3d', scene: '#2e3442', ground: '#2a2f3b',
};

function line(a, b, w, c, op = 1) {
  return `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" opacity="${op}"/>`;
}
const circ = (p, r, fill, extra = '') => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${r}" fill="${fill}" ${extra}/>`;

function dumbbell(p, front) {
  if (front) {
    return line([p[0], p[1] - 7], [p[0], p[1] + 7], 3, C.iron) +
      `<rect x="${p[0] - 5}" y="${p[1] - 11}" width="10" height="6" rx="2" fill="${C.plate}" stroke="${C.plateEdge}" stroke-width="1"/>` +
      `<rect x="${p[0] - 5}" y="${p[1] + 5}" width="10" height="6" rx="2" fill="${C.plate}" stroke="${C.plateEdge}" stroke-width="1"/>`;
  }
  return circ(p, 7, C.plate, `stroke="${C.plateEdge}" stroke-width="1.2"`) + circ(p, 2, C.iron);
}
const barbell = (p, r = 19) => circ(p, r, C.plate, `stroke="${C.plateEdge}" stroke-width="1.5"`) + circ(p, r * 0.55, 'none', `stroke="${C.iron}" stroke-width="1" opacity=".5"`) + circ(p, 2.5, C.iron);
const kettlebell = (p) => `<path d="M${p[0] - 5} ${p[1] + 2} Q${p[0]} ${p[1] - 6} ${p[0] + 5} ${p[1] + 2}" stroke="${C.iron}" stroke-width="2.5" fill="none"/>` + circ([p[0], p[1] + 10], 9, C.plate, `stroke="${C.plateEdge}" stroke-width="1.2"`);

function sceneSvg(scene = []) {
  let s = '';
  for (const it of scene) {
    if (it.type === 'bar') s += line([it.x1 ?? 50, it.y], [it.x2 ?? 150, it.y], 4, C.iron) + line([it.x1 ?? 50, it.y], [it.x1 ?? 50, GROUND], 3, C.scene) + line([it.x2 ?? 150, it.y], [it.x2 ?? 150, GROUND], 3, C.scene);
    if (it.type === 'bench') s += `<rect x="${it.x}" y="${it.y}" width="${it.w}" height="7" rx="3" fill="${C.scene}" stroke="#4a5266"/>` + line([it.x + 8, it.y + 7], [it.x + 8, GROUND], 3, C.scene) + line([it.x + it.w - 8, it.y + 7], [it.x + it.w - 8, GROUND], 3, C.scene);
    if (it.type === 'wall') s += `<rect x="${it.x - 6}" y="20" width="6" height="${GROUND - 20}" fill="${C.scene}"/>`;
    if (it.type === 'mat') s += `<rect x="${it.x}" y="${GROUND - 3}" width="${it.w}" height="3" rx="1.5" fill="#3b4a2a"/>`;
    if (it.type === 'bike') s += circ([it.x, GROUND - 14], 13, 'none', `stroke="${C.scene}" stroke-width="4"`) + circ([it.x + 70, GROUND - 14], 13, 'none', `stroke="${C.scene}" stroke-width="4"`) + `<path d="M${it.x} ${GROUND - 14} L${it.x + 35} ${GROUND - 50} L${it.x + 70} ${GROUND - 14} M${it.x + 35} ${GROUND - 50} L${it.x + 38} ${GROUND - 60} M${it.x + 30} ${GROUND - 60} h16 M${it.x + 70} ${GROUND - 14} L${it.x + 75} ${GROUND - 75} h10" stroke="${C.iron}" stroke-width="3" fill="none" stroke-linecap="round"/>` + circ(it.crank, 5, C.iron);
    if (it.type === 'tread') s += `<rect x="${it.x}" y="${GROUND - 6}" width="${it.w}" height="6" rx="3" fill="${C.scene}"/>` + line([it.x + it.w - 4, GROUND - 6], [it.x + it.w + 8, GROUND - 70], 3, C.iron) + line([it.x + it.w - 4, GROUND - 70], [it.x + it.w + 14, GROUND - 70], 4, C.iron);
  }
  return s;
}

// ---------- risanje telesa: bel anatomski model (kot MuscledeX) z obarvanimi mišicami ----------
const BODY = { skin: '#f4f4f5', skinD: '#e2e3e6', far: '#b7bbc1', farD: '#9ea3aa', outline: '#5c626b', trunk: '#f1f2f4', trunkF: '#b7bbc1', pelvis: '#e6e8eb', hair: '#c9cdd3', shoe: '#e3e6ea', shoeF: '#8d939b', P: '#ff5a4e', S: '#ffa08e' };
const COARSE = { chest: ['chest'], back: ['lats', 'traps'], shoulders: ['delts'], biceps: ['biceps'], triceps: ['triceps'], core: ['abs'], legs: ['quads', 'hamstrings'], glutes: ['glutes'], calves: ['calves'], cardio: [] };
function regionsFor(ex) {
  const m = EX_REGIONS[ex.id];
  const H = {};
  if (m) { for (const r of m.s) H[r] = 'S'; for (const r of m.p) H[r] = 'P'; }
  else for (const c of ex.muscles || []) for (const r of COARSE[c] || []) H[r] = H[r] || 'P';
  return H;
}
const norm = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
const perp = (v) => [-v[1], v[0]];
const f1 = (n) => n.toFixed(1);

function capsule(a, b, ra, rb, fill, extra = '') {
  const u = norm(sub(b, a)), n = perp(u);
  const p1 = add(a, [n[0] * ra, n[1] * ra]), p2 = add(b, [n[0] * rb, n[1] * rb]);
  const p3 = add(b, [-n[0] * rb, -n[1] * rb]), p4 = add(a, [-n[0] * ra, -n[1] * ra]);
  return `<path d="M${f1(p1[0])} ${f1(p1[1])} L${f1(p2[0])} ${f1(p2[1])} A${rb} ${rb} 0 0 1 ${f1(p3[0])} ${f1(p3[1])} L${f1(p4[0])} ${f1(p4[1])} A${ra} ${ra} 0 0 1 ${f1(p1[0])} ${f1(p1[1])} Z" fill="${fill}" ${extra}/>`;
}
function smooth(pts, fill, extra = '') {
  const n = pts.length; let d = `M${f1(pts[0][0])} ${f1(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${f1(c1[0])} ${f1(c1[1])} ${f1(c2[0])} ${f1(c2[1])} ${f1(p2[0])} ${f1(p2[1])}`;
  }
  return `<path d="${d} Z" fill="${fill}" ${extra}/>`;
}
const OL = `stroke="${BODY.outline}" stroke-width=".9" stroke-linejoin="round" stroke-opacity=".6"`;
const MUS = (role) => `fill="${BODY[role]}" opacity="${role === 'P' ? 0.95 : 0.85}" stroke="#b8352c" stroke-width=".5"`;
// del okončine (od t0 do t1 vzdolž segmenta, odmik k strani)
function part(a, b, t0, t1, off, ra, rb, role) {
  const u = norm(sub(b, a)), n = perp(u), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const p = add(a, [u[0] * L * t0 + n[0] * off, u[1] * L * t0 + n[1] * off]), q = add(a, [u[0] * L * t1 + n[0] * off, u[1] * L * t1 + n[1] * off]);
  return capsule(p, q, ra, rb, '', MUS(role)).replace('fill="" ', '');
}

function sideTorso(j, p, H) {
  const u = norm(sub(j.sh, j.hip)), fr = dir((p.torso ?? 180) - 90, 1);
  const at = (t, k) => add(add(j.hip, [u[0] * t, u[1] * t]), [fr[0] * k, fr[1] * k]);
  let s = smooth([at(-3, 9.5), at(14, 9), at(30, 11.5), at(44, 12), at(52, 7.5), at(56, 0), at(52, -8), at(34, -8.5), at(16, -8), at(1, -10.5), at(-5, -3.5)], BODY.trunk, OL);
  s += smooth([at(-5, 10), at(8, 9.4), at(8, -8.6), at(-1, -11.2), at(-7, -2.5)], BODY.pelvis, OL);
  // anatomske črte (prsi, trebuh)
  s += `<path d="M${f1(at(34, 2)[0])} ${f1(at(34, 2)[1])} Q${f1(at(36, 10)[0])} ${f1(at(36, 10)[1])} ${f1(at(46, 11)[0])} ${f1(at(46, 11)[1])}" stroke="#b9bec5" stroke-width="1" fill="none"/>`;
  const M = (r, pts) => (H[r] ? smooth(pts, '', MUS(H[r])).replace('fill="" ', '') : '');
  s += M('chest', [at(33, 2), at(36, 10.6), at(46, 11.4), at(51, 7), at(46, 1.5)]);
  s += M('abs', [at(11, 3), at(13, 8.6), at(30, 11), at(31, 4)]);
  if (!H.abs) s += M('obliques', [at(10, 1), at(12, 8), at(26, 9.5), at(27, 2)]);
  s += M('lats', [at(22, -2), at(28, -8.2), at(47, -8.2), at(44, -1)]);
  s += M('traps', [at(48, -1), at(50, -7.6), at(56, -2), at(55, 2)]);
  s += M('lower_back', [at(8, -2), at(10, -8), at(22, -8.2), at(21, -2)]);
  s += M('glutes', [at(-4, -3), at(0, -10.6), at(8, -8.4), at(6, -2)]);
  return s;
}
function sideArm(sh, el, wr, near, H, torsoA) {
  const fill = near ? BODY.skin : BODY.far;
  let s = capsule(sh, el, 6.6, 5.2, fill, OL);
  s += capsule(el, wr, 5.1, 3.9, fill, OL);
  if (near) {
    const u = norm(sub(el, sh)), n = perp(u), f = dir(torsoA - 90, 1), sign = n[0] * f[0] + n[1] * f[1] >= 0 ? 1 : -1;
    if (H.delts) s += `<circle cx="${f1(sh[0] + f[0] * 2)}" cy="${f1(sh[1] + f[1] * 2)}" r="6.4" ${MUS(H.delts)}/>`;
    if (H.rear_delts) s += `<circle cx="${f1(sh[0] - f[0] * 2)}" cy="${f1(sh[1] - f[1] * 2)}" r="6" ${MUS(H.rear_delts)}/>`;
    if (H.biceps) s += part(sh, el, 0.25, 0.85, 2.2 * sign, 3.6, 3, H.biceps);
    if (H.triceps) s += part(sh, el, 0.2, 0.85, -2.2 * sign, 3.6, 3, H.triceps);
    if (H.forearms) s += part(el, wr, 0.12, 0.7, 0, 3.6, 2.6, H.forearms);
  }
  s += `<circle cx="${f1(wr[0])}" cy="${f1(wr[1])}" r="4.6" fill="${fill}" ${OL}/>`;
  return s;
}
function sideLeg(hip, kn, an, toe, near, H, torsoA) {
  const fill = near ? BODY.skin : BODY.far;
  let s = capsule(hip, kn, 8.2, 5.8, fill, OL);
  if (near) {
    const u = norm(sub(kn, hip)), n = perp(u), f = dir(torsoA - 90, 1), sign = n[0] * f[0] + n[1] * f[1] >= 0 ? 1 : -1;
    if (H.quads) s += part(hip, kn, 0.12, 0.85, 2.6 * sign, 5, 3.8, H.quads);
    if (H.hamstrings) s += part(hip, kn, 0.15, 0.85, -2.6 * sign, 4.8, 3.6, H.hamstrings);
  }
  s += capsule(kn, an, 5.6, 3.8, fill, OL);
  if (near && H.calves) { const u = norm(sub(an, kn)), n = perp(u), f = dir(torsoA - 90, 1), sign = n[0] * f[0] + n[1] * f[1] >= 0 ? 1 : -1; s += part(kn, an, 0.12, 0.7, -1.6 * sign, 4.2, 2.8, H.calves); }
  const fu = norm(sub(toe, an)), heel = add(an, [-fu[0] * 3, -fu[1] * 3]);
  s += capsule(heel, add(toe, [fu[0] * 2, fu[1] * 2]), 3.8, 3, near ? BODY.shoe : BODY.shoeF, OL);
  return s;
}
function sideHead(j, p) {
  const ha = p.headA ?? p.torso ?? 180, fa = ha - 90;
  let s = capsule(j.sh, j.neck, 4.4, 4.2, BODY.skinD, OL);
  s += `<circle cx="${f1(j.head[0])}" cy="${f1(j.head[1])}" r="${L.head}" fill="${BODY.skin}" ${OL}/>`;
  const nose = add(j.head, dir(fa, 10.4)), eye = add(add(j.head, dir(fa, 5.5)), dir(ha, 2));
  s += `<circle cx="${f1(nose[0])}" cy="${f1(nose[1])}" r="2" fill="${BODY.skinD}" ${OL}/>`;
  s += `<circle cx="${f1(eye[0])}" cy="${f1(eye[1])}" r="1.1" fill="#6b7280"/>`;
  return s;
}
function frontFigure(j, p, ex, H, props) {
  let s = '';
  for (const sd of ['L', 'R']) {
    s += capsule(j['hip' + sd], j['kn' + sd], 7.8, 5.6, BODY.skin, OL);
    if (H.quads) s += part(j['hip' + sd], j['kn' + sd], 0.12, 0.85, 0, 5.6, 4.2, H.quads);
    s += capsule(j['kn' + sd], j['an' + sd], 5.4, 3.8, BODY.skin, OL);
    if (H.calves) s += part(j['kn' + sd], j['an' + sd], 0.1, 0.6, 0, 4, 2.8, H.calves);
    s += capsule(j['an' + sd], j['toe' + sd], 3.8, 3.2, BODY.shoe, OL);
  }
  const sl = j.shL, sr = j.shR, hl = j.hipL, hr = j.hipR;
  const wl = [(sl[0] + hl[0]) / 2 + 2.5, (sl[1] + hl[1]) / 2 + 4], wr2 = [(sr[0] + hr[0]) / 2 - 2.5, (sr[1] + hr[1]) / 2 + 4];
  s += smooth([[sl[0] - 3, sl[1] - 1], [sr[0] + 3, sr[1] - 1], [sr[0] + 1, sr[1] + 10], wr2, [hr[0] + 4, hr[1] + 2], [hl[0] - 4, hl[1] + 2], wl, [sl[0] - 1, sl[1] + 10]], BODY.trunk, OL);
  s += smooth([[hl[0] - 5, hl[1] - 4], [hr[0] + 5, hr[1] - 4], [hr[0] + 6, hr[1] + 7], [(hl[0] + hr[0]) / 2, hl[1] + 4], [hl[0] - 6, hl[1] + 7]], BODY.pelvis, OL);
  const cx = (sl[0] + sr[0]) / 2, cy = sl[1];
  const M = (r, pts) => (H[r] ? smooth(pts, '', MUS(H[r])).replace('fill="" ', '') : '');
  s += M('chest', [[cx - 1, cy + 4], [cx - 12, cy + 3], [cx - 12, cy + 12], [cx - 1, cy + 13]]) + M('chest', [[cx + 1, cy + 4], [cx + 12, cy + 3], [cx + 12, cy + 12], [cx + 1, cy + 13]]);
  if (H.abs) s += `<rect x="${f1(cx - 6)}" y="${f1(cy + 16)}" width="12" height="20" rx="4" ${MUS(H.abs)}/>`;
  if (H.obliques) s += M('obliques', [[cx - 13, cy + 16], [cx - 8, cy + 16], [cx - 8, cy + 34], [cx - 12, cy + 30]]) + M('obliques', [[cx + 13, cy + 16], [cx + 8, cy + 16], [cx + 8, cy + 34], [cx + 12, cy + 30]]);
  if (H.traps) s += M('traps', [[cx - 4, cy - 8], [cx - 13, cy - 1], [cx - 4, cy]]) + M('traps', [[cx + 4, cy - 8], [cx + 13, cy - 1], [cx + 4, cy]]);
  s += capsule([j.neck[0], j.neck[1] + 4], [j.neck[0], j.neck[1] - 5], 4, 3.6, BODY.skinD, OL);
  s += `<circle cx="${f1(j.head[0])}" cy="${f1(j.head[1])}" r="${L.head}" fill="${BODY.skin}" ${OL}/>`;
  s += `<circle cx="${f1(j.head[0] - 3.5)}" cy="${f1(j.head[1] + 1)}" r="1.1" fill="#6b7280"/><circle cx="${f1(j.head[0] + 3.5)}" cy="${f1(j.head[1] + 1)}" r="1.1" fill="#6b7280"/>`;
  for (const sd of ['L', 'R']) {
    s += capsule(j['sh' + sd], j['el' + sd], 6.4, 5, BODY.skin, OL);
    const dl = H.delts || H.rear_delts;
    if (dl) s += `<circle cx="${f1(j['sh' + sd][0])}" cy="${f1(j['sh' + sd][1])}" r="6.6" ${MUS(dl)}/>`;
    const ar = H.biceps || H.triceps;
    if (ar) s += part(j['sh' + sd], j['el' + sd], 0.25, 0.85, 0, 4.2, 3.4, ar);
    s += capsule(j['el' + sd], j['wr' + sd], 5, 3.8, BODY.skin, OL);
    if (H.forearms) s += part(j['el' + sd], j['wr' + sd], 0.12, 0.7, 0, 3.6, 2.6, H.forearms);
    s += `<circle cx="${f1(j['wr' + sd][0])}" cy="${f1(j['wr' + sd][1])}" r="4.4" fill="${BODY.skin}" ${OL}/>`;
  }
  if (props.includes('db')) s += dumbbell(j.wrL, true) + dumbbell(j.wrR, true);
  if (props.includes('kb')) s += kettlebell(j.wrL) + kettlebell(j.wrR);
  return s;
}

const VOL = `<filter id="vol" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">
  <feGaussianBlur in="SourceAlpha" stdDeviation="2.4" result="b"/>
  <feDiffuseLighting in="b" surfaceScale="3.2" diffuseConstant="1.05" lighting-color="#ffffff" result="d"><feDistantLight azimuth="235" elevation="52"/></feDiffuseLighting>
  <feSpecularLighting in="b" surfaceScale="3.2" specularConstant=".5" specularExponent="16" lighting-color="#ffffff" result="sp"><feDistantLight azimuth="235" elevation="52"/></feSpecularLighting>
  <feComposite in="sp" in2="SourceAlpha" operator="in" result="sp2"/>
  <feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="1" k2="0" k3="0" k4="0" result="lit"/>
  <feComposite in="lit" in2="sp2" operator="arithmetic" k1="0" k2="1" k3=".6" k4="0"/>
</filter>`;
const VG = (inner) => `<g filter="url(#vol)">${inner}</g>`;
const DEFS = `<defs>${VOL}<radialGradient id="shadow"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>`;

export function renderPose(p, ex) {
  const j = solve(p);
  const H = ex.muscles && ex.muscles.length ? regionsFor(ex) : {};
  const props = p.props || ex.props || [];
  let s = DEFS;
  if (!ex.noGround) {
    s += `<line x1="-200" y1="${GROUND}" x2="400" y2="${GROUND}" stroke="${C.ground}" stroke-width="2"/>`;
    const xs = p.view === 'front' ? [j.anL[0], j.anR[0]] : [j.anN[0], j.anF[0], j.hip[0]];
    s += `<ellipse cx="${f1(xs.reduce((a, b) => a + b, 0) / xs.length)}" cy="${GROUND + 1}" rx="34" ry="4" fill="url(#shadow)"/>`;
  }
  s += sceneSvg(ex.scene);
  if (p.view === 'front') return s + VG(frontFigure(j, p, ex, H, props));
  const ta = p.torso ?? 180;
  s += VG(sideLeg(j.hip, j.knF, j.anF, j.toeF, false, H, ta));
  s += VG(sideArm(j.sh, j.elF, j.wrF, false, H, ta));
  if (props.includes('db')) s += dumbbell(j.wrF);
  s += VG(sideTorso(j, p, H));
  s += VG(sideHead(j, p));
  s += VG(sideLeg(j.hip, j.knN, j.anN, j.toeN, true, H, ta));
  s += VG(sideArm(j.sh, j.elN, j.wrN, true, H, ta));
  if (props.includes('db')) s += dumbbell(j.wrN);
  if (props.includes('bb')) s += barbell(j.wrN, p.plate || 19);
  if (props.includes('kb')) s += kettlebell(j.wrN);
  return s;
}

// Samodejni izrez (viewBox), da figura zapolni okvir
const VB = new WeakMap(), RAW = new WeakMap();
export const isTall = (ex) => { fitBox(ex, 1.25); return (RAW.get(ex) || 1) < 0.75; };
export function fitBox(ex, aspect = 1.25) {
  if (VB.has(ex) && VB.get(ex).aspect === aspect) return VB.get(ex).box;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const take = (p, r = 0) => { x0 = Math.min(x0, p[0] - r); y0 = Math.min(y0, p[1] - r); x1 = Math.max(x1, p[0] + r); y1 = Math.max(y1, p[1] + r); };
  for (const f of ex.anim.frames) {
    const j = solve(f.p);
    for (const k in j) take(j[k], k === 'head' ? 12 : 7);
    if ((f.p.props || ex.props || []).includes('bb')) { const w = j.wrN || j.wrL; take(w, 21); }
  }
  for (const it of ex.scene || []) {
    if (it.type === 'bench') { take([it.x, it.y]); take([it.x + it.w, it.y]); }
    if (it.type === 'bar') { take([(x0 + x1) / 2, it.y - 6]); }
    if (it.type === 'wall') take([it.x - 8, y0]);
    if (it.type === 'bike') { take([it.x - 14, GROUND - 80]); take([it.x + 90, GROUND]); }
    if (it.type === 'tread') { take([it.x, GROUND]); take([it.x + it.w + 16, GROUND - 74]); }
  }
  if (!ex.noGround) take([x0, GROUND + 6]);
  let w = x1 - x0 + 20, h = y1 - y0 + 16;
  RAW.set(ex, (x1 - x0 + 20) / (y1 - y0 + 16));
  w = Math.max(w, 90); h = Math.max(h, 80);
  if (w / h < aspect) w = h * aspect; else h = w / aspect;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const box = [cx - w / 2, cy - h / 2, w, h].map((v) => +v.toFixed(1));
  VB.set(ex, { aspect, box });
  return box;
}

// točka, ki se med dvema pozama najbolj premakne (za puščico smeri)
const TRACK_PTS = ['wrN', 'wrL', 'hip', 'sh', 'knN', 'anN', 'knL', 'head'];
function motionArrow(pa, pb) {
  const A = solve(pa), B = solve(pb);
  let best = null, bd = 0;
  for (const k of TRACK_PTS) if (A[k] && B[k]) { const d = Math.hypot(B[k][0] - A[k][0], B[k][1] - A[k][1]); if (d > bd) { bd = d; best = k; } }
  if (!best || bd < 8) return '';
  const a = A[best], b = B[best];
  const u = norm(sub(b, a)), n = perp(u);
  const off = 16;
  const s0 = add(a, [n[0] * off + u[0] * 4, n[1] * off + u[1] * 4]), s1 = add(b, [n[0] * off - u[0] * 4, n[1] * off - u[1] * 4]);
  const h1 = add(s1, [-u[0] * 7 + n[0] * 4, -u[1] * 7 + n[1] * 4]), h2 = add(s1, [-u[0] * 7 - n[0] * 4, -u[1] * 7 - n[1] * 4]);
  return `<g class="arrow" stroke="#c6ff3d" stroke-width="2.6" stroke-linecap="round" fill="none" opacity=".95"><path d="M${f1(s0[0])} ${f1(s0[1])} L${f1(s1[0])} ${f1(s1[1])}" stroke-dasharray="4 4"><animate attributeName="stroke-dashoffset" from="16" to="0" dur=".6s" repeatCount="indefinite"/></path><path d="M${f1(h1[0])} ${f1(h1[1])} L${f1(s1[0])} ${f1(s1[1])} L${f1(h2[0])} ${f1(h2[1])}"/></g>`;
}

// poza ob času ms (za 3D prikaz)
export function poseAt(ex, ms) {
  const fr = ex.anim.frames;
  const total = fr.reduce((t, f) => t + (f.d ?? 700) + (f.hold ?? 150), 0);
  let t = ((ms % total) + total) % total;
  for (let i = 0; i < fr.length; i++) {
    const f = fr[i], hold = f.hold ?? 150, d = f.d ?? 700;
    if (t < hold) return { pose: f.p, label: f.label, idx: i };
    t -= hold;
    if (t < d) { const nx = fr[(i + 1) % fr.length]; return { pose: interp(f.p, nx.p, ease(t / d)), label: f.label, idx: i }; }
    t -= d;
  }
  return { pose: fr[0].p, label: fr[0].label, idx: 0 };
}

// Predvajalnik animacije za element
export class Animator {
  constructor(el, ex, opts = {}) {
    this.el = el; this.ex = ex; this.speed = opts.speed || 1; this.running = false;
    this.labelEl = opts.labelEl || null;
    this.onPhase = opts.onPhase || null;
    const vb = fitBox(ex, opts.aspect || 1.25);
    // prosojni »duhovi« skrajnih položajev (začetek / konec giba)
    const ghosts = !opts.ghosts ? '' : ex.anim.frames.slice(0, 2).map((f) => `<g opacity=".13">${renderPose(f.p, { ...ex, noGround: true, scene: [], muscles: [] })}</g>`).join('');
    el.innerHTML = `<svg viewBox="${vb.join(' ')}" class="anim-svg" xmlns="http://www.w3.org/2000/svg"><g class="ghost">${ghosts}</g><g class="fig"></g><g class="arr"></g></svg>`;
    this.g = el.querySelector('.fig'); this.arr = el.querySelector('.arr');
    this.showArrow = opts.arrow !== false;
    this.t0 = performance.now();
    const fr = ex.anim.frames;
    this.total = fr.reduce((s, f) => s + (f.d ?? 700) + (f.hold ?? 150), 0);
    this.draw(0);
  }
  frameAt(ms) {
    const fr = this.ex.anim.frames;
    let t = ms % this.total;
    for (let i = 0; i < fr.length; i++) {
      const f = fr[i], hold = f.hold ?? 150, d = f.d ?? 700;
      if (t < hold) return { pose: f.p, label: f.label, idx: i };
      t -= hold;
      if (t < d) {
        const nx = fr[(i + 1) % fr.length];
        const k = ease(t / d);
        return { pose: interp(f.p, nx.p, k), label: f.label, idx: i };
      }
      t -= d;
    }
    return { pose: fr[0].p, label: fr[0].label, idx: 0 };
  }
  draw(ms) {
    const { pose, label, idx } = this.frameAt(ms);
    this.g.innerHTML = renderPose(pose, this.ex);
    if (idx !== this._idx) {
      this._idx = idx;
      const fr = this.ex.anim.frames;
      this.arr.innerHTML = this.showArrow && fr.length >= 2 && (fr[idx].d ?? 700) >= 300 ? motionArrow(fr[idx].p, fr[(idx + 1) % fr.length].p) : '';
      if (this.labelEl) this.labelEl.textContent = `${idx + 1}/${fr.length} · ${label || ''}`;
      this.onPhase && this.onPhase(idx);
    }
  }
  start() {
    if (this.running) return; this.running = true;
    const loop = (now) => {
      if (!this.running || !this.el.isConnected) { this.running = false; return; }
      this.draw((now - this.t0) * this.speed);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop() { this.running = false; cancelAnimationFrame(this.raf); }
}

export function staticThumb(ex) {
  const f = ex.anim.frames[ex.anim.thumb ?? 1] || ex.anim.frames[0];
  return `<svg viewBox="${fitBox(ex, 1).join(' ')}" xmlns="http://www.w3.org/2000/svg">${renderPose(f.p, ex)}</svg>`;
}

export function frameThumb(ex, i) {
  const f = ex.anim.frames[i] || ex.anim.frames[0];
  return `<svg viewBox="${fitBox(ex, 1).join(' ')}" xmlns="http://www.w3.org/2000/svg">${renderPose(f.p, ex)}</svg>`;
}
