"""Gradnja 3D avatarja FitPro (bel, mišičast, obraz brez potez) po referenci four_views_reference.png.

Telo je sestavljeno iz anatomskih oblik (mišic), ki se gladko zlijejo v eno sklenjeno površino
(SDF + marching cubes). Vsako oglišče dobi mišično regijo (za zeleno barvanje) in uteži kosti
(za animacijo). Izhod: www/models3d/avatar.bin  (format spodaj, bere ga www/js/viewer3d.js).

Koordinate: metri, Y gor, lik gleda proti +Z, +X je levi bok lika.
Zagon:  python3 tools/avatar/build_avatar.py [izhod.bin]
"""
import sys, struct, json
import numpy as np
from skimage.measure import marching_cubes
import fast_simplification

REGIONS = ['none', 'chest', 'delts', 'rear_delts', 'traps', 'lats', 'lower_back', 'biceps', 'triceps', 'forearms',
           'abs', 'obliques', 'glutes', 'quads', 'hamstrings', 'calves']
RI = {r: i for i, r in enumerate(REGIONS)}

# ---------------- okostje (mora se ujemati z viewer3d.js) ----------------
def V(*a): return np.array(a, float)
J = {'Hips': V(0, .95, 0), 'Spine': V(0, 1.05, 0), 'Spine1': V(0, 1.18, 0), 'Spine2': V(0, 1.32, 0),
     'Neck': V(0, 1.47, -.01), 'Head': V(0, 1.585, 0), 'HeadTop': V(0, 1.80, .01)}
PARENT = {'Hips': None, 'Spine': 'Hips', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck', 'HeadTop': 'Head'}
ARM_ANG = np.radians(28)
for sd, s in (('Left', 1), ('Right', -1)):
    d = V(s * np.sin(ARM_ANG), -np.cos(ARM_ANG), 0)
    A = V(s * .215, 1.435, -.01); E = A + .29 * d; W = E + .255 * (d + V(0, 0, .08)) / np.linalg.norm(d + V(0, 0, .08))
    J.update({sd + 'Shoulder': V(s * .045, 1.44, -.005), sd + 'Arm': A, sd + 'ForeArm': E, sd + 'Hand': W, sd + 'HandEnd': W + .1 * d,
              sd + 'UpLeg': V(s * .095, .92, 0), sd + 'Leg': V(s * .102, .50, .012), sd + 'Foot': V(s * .106, .085, -.012), sd + 'ToeBase': V(s * .112, .018, .15)})
    PARENT.update({sd + 'Shoulder': 'Spine2', sd + 'Arm': sd + 'Shoulder', sd + 'ForeArm': sd + 'Arm', sd + 'Hand': sd + 'ForeArm', sd + 'HandEnd': sd + 'Hand',
                   sd + 'UpLeg': 'Hips', sd + 'Leg': sd + 'UpLeg', sd + 'Foot': sd + 'Leg', sd + 'ToeBase': sd + 'Foot'})
BONES = list(J.keys())
BI = {b: i for i, b in enumerate(BONES)}
CHILD = {'Hips': 'Spine', 'Spine': 'Spine1', 'Spine1': 'Spine2', 'Spine2': 'Neck', 'Neck': 'Head', 'Head': 'HeadTop'}
for sd in ('Left', 'Right'):
    CHILD.update({sd + 'Shoulder': sd + 'Arm', sd + 'Arm': sd + 'ForeArm', sd + 'ForeArm': sd + 'Hand', sd + 'Hand': sd + 'HandEnd',
                  sd + 'UpLeg': sd + 'Leg', sd + 'Leg': sd + 'Foot', sd + 'Foot': sd + 'ToeBase'})
# pregibi, kjer se uteži mešajo s staršem/otrokom
BLEND = {'ForeArm', 'Hand', 'Leg', 'Foot', 'UpLeg', 'Arm', 'Head', 'Spine', 'Spine1', 'Spine2'}

# ---------------- oblike ----------------
P = []  # (group, bone, region, kind, params)

def frame(u, hint=V(0, 0, 1)):
    u = u / np.linalg.norm(u)
    h = hint - u * np.dot(hint, u)
    if np.linalg.norm(h) < 1e-6: h = V(1, 0, 0) - u * u[0]
    h /= np.linalg.norm(h); w = np.cross(u, h)
    return np.stack([w, u, h], 1)  # stolpci: x(stran), y(os), z(spredaj)

def ell(g, b, r, c, rad, R=None):
    P.append((g, b, r, 'e', (V(*c), V(*rad), np.eye(3) if R is None else R)))

def ell_seg(g, b, r, a, bb, t, off, along, cross, hint=V(0, 0, 1)):
    a, bb = V(*a), V(*bb); R = frame(bb - a, hint)
    c = a + (bb - a) * t + R @ V(*off)
    P.append((g, b, r, 'e', (c, V(cross[0], along, cross[1]), R)))

def cone(g, b, r, a, bb, r1, r2):
    P.append((g, b, r, 'c', (V(*a), V(*bb), r1, r2)))

def tilt(deg_z=0, deg_x=0, deg_y=0):
    cz, sz = np.cos(np.radians(deg_z)), np.sin(np.radians(deg_z))
    cx, sx = np.cos(np.radians(deg_x)), np.sin(np.radians(deg_x))
    cy, sy = np.cos(np.radians(deg_y)), np.sin(np.radians(deg_y))
    Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]); Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]); Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    return Rz @ Rx @ Ry

