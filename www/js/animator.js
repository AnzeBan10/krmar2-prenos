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

export function renderPose(p, ex) {
  const j = solve(p);
  let s = ex.noGround ? '' : `<line x1="-200" y1="${GROUND}" x2="400" y2="${GROUND}" stroke="${C.ground}" stroke-width="2"/>`;
  s += sceneSvg(ex.scene);
  const W = { limb: 7, torso: 9 };
  const props = p.props || ex.props || [];
  if (p.view === 'front') {
    s += line(j.hipL, j.knL, W.limb, C.body) + line(j.knL, j.anL, W.limb, C.body) + line(j.anL, j.toeL, 5, C.body);
    s += line(j.hipR, j.knR, W.limb, C.body) + line(j.knR, j.anR, W.limb, C.body) + line(j.anR, j.toeR, 5, C.body);
    s += `<path d="M${j.shL[0]} ${j.shL[1]} L${j.shR[0]} ${j.shR[1]} L${j.hipR[0]} ${j.hipR[1]} L${j.hipL[0]} ${j.hipL[1]} Z" fill="${C.body}" stroke="${C.body}" stroke-width="6" stroke-linejoin="round"/>`;
    s += line(j.neck, [j.neck[0], j.neck[1] - 6], 6, C.body);
    s += circ(j.head, L.head, C.head);
    s += line(j.shL, j.elL, W.limb, C.body) + line(j.elL, j.wrL, 6, C.body);
    s += line(j.shR, j.elR, W.limb, C.body) + line(j.elR, j.wrR, 6, C.body);
    if (props.includes('db')) s += dumbbell(j.wrL, true) + dumbbell(j.wrR, true);
    if (props.includes('kb')) s += kettlebell(j.wrL) + kettlebell(j.wrR);
    for (const k of ['elL', 'elR', 'knL', 'knR']) s += circ(j[k], 2.6, C.joint);
    return s;
  }
  // zadnje okončine (temnejše)
  s += line(j.hip, j.knF, W.limb, C.far) + line(j.knF, j.anF, W.limb, C.far) + line(j.anF, j.toeF, 5, C.far);
  s += line(j.sh, j.elF, W.limb, C.far) + line(j.elF, j.wrF, 6, C.far);
  if (props.includes('db')) s += dumbbell(j.wrF);
  if (props.includes('kb2')) s += kettlebell(j.wrF);
  // trup in glava
  s += line(j.hip, j.sh, W.torso, C.body);
  s += line(j.sh, j.neck, 6, C.body);
  s += circ(j.head, L.head, C.head);
  // nos/obraz smer
  const fa = (p.headA ?? p.torso ?? 180) - 90;
  s += circ(add(j.head, dir(fa, 6)), 1.8, '#0f1218');
  // sprednje okončine
  s += line(j.hip, j.knN, W.limb, C.body) + line(j.knN, j.anN, W.limb, C.body) + line(j.anN, j.toeN, 5, C.body);
  s += line(j.sh, j.elN, W.limb, C.body) + line(j.elN, j.wrN, 6, C.body);
  if (props.includes('db')) s += dumbbell(j.wrN);
  if (props.includes('bb')) s += barbell(j.wrN, p.plate || 19);
  if (props.includes('kb')) s += kettlebell(j.wrN);
  for (const k of ['elN', 'knN', 'hip', 'sh']) s += circ(j[k], 2.6, C.joint);
  return s;
}

// Predvajalnik animacije za element
export class Animator {
  constructor(el, ex, opts = {}) {
    this.el = el; this.ex = ex; this.speed = opts.speed || 1; this.running = false;
    this.labelEl = opts.labelEl || null;
    el.innerHTML = `<svg viewBox="0 0 200 200" class="anim-svg" xmlns="http://www.w3.org/2000/svg"><g class="fig" ${scaleAttr(ex)}></g></svg>`;
    this.g = el.querySelector('.fig');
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
      if (t < hold) return { pose: f.p, label: f.label };
      t -= hold;
      if (t < d) {
        const nx = fr[(i + 1) % fr.length];
        const k = ease(t / d);
        return { pose: interp(f.p, nx.p, k), label: k < 0.5 ? f.label : nx.label };
      }
      t -= d;
    }
    return { pose: fr[0].p, label: fr[0].label };
  }
  draw(ms) {
    const { pose, label } = this.frameAt(ms);
    this.g.innerHTML = renderPose(pose, this.ex);
    if (this.labelEl && label !== this._lbl) { this.labelEl.textContent = label || ''; this._lbl = label; }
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

function scaleAttr(ex) {
  const k = ex.anim.scale;
  return k ? `transform="translate(100 100) scale(${k}) translate(-100 -100)"` : '';
}

export function staticThumb(ex) {
  const f = ex.anim.frames[ex.anim.thumb ?? 1] || ex.anim.frames[0];
  return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg"><g ${scaleAttr(ex)}>${renderPose(f.p, ex)}</g></svg>`;
}
