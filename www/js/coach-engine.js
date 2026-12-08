// AI trener – logika za štetje ponovitev in preverjanje tehnike iz točk telesa (MediaPipe Pose, 33 točk)
// Čista logika brez DOM – testirljivo.

const I = { nose: 0, lSh: 11, rSh: 12, lEl: 13, rEl: 14, lWr: 15, rWr: 16, lHip: 23, rHip: 24, lKn: 25, rKn: 26, lAn: 27, rAn: 28, lHeel: 29, rHeel: 30, lToe: 31, rToe: 32 };
const SIDE = {
  l: { sh: I.lSh, el: I.lEl, wr: I.lWr, hip: I.lHip, kn: I.lKn, an: I.lAn, heel: I.lHeel, toe: I.lToe },
  r: { sh: I.rSh, el: I.rEl, wr: I.rWr, hip: I.rHip, kn: I.rKn, an: I.rAn, heel: I.rHeel, toe: I.rToe },
};
const deg = (r) => (r * 180) / Math.PI;

function angle3(a, b, c) {
  const v1 = [a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0)], v2 = [c.x - b.x, c.y - b.y, (c.z || 0) - (b.z || 0)];
  const d = v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2];
  const n = Math.hypot(...v1) * Math.hypot(...v2) || 1;
  return deg(Math.acos(Math.max(-1, Math.min(1, d / n))));
}

export class Kinematics {
  // lm: normalizirane točke slike (x,y 0..1, visibility), wl: svetovne točke v metrih (lahko null), aspect = širina/višina
  constructor(lm, wl, aspect = 1, sidePref = null) {
    this.lm = lm; this.wl = wl && wl.length ? wl : null; this.aspect = aspect;
    const vis = (s) => ['sh', 'el', 'wr', 'hip', 'kn', 'an'].reduce((t, k) => t + (lm[SIDE[s][k]].visibility ?? 1), 0);
    this.side = sidePref || (vis('l') >= vis('r') ? 'l' : 'r');
    this.S = SIDE[this.side];
  }
  p2(i) { const p = this.lm[i]; return { x: p.x * this.aspect, y: p.y, z: 0 }; }
  p3(i) { return this.wl ? this.wl[i] : { ...this.p2(i), z: this.lm[i].z * this.aspect }; }
  ang(a, b, c) { return angle3(this.p3(a), this.p3(b), this.p3(c)); }
  visOf(ids) { return ids.reduce((t, i) => t + (this.lm[i].visibility ?? 1), 0) / ids.length; }
  sideVis() { const S = this.S; return this.visOf([S.sh, S.hip, S.kn, S.an, S.el, S.wr]); }
  bothVis() { return this.visOf([I.lSh, I.rSh, I.lHip, I.rHip, I.lEl, I.rEl, I.lWr, I.rWr, I.lKn, I.rKn]); }

  kneeOf(s) { const S = SIDE[s]; return this.ang(S.hip, S.kn, S.an); }
  elbowOf(s) { const S = SIDE[s]; return this.ang(S.sh, S.el, S.wr); }
  hipOf(s) { const S = SIDE[s]; return this.ang(S.sh, S.hip, S.kn); }
  abdOf(s) { const S = SIDE[s]; return this.ang(S.hip, S.sh, S.el); }

  knee() { return this.kneeOf(this.side); }
  kneeMin() { return Math.min(this.kneeOf('l'), this.kneeOf('r')); }
  kneeMinVal() { return this.kneeMin(); }
  kneeRange() { return this.knee(); }
  elbow() { return this.elbowOf(this.side); }
  elbowAvg() { return (this.elbowOf('l') + this.elbowOf('r')) / 2; }
  hipAngle() { return this.hipOf(this.side); }
  hipMin() { return Math.min(this.hipOf('l'), this.hipOf('r')); }
  kneeMax() { return Math.max(this.kneeOf('l'), this.kneeOf('r')); }
  // + = zapestja nad rameni (vis), − = zapestja pod rameni (opora nad drogom); normalizirano z dolžino trupa
  wristOverShoulder() {
    const sh = (this.p2(I.lSh).y + this.p2(I.rSh).y) / 2, wr = (this.p2(I.lWr).y + this.p2(I.rWr).y) / 2;
    const hip = (this.p2(I.lHip).y + this.p2(I.rHip).y) / 2;
    return (sh - wr) / (Math.abs(hip - sh) || 0.1);
  }
  // + = gležnji nad rameni (stoja na rokah)
  inverted() {
    const sh = this.p2(this.S.sh), an = this.p2(this.S.an), hip = this.p2(this.S.hip);
    return (sh.y - an.y) / (Math.abs(sh.y - hip.y) + Math.abs(hip.y - an.y) || 0.1);
  }
  // naklon linije bok–gleženj od vodoravnice
  legTilt() {
    const h = this.p2(this.S.hip), a = this.p2(this.S.an);
    return deg(Math.atan2(Math.abs(h.y - a.y), Math.abs(h.x - a.x) + 1e-6));
  }
  hipDiff() { return Math.abs(this.hipOf('l') - this.hipOf('r')); }
  abduction() { return (this.abdOf('l') + this.abdOf('r')) / 2; }
  abductionMax() { return Math.max(this.abdOf('l'), this.abdOf('r')); }
  asym() { return Math.abs(this.elbowOf('l') - this.elbowOf('r')) * 0.5 + Math.abs(this.abdOf('l') - this.abdOf('r')) * 0.5; }