# trup
T = 'torso'
ell(T, 'Spine2', 'none', (0, 1.315, -.005), (.165, .17, .108))            # prsni koš
ell(T, 'Spine1', 'none', (0, 1.16, .0), (.118, .13, .082))               # trebuh (osnova)
ell(T, 'Hips', 'none', (0, .975, -.005), (.14, .095, .1))                 # medenica (poenostavljena)
ell(T, 'Spine', 'none', (0, 1.06, -.01), (.128, .08, .09))
for s in (1, -1):
    ell(T, 'Spine2', 'chest', (s * .082, 1.37, .074), (.1, .066, .048), tilt(s * -12, -8))
    ell(T, 'Spine2', 'chest', (s * .13, 1.395, .05), (.07, .05, .04), tilt(s * -30))
    ell(T, 'Spine2', 'lats', (s * .112, 1.27, -.04), (.066, .15, .058), tilt(s * 16))
    ell(T, 'Spine2', 'lats', (s * .095, 1.33, -.07), (.065, .08, .04), tilt(s * 20))
    ell(T, 'Spine2', 'traps', (s * .085, 1.47, -.03), (.11, .062, .06), tilt(s * -26))
    ell(T, 'Spine2', 'rear_delts', (s * .06, 1.36, -.088), (.055, .055, .025), tilt(s * 25))  # romboidi / zgornji hrbet
    ell(T, 'Spine1', 'obliques', (s * .1, 1.125, .03), (.038, .085, .062), tilt(s * 8))
    ell(T, 'Spine1', 'obliques', (s * .113, 1.22, .045), (.03, .05, .045), tilt(s * 25))   # serratus
    for k, y in enumerate((1.225, 1.16, 1.095)):
        ell(T, 'Spine1', 'abs', (s * .031, y, .074 - k * .002), (.03, .029, .022))
    ell(T, 'Spine', 'abs', (s * .029, 1.035, .071), (.03, .042, .021))
    cone(T, 'Spine', 'lower_back', (s * .034, .99, -.068), (s * .034, 1.22, -.075), .027, .022)
    ell(T, 'Hips', 'glutes', (s * .07, .925, -.058), (.074, .088, .062), tilt(s * 8))
ell(T, 'Spine2', 'traps', (0, 1.36, -.085), (.06, .1, .03))
# vrat in glava
H = 'head'
cone(H, 'Neck', 'none', (0, 1.42, -.015), (0, 1.59, .0), .068, .055)
for s in (1, -1):
    cone(H, 'Neck', 'traps', (s * .045, 1.44, -.03), (s * .02, 1.56, -.028), .036, .024)
    cone(H, 'Neck', 'none', (s * .04, 1.44, .035), (s * .015, 1.56, .01), .016, .014)
ell(H, 'Head', 'none', (0, 1.69, -.005), (.088, .11, .102))
ell(H, 'Head', 'none', (0, 1.635, .03), (.066, .068, .072))
ell(H, 'Head', 'none', (0, 1.705, .045), (.07, .075, .06))

