"""Realističen 3D človek za FitPro (MakeHuman, CC0).

Navaden atletski moški s pravim obrazom, kožo (tekstura), očmi, obrvmi, trepalnicami, kratkimi lasmi,
športnimi copati in kratkimi športnimi hlačami (iz mreže telesa). Zgoraj gol, da se med vajo vidijo
obarvane mišice. Okostje je okostje aplikacije (uteži MakeHuman, zložene na naše kosti).

Viri:
  MH_DATA   = makehuman/data iz https://github.com/makehumancommunity/makehuman (3dobjs, rigs, targets, eyes)
  MH_ASSETS = razpakiran makehuman_system_assets_cc0.zip (skins, hair, eyebrows, eyelashes, clothes)
              (CI: .github/workflows/mh-assets.yml -> izdaja »mh-assets«)
Zagon:  python3 tools/avatar/build_human.py MH_DATA MH_ASSETS www/models3d
Izhod:  human.bin + teksture (skin.jpg, eyes.jpg, hair.png, brows.png, lashes.png, shoes.jpg)
"""
import sys, os, json, struct
import numpy as np
from PIL import Image

DATA, ASSETS, OUTDIR = (sys.argv[1:4] + [None] * 3)[:3]
DATA = DATA or '/tmp/mhsrc/mh/makehuman/data'
ASSETS = ASSETS or '/tmp/mha/x'
OUTDIR = OUTDIR or 'www/models3d'

TARGETS = [
    ('macrodetails/caucasian-male-young', 1.0),
    ('macrodetails/universal-male-young-maxmuscle-averageweight', .4),
    ('macrodetails/universal-male-young-maxmuscle-minweight', .6),
    ('macrodetails/proportions/male-young-maxmuscle-averageweight-idealproportions', .4),
    ('macrodetails/proportions/male-young-maxmuscle-minweight-idealproportions', .6),
    ('torso/torso-muscle-pectoral-incr', .3),
    ('torso/torso-muscle-dorsi-incr', .15),
    ('stomach/stomach-tone-incr', 1.0),
    ('measure/measure-shoulder-dist-decr', .4),
    ('measure/measure-waist-circ-decr', .3),
    ('measure/measure-bust-circ-decr', .45),
    ('measure/measure-frontchest-dist-decr', .6),
    ('measure/measure-neck-circ-incr', .25),
    ('measure/measure-upperarm-circ-incr', .25),
    ('measure/measure-thigh-circ-incr', .3),
    ('measure/measure-calf-circ-incr', .25),
]
for sd in 'lr':
    TARGETS += [(f'armslegs/{sd}-upperarm-muscle-incr', .8), (f'armslegs/{sd}-upperarm-shoulder-muscle-incr', .45),
                (f'armslegs/{sd}-lowerarm-muscle-incr', .6), (f'armslegs/{sd}-upperleg-muscle-incr', 1.0),
                (f'armslegs/{sd}-lowerleg-muscle-incr', .8), (f'armslegs/{sd}-upperarm-fat-decr', .6),
                (f'armslegs/{sd}-upperleg-fat-decr', .5)]
WHITE = '#efefec'

REGIONS = ['none', 'chest', 'delts', 'rear_delts', 'traps', 'lats', 'lower_back', 'biceps', 'triceps', 'forearms',
           'abs', 'obliques', 'glutes', 'quads', 'hamstrings', 'calves']
RI = {r: i for i, r in enumerate(REGIONS)}
FACE = ('jaw', 'oris', 'levator', 'oculi', 'orbicularis', 'risorius', 'temporalis', 'eye', 'special', 'tongue')
APP = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'HeadTop']
for s in ('Left', 'Right'): APP += [s + x for x in ('Shoulder', 'Arm', 'ForeArm', 'Hand', 'HandEnd', 'UpLeg', 'Leg', 'Foot', 'ToeBase')]
BI = {b: i for i, b in enumerate(APP)}

def mh_to_app(b):
    s = 'Left' if b.endswith('.L') else 'Right' if b.endswith('.R') else ''
    n = b[:-2] if s else b
    if n in ('root', 'pelvis'): return 'Hips'
    if n in ('spine05', 'spine04'): return 'Spine'
    if n == 'spine03': return 'Spine1'
    if n in ('spine02', 'spine01', 'breast'): return 'Spine2'
    if n.startswith('neck'): return 'Neck'
    if n == 'head' or n.startswith(FACE): return 'Head'
    if n in ('clavicle', 'shoulder01'): return s + 'Shoulder'
    if n.startswith('upperarm'): return s + 'Arm'
    if n.startswith('lowerarm'): return s + 'ForeArm'
    if n == 'wrist' or n.startswith(('metacarpal', 'finger')): return s + 'Hand'
    if n.startswith('upperleg'): return s + 'UpLeg'
    if n.startswith('lowerleg'): return s + 'Leg'
    if n == 'foot': return s + 'Foot'
    if n.startswith('toe'): return s + 'ToeBase'
    raise KeyError(b)

