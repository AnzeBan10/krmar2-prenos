// 3D animacija vaj: bel 3D model človeka z okostjem (Xbot), premikan po podatkih o gibanju vsake vaje.
// Mišice, ki jih vaja trenira, so obarvane (glavne koralno rdeče, pomožne svetlejše).
import * as THREE from 'three';
import { GLTFLoader } from '../lib/three/jsm/loaders/GLTFLoader.js';
import { solve, poseAt, GROUND } from './animator.js';
import { EX_REGIONS } from './muscles.js';

const COL = { P: new THREE.Color('#22c55e'), S: new THREE.Color('#8fe3aa') };
const SUPINE = new Set(['db_bench', 'bb_bench', 'db_pullover']);

let shared = null; // { renderer, canvas }
let modelP = null;

// Avatar (white_muscular_calisthenics_avatar.glb) je statičen in sestavljen iz poimenovanih delov
// (Z gor, spredaj −Y). Tu mu zgradimo okostje (imena kosti kot Mixamo) in vsak del pripnemo na svojo kost.
const H = 1.78 / 3.21; // višina 1,78 m
const cv = (x, y, z) => new THREE.Vector3(x * H, z * H, -y * H); // izvorne koordinate → three (Y gor, spredaj +Z)
const RIG = [
  // ime, starš, položaj (izvorne koordinate)
  ['Hips', null, [0, 0, 1.5]], ['Spine', 'Hips', [0, 0, 1.78]], ['Spine1', 'Spine', [0, 0, 2.05]], ['Spine2', 'Spine1', [0, 0, 2.3]],
  ['Neck', 'Spine2', [0, 0, 2.6]], ['Head', 'Neck', [0, 0, 2.8]], ['HeadTop', 'Head', [0, 0, 3.2]],
];
for (const [sd, sx] of [['Left', 1], ['Right', -1]]) {
  RIG.push([sd + 'Shoulder', 'Spine2', [sx * 0.18, 0.02, 2.5]], [sd + 'Arm', sd + 'Shoulder', [sx * 0.43, 0, 2.48]], [sd + 'ForeArm', sd + 'Arm', [sx * 0.78, -0.005, 2.32]],
    [sd + 'Hand', sd + 'ForeArm', [sx * 1.08, -0.02, 2.2]], [sd + 'HandEnd', sd + 'Hand', [sx * 1.2, -0.045, 2.16]],
    [sd + 'UpLeg', 'Hips', [sx * 0.19, 0, 1.47]], [sd + 'Leg', sd + 'UpLeg', [sx * 0.216, 0, 0.85]], [sd + 'Foot', sd + 'Leg', [sx * 0.22, 0, 0.27]],
    [sd + 'ToeBase', sd + 'Foot', [sx * 0.22, -0.36, 0.07]]);
}
// del modela → kost
function boneOfPart(n) {
  const m = n.match(/^([LR])_(.+)$/);
  if (!m) return { pelvis: 'Hips', abdomen: 'Spine', ribcage: 'Spine2', upper_back: 'Spine2', neck: 'Neck', head: 'Head' }[n] || 'Spine1';
  const sd = m[1] === 'R' ? 'Left' : 'Right', p = m[2]; // R_ je pri x>0 = levi bok lika, ki gleda proti +Z
  if (/^(foot|ankle)$/.test(p)) return sd + 'Foot';
  if (/^(calf|calf_muscle|knee)$/.test(p)) return sd + 'Leg';
  if (/^(thigh|quadriceps|hamstring)$/.test(p)) return sd + 'UpLeg';
  if (p === 'glute') return 'Hips';
  if (/^(oblique|ab_segment_\d|ab_line)$/.test(p)) return 'Spine';
  if (/^(pectoral|pec_seam|lat|trap)$/.test(p)) return 'Spine2';
  if (/^(deltoid|upper_arm|biceps|triceps)$/.test(p)) return sd + 'Arm';
  if (/^(elbow|forearm|forearm_muscle)$/.test(p)) return sd + 'ForeArm';
  if (/^(hand|finger_\d)$/.test(p)) return sd + 'Hand';
  return 'Spine1';
}
// del modela → mišična regija (za barvanje)
function regionsOfPart(n) {
  const p = n.replace(/^[LR]_/, '');
  return ({ pectoral: ['chest'], deltoid: ['delts', 'rear_delts'], biceps: ['biceps'], triceps: ['triceps'], forearm_muscle: ['forearms'],
    abdomen: ['abs'], ab_segment_1: ['abs'], ab_segment_2: ['abs'], ab_segment_3: ['abs'], oblique: ['obliques'], lat: ['lats'], trap: ['traps'],
    upper_back: ['traps', 'rear_delts', 'lats'], pelvis: ['lower_back'], glute: ['glutes'], quadriceps: ['quads'], hamstring: ['hamstrings'], calf_muscle: ['calves'] })[p] || [];
}
function buildRig(gltf) {
  const root = new THREE.Group(); root.name = 'avatar';
  const bones = {};
  for (const [name, parent, pos] of RIG) {
    const b = new THREE.Bone(); b.name = name; bones[name] = b;
    const w = cv(...pos);
    if (parent) { b.position.copy(w.sub(cv(...RIG.find((r) => r[0] === parent)[2]))); bones[parent].add(b); } else { b.position.copy(w); root.add(b); }
  }
  const src = gltf.scene; src.rotation.x = -Math.PI / 2; src.scale.setScalar(H);
  root.add(src); root.updateMatrixWorld(true);
  const meshes = [];
  src.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const o of meshes) {
    const name = (o.name || o.parent?.name || '').replace(/\.\d+$/, '');
    if (name === 'ground') { o.removeFromParent(); continue; }
    o.userData.part = name; o.userData.regions = regionsOfPart(name);
    o.geometry.computeVertexNormals();
    bones[boneOfPart(name)].attach(o);
    o.castShadow = true;
    o.userData.base = new THREE.MeshStandardMaterial({ vertexColors: !!o.geometry.attributes.color, color: o.geometry.attributes.color ? '#ffffff' : '#f1f1ee', roughness: 0.55, metalness: 0 });
    o.material = o.userData.base;
  }
  src.removeFromParent();
  return { root, bones, meshes: meshes.filter((m) => m.userData.part !== 'ground') };
}
function loadModel() {
  if (!modelP) {
    modelP = new Promise((res, rej) => new GLTFLoader().load(new URL('../models3d/avatar.glb', import.meta.url).href, res, undefined, rej))
      .then(buildRig).catch((e) => { modelP = null; throw e; });
  }
  return modelP;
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
    const { root, bones, meshes } = rig;
    scene.add(root);
    // obarvaj mišice te vaje: glavne zeleno (rahlo žarijo), pomožne svetlo zeleno, ostalo belo
    const roles = {};
    const m = EX_REGIONS[ex.id];
    if (m) { for (const r of m.s) roles[r] = 'S'; for (const r of m.p) roles[r] = 'P'; }
    for (const o of meshes) {
      const rs = o.userData.regions.map((r) => roles[r]);
      const role = rs.includes('P') ? 'P' : rs.includes('S') ? 'S' : null;
      o.material = role ? new THREE.MeshStandardMaterial({ color: COL[role], emissive: COL[role], emissiveIntensity: role === 'P' ? 0.28 : 0.1, roughness: 0.5 }) : o.userData.base;
    }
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
    const aim = (bone, childName, dirWorld) => {
      const child = bones[childName]; if (!bone || !child) return;
      bone.parent.updateMatrixWorld(true);
      const parentQ = new THREE.Quaternion(); bone.parent.getWorldQuaternion(parentQ);
      const dl = dirWorld.clone().applyQuaternion(parentQ.clone().invert());
      const c = child.position.clone().normalize();
      // smer otroka v lastnem prostoru kosti je c (ob mirovni rotaciji q0): rotacija, ki c preslika v dl
      bone.quaternion.setFromUnitVectors(c, dl.normalize());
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

    function applyPose(p) {
      const j = solve(p), view = p.view === 'front' ? 'front' : 'side';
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
      for (const s of ['R', 'L']) {
        const q = L[s], side = s === 'R' ? 'Right' : 'Left';
        const hx = wp(bones[side + 'UpLeg']).x, sx = wp(bones[side + 'Arm']).x;
        const fix = (v, x) => (view === 'side' ? v.setX(x) : v);
        ik2(side + 'UpLeg', side + 'Leg', side + 'Foot', fix(P3(q.an, view), hx), fix(P3(q.kn, view), hx).add(fwd.clone().multiplyScalar(0.02)));
        aim(bones[side + 'Foot'], side + 'ToeBase', D3(q.an, q.toe, view));
        ik2(side + 'Arm', side + 'ForeArm', side + 'Hand', fix(P3(q.wr, view), sx), fix(P3(q.el, view), sx));
      }
      root.updateMatrixWorld(true);
      // stik s tlemi: točke, ki so v animaciji na tleh, postavi na tla
      if (!ex.noGround && !(ex.scene || []).some((it) => it.type === 'bar')) {
        const cands = view === 'front' ? [[j.anL, 'LeftToeBase'], [j.anR, 'RightToeBase'], [j.wrL, 'RightHand'], [j.wrR, 'LeftHand']] : [[j.toeN, 'RightToeBase'], [j.toeF, 'LeftToeBase'], [j.anN, 'RightFoot'], [j.anF, 'LeftFoot'], [j.wrN, 'RightHand'], [j.wrF, 'LeftHand']];
        let minY = Infinity;
        for (const [pt, bn] of cands) if (pt[1] >= GROUND - 7 && bones[bn]) minY = Math.min(minY, wp(bones[bn]).y);
        if (minY < Infinity) { const dy = 0.035 - minY; hips.position.copy(hips.parent.worldToLocal(wp(hips).add(new THREE.Vector3(0, dy, 0)))); root.updateMatrixWorld(true); }
      }
      // rekviziti na dlaneh
      const pr = p.props || ex.props || [];
      const hR = wp(bones.RightHand), hL = wp(bones.LeftHand);
      const palm = (b) => { const h = wp(b), f = wp(b.children.find((c) => c.isBone) || b); return h.add(f.sub(h).multiplyScalar(1.4)); };
      const pR = palm(bones.RightHand), pL = palm(bones.LeftHand);
      dbs[0].visible = dbs[1].visible = pr.includes('db');
      if (pr.includes('db')) { dbs[0].position.copy(pR); dbs[1].position.copy(pL); }
      bar.visible = pr.includes('bb');
      if (bar.visible) { const c = pR.clone().add(pL).multiplyScalar(0.5); bar.position.copy(c); const r = (p.plate || 19) * S; bar.children.forEach((o) => { if (o.name === 'plate') o.scale.set(r, 1, r); }); }
      kb.visible = pr.includes('kb');
      if (kb.visible) kb.position.copy(pR.clone().add(pL).multiplyScalar(0.5)).add(new THREE.Vector3(0, -0.1, 0));
      void hR; void hL;
    }

    // okvir kamere: sredina in velikost giba
    const box = new THREE.Box3();
    let handTop = -Infinity;
    for (const f of ex.anim.frames) { applyPose(f.p); handTop = Math.max(handTop, wp(bones.RightHand).y, wp(bones.LeftHand).y); root.traverse((o) => { if (o.isBone) box.expandByPoint(wp(o)); }); }
    // drog postavi tja, kjer so dlani
    for (const o of sceneGroup.children) if (o.userData.bar) { o.position.y = handTop + 0.04; }
    for (const o of sceneGroup.children) if (o.userData.post) { o.scale.y = (handTop + 0.04) / o.userData.h; o.position.y = (handTop + 0.04) / 2; }
    for (const o of sceneGroup.children) { const bb = new THREE.Box3().setFromObject(o); box.expandByPoint(new THREE.Vector3(box.min.x, bb.max.y, (bb.min.z + bb.max.z) / 2)); }
    const center = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    const radius = Math.max(size.x, size.y, size.z) * 0.56 + 0.16;
    floor.position.y = 0; grid.position.set(center.x, 0.001, center.z);
    key.target.position.copy(center); scene.add(key.target);

    const t0 = performance.now();
    let lastIdx = -1;
    const loop = (now) => {
      if (stopped) return;
      if (!container.isConnected) { stop(); return; }
      const { pose, idx, label } = poseAt(ex, (now - t0) * (opts.speed || 1));
      applyPose(pose);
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