for sd, s in (('Left', 1), ('Right', -1)):
    A, E, W, HE = J[sd + 'Arm'], J[sd + 'ForeArm'], J[sd + 'Hand'], J[sd + 'HandEnd']
    g = 'arm' + sd; up = sd + 'Arm'; fo = sd + 'ForeArm'
    out = V(s, 0, 0)
    ell(g, up, 'delts', A + V(s * .022, -.035, .0), (.07, .088, .072))
    ell(g, up, 'delts', A + V(s * .005, -.04, .045), (.05, .078, .045), tilt(s * -10))
    ell(g, up, 'rear_delts', A + V(s * .005, -.045, -.048), (.05, .075, .045), tilt(s * -10))
    cone(g, up, 'none', A, E, .045, .036)
    ell_seg(g, up, 'biceps', A, E, .56, (0, 0, .028), .11, (.046, .048))
    ell_seg(g, up, 'triceps', A, E, .42, (s * .008, 0, -.034), .13, (.05, .048))
    ell_seg(g, up, 'triceps', A, E, .55, (s * .028, 0, -.012), .09, (.03, .032))
    ell(g, fo, 'none', E + V(0, 0, -.012), (.034, .034, .034))
    cone(g, fo, 'forearms', E, W, .044, .026)
    ell_seg(g, fo, 'forearms', E, W, .27, (s * .024, 0, .018), .095, (.04, .034))
    ell_seg(g, fo, 'forearms', E, W, .3, (-s * .02, 0, .012), .09, (.034, .032))
    # dlan (palec spredaj, dlan obrnjena k telesu)
    Rh = frame(HE - W, V(0, 0, 1))
    ell(g, sd + 'Hand', 'none', W + (HE - W) * .55, (.024, .058, .047), Rh)
    cone(g, sd + 'Hand', 'none', W + (HE - W) * .25 + V(0, 0, .03), W + (HE - W) * .7 + V(-s * .012, 0, .045), .013, .011)
    cone(g, sd + 'Hand', 'none', W + (HE - W) * .95, HE + (HE - W) * .35 + V(-s * .02, 0, 0), .019, .016)

    Hp, K, An, To = J[sd + 'UpLeg'], J[sd + 'Leg'], J[sd + 'Foot'], J[sd + 'ToeBase']
    g = 'leg' + sd; th = sd + 'UpLeg'; sh = sd + 'Leg'
    cone(g, th, 'none', Hp + V(0, .03, 0), K, .084, .052)
    ell_seg(g, th, 'quads', Hp, K, .45, (0, 0, .046), .19, (.056, .048))
    ell_seg(g, th, 'quads', Hp, K, .52, (s * .045, 0, .012), .18, (.042, .052))
    ell_seg(g, th, 'quads', Hp, K, .8, (-s * .036, 0, .026), .075, (.042, .04))
    ell_seg(g, th, 'none', Hp, K, .28, (-s * .045, 0, -.005), .14, (.045, .05))      # primikalke
    ell_seg(g, th, 'hamstrings', Hp, K, .5, (s * .01, 0, -.048), .18, (.058, .045))
    ell(g, sh, 'none', K + V(0, .005, .018), (.045, .048, .04))
    cone(g, sh, 'none', K, An, .054, .032)
    ell_seg(g, sh, 'calves', K, An, .3, (-s * .017, 0, -.04), .125, (.047, .052))
    ell_seg(g, sh, 'calves', K, An, .27, (s * .022, 0, -.034), .11, (.042, .045))
    ell_seg(g, sh, 'none', K, An, .32, (s * .012, 0, .022), .13, (.024, .022))       # golenica
    ell(g, sd + 'Foot', 'none', An, (.03, .032, .032))
    ell(g, sd + 'Foot', 'none', V(s * .11, .033, .06), (.048, .033, .125), tilt(0, 4, s * -5))
    ell(g, sd + 'Foot', 'none', V(s * .106, .042, -.025), (.034, .04, .04))

GROUPS = ['torso', 'head', 'armLeft', 'armRight', 'legLeft', 'legRight']
K_IN = {'torso': .013, 'head': .02}      # zlitje mišic v skupini (manj = globlji žlebovi med mišicami)
K_JOIN = {'head': .04, 'armLeft': .035, 'armRight': .035, 'legLeft': .035, 'legRight': .035}

def sd_ell(p, c, r, R):
    q = (p - c) @ R  # lokalno
    k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)

def sd_cone(p, a, b, r1, r2):
    ba = b - a; l2 = ba @ ba; rr = r1 - r2; a2 = l2 - rr * rr; il2 = 1 / l2
    pa = p - a; y = pa @ ba; z = y - l2
    x = pa * l2 - y[..., None] * ba; x2 = (x * x).sum(-1); y2 = y * y * l2; z2 = z * z * l2
    k = np.sign(rr) * rr * rr * x2
    out = np.where(np.sign(z) * a2 * z2 > k, np.sqrt(x2 + z2) * il2 - r2,
          np.where(np.sign(y) * a2 * y2 < k, np.sqrt(x2 + y2) * il2 - r1, (np.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1))
    return out

def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)

def prim_sd(pr, p):
    _, _, _, kind, prm = pr
    return sd_ell(p, *prm) if kind == 'e' else sd_cone(p, *prm)

def prim_box(pr):
    _, _, _, kind, prm = pr
    if kind == 'e':
        c, r, R = prm; ext = np.abs(R) @ r
        return c - ext, c + ext
    a, b, r1, r2 = prm; m = max(r1, r2)
    return np.minimum(a, b) - m, np.maximum(a, b) + m