def load_obj(path, group=None):
    V, VT, F, FT, grp = [], [], [], [], None
    for ln in open(path, errors='ignore'):
        if ln.startswith('v '): V.append([float(x) for x in ln.split()[1:4]])
        elif ln.startswith('vt '): VT.append([float(x) for x in ln.split()[1:3]])
        elif ln.startswith('g '): grp = ln.split()[1] if len(ln.split()) > 1 else None
        elif ln.startswith('f ') and (group is None or grp == group):
            tok = ln.split()[1:]
            F.append([int(t.split('/')[0]) - 1 for t in tok])
            FT.append([int(t.split('/')[1]) - 1 if '/' in t and t.split('/')[1] else -1 for t in tok])
    return np.array(V), np.array(VT) if VT else np.zeros((0, 2)), F, FT

def load_target(name):
    idx, d = [], []
    for ln in open(os.path.join(DATA, 'targets', name + '.target')):
        if ln[0] in '#\n': continue
        p = ln.split(); idx.append(int(p[0])); d.append([float(x) for x in p[1:4]])
    return np.array(idx, dtype=int), np.array(d).reshape(-1, 3)

def tri_corners(F, FT):
    T, TT = [], []
    for f, ft in zip(F, FT):
        for k in range(1, len(f) - 1):
            T.append([f[0], f[k], f[k + 1]]); TT.append([ft[0], ft[k], ft[k + 1]])
    return np.array(T), np.array(TT)

def parse_mhclo(path):
    hdr, verts, dele, sec = {}, [], set(), None
    for ln in open(path, errors='ignore'):
        ln = ln.strip()
        if not ln or ln.startswith('#'): continue
        if ln.startswith('verts'): sec = 'v'; continue
        if ln.startswith('delete_verts'): sec = 'd'; continue
        if sec == 'v':
            p = ln.split()
            if len(p) == 1 and p[0].isdigit(): verts.append(([int(p[0])] * 3, [1, 0, 0], [0, 0, 0])); continue
            if len(p) >= 9 and p[0].isdigit(): verts.append(([int(x) for x in p[:3]], [float(x) for x in p[3:6]], [float(x) for x in p[6:9]])); continue
            if verts: sec = None
        if sec == 'd':
            p = ln.split(); i = 0
            while i < len(p):
                if i + 2 < len(p) and p[i + 1] == '-': dele |= set(range(int(p[i]), int(p[i + 2]) + 1)); i += 3
                else: dele.add(int(p[i])); i += 1
            continue
        k, *v = ln.split(); hdr[k] = v
    return hdr, verts, dele

def fit_proxy(mhclo, V, accAll):
    hdr, verts, dele = parse_mhclo(mhclo)
    sc = []
    for ax, key in enumerate(('x_scale', 'y_scale', 'z_scale')):
        a, b, s = int(hdr[key][0]), int(hdr[key][1]), float(hdr[key][2])
        sc.append(abs(V[a, ax] - V[b, ax]) / s)
    sc = np.array(sc)
    I = np.array([v[0] for v in verts]); W = np.array([v[1] for v in verts]); O = np.array([v[2] for v in verts])
    P = (V[I] * W[:, :, None]).sum(1) + O * sc
    A = (accAll[I] * W[:, :, None]).sum(1)
    obj = os.path.join(os.path.dirname(mhclo), hdr['obj_file'][0])
    _, VT, F, FT = load_obj(obj)
    T, TT = tri_corners(F, FT)
    return P, A, VT, T, TT, dele, hdr

def normals(P, T):
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    n = np.zeros_like(P); [np.add.at(n, T[:, k], fn) for k in range(3)]
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)

def neighbors(nv, T):
    nb = [set() for _ in range(nv)]
    for a, b, c in T: nb[a] |= {b, c}; nb[b] |= {a, c}; nb[c] |= {a, b}
    return [np.array(sorted(s) or [i], dtype=int) for i, s in enumerate(nb)]

