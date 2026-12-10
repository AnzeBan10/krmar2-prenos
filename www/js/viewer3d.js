// 3D animacija vaj: bel 3D model človeka z okostjem (Xbot), premikan po podatkih o gibanju vsake vaje.
// Mišice, ki jih vaja trenira, so obarvane (glavne koralno rdeče, pomožne svetlejše).
import * as THREE from 'three';
import { solve, poseAt, GROUND } from './animator.js';
import { EX_REGIONS } from './muscles.js';

const COL = { P: new THREE.Color('#22c55e'), S: new THREE.Color('#8fe3aa') };
const SUPINE = new Set(['db_bench', 'bb_bench', 'db_pullover']);

let shared = null; // { renderer, canvas }
let modelP = null;

// Avatar FitPro: gladek mišičast 3D model (zgrajen s tools/avatar/build_avatar.py po referenci uporabnika).
// Datoteka avatar.bin: 'FPAV', dolžina glave, JSON (kosti, regije), nato pozicije, normale, trikotniki,
// indeksi kosti (4×u8), uteži (4×u8) in mišična regija (u8) za vsako oglišče.
async function loadAvatar() {
  const base = new URL('../models3d/', import.meta.url).href;
  const buf = await (await fetch(base + 'human.bin')).arrayBuffer();
  const dv = new DataView(buf);
  if (String.fromCharCode(...new Uint8Array(buf, 0, 4)) !== 'FPAV') throw new Error('human.bin ni veljaven');
  const hl = dv.getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, hl)));
  let o = 8 + hl;
  const take = (T, n) => { const bytes = n * T.BYTES_PER_ELEMENT; const a = new T(buf.slice(o, o + bytes)); o += bytes + ((4 - (bytes % 4)) % 4); return a; };
  // okostje
  const root = new THREE.Group(); root.name = 'avatar';
  const bones = {}, list = [];
  for (const b of head.bones) {
    const bone = new THREE.Bone(); bone.name = b.name; bones[b.name] = bone; list.push(bone);
    const w = new THREE.Vector3(...b.pos);
    if (b.parent) { const pp = head.bones.find((x) => x.name === b.parent).pos; bone.position.copy(w.sub(new THREE.Vector3(...pp))); bones[b.parent].add(bone); } else { bone.position.copy(w); root.add(bone); }
  }
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(list);
  const texL = new THREE.TextureLoader();
  const tex = (f) => { const t = texL.load(base + f); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  let body = null;
  for (const p of head.parts) {
    const nv = p.nv, nf = p.nf;
    const pos = take(Float32Array, nv * 3), nrm = take(Float32Array, nv * 3);
    const uv = p.uv ? take(Float32Array, nv * 2) : null;
    const idx = take(Uint32Array, nf * 3);
    const si = take(Uint8Array, nv * 4), sw8 = take(Uint8Array, nv * 4);
    const region = p.region ? take(Uint8Array, nv) : null;
    const ao8 = p.ao ? take(Uint8Array, nv) : null;
    const md = p.morph ? take(Float32Array, nv * 3) : null, mn = p.morph ? take(Float32Array, nv * 3) : null;
    const sw = new Float32Array(nv * 4);
    for (let i = 0; i < nv; i++) { let t = 0; for (let k = 0; k < 4; k++) t += sw8[i * 4 + k]; for (let k = 0; k < 4; k++) sw[i * 4 + k] = t ? sw8[i * 4 + k] / t : k === 0 ? 1 : 0; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Uint16Array.from(si), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    if (md) { g.morphAttributes.position = [new THREE.BufferAttribute(md, 3)]; g.morphAttributes.normal = [new THREE.BufferAttribute(mn, 3)]; g.morphTargetsRelative = true; }
    const m = p.mat || {};
    const mat = new THREE.MeshStandardMaterial({ roughness: m.rough ?? 0.6, metalness: 0, color: m.color || '#ffffff' });
    if (m.map) mat.map = tex(m.map);
    if (m.alphaTest) { mat.alphaTest = m.alphaTest; mat.transparent = false; }
    if (m.double) mat.side = THREE.DoubleSide;
    if (m.body) { mat.vertexColors = true; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nv * 3), 3)); }
    const mesh = new THREE.SkinnedMesh(g, mat);
    mesh.name = p.name; mesh.castShadow = !m.alphaTest; mesh.frustumCulled = false;
    root.add(mesh); mesh.bind(skeleton);
    if (md) mesh.morphTargetInfluences = [0.25];
    if (m.body) {
      const ao = new Float32Array(nv); for (let i = 0; i < nv; i++) ao[i] = ao8 ? ao8[i] / 255 : 1;
      body = { mesh, region, ao };
    }
  }
  const V3 = (a) => new THREE.Vector3(...a);
  const grip = head.grip ? Object.fromEntries(Object.entries(head.grip).map(([k, g]) => [k, { p: V3(g.p), axis: V3(g.axis), n: V3(g.n) }])) : null;
  const rig = { root, bones, mesh: body.mesh, region: body.region, ao: body.ao, regions: head.regions, grip };
  paint(rig, {});
  return rig;
}
function loadModel() {
  if (!modelP) modelP = loadAvatar().catch((e) => { modelP = null; throw e; });
  return modelP;
}
// obarvaj mišice na koži: glavne izrazito zeleno, pomožne rahlo zeleno
const TINT = { P: [0.08, 0.78, 0.24], S: [0.5, 0.92, 0.58] };
function paint(rig, roles) {
  const c = rig.mesh.geometry.attributes.color, R = rig.regions;
  for (let i = 0; i < rig.region.length; i++) {
    const role = roles[R[rig.region[i]]], a = rig.ao[i];
    const t = role ? TINT[role] : [1, 1, 1];
    c.array[i * 3] = t[0] * a; c.array[i * 3 + 1] = t[1] * a; c.array[i * 3 + 2] = t[2] * a;
  }
  c.needsUpdate = true;
}