def build(out_path, vox=.0042, target_faces=36000):
    lo = np.array([-.62, -.005, -.19]); hi = np.array([.62, 1.83, .23])
    n = np.ceil((hi - lo) / vox).astype(int) + 1
    xs, ys, zs = [lo[i] + np.arange(n[i]) * vox for i in range(3)]
    print('mreža', n, n.prod() / 1e6, 'M')
    fields = {}
    for g in GROUPS:
        F = np.full(n, 1.0, np.float32)
        for pr in P:
            if pr[0] != g: continue
            a, b = prim_box(pr); a = a - .035; b = b + .035
            i0 = np.maximum(((a - lo) / vox).astype(int), 0); i1 = np.minimum(((b - lo) / vox).astype(int) + 2, n)
            sl = tuple(slice(i0[i], i1[i]) for i in range(3))
            X, Y, Z = np.meshgrid(xs[sl[0]], ys[sl[1]], zs[sl[2]], indexing='ij')
            pts = np.stack([X, Y, Z], -1)
            F[sl] = smin(F[sl], prim_sd(pr, pts).astype(np.float32), K_IN.get(g, .019))
        fields[g] = F
    D = fields['torso']
    for g in GROUPS[1:]:
        D = smin(D, fields[g], K_JOIN[g])
    verts, faces, _, _ = marching_cubes(D, 0.0, spacing=(vox, vox, vox))
    verts += lo
    import trimesh
    tm = trimesh.Trimesh(verts, faces, process=True)
    trimesh.smoothing.filter_taubin(tm, lamb=.5, nu=-.53, iterations=12)
    verts, faces = np.asarray(tm.vertices), np.asarray(tm.faces)
    print('marching cubes', len(verts), len(faces))
    verts, faces = fast_simplification.simplify(verts.astype(np.float32), faces.astype(np.int32), target_reduction=1 - target_faces / len(faces))
    print('poenostavljeno', len(verts), len(faces))
    # mišična regija in kost: prevladujoča oblika (najmanjša razdalja)
    best = np.full(len(verts), 1e9); bp = np.zeros(len(verts), int)
    for i, pr in enumerate(P):
        d = prim_sd(pr, verts)
        m = d < best; best[m] = d[m]; bp[m] = i
    region = np.array([RI[P[i][2]] for i in bp], np.uint8)
    bone = np.array([BI[P[i][1]] for i in bp])
    # uteži: mešanje pri pregibih (s staršem na začetku in otrokom na koncu kosti)
    idx = np.zeros((len(verts), 4), np.uint8); wts = np.zeros((len(verts), 4), np.float32)
    for vi in range(len(verts)):
        b = BONES[bone[vi]]; p = verts[vi]
        a0 = J[b]; a1 = J[CHILD[b]] if b in CHILD else a0 + V(0, .1, 0)
        ab = a1 - a0; t = np.clip(np.dot(p - a0, ab) / np.dot(ab, ab), 0, 1)
        ws = {b: 1.0}
        short = b.replace('Left', '').replace('Right', '')
        par = PARENT[b]
        if short in BLEND and par and t < .22:
            w = .5 * (1 - t / .22); ws[par] = w; ws[b] = 1 - w
        ch = CHILD.get(b)
        if ch and ch.replace('Left', '').replace('Right', '') in BLEND and t > .78:
            w = .5 * (t - .78) / .22; ws[ch] = ws.get(ch, 0) + w; ws[b] -= w
        for k, (bn, w) in enumerate(sorted(ws.items(), key=lambda x: -x[1])[:4]):
            idx[vi, k] = BI[bn]; wts[vi, k] = w
    wts /= wts.sum(1, keepdims=True)
    # gladke normale
    fn = np.cross(verts[faces[:, 1]] - verts[faces[:, 0]], verts[faces[:, 2]] - verts[faces[:, 0]])
    nrm = np.zeros_like(verts); [np.add.at(nrm, faces[:, k], fn) for k in range(3)]
    nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-12
    # zapis
    head = {'v': 1, 'bones': [{'name': b, 'parent': PARENT[b], 'pos': J[b].round(5).tolist()} for b in BONES], 'regions': REGIONS,
            'nv': int(len(verts)), 'nf': int(len(faces))}
    hj = json.dumps(head).encode(); hj += b' ' * ((4 - len(hj) % 4) % 4)
    with open(out_path, 'wb') as f:
        f.write(b'FPAV'); f.write(struct.pack('<I', len(hj))); f.write(hj)
        f.write(verts.astype(np.float32).tobytes()); f.write(nrm.astype(np.float32).tobytes())
        f.write(faces.astype(np.uint16 if len(verts) < 65536 else np.uint32).tobytes())
        f.write(idx.tobytes()); f.write((wts * 255).round().astype(np.uint8).tobytes()); f.write(region.tobytes())
    print('zapisano', out_path)

if __name__ == '__main__':
    build(sys.argv[1] if len(sys.argv) > 1 else 'www/models3d/avatar.bin')