def split_uv(P, T, TT, VT, extra):
    """Razcepi oglišča po UV šivih: vrne nove pozicije, uv, trikotnike in razširjene atribute."""
    key = {}; newv = []; newuv = []; T2 = np.zeros_like(T)
    for f in range(len(T)):
        for k in range(3):
            v, t = T[f, k], TT[f, k]
            kk = (v, t)
            if kk not in key: key[kk] = len(newv); newv.append(v); newuv.append(VT[t] if t >= 0 else (0, 0))
            T2[f, k] = key[kk]
    src = np.array(newv)
    return P[src], np.array(newuv, np.float32), T2, [e[src] for e in extra]

def subdivide_uv(P, T, TT, VT, attrs):
    """Razdelitev 1->4 s hkratno razdelitvijo UV (šivi ostanejo)."""
    em, et = {}, {}; NP, NA, NT = [], [[] for _ in attrs], []
    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in em:
            em[k] = len(P) + len(NP); NP.append((P[a] + P[b]) / 2)
            for i, at in enumerate(attrs): NA[i].append((at[a] + at[b]) / 2)
        return em[k]
    def midt(a, b):
        k = (min(a, b), max(a, b))
        if k not in et: et[k] = len(VT) + len(NT); NT.append((VT[a] + VT[b]) / 2)
        return et[k]
    T2, TT2 = [], []
    for (a, b, c), (ta, tb, tc) in zip(T, TT):
        ab, bc, ca = mid(a, b), mid(b, c), mid(c, a)
        tab, tbc, tca = midt(ta, tb), midt(tb, tc), midt(tc, ta)
        T2 += [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]
        TT2 += [[ta, tab, tca], [tab, tb, tbc], [tca, tbc, tc], [tab, tbc, tca]]
    P2 = np.concatenate([P, NP]); VT2 = np.concatenate([VT, NT])
    return P2, np.array(T2), np.array(TT2), VT2, [np.concatenate([at, np.array(n)]) for at, n in zip(attrs, NA)]

def rot_about(pts, origin, axis, ang):
    a = axis / np.linalg.norm(axis); c, s_ = np.cos(ang), np.sin(ang)
    v = pts - origin
    return origin + v * c + np.cross(a, v) * s_ + np.outer(v @ a, a) * (1 - c)

def fist_morph(V, J, skel, W):
    """Zaprta pest: vsak člen prsta upognemo proti dlani (linearno skiniranje z utežmi MakeHuman).
    Vrne premike oglišč (dm) in točko + os prijema za vsako roko (dm, svetovne koordinate mirovne poze)."""
    hd = lambda b: J[skel['bones'][b]['head']]; tl = lambda b: J[skel['bones'][b]['tail']]
    tot = np.zeros(len(V))
    for b, lst in W.items():
        for vi, w in lst: tot[vi] += w
    tot[tot == 0] = 1
    D = np.zeros_like(V); grip = {}
    for m, side in (('L', 'Left'), ('R', 'Right')):
        wr = hd(f'wrist.{m}'); k2, k5 = hd(f'finger2-1.{m}'), hd(f'finger5-1.{m}'); k3 = hd(f'finger3-1.{m}')
        n = np.cross(k3 - wr, k5 - k2); n /= np.linalg.norm(n)
        if n[0] * (1 if m == 'L' else -1) > 0: n = -n  # dlan je obrnjena proti telesu
        # dlan v mirovni pozi gleda proti stegnu; preveri in obrni še po smeri navzdol
        moved = {}
        for f in range(1, 6):
            chain = [f'finger{f}-{k}.{m}' for k in (1, 2, 3)]
            angs = [np.radians(a) for a in ((30, 35, 40) if f == 1 else (78, 98, 62))]
            # vsak člen: zaporedje vrtenj od korena do konice
            rots = []
            for b, a in zip(chain, angs):
                d = tl(b) - hd(b); d /= np.linalg.norm(d)
                nn = n if f > 1 else (n * .6 + (k2 - k5) / np.linalg.norm(k2 - k5) * .4)
                ax = np.cross(d, nn); rots.append((hd(b), ax, a))
            for ci, b in enumerate(chain):
                lst = W.get(b, [])
                if not lst: continue
                idx = np.array([x[0] for x in lst]); w = np.array([x[1] for x in lst]) / tot[idx]
                q = V[idx].copy()
                for (o, ax, a) in reversed(rots[:ci + 1]): q = rot_about(q, o, ax, a)
                D[idx] += (q - V[idx]) * w[:, None]
            # položaj sredine 2. člena po upogibu (za točko prijema)
            mid = (hd(chain[1]) + tl(chain[1])) / 2
            for (o, ax, a) in reversed(rots[:2]): mid = rot_about(mid[None], o, ax, a)[0]
            moved[f] = mid
        def cen(bones_, moved_=True):
            ii = np.unique([vi for b in bones_ for vi, w in W.get(b, []) if w > .5])
            return (V[ii] + (D[ii] if moved_ else 0)).mean(0)
        cf = cen([f'finger{f}-2.{m}' for f in (2, 3, 4, 5)] + [f'finger{f}-3.{m}' for f in (2, 3, 4, 5)])
        cp = cen([f'metacarpal{f}.{m}' for f in (2, 3, 4)], False)
        gp = cf * .55 + cp * .45
        grip[side] = dict(p=gp, axis=(k2 - k5) / np.linalg.norm(k2 - k5), n=n)
    return D, grip