  // naklon trupa od navpičnice (2D, stopinje)
  torsoLean() {
    const sh = this.p2(this.S.sh), hip = this.p2(this.S.hip);
    return deg(Math.atan2(Math.abs(sh.x - hip.x), Math.max(1e-6, hip.y - sh.y)));
  }
  torsoLeanMin() { return this.torsoLean(); }
  // naklon telesa (ramena–gležnji) od vodoravnice
  bodyTilt() {
    const sh = this.p2(this.S.sh), an = this.p2(this.S.an);
    return deg(Math.atan2(Math.abs(sh.y - an.y), Math.abs(sh.x - an.x) + 1e-6));
  }
  // predznačena oddaljenost boka od linije ramena–gležnji (normalizirano). + = bok pod linijo (povešen)
  hipOffset() {
    const a = this.p2(this.S.sh), b = this.p2(this.S.an), h = this.p2(this.S.hip);
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    const t = ((h.x - a.x) * dx + (h.y - a.y) * dy) / (len * len);
    const py = a.y + dy * t;
    return (h.y - py) / len;
  }
  hipSag() { return Math.max(0, this.hipOffset()); }
  hipPike() { return Math.max(0, -this.hipOffset()); }
  feetApart() {
    const sw = Math.abs(this.p2(I.lSh).x - this.p2(I.rSh).x) || 1e-3;
    return Math.abs(this.p2(I.lAn).x - this.p2(I.rAn).x) / sw;
  }
  upperArmDrift() { const S = this.S; return this.ang(S.el, S.sh, S.hip); }
  heelLift() {
    const S = this.S, heel = this.p2(S.heel), toe = this.p2(S.toe), kn = this.p2(S.kn), an = this.p2(S.an);
    const shin = Math.hypot(kn.x - an.x, kn.y - an.y) || 1;
    return (toe.y - heel.y) / shin;
  }
  value(name) { return typeof this[name] === 'function' ? this[name]() : NaN; }
}

const ruleOk = (v, r) => (r.max == null || v <= r.max) && (r.min == null || v >= r.min);

export class RepCounter {
  constructor(ex, opts = {}) {
    this.ex = ex; this.cfg = ex.track; this.opts = opts;
    this.reps = 0; this.correct = 0; this.state = 'calib';
    this.smooth = null; this.fails = {}; this.violations = new Set();
    this.best = null; this.bestRules = null; this.cue = ''; this.lastRep = null;
    this.holdOkMs = 0; this.holdBadMs = 0; this.lastT = null; this.history = [];
    this.midSince = null;
  }
  front() { return this.ex.cam === 'front'; }