function getRenderer() {
  if (shared) return shared;
  const canvas = document.createElement('canvas');
  canvas.className = 'view3d';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.__pdb });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  shared = { renderer, canvas };
  return shared;
}

const nm = (s) => s.replace(/[^A-Za-z]/g, '').replace(/^mixamorig/, '');

function propMeshes() {
  const iron = new THREE.MeshStandardMaterial({ color: '#2b2e33', roughness: 0.45, metalness: 0.6 });
  const steel = new THREE.MeshStandardMaterial({ color: '#9aa0a8', roughness: 0.3, metalness: 0.9 });
  const pad = new THREE.MeshStandardMaterial({ color: '#25282d', roughness: 0.8 });
  return { iron, steel, pad };
}

export function mount3D(container, ex, opts = {}) {
  let stopped = false, raf = 0;
  const { renderer, canvas } = getRenderer();
  container.innerHTML = '';
  container.appendChild(canvas);
  const status = document.createElement('div'); status.className = 'v3d-status'; status.textContent = 'Nalagam 3D…';
  container.appendChild(status);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 50);
  scene.add(new THREE.HemisphereLight('#ffffff', '#5a6170', 1.6));
  const key = new THREE.DirectionalLight('#ffffff', 2.4); key.position.set(-2.5, 4, 3); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.camera.near = 0.5; key.shadow.camera.far = 15; key.shadow.camera.left = -2.5; key.shadow.camera.right = 2.5; key.shadow.camera.top = 2.5; key.shadow.camera.bottom = -2.5; key.shadow.bias = -0.0004;
  scene.add(key);
  const rim = new THREE.DirectionalLight('#cfe0ff', 1.2); rim.position.set(3, 2.5, -3); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.32 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const grid = new THREE.Mesh(new THREE.CircleGeometry(1.6, 48), new THREE.MeshBasicMaterial({ color: '#2a2f38', transparent: true, opacity: 0.55 }));
  grid.rotation.x = -Math.PI / 2; grid.position.y = 0.001; scene.add(grid);

  const front = ex.anim.frames[0].p.view === 'front';
  let az = front ? 0.35 : -0.45, el = 0.12, dragging = false, lastX = 0;
  canvas.onpointerdown = (e) => { dragging = true; lastX = e.clientX; canvas.setPointerCapture?.(e.pointerId); };
  canvas.onpointermove = (e) => { if (!dragging) return; az += (e.clientX - lastX) * 0.01; lastX = e.clientX; };
  canvas.onpointerup = canvas.onpointercancel = () => { dragging = false; };

  const resize = () => {
    const w = container.clientWidth || 300, h = container.clientHeight || 260;
    renderer.setSize(w, h, false); canvas.style.width = '100%'; canvas.style.height = '100%';
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize); ro.observe(container);

  loadModel().then((rig) => {
    if (stopped) return;
    status.remove();
    const { root, bones } = rig;
    scene.add(root);
    const roles = {};
    const m = EX_REGIONS[ex.id];
    if (m) { for (const r of m.s) roles[r] = 'S'; for (const r of m.p) roles[r] = 'P'; }
    paint(rig, roles);
    // mirovna poza
    for (const b of Object.values(bones)) { if (!b.userData.q0) { b.userData.q0 = b.quaternion.clone(); b.userData.p0 = b.position.clone(); } }
    root.updateMatrixWorld(true);
    if (!bones.Hips.userData.qw0) { bones.Hips.userData.qw0 = new THREE.Quaternion(); bones.Hips.getWorldQuaternion(bones.Hips.userData.qw0); }
    const hipsQW0 = bones.Hips.userData.qw0;
    const wp = (b) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld);
    const legLen = wp(bones.RightUpLeg).distanceTo(wp(bones.RightLeg)) + wp(bones.RightLeg).distanceTo(wp(bones.RightFoot));
    const S = legLen / 74; // enote animacije → metri
    const hipsRestY = wp(bones.Hips).y;

    // pretvorba 2D → 3D
    const P3 = (pt, view) => (view === 'front' ? new THREE.Vector3((pt[0] - 100) * S, (GROUND - pt[1]) * S, 0) : new THREE.Vector3(0, (GROUND - pt[1]) * S, (pt[0] - 100) * S));
    const D3 = (a, b, view) => P3(b, view).sub(P3(a, view)).normalize();

    // rekviziti
    const M = propMeshes();
    const props = new THREE.Group(); scene.add(props);
    const dumb = () => { const g = new THREE.Group(); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.16, 12), M.steel); h.rotation.z = Math.PI / 2; g.add(h); for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 20), M.iron); p.rotation.z = Math.PI / 2; p.position.x = s * 0.085; p.castShadow = true; g.add(p); } return g; };
    const dbs = [dumb(), dumb()]; dbs.forEach((d) => props.add(d));
    const bar = new THREE.Group();
    { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.9, 12), M.steel); b.rotation.z = Math.PI / 2; bar.add(b); for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.06, 32), M.iron); p.rotation.z = Math.PI / 2; p.position.x = s * 0.72; p.castShadow = true; p.name = 'plate'; bar.add(p); } }
    props.add(bar);
    const kb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 24, 16), M.iron); kb.castShadow = true; props.add(kb);
    const sceneGroup = new THREE.Group(); scene.add(sceneGroup);
    for (const it of ex.scene || []) {
      if (it.type === 'bench') {
        const top = (GROUND - it.y) * S, z0 = (it.x - 100) * S, len = it.w * S;
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, len), M.pad); pad.position.set(0, top - 0.035, z0 + len / 2); pad.castShadow = true; pad.receiveShadow = true; sceneGroup.add(pad);
        for (const zz of [z0 + 0.08, z0 + len - 0.08]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, top - 0.07, 0.06), M.iron); leg.position.set(0, (top - 0.07) / 2, zz); sceneGroup.add(leg); }
      }
      if (it.type === 'bar') {
        const y = (GROUND - it.y) * S;
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.4, 12), M.steel); b.rotation.z = Math.PI / 2; b.position.set(0, y, 0); b.userData.bar = true; sceneGroup.add(b);
        for (const s of [-1, 1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, y, 0.05), M.iron); post.position.set(s * 0.7, y / 2, -0.06); post.castShadow = true; post.userData.post = true; post.userData.h = y; sceneGroup.add(post); }
      }
      if (it.type === 'wall') { const w = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.4, 0.05), new THREE.MeshStandardMaterial({ color: '#3a404a', roughness: 0.9, transparent: true, opacity: 0.55 })); w.position.set(0.5, 1.2, (it.x - 100) * S - 0.03); w.receiveShadow = true; sceneGroup.add(w); }
    }

    const qTmp = new THREE.Quaternion(), mTmp = new THREE.Matrix4();
    // usmeri kost proti cilju z dodatno referenčno osjo (os pregiba), da se kost ne zvija in ne skače med smermi
    const REF = { w: new THREE.Vector3(1, 0, 0), r: new THREE.Vector3(1, 0, 0) };
    const _m0 = new THREE.Matrix4(), _m1 = new THREE.Matrix4(), _pq = new THREE.Quaternion();
    const aim = (bone, childName, dirWorld, refW = REF.w, refR = REF.r) => {
      const child = bones[childName]; if (!bone || !child) return;
      bone.parent.updateMatrixWorld(true);
      bone.parent.getWorldQuaternion(_pq); const pqi = _pq.clone().invert();
      const d1 = dirWorld.clone().normalize().applyQuaternion(pqi);
      const r1 = refW.clone().applyQuaternion(pqi); r1.sub(d1.clone().multiplyScalar(r1.dot(d1)));
      const d0 = child.position.clone().normalize();
      const r0 = refR.clone(); r0.sub(d0.clone().multiplyScalar(r0.dot(d0)));
      if (r1.lengthSq() < 1e-6 || r0.lengthSq() < 1e-6) { bone.quaternion.setFromUnitVectors(d0, d1); bone.updateMatrixWorld(true); return; }
      r1.normalize(); r0.normalize();
      _m1.makeBasis(d1, r1, new THREE.Vector3().crossVectors(d1, r1));
      _m0.makeBasis(d0, r0, new THREE.Vector3().crossVectors(d0, r0)).transpose();
      bone.quaternion.setFromRotationMatrix(_m1.multiply(_m0));
      bone.updateMatrixWorld(true);
    };

    // inverzna kinematika z dvema kostema: konec okončine na cilj, komolec/koleno proti »poli«
    const bl = (a, b) => wp(bones[a]).distanceTo(wp(bones[b]));
    const LEN = {};
    for (const sd of ['Right', 'Left']) { LEN[sd + 'Arm'] = [bl(sd + 'Arm', sd + 'ForeArm'), bl(sd + 'ForeArm', sd + 'Hand')]; LEN[sd + 'UpLeg'] = [bl(sd + 'UpLeg', sd + 'Leg'), bl(sd + 'Leg', sd + 'Foot')]; }
    const ik2 = (upper, lower, end, target, pole) => {
      const A = bones[upper]; A.parent.updateMatrixWorld(true); A.updateMatrixWorld(true);
      const a = wp(A), [l1, l2] = LEN[upper];
      const td = target.clone().sub(a); let d = td.length();
      const dir = td.normalize();
      d = Math.max(Math.abs(l1 - l2) + 1e-3, Math.min(l1 + l2 - 1e-3, d));
      let pd = pole.clone().sub(a); pd.sub(dir.clone().multiplyScalar(pd.dot(dir)));
      if (pd.lengthSq() < 1e-8) pd = new THREE.Vector3(0, 0, 1).sub(dir.clone().multiplyScalar(dir.z));
      pd.normalize();
      const cosA = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))), sinA = Math.sqrt(1 - cosA * cosA);
      const elbow = a.clone().add(dir.clone().multiplyScalar(l1 * cosA)).add(pd.multiplyScalar(l1 * sinA));
      aim(A, lower, elbow.clone().sub(a).normalize());
      const B = bones[lower]; B.updateMatrixWorld(true);
      const endPos = a.clone().add(dir.clone().multiplyScalar(d));
      aim(B, end, endPos.sub(wp(B)).normalize());
    };

    const hangs = (ex.scene || []).some((it) => it.type === 'bar');
    let lastGrip = null, lastJ = null, lastView = 'side';
    const cands0 = () => { const j = lastJ; if (!j) return []; return lastView === 'front' ? [[j.wrL, 'RightHand'], [j.wrR, 'LeftHand']] : [[j.wrN, 'RightHand'], [j.wrF, 'LeftHand']]; };
    function applyPose(p) {
      const j = solve(p), view = p.view === 'front' ? 'front' : 'side';
      lastJ = j; lastView = view;
      for (const b of Object.values(bones)) { b.quaternion.copy(b.userData.q0); b.position.copy(b.userData.p0); }
      // položaj bokov
      const hipW = view === 'front' ? P3([(j.hipL[0] + j.hipR[0]) / 2, (j.hipL[1] + j.hipR[1]) / 2], view) : P3(j.hip, view);
      // trup: os gor (bok→rama) in smer naprej
      let up, fwd;
      if (view === 'front') {
        const sc = [(j.shL[0] + j.shR[0]) / 2, (j.shL[1] + j.shR[1]) / 2], hc = [(j.hipL[0] + j.hipR[0]) / 2, (j.hipL[1] + j.hipR[1]) / 2];
        up = D3(hc, sc, view); fwd = new THREE.Vector3(0, 0, 1);
      } else {
        up = D3(j.hip, j.sh, view);
        const ta = p.torso ?? 180;
        const f2 = [Math.sin(((ta - 90) * Math.PI) / 180), Math.cos(((ta - 90) * Math.PI) / 180)];
        fwd = new THREE.Vector3(0, -f2[1], f2[0]).normalize();
        if (SUPINE.has(ex.id)) fwd.negate();
      }
      fwd.sub(up.clone().multiplyScalar(fwd.dot(up))).normalize();
      const left = new THREE.Vector3().crossVectors(up, fwd).normalize();
      // od strani: vse okončine se pregibajo okoli bočne osi; od spredaj: okoli osi naprej
      if (view === 'front') { REF.w.copy(fwd); REF.r.set(0, 0, 1); } else { REF.w.copy(left); REF.r.set(1, 0, 0); }
      mTmp.makeBasis(left, up, fwd); qTmp.setFromRotationMatrix(mTmp);
      const hips = bones.Hips;
      hips.parent.updateMatrixWorld(true);
      const pq = new THREE.Quaternion(); hips.parent.getWorldQuaternion(pq);
      hips.quaternion.copy(pq.clone().invert().multiply(qTmp.clone().multiply(hipsQW0)));
      hips.position.copy(hips.parent.worldToLocal(hipW.clone().add(new THREE.Vector3(0, 0.04, 0))));
      hips.updateMatrixWorld(true);
      // glava
      if (view === 'side') aim(bones.Neck, 'Head', D3(j.sh, j.head, view));
      // okončine
      const L = view === 'front'
        ? { R: { sh: j.shL, el: j.elL, wr: j.wrL, hip: j.hipL, kn: j.knL, an: j.anL, toe: j.toeL }, L: { sh: j.shR, el: j.elR, wr: j.wrR, hip: j.hipR, kn: j.knR, an: j.anR, toe: j.toeR } }
        : { R: { sh: j.sh, el: j.elN, wr: j.wrN, hip: j.hip, kn: j.knN, an: j.anN, toe: j.toeN }, L: { sh: j.sh, el: j.elF, wr: j.wrF, hip: j.hip, kn: j.knF, an: j.anF, toe: j.toeF } };
      // palico in girjo držiš z obema rokama: daljna roka sledi bližnji
      const twoHand = (p.props || ex.props || []).some((x) => x === 'bb' || x === 'kb');
      if (view === 'side' && twoHand) { L.L.el = j.elN; L.L.wr = j.wrN; }
      for (const s of ['R', 'L']) {
        const q = L[s], side = s === 'R' ? 'Right' : 'Left';
        const hx = wp(bones[side + 'UpLeg']).x, sx = wp(bones[side + 'Arm']).x;
        const fix = (v, x) => (view === 'side' ? v.setX(x) : v);
        ik2(side + 'UpLeg', side + 'Leg', side + 'Foot', fix(P3(q.an, view), hx), fix(P3(q.kn, view), hx).add(fwd.clone().multiplyScalar(0.02)));
        aim(bones[side + 'Foot'], side + 'ToeBase', D3(q.an, q.toe, view), left, new THREE.Vector3(1, 0, 0));
        // roka glede na dejansko 3D ramo (trup 3D lika je drugačne dolžine kot na risbi)
        const sh3 = wp(bones[side + 'Arm']), rel = (pt) => P3(pt, view).sub(P3(q.sh, view));
        const wrT = sh3.clone().add(rel(q.wr)), elT = sh3.clone().add(rel(q.el));
        if (view === 'side') { wrT.x = sx; elT.x = sx; }
        ik2(side + 'Arm', side + 'ForeArm', side + 'Hand', wrT, elT);
      }
      root.updateMatrixWorld(true);
      // stik s tlemi: točke, ki so v animaciji na tleh, postavi na tla
      if (!ex.noGround && !(ex.scene || []).some((it) => it.type === 'bar')) {
        const cands = view === 'front' ? [[j.anL, 'LeftToeBase'], [j.anR, 'RightToeBase'], [j.wrL, 'RightHand'], [j.wrR, 'LeftHand']] : [[j.toeN, 'RightToeBase'], [j.toeF, 'LeftToeBase'], [j.anN, 'RightFoot'], [j.anF, 'LeftFoot'], [j.wrN, 'RightHand'], [j.wrF, 'LeftHand']];
        let minY = Infinity;
        for (const [pt, bn] of cands) if (pt[1] >= GROUND - 7 && bones[bn]) minY = Math.min(minY, wp(bones[bn]).y);
        if (minY < Infinity) { const dy = 0.035 - minY; hips.position.copy(hips.parent.worldToLocal(wp(hips).add(new THREE.Vector3(0, dy, 0)))); root.updateMatrixWorld(true); }
        // sklece/deska (od strani): če so na tleh hkrati noge in dlani, telo zasuči okoli prstov, da dlani pridejo do tal
        if (view === 'side') {
          const elbowDown = (bn) => (bn === 'RightHand' ? j.elN : j.elF)[1] >= GROUND - 14; // deska na podlakteh
          const handsOn = cands.filter(([pt, bn]) => bn.endsWith('Hand') && pt[1] >= GROUND - 7 && !elbowDown(bn)).map(([, bn]) => bn);
          const feetOn = cands.filter(([pt, bn]) => !bn.endsWith('Hand') && pt[1] >= GROUND - 7).map(([, bn]) => bn);
          if (handsOn.length && feetOn.length && Math.abs(up.y) < 0.55) { // samo pri (skoraj) vodoravnem trupu: sklece, deska
            const hand = handsOn.map((bn) => wp(bones[bn])).reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(1 / handsOn.length);
            // vrtišče: stopalo, ki je najdlje od dlani (zadnja noga ostane na tleh)
            const piv = feetOn.map((bn) => wp(bones[bn])).sort((a, b) => Math.abs(b.z - hand.z) - Math.abs(a.z - hand.z))[0];
            const vy = hand.y - piv.y, vz = hand.z - piv.z, L = Math.hypot(vy, vz), ty = 0.045 - piv.y;
            if (L > 0.3 && hand.y > 0.07 && Math.abs(ty) < L) {
              const a0 = Math.atan2(vy, vz), a1 = Math.atan2(ty, Math.sign(vz) * Math.sqrt(L * L - ty * ty));
              const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), a0 - a1);
              const hw = wp(hips).sub(piv).applyQuaternion(q).add(piv);
              const hq = new THREE.Quaternion(); hips.getWorldQuaternion(hq); hq.premultiply(q);
              const pq = new THREE.Quaternion(); hips.parent.getWorldQuaternion(pq);
              hips.quaternion.copy(pq.invert().multiply(hq));
              hips.position.copy(hips.parent.worldToLocal(hw));
              root.updateMatrixWorld(true);
            }
          }
        }
        // strm trup (npr. sklece v piki): spusti boke, da dlani dosežejo tla, stopala ostanejo na mestu (koleni se malo pokrčita)
        if (view === 'side' && Math.abs(up.y) >= 0.55) {
          const handsOn = cands.filter(([pt, bn]) => bn.endsWith('Hand') && pt[1] >= GROUND - 7 && (bn === 'RightHand' ? j.elN : j.elF)[1] < GROUND - 14).map(([, bn]) => bn);
          const feetOn = cands.filter(([pt, bn]) => bn.endsWith('Foot') && pt[1] >= GROUND - 7).map(([, bn]) => bn);
          if (handsOn.length && feetOn.length) {
            const hy = Math.min(...handsOn.map((bn) => wp(bones[bn]).y));
            if (hy > 0.06) {
              const keep = ['Right', 'Left'].map((sd) => ({ sd, foot: wp(bones[sd + 'Foot']), knee: wp(bones[sd + 'Leg']), toe: wp(bones[sd + 'ToeBase']) }));
              hips.position.copy(hips.parent.worldToLocal(wp(hips).add(new THREE.Vector3(0, -(hy - 0.045), 0)))); root.updateMatrixWorld(true);
              for (const k of keep) {
                ik2(k.sd + 'UpLeg', k.sd + 'Leg', k.sd + 'Foot', k.foot, k.knee.clone().add(fwd.clone().multiplyScalar(0.1)));
                aim(bones[k.sd + 'Foot'], k.sd + 'ToeBase', k.toe.clone().sub(k.foot), left, new THREE.Vector3(1, 0, 0));
              }
              root.updateMatrixWorld(true);
            }
          }
        }
        // dlani, ki so v animaciji na tleh, naj se res dotikajo tal (roke 3D lika so drugačne dolžine kot pri 2D)
        for (const [pt, bn] of cands) {
          if (!bn.endsWith('Hand') || pt[1] < GROUND - 7) continue;
          if (view === 'side' && (bn === 'RightHand' ? j.elN : j.elF)[1] >= GROUND - 14) continue;
          const sd = bn.replace('Hand', ''), h = wp(bones[bn]);
          if (h.y > 0.05) { ik2(sd + 'Arm', sd + 'ForeArm', sd + 'Hand', new THREE.Vector3(h.x, 0.04, h.z), wp(bones[sd + 'ForeArm']).add(new THREE.Vector3(0, 0.05, 0))); }
          // dlan položi ravno na tla, prsti naprej (v smeri glave)
          const fw = view === 'front' ? new THREE.Vector3(0, -0.15, 1) : new THREE.Vector3(0, -0.15, Math.sign(wp(bones.Head).z - wp(hips).z) || 1);
          aim(bones[sd + 'Hand'], sd + 'HandEnd', fw.normalize(), left, new THREE.Vector3(1, 0, 0));
        }
        root.updateMatrixWorld(true);
      }
      // rekviziti v zaprti pesti
      const pr = p.props || ex.props || [];
      const hq = new THREE.Quaternion();
      const grip = (sd) => {
        const hb = bones[sd + 'Hand'];
        if (!rig.grip) { const h = wp(hb), f = wp(hb.children.find((c) => c.isBone) || hb); return { p: h.add(f.sub(h).multiplyScalar(0.55)), a: new THREE.Vector3(1, 0, 0) }; }
        hb.getWorldQuaternion(hq);
        return { p: hb.localToWorld(rig.grip[sd].p.clone()), a: rig.grip[sd].axis.clone().applyQuaternion(hq).normalize() };
      };
      const gR = grip('Right'), gL = grip('Left');
      const holds = pr.includes('db') || pr.includes('bb') || pr.includes('kb') || hangs;
      const onFloor = cands0().some(([pt, bn]) => bn.endsWith('Hand') && pt[1] >= GROUND - 7);
      if (rig.mesh.morphTargetInfluences) rig.mesh.morphTargetInfluences[0] = holds ? 1 : onFloor ? 0 : 0.3;
      const X = new THREE.Vector3(1, 0, 0);
      dbs[0].visible = dbs[1].visible = pr.includes('db');
      if (pr.includes('db')) { dbs[0].position.copy(gR.p); dbs[0].quaternion.setFromUnitVectors(X, gR.a); dbs[1].position.copy(gL.p); dbs[1].quaternion.setFromUnitVectors(X, gL.a); }
      bar.visible = pr.includes('bb');
      if (bar.visible) {
        bar.position.copy(gR.p).add(gL.p).multiplyScalar(0.5);
        bar.quaternion.setFromUnitVectors(X, left.clone().normalize()); // palica je vedno vodoravno čez telo
        const r = (p.plate || 19) * S; bar.children.forEach((o) => { if (o.name === 'plate') o.scale.set(r, 1, r); });
      }
      kb.visible = pr.includes('kb');
      if (kb.visible) kb.position.copy(gR.p).add(gL.p).multiplyScalar(0.5).add(new THREE.Vector3(0, -0.11, 0));
      lastGrip = [gR.p, gL.p];
    }

    // okvir kamere: sredina in velikost giba
    const box = new THREE.Box3();
    let handTop = -Infinity;
    let barZ = 0;
    for (const f of ex.anim.frames) {
      applyPose(f.p);
      const gy = Math.max(lastGrip[0].y, lastGrip[1].y);
      if (gy > handTop) { handTop = gy; barZ = (lastGrip[0].z + lastGrip[1].z) / 2; }
      root.traverse((o) => { if (o.isBone) box.expandByPoint(wp(o)); });
    }
    // drog postavi tja, kjer so dlani
    for (const o of sceneGroup.children) if (o.userData.bar) { o.position.y = handTop; o.position.z = barZ; }
    for (const o of sceneGroup.children) if (o.userData.post) { o.scale.y = handTop / o.userData.h; o.position.y = handTop / 2; o.position.z = barZ - 0.06; }
    for (const o of sceneGroup.children) { const bb = new THREE.Box3().setFromObject(o); box.expandByPoint(new THREE.Vector3(box.min.x, bb.max.y, (bb.min.z + bb.max.z) / 2)); }
    const center = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    const radius = Math.max(size.x, size.y, size.z) * 0.56 + 0.16;
    floor.position.y = 0; grid.position.set(center.x, 0.001, center.z);
    key.target.position.copy(center); scene.add(key.target);

    // mehke kontaktne sence pod dlanmi in stopali (lik ne »lebdi«)
    const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,0.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t; })();
    const blobs = ['RightHand', 'LeftHand', 'RightFoot', 'LeftFoot', 'RightToeBase', 'LeftToeBase', 'Hips'].map((n) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.renderOrder = 1; scene.add(m); return [n, m];
    });
    const updBlobs = () => { for (const [n, m] of blobs) { const p = wp(bones[n]); const h = Math.max(0, p.y); const k = n === 'Hips' ? 0.5 : 0.14; m.position.set(p.x, 0.003, p.z); m.scale.setScalar(k * (1 + h * 1.5)); m.material.opacity = Math.max(0, 1 - h / (n === 'Hips' ? 1.2 : 0.35)); } };
    const t0 = performance.now();
    let lastIdx = -1;
    const loop = (now) => {
      if (stopped) return;
      if (!container.isConnected) { stop(); return; }
      const { pose, idx, label } = poseAt(ex, (now - t0) * (opts.speed || 1));
      applyPose(pose); updBlobs();
      if (idx !== lastIdx) { lastIdx = idx; opts.onPhase && opts.onPhase(idx, label); }
      const dist = radius / Math.tan((camera.fov * Math.PI) / 360) * (camera.aspect < 1 ? 1.25 / camera.aspect : 1);
      const baseAz = front ? 0 : -Math.PI / 2; // od strani: kamera na -X
      const a = baseAz + az;
      camera.position.set(center.x + Math.sin(a) * dist * Math.cos(el), center.y + Math.sin(el) * dist + 0.1, center.z + Math.cos(a) * dist * Math.cos(el));
      camera.lookAt(center);
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }).catch((e) => { status.textContent = '3D ni na voljo'; console.warn(e); });

  function stop() { stopped = true; cancelAnimationFrame(raf); ro.disconnect(); }
  return { stop, set speed(v) { opts.speed = v; } };
}
export { loadModel as _loadModel, paint as _paint };