def save_tex(src, dst, size, alpha=False):
    im = Image.open(src)
    im = im.convert('RGBA' if alpha else 'RGB').resize((size, size), Image.LANCZOS)
    if alpha: im.save(dst, optimize=True)
    else: im.save(dst, quality=86, optimize=True)
    return os.path.basename(dst)

def main():
    V, VT, Fq, FTq = load_obj(os.path.join(DATA, '3dobjs/base.obj'))
    _, _, Fb, FTb = load_obj(os.path.join(DATA, '3dobjs/base.obj'), 'body')
    for name, w in TARGETS:
        i, d = load_target(name); V[i] += w * d
    skel = json.load(open(os.path.join(DATA, 'rigs/default.mhskel')))
    J = {k: V[v].mean(0) for k, v in skel['joints'].items()}
    hd = lambda b: J[skel['bones'][b]['head']]; tl = lambda b: J[skel['bones'][b]['tail']]
    # uteži za vsa izvirna oglišča (tudi za pomožna, na katera se pripenjajo dodatki)
    W = json.load(open(os.path.join(DATA, 'rigs/default_weights.mhw')))['weights']
    accAll = np.zeros((len(V), len(APP))); headish = np.zeros(len(V))
    for b, lst in W.items():
        ab = BI[mh_to_app(b)]; n = b[:-2] if b[-2:] in ('.L', '.R') else b
        for vi, w in lst:
            accAll[vi, ab] += w
            if n == 'head' or n.startswith(FACE): headish[vi] += w
    z = accAll.sum(1) == 0; accAll[z, BI['Spine2']] = 1
    accAll /= accAll.sum(1, keepdims=True)
    # enote: dm -> m, stopala na tleh (po telesu)
    body_ids = sorted({i for f in Fb for i in f})
    ymin = V[body_ids, 1].min()
    M = lambda x: (np.asarray(x) - np.array([0, ymin, 0])) * .1
    pos = {'Hips': (M(hd('root')) + (M(hd('upperleg01.L')) + M(hd('upperleg01.R'))) / 2) / 2, 'Spine': M(hd('spine04')), 'Spine1': M(hd('spine03')),
           'Spine2': M(hd('spine02')), 'Neck': M(hd('neck01')), 'Head': M(hd('head')), 'HeadTop': M(tl('head'))}
    pos['Hips'][0] = 0
    for s, m in (('Left', 'L'), ('Right', 'R')):
        pos.update({s + 'Shoulder': M(hd(f'clavicle.{m}')), s + 'Arm': M(hd(f'upperarm01.{m}')), s + 'ForeArm': M(hd(f'lowerarm01.{m}')),
                    s + 'Hand': M(hd(f'wrist.{m}')), s + 'HandEnd': M(hd(f'finger3-1.{m}')), s + 'UpLeg': M(hd(f'upperleg01.{m}')),
                    s + 'Leg': M(hd(f'lowerleg01.{m}')), s + 'Foot': M(hd(f'foot.{m}')), s + 'ToeBase': M(tl(f'foot.{m}'))})
    PARENT = {'Hips': None, 'Spine': 'Hips', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck', 'HeadTop': 'Head'}
    for s in ('Left', 'Right'):
        PARENT.update({s + 'Shoulder': 'Spine2', s + 'Arm': s + 'Shoulder', s + 'ForeArm': s + 'Arm', s + 'Hand': s + 'ForeArm', s + 'HandEnd': s + 'Hand',
                       s + 'UpLeg': 'Hips', s + 'Leg': s + 'UpLeg', s + 'Foot': s + 'Leg', s + 'ToeBase': s + 'Foot'})
    assert pos['LeftArm'][0] > 0
    Vm = M(V)
    FD, GRIP = fist_morph(V, J, skel, W)
    FD = FD * .1
    parts = []
    # ---------------- dodatki (pred telesom: copati skrijejo stopala) ----------------
    hidden = set()
    def proxy(name, mhclo, tex_src, tex_name, size, alpha, mat):
        P, A, pvt, T, TT, dele, hdr = fit_proxy(mhclo, V, accAll)
        hidden.update(dele)
        P = M(P)
        P2, UV, T2, (A2,) = split_uv(P, T, TT, pvt, [A])
        tex = save_tex(tex_src, os.path.join(OUTDIR, tex_name), size, alpha) if tex_src else None
        m = dict(mat)
        if tex: m['map'] = tex
        parts.append(dict(name=name, P=P2, UV=UV if tex else None, T=T2, A=A2, mat=m))
        print(name, len(P2), 'oglišč', len(T2), 'trikotnikov', ('skrije %d' % len(dele)) if dele else '')
    X = ASSETS
    # oči kot pri kipu: bele, brez šarenice
    # oči kot pri marmornem kipu: bele z nežno vrezano šarenico in zenico (iz teksture oči, v sivih tonih)
    eye_src = os.path.join(DATA, 'eyes/materials/brown_eye.png')
    im = Image.open(eye_src).convert('RGBA'); a = np.array(im).astype(np.float32)
    lum = (a[..., :3] @ np.array([.3, .59, .11])) / 255
    g = np.clip(.62 + .38 * lum / max(lum.max(), 1e-3), 0, 1) * 238
    a[..., 0] = a[..., 1] = a[..., 2] = g
    Image.fromarray(a.astype(np.uint8), 'RGBA').save('/tmp/statue_eye.png')
    proxy('eyes', os.path.join(DATA, 'eyes/high-poly/high-poly.mhclo'), '/tmp/statue_eye.png', 'eyes.png', 256, True, dict(alphaTest=.3, rough=.45))
    proxy('shoes', f'{X}/clothes/shoes05/shoes05.mhclo', f'{X}/clothes/shoes05/shoes05_diffuse.png', 'shoes.jpg', 512, False, dict(rough=.6))
    # ---------------- telo ----------------
    keepF = [(f, ft) for f, ft in zip(Fb, FTb) if not all(v in hidden for v in f)]
    T, TT = tri_corners([k[0] for k in keepF], [k[1] for k in keepF])
    used = np.unique(T); remap = -np.ones(len(V), int); remap[used] = np.arange(len(used))
    P = Vm[used]; T = remap[T]; A = accAll[used]; H = headish[used]; FDu = FD[used]
    vol = np.einsum('ij,ij->i', P[T[:, 0]], np.cross(P[T[:, 1]], P[T[:, 2]])).sum()
    if vol < 0: T = T[:, ::-1].copy(); TT = TT[:, ::-1].copy()
    # razdelitev za gladko kožo
    P, T, TT, VTs, (A, H, FDu) = subdivide_uv(P, T, TT, VT, [A, H, FDu])
    nb = neighbors(len(P), T)
    for it in range(4):
        avg = np.array([P[nb[i]].mean(0) for i in range(len(P))])
        P += (.5 if it % 2 == 0 else -.53) * (avg - P)
    N = normals(P, T)
    # mišične regije (na telesu)
    dom = A.argmax(1); region = np.zeros(len(P), np.uint8)
    def t_on(p, a, c):
        Aa, C = pos[a], pos[c]; ab = C - Aa; return np.clip(np.dot(p - Aa, ab) / np.dot(ab, ab), 0, 1)
    for i in range(len(P)):
        b = APP[dom[i]]; s = b.replace('Left', '').replace('Right', ''); p = P[i]; n = N[i]
        side = 'Left' if 'Left' in b else 'Right'
        front, back = n[2] > .15, n[2] < -.15
        r = 'none'
        if s == 'Arm':
            t = t_on(p, side + 'Arm', side + 'ForeArm'); ax = pos[side + 'ForeArm'] - pos[side + 'Arm']; ax /= np.linalg.norm(ax)
            nz = n[2] - ax[2] * np.dot(n, ax)
            if t < .3: r = 'rear_delts' if nz < -.25 else 'delts'
            else: r = 'biceps' if nz > .1 else 'triceps' if nz < -.1 else ('biceps' if t > .5 else 'delts')
        elif s == 'Shoulder': r = 'traps' if p[1] > pos[side + 'Arm'][1] - .01 and n[2] < .3 else ('chest' if front else 'delts')
        elif s == 'ForeArm': r = 'forearms'
        elif s == 'Spine2':
            ax = abs(p[0])
            if front: r = 'chest' if p[1] > pos['Spine2'][1] - .05 else ('obliques' if ax > .09 else 'abs')
            elif back: r = 'traps' if (ax < .08 and p[1] > pos['Spine2'][1] - .02) or p[1] > pos['Spine2'][1] + .08 else 'lats'
            else: r = 'lats' if p[1] < pos['Spine2'][1] + .06 else 'delts'
        elif s == 'Spine1':
            ax = abs(p[0]); r = ('obliques' if ax > .085 else 'abs') if front else ('lower_back' if ax < .06 else 'lats') if back else 'obliques'
        elif s == 'Spine':
            ax = abs(p[0]); r = ('obliques' if ax > .09 else 'abs') if front else 'lower_back' if back else 'obliques'
        elif s == 'Neck': r = 'traps' if back or abs(p[0]) > .05 else 'none'
        elif s == 'Hips': r = 'glutes' if back and p[1] < pos['Hips'][1] + .06 else ('abs' if front and p[1] > pos['Hips'][1] + .03 and abs(p[0]) < .08 else 'none')
        elif s == 'UpLeg':
            t = t_on(p, side + 'UpLeg', side + 'Leg')
            if back: r = 'glutes' if t < .22 else 'hamstrings'
            elif front: r = 'quads' if t > .08 else 'none'
            else: r = 'quads' if (p[0] - pos[side + 'UpLeg'][0]) * (1 if side == 'Left' else -1) > 0 else ('hamstrings' if n[2] < 0 else 'quads')
        elif s == 'Leg': r = 'calves' if n[2] < .25 and t_on(p, side + 'Leg', side + 'Foot') < .75 else 'none'
        region[i] = RI[r]
    for _ in range(3):
        newr = region.copy()
        for i in range(len(P)):
            v = np.bincount(region[nb[i]], minlength=len(REGIONS)); v[region[i]] += 1; newr[i] = v.argmax()
        region = newr
    # kratke športne hlače: lupina nad medenico in zgornjima dvema tretjinama stegen
    sh = np.zeros(len(P), bool)
    for i in range(len(P)):
        b = APP[dom[i]]; s = b.replace('Left', '').replace('Right', ''); side = 'Left' if 'Left' in b else 'Right'
        if s == 'Hips' and P[i, 1] < pos['Hips'][1] + .075: sh[i] = True
        elif s == 'Spine' and P[i, 1] < pos['Hips'][1] + .075: sh[i] = True
        elif s == 'UpLeg' and t_on(P[i], side + 'UpLeg', side + 'Leg') < .8: sh[i] = True
    for _ in range(2):
        sh = np.array([sh[i] or (sh[nb[i]].mean() > .6) for i in range(len(P))])
    fs = sh[T].all(1)
    ST = T[fs]; su = np.unique(ST); sre = -np.ones(len(P), int); sre[su] = np.arange(len(su))
    SP = P[su] + N[su] * .007
    # zrahljaj hlačnice (rahlo širše spodaj), gladke
    SP = SP + N[su] * .01 * np.clip((pos['Hips'][1] - P[su, 1]) / .32, 0, 1)[:, None]
    STs = sre[ST]
    # zravnaj nazobčan rob (pas in hlačnici): glajenje samo vzdolž roba
    from collections import Counter, defaultdict
    ec = Counter()
    for a, b, c in STs:
        for e in ((a, b), (b, c), (c, a)): ec[(min(e), max(e))] += 1
    badj = defaultdict(set)
    for (a, b), n in ec.items():
        if n == 1: badj[a].add(b); badj[b].add(a)
    bv = np.array(sorted(badj)); bn = [np.array(sorted(badj[v])) for v in bv]
    for _ in range(40):
        SP[bv, 1] = .5 * SP[bv, 1] + .5 * np.array([SP[n, 1].mean() for n in bn])
    snb = neighbors(len(SP), STs)
    inner = np.array([i for i in range(len(SP)) if i not in badj])
    for _ in range(3):
        SP[inner] = .5 * SP[inner] + .5 * np.array([SP[snb[i]].mean(0) for i in inner])
    parts.append(dict(name='shorts', P=SP, UV=None, T=STs, A=A[su], mat=dict(color='#3a3d42', rough=.9)))
    # robovi hlač so odprti: dvostranski material
    parts[-1]['mat']['double'] = True
    print('hlače', len(SP), 'oglišč')
    # žlebovi med mišicami in trebušne ploščice (da se mišice lepo vidijo na belem)
    gw = np.zeros(len(P))
    PAIRS = {('abs', 'chest'), ('chest', 'delts'), ('biceps', 'delts'), ('delts', 'triceps'), ('biceps', 'triceps'), ('abs', 'obliques'),
             ('hamstrings', 'quads'), ('glutes', 'hamstrings'), ('lats', 'obliques'), ('delts', 'traps'),
             ('chest', 'obliques'), ('delts', 'rear_delts'), ('rear_delts', 'triceps'), ('biceps', 'forearms'), ('forearms', 'triceps'),
             ('calves', 'none'), ('lats', 'rear_delts')}
    for i in range(len(P)):
        ri = REGIONS[region[i]]
        for rj in set(REGIONS[x] for x in region[nb[i]]):
            if tuple(sorted((ri, rj))) in PAIRS: gw[i] = 1; break
    ab = region == RI['abs']
    if ab.any():
        ya = P[ab, 1]; y_lo, y_hi = np.percentile(ya, 6), np.percentile(ya, 97)
        lines = [y_lo + (y_hi - y_lo) * f for f in (.32, .57, .8)]
        for i in np.where(ab)[0]:
            if abs(P[i, 0]) < .0045: gw[i] = 1
            for yl in lines:
                if abs(P[i, 1] - yl) < .0045 and abs(P[i, 0]) < .07: gw[i] = max(gw[i], 1)
    # ločnice znotraj mišic (glave ramen, štiriglava, meča, nazobčana mišica, hrbtenica)
    def ang_around(p, a, c, side):
        ax = pos[c] - pos[a]; ax = ax / np.linalg.norm(ax)
        rv = p - pos[a]; rv = rv - ax * np.dot(rv, ax)
        fw = np.array([0, 0, 1.]) - ax * ax[2]; fw /= np.linalg.norm(fw)
        lt = np.cross(ax, fw) * (1 if side == 'Left' else -1)
        return np.degrees(np.arctan2(np.dot(rv, lt), np.dot(rv, fw))), np.linalg.norm(rv)
    for i in range(len(P)):
        b = APP[dom[i]]; sname = b.replace('Left', '').replace('Right', ''); side = 'Left' if 'Left' in b else 'Right'; rn = REGIONS[region[i]]; p = P[i]
        g = 0
        if rn in ('quads',):
            a, r = ang_around(p, side + 'UpLeg', side + 'Leg', side)
            t = t_on(p, side + 'UpLeg', side + 'Leg')
            if .15 < t < .85:
                for ak in (-38, 30):
                    if abs(a - ak) < np.degrees(.0045 / max(r, .03)): g = .9
        elif rn in ('delts', 'rear_delts'):
            a, r = ang_around(p, side + 'Arm', side + 'ForeArm', side)
            for ak in (-55, 55):
                if abs(a - ak) < np.degrees(.004 / max(r, .03)): g = .8
        elif rn == 'calves':
            a, r = ang_around(p, side + 'Leg', side + 'Foot', side)
            if t_on(p, side + 'Leg', side + 'Foot') < .55 and abs(abs(a) - 180) < np.degrees(.0045 / max(r, .03)): g = .9
        elif rn == 'obliques' and pos['Spine2'][1] - .14 < p[1] < pos['Spine2'][1] + .02 and abs(p[0]) > .085 and N[i, 2] > -.2:
            v = (p[1] + .55 * abs(p[0])) / .026
            if abs(v - np.round(v)) < .17: g = .85
        elif rn == 'lower_back' and abs(p[0]) < .005: g = .7
        elif rn == 'chest' and abs(p[0]) < .004 and p[1] < pos['Spine2'][1] + .1: g = .6
        gw[i] = max(gw[i], g)
    gw[H > .3] = 0
    for _ in range(2): gw = np.array([.4 * gw[i] + .6 * gw[nb[i]].mean() for i in range(len(P))])
    # prostornina mišic: vsaka mišica se od svojih robov (žlebov) zaobli navzven -> izbočeni »trebuhi« mišic
    import heapq
    src = np.where(gw > .45)[0]
    dist = np.full(len(P), np.inf); dist[src] = 0
    hq_ = [(0.0, int(i)) for i in src]; heapq.heapify(hq_)
    while hq_:
        d0, i = heapq.heappop(hq_)
        if d0 > dist[i] or d0 > .08: continue
        for j2 in nb[i]:
            nd = d0 + float(np.linalg.norm(P[j2] - P[i]))
            if nd < dist[j2]: dist[j2] = nd; heapq.heappush(hq_, (nd, int(j2)))
    AMP = {'chest': .012, 'delts': .013, 'rear_delts': .008, 'biceps': .011, 'triceps': .009, 'forearms': .005, 'abs': .006,
           'obliques': .005, 'lats': .008, 'traps': .008, 'lower_back': .005, 'glutes': .006, 'quads': .012, 'hamstrings': .007, 'calves': .011}
    WID = {'abs': .014, 'obliques': .016, 'forearms': .02}
    amp = np.array([AMP.get(REGIONS[r], 0) for r in region]); wid = np.array([WID.get(REGIONS[r], .028) for r in region])
    dd = np.where(np.isinf(dist), .08, dist)
    bulge = amp * (1 - np.exp(-(dd / wid) ** 2))
    bulge[H > .3] = 0
    # pod hlačami ni izbočenja (sicer bi koža prebila blago); ob robu hlač mehak prehod
    near = sh.astype(float)
    for _ in range(4): near = np.array([max(near[i], near[nb[i]].mean()) for i in range(len(P))])
    bulge *= (1 - near)
    for _ in range(3): bulge = np.array([.5 * bulge[i] + .5 * bulge[nb[i]].mean() for i in range(len(P))])
    P = P + N * bulge[:, None]
    P = P - N * (gw * .0105)[:, None]
    N = normals(P, T)
    # senčenje gub
    lap = np.array([P[nb[i]].mean(0) - P[i] for i in range(len(P))])
    conc = (lap * N).sum(1)
    for _ in range(2): conc = np.array([.5 * conc[i] + .5 * conc[nb[i]].mean() for i in range(len(P))])
    ao = np.clip(1 - conc / (np.percentile(np.abs(conc), 95) + 1e-9) * .7, .42, 1.0)
    P2, T2, A2, R2, AO2 = P, T, A, region, ao  # brez teksture: brez cepljenja po UV šivih (gladke normale)
    parts.insert(0, dict(name='body', P=P2, UV=None, T=T2, A=A2, R=R2.astype(np.uint8), AO=AO2, MD=FDu, mat=dict(color=WHITE, rough=.5, body=True)))
    print('telo', len(P2), 'oglišč', len(T2), 'trikotnikov')
    # ---------------- zapis ----------------
    grip = {sd: dict(p=np.round(M(g['p']) - pos[sd + 'Hand'], 5).tolist(), axis=np.round(g['axis'], 5).tolist(), n=np.round(g['n'], 5).tolist()) for sd, g in GRIP.items()}
    head = {'v': 3, 'grip': grip, 'bones': [{'name': b, 'parent': PARENT[b], 'pos': np.round(pos[b], 5).tolist()} for b in APP], 'regions': REGIONS,
            'parts': [], 'source': 'MakeHuman base mesh, targets, rig, skins, hair, eyes, eyebrows, eyelashes, shoes (CC0)'}
    blobs = []
    for pt in parts:
        P, T, A = pt['P'].astype(np.float32), pt['T'].astype(np.uint32), pt['A']
        Nn = normals(P.astype(np.float64), T).astype(np.float32)
        order = np.argsort(-A, 1)[:, :4]; wts = np.take_along_axis(A, order, 1); wts /= wts.sum(1, keepdims=True) + 1e-12
        rec = dict(name=pt['name'], nv=len(P), nf=len(T), uv=pt['UV'] is not None, region='R' in pt, ao='AO' in pt, morph='MD' in pt, mat=pt['mat'])
        head['parts'].append(rec)
        b = [P.tobytes(), Nn.tobytes()]
        if rec['uv']: b.append(pt['UV'].astype(np.float32).tobytes())
        b += [T.tobytes(), order.astype(np.uint8).tobytes(), (wts * 255).round().astype(np.uint8).tobytes()]
        if rec['region']: b.append(pt['R'].tobytes())
        if rec['ao']: b.append((pt['AO'] * 255).round().astype(np.uint8).tobytes())
        if rec['morph']:
            MD = pt['MD'].astype(np.float32)
            Nm = normals((P + MD).astype(np.float64), T).astype(np.float32)
            b += [MD.tobytes(), (Nm - Nn).tobytes()]
        blobs.append(b)
    hj = json.dumps(head).encode(); hj += b' ' * ((4 - len(hj) % 4) % 4)
    out = os.path.join(OUTDIR, 'human.bin')
    with open(out, 'wb') as f:
        f.write(b'FPAV'); f.write(struct.pack('<I', len(hj))); f.write(hj)
        for b in blobs:
            for x in b:
                f.write(x); f.write(b'\0' * ((4 - len(x) % 4) % 4))
    print('->', out, os.path.getsize(out), 'B; višina', round(float(parts[0]['P'][:, 1].max()), 3), 'm')

main()