  update(lm, wl, aspect, t = performance.now()) {
    const c = this.cfg;
    const K = new Kinematics(lm, wl, aspect);
    const dt = this.lastT == null ? 0 : Math.min(250, t - this.lastT);
    this.lastT = t;
    const vis = this.front() ? K.bothVis() : K.sideVis();
    const out = { reps: this.reps, correct: this.correct, cue: '', ok: true, side: K.side, badJoints: [] };
    if (vis < 0.5) {
      out.cue = this.front() ? 'Stopi dlje – kamera mora videti celo telo (od spredaj)' : 'Obrni se bočno in stopi dlje – vidim naj celo telo';
      out.ok = false; out.lost = true; return this.finish(out);
    }
    if (c.require) {
      const v = K.value(c.require.check);
      if (!ruleOk(v, c.require)) { out.cue = c.require.msg; out.ok = false; out.paused = true; if (c.hold) this.holdBadMs += dt; return this.finish(out); }
    }
    // pravila
    const failing = [];
    for (const r of c.rules || []) {
      if (r.phase === 'top') continue;
      const v = K.value(r.check);
      if (!ruleOk(v, r)) { this.fails[r.check] = (this.fails[r.check] || 0) + 1; if (this.fails[r.check] >= 3) failing.push(r); }
      else this.fails[r.check] = 0;
    }
    if (c.hold) {
      if (failing.length) { this.holdBadMs += dt; out.cue = failing[0].msg; out.ok = false; out.badJoints = ['hip']; }
      else { this.holdOkMs += dt; out.cue = 'Odlično – drži!'; }
      out.holdOkMs = this.holdOkMs; out.holdBadMs = this.holdBadMs;
      return this.finish(out);
    }
    // ponovitve
    const raw = K.value(c.metric);
    this.smooth = this.smooth == null ? raw : this.smooth * 0.45 + raw * 0.55;
    const v = this.smooth; out.value = v;
    const d = c.dir;
    const atRest = d < 0 ? v > c.start : v < c.start;
    const inMove = d < 0 ? v < c.end : v > c.end;
    const span = c.target - c.start;
    out.progress = Math.max(0, Math.min(1, (v - c.start) / (span || 1)));

    if (this.state === 'calib') {
      out.cue = 'Postavi se v začetni položaj';
      if (atRest) { this.state = 'ready'; out.cue = 'Pripravljen – začni!'; }
      return this.finish(out);
    }
    if (this.state === 'ready') {
      if (inMove) { this.state = 'move'; this.best = v; this.violations = new Set(); this.bestRules = null; }
    }
    if (this.state === 'move') {
      for (const r of failing) this.violations.add(r.msg);
      const better = d < 0 ? v < this.best : v > this.best;
      if (better || this.bestRules == null) {
        this.best = v;
        this.bestRules = (c.rules || []).filter((r) => r.phase === 'top' && !ruleOk(K.value(r.check), r)).map((r) => r.msg);
      }
      if (failing.length) { out.cue = failing[0].msg; out.ok = false; out.badJoints = ['hip']; }
      if (atRest) {
        const deepEnough = d < 0 ? this.best <= c.target : this.best >= c.target;
        const msgs = [...this.violations, ...(this.bestRules || [])];
        if (!deepEnough) msgs.unshift(c.targetMsg);
        const ok = msgs.length === 0;
        this.reps++; if (ok) this.correct++;
        this.lastRep = { ok, msgs, best: Math.round(this.best), t };
        this.history.push(this.lastRep);
        out.rep = this.lastRep;
        this.state = 'ready'; this.midSince = null;
      } else if (!inMove) {
        // vmes med začetkom in koncem – morda se ne vrne do konca
        if (this.midSince == null) this.midSince = t;
        if (t - this.midSince > 2500 && c.returnMsg) out.cue = c.returnMsg;
      } else this.midSince = null;
    }
    out.reps = this.reps; out.correct = this.correct;
    return this.finish(out);
  }
  finish(out) {
    if (!out.cue && this.lastRep && performance.now() - this.lastRep.t < 1800) {
      out.cue = this.lastRep.ok ? 'Pravilno! 💪' : this.lastRep.msgs[0];
      out.ok = this.lastRep.ok;
    }
    out.reps = this.reps; out.correct = this.correct; out.state = this.state;
    return out;
  }
  summary() {
    if (this.cfg.hold) {
      const tot = this.holdOkMs + this.holdBadMs;
      return { hold: true, okSec: Math.round(this.holdOkMs / 1000), badSec: Math.round(this.holdBadMs / 1000), score: tot ? Math.round((this.holdOkMs / tot) * 100) : 0 };
    }
    const tips = {};
    for (const h of this.history) for (const m of h.msgs) tips[m] = (tips[m] || 0) + 1;
    return { reps: this.reps, correct: this.correct, score: this.reps ? Math.round((this.correct / this.reps) * 100) : 0, tips: Object.entries(tips).sort((a, b) => b[1] - a[1]).map(([m, n]) => ({ m, n })) };
  }
}

export const POSE_CONNECTIONS = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 29], [29, 31], [27, 31], [28, 30], [30, 32], [28, 32]];
