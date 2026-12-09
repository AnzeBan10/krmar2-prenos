"""Realističen 3D avatar FitPro iz odprte človeške mreže MakeHuman (CC0).

Postopek: osnovna mreža MakeHuman + oblike (mlad moški, največ mišic, nizek % maščobe, V-oblika, večje
prsi/roke/noge) -> glava brez obraza (zglajena kot pri referenci) -> okostje aplikacije (uteži MakeHuman
zložene na naše kosti) -> mišične regije za zeleno barvanje -> senčenje žlebov med mišicami -> avatar.bin

Podatki:  git clone --depth 1 --filter=blob:none --sparse https://github.com/makehumancommunity/makehuman.git mh
          (cd mh && git sparse-checkout set makehuman/data/3dobjs makehuman/data/rigs makehuman/data/targets)
Zagon:    python3 tools/avatar/build_mh_avatar.py <pot/do/mh/makehuman/data> [izhod.bin]
"""
import sys, os, json, struct
import numpy as np
SMIT = int(os.environ.get('SMIT', 30))

DATA = sys.argv[1] if len(sys.argv) > 1 else '/tmp/mhsrc/mh/makehuman/data'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'www/models3d/avatar.bin'

# ---------- oblike telesa (target, utež) ----------
TARGETS = [
    ('macrodetails/caucasian-male-young', 1.0),
    ('macrodetails/universal-male-young-maxmuscle-averageweight', .55),
    ('macrodetails/universal-male-young-maxmuscle-minweight', .45),
    ('macrodetails/proportions/male-young-maxmuscle-averageweight-idealproportions', .55),
    ('macrodetails/proportions/male-young-maxmuscle-minweight-idealproportions', .45),
    ('torso/torso-vshape-incr', .8),
    ('torso/torso-muscle-pectoral-incr', .7),
    ('torso/torso-muscle-dorsi-incr', .8),
    ('stomach/stomach-tone-incr', 1.0),
    ('measure/measure-shoulder-dist-incr', .45),
    ('measure/measure-waist-circ-decr', .35),
    ('measure/measure-neck-circ-incr', .5),
    ('measure/measure-neck-height-decr', .4),
    ('measure/measure-upperarm-circ-incr', .8),
    ('measure/measure-bust-circ-incr', .35),
    ('measure/measure-thigh-circ-incr', .5),
    ('measure/measure-calf-circ-incr', .6),
    ('measure/measure-frontchest-dist-incr', .3),
]
for sd in 'lr':
    TARGETS += [(f'armslegs/{sd}-upperarm-muscle-incr', 1.0), (f'armslegs/{sd}-upperarm-shoulder-muscle-incr', 1.0),
                (f'armslegs/{sd}-lowerarm-muscle-incr', 1.0), (f'armslegs/{sd}-upperleg-muscle-incr', 1.0),
                (f'armslegs/{sd}-lowerleg-muscle-incr', 1.0), (f'armslegs/{sd}-upperarm-fat-decr', .6),
                (f'armslegs/{sd}-upperleg-fat-decr', .5), (f'armslegs/{sd}-lowerleg-fat-decr', .4)]

REGIONS = ['none', 'chest', 'delts', 'rear_delts', 'traps', 'lats', 'lower_back', 'biceps', 'triceps', 'forearms',
           'abs', 'obliques', 'glutes', 'quads', 'hamstrings', 'calves']
RI = {r: i for i, r in enumerate(REGIONS)}
FACE = ('jaw', 'oris', 'levator', 'oculi', 'orbicularis', 'risorius', 'temporalis', 'eye', 'special', 'tongue')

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
    if n in ('wrist',) or n.startswith(('metacarpal', 'finger')): return s + 'Hand'
    if n.startswith('upperleg'): return s + 'UpLeg'
    if n.startswith('lowerleg'): return s + 'Leg'
    if n == 'foot': return s + 'Foot'
    if n.startswith('toe'): return s + 'ToeBase'
    raise KeyError(b)

def load_obj(path):
    V, F, grp = [], [], None
    for ln in open(path):
        if ln.startswith('v '): V.append([float(x) for x in ln.split()[1:4]])
        elif ln.startswith('g '): grp = ln.split()[1]
        elif ln.startswith('f ') and grp == 'body': F.append([int(t.split('/')[0]) - 1 for t in ln.split()[1:]])
    return np.array(V), F

def load_target(name):
    d = {}
    for ln in open(os.path.join(DATA, 'targets', name + '.target')):
        if ln[0] in '#\n': continue
        p = ln.split(); d[int(p[0])] = [float(x) for x in p[1:4]]
    idx = np.array(list(d.keys())); return idx, np.array(list(d.values()))

def neighbors(nv, tris):
    nb = [set() for _ in range(nv)]
    for a, b, c in tris: nb[a] |= {b, c}; nb[b] |= {a, c}; nb[c] |= {a, b}
    return [np.array(sorted(s) or [i], dtype=int) for i, s in enumerate(nb)]

def subdivide(P, tris, acc, face):
    em = {}; newp = []; newa = []; newf = []
    def mid(a, b):
        k = (a, b) if a < b else (b, a)
        if k not in em:
            em[k] = len(P) + len(newp); newp.append((P[a] + P[b]) / 2); newa.append((acc[a] + acc[b]) / 2); newf.append(face[a] and face[b])
        return em[k]
    T = []
    for a, b, c in tris:
        ab, bc, ca = mid(a, b), mid(b, c), mid(c, a)
        T += [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]
    return np.concatenate([P, newp]), np.array(T), np.concatenate([acc, newa]), np.concatenate([face, newf])

def replace_head(P, tris, acc, pos, BI, headish):
    hj = pos['Head']; yh, zh = hj[1], hj[2]
    # rez: zadaj malo pod sklepom glave, spredaj nižje (pod brado)
    ycut = yh - .07
    rm = (P[:, 1] > ycut - .055 * np.clip((P[:, 2] - zh - .01) / .05, 0, 1)) & (P[:, 0] ** 2 + (P[:, 2] - zh) ** 2 < .13 ** 2)
    top_y = P[headish > .5][:, 1].max()
    keep = ~rm
    tk = tris[keep[tris].all(1)]
    newi = -np.ones(len(P), int); newi[keep] = np.arange(keep.sum())
    P2 = P[keep]; acc2 = acc[keep]; tk = newi[tk]
    # robni obroč
    from collections import Counter, defaultdict
    ec = Counter(); 
    for a, b, c in tk:
        for e in ((a, b), (b, c), (c, a)): ec[tuple(sorted(e))] += 1
    bed = [e for e, n in ec.items() if n == 1]
    adj = defaultdict(list)
    for a, b in bed: adj[a].append(b); adj[b].append(a)
    loops, seen = [], set()
    for st in adj:
        if st in seen: continue
        loop = [st]; seen.add(st); prev, cur = None, st
        while True:
            nxt = [x for x in adj[cur] if x != prev and x not in seen]
            if not nxt: break
            prev, cur = cur, nxt[0]; loop.append(cur); seen.add(cur)
        loops.append(loop)
    bv = set(v for v in adj if P2[v, 1] > ycut - .06 and P2[v, 0] ** 2 + (P2[v, 2] - zh) ** 2 < .16 ** 2)
    # prehodi rob po robovih (zaprta zanka)
    st = next(iter(bv)); ring = [st]; prev = None; cur = st
    while True:
        nxt = [x for x in adj[cur] if x != prev and x in bv]
        if not nxt or nxt[0] == st: break
        prev, cur = cur, nxt[0]; ring.append(cur)
    loops = []
    print('rob vratu', len(ring), 'od', len(bv))
    cx, cz = P2[ring, 0].mean(), P2[ring, 2].mean()
    ang = np.unwrap(np.arctan2(P2[ring, 0] - cx, P2[ring, 2] - cz))
    if ang[-1] < ang[0]: ring = ring[::-1]; ang = -ang[::-1]
    k0 = int(np.argmin(np.mod(ang + np.pi, 2 * np.pi))); ring = ring[k0:] + ring[:k0]
    ang = np.unwrap(np.arctan2(P2[ring, 0] - cx, P2[ring, 2] - cz))
    ang = ang - 2 * np.pi * np.floor((ang[0] + np.pi) / (2 * np.pi))
    ang = np.maximum.accumulate(ang)  # monotono za zadrgo
    yy = P2[ring, 1].copy()
    for _ in range(8): yy = .25 * np.roll(yy, 1) + .5 * yy + .25 * np.roll(yy, -1)
    P2[ring, 1] = yy  # zgladi žagast rob
    B = P2[ring]
    # nova glava: »jajce« z rahlo ožjo čeljustjo spredaj
    c = np.array([0, yh + .018, zh + .012])
    ry = top_y - .012 - c[1]; rx = .072; rz = .094
    0 and print('DBG yh', round(yh,3), 'zh', round(zh,3), 'top', round(top_y,3), 'c', c.round(3), 'ry', round(ry,3), 'ring y', B[:,1].min().round(3), B[:,1].max().round(3), 'x', B[:,0].min().round(3), B[:,0].max().round(3), 'z', B[:,2].min().round(3), B[:,2].max().round(3), 'n', len(B), 'loops', [len(l) for l in loops])
    def egg(th, ph):
        x = np.sin(th) * np.cos(ph); z = np.cos(th) * np.cos(ph); y = np.sin(ph)
        sx = rx * (1 - .18 * np.clip(-y, 0, 1) * (z > 0)) ; sz = rz * (1 + .06 * np.clip(-y, 0, 1) * (z > 0))
        return c + np.stack([x * sx, y * ry * np.where(y >= 0, 1, .95), z * sz], -1)
    M = 24; NA = 64
    base = len(P2)
    up = np.array([0, 1., 0])
    def r_egg(d):
        lo = np.clip(-d[:, 1] * 1.5, 0, 1); fr = np.clip((d[:, 2] + .1) / .5, 0, 1)
        jaw = 1 - .14 * lo * fr
        sy = np.where(d[:, 1] >= 0, ry, ry * .9)
        szz = rz * (1 - .22 * lo * fr)
        return 1 / np.sqrt((d[:, 0] / (rx * jaw)) ** 2 + (d[:, 1] / sy) ** 2 + (d[:, 2] / szz) ** 2)
    # pravilen obroč vratu (enakomerni koti, zglajen polmer)
    rad0 = np.hypot(B[:, 0] - cx, B[:, 2] - cz)
    th = np.linspace(-np.pi, np.pi, NA, endpoint=False)
    aa = np.concatenate([ang - 2 * np.pi, ang, ang + 2 * np.pi]); rr = np.tile(rad0, 3)
    rad = np.interp(th, aa, rr)
    for _ in range(6): rad = .25 * np.roll(rad, 1) + .5 * rad + .25 * np.roll(rad, -1)
    yr = np.interp(th, aa, np.tile(B[:, 1], 3)); ytop = B[:, 1].max() + .012
    rings = []
    NK = 4
    for k in range(NK):
        rk = rad * (1 + .004 * k)
        f = (k + 1) / NK
        yk = (yr + .006) * (1 - f) + (ytop + .01 * k) * f
        rings.append(np.stack([cx + np.sin(th) * rk, yk, cz + np.cos(th) * rk], 1))
    B2 = rings[-1]
    U0 = B2 - c; R0 = np.linalg.norm(U0, axis=1); U0 /= R0[:, None]
    om = np.arccos(np.clip(U0 @ up, -1, 1))
    for j in range(1, M):
        t = j / M
        a1 = np.sin((1 - t) * om) / np.sin(om); a2 = np.sin(t * om) / np.sin(om)
        D = a1[:, None] * U0 + a2[:, None] * up; D /= np.linalg.norm(D, axis=1, keepdims=True)
        sblend = np.clip(t / .45, 0, 1); sblend = sblend * sblend * (3 - 2 * sblend)
        r = R0 * (1 - sblend) + r_egg(D) * sblend
        rings.append(c + D * r[:, None])
    newP = np.concatenate(rings + [c[None] + np.array([[0, ry, 0]])])
    nR = len(rings)
    T = []
    # zadrga: prvotni rob (urejen po kotu) -> prvi pravilni obroč
    A = list(ring); Aang = list(ang); Bi = list(base + np.arange(NA)); Bang = list(th)
    A.append(A[0]); Aang.append(Aang[0] + 2 * np.pi); Bi.append(Bi[0]); Bang.append(Bang[0] + 2 * np.pi)
    # poravnaj začetka
    i = k = 0
    while i < len(A) - 1 or k < len(Bi) - 1:
        if k >= len(Bi) - 1 or (i < len(A) - 1 and Aang[i + 1] < Bang[k + 1]):
            T.append([A[i], A[i + 1], Bi[k]]); i += 1
        else:
            T.append([A[i], Bi[k + 1], Bi[k]]); k += 1
    for j in range(nR - 1):
        r0 = base + j * NA + np.arange(NA); r1 = r0 + NA
        for q in range(NA):
            T += [[r0[q], r0[(q + 1) % NA], r1[(q + 1) % NA]], [r0[q], r1[(q + 1) % NA], r1[q]]]
    topi = base + nR * NA; rl = base + (nR - 1) * NA + np.arange(NA)
    for q in range(NA): T.append([rl[q], rl[(q + 1) % NA], topi])
    T = np.array(T)
    idx_ring = [np.array(ring)] + [base + j * NA + np.arange(NA) for j in range(nR)]
    nB = NA
    # usmeritev: zadrga mora rob A_i->A_i+1 uporabiti v nasprotni smeri kot telo
    Pall = np.concatenate([P2, newP])
    body_dir = set()
    for t in tk:
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])): body_dir.add((a, b))
    if (ring[0], ring[1]) in body_dir: pass  # zadrga uporablja (A_i, A_i+1) -> v nasprotju s telom, kar je prav le, če telo ima (A_i+1, A_i)
    if (ring[0], ring[1]) in body_dir: T = T[:, ::-1]
    tris2 = np.concatenate([tk, T])
    # zapri morebitne preostale luknjice (pahljača)
    extra = []
    for l in loops:
        if l is ring or len(l) < 3: continue
        ci = len(Pall) + len(extra); extra.append(P2[l].mean(0))
        for k in range(len(l)): tris2 = np.concatenate([tris2, [[l[k], l[(k + 1) % len(l)], ci]]])
    if extra:
        Pall = np.concatenate([Pall, np.array(extra)]); newP = np.concatenate([newP, np.array(extra)])
    accN = np.zeros((len(newP), acc.shape[1])); accN[:, BI['Head']] = 1
    accN[:nB, BI['Head']] = .6; accN[:nB, BI['Neck']] = .4
    acc2 = np.concatenate([acc2, accN])
    nb = neighbors(len(Pall), tris2)
    # zgladi šiv: obroč, prvih nekaj novih obročev in bližnja oglišča vratu
    seam = np.concatenate(idx_ring[:16])
    Bc = Pall[idx_ring[0]]
    d = np.min(np.linalg.norm(P2[:, None, :] - Bc[None, ::2, :], axis=2), axis=1)
    near = np.where(d < .035)[0]
    sm = np.unique(np.concatenate([seam, near]))
    for it in range(SMIT):
        avg = np.array([Pall[nb[i]].mean(0) for i in sm])
        lam = .5 if it % 2 == 0 else -.53
        Pall[sm] += lam * (avg - Pall[sm])
    return Pall, tris2, acc2, base, nb

def main():
    V, Fq = load_obj(os.path.join(DATA, '3dobjs/base.obj'))
    for name, w in TARGETS:
        i, d = load_target(name); V[i] += w * d
    skel = json.load(open(os.path.join(DATA, 'rigs/default.mhskel')))
    J = {k: V[v].mean(0) for k, v in skel['joints'].items()}
    head_of = lambda b: J[skel['bones'][b]['head']]
    tail_of = lambda b: J[skel['bones'][b]['tail']]
    # samo telo
    used = sorted({i for f in Fq for i in f})
    remap = -np.ones(len(V), int); remap[used] = np.arange(len(used))
    tris = []
    for f in Fq:
        f = [remap[i] for i in f]
        tris.append(f[:3])
        if len(f) == 4: tris.append([f[0], f[2], f[3]])
    tris = np.array(tris)
    P = V[used].copy()
    vol = np.einsum('ij,ij->i', P[tris[:, 0]], np.cross(P[tris[:, 1]], P[tris[:, 2]])).sum()
    if vol < 0: tris = tris[:, ::-1].copy()  # vsi trikotniki navzven (CCW)
    print('prostornina', round(vol, 2), '-> obrnjeno' if vol < 0 else '')
    # enote: decimetri -> metri, stopala na tleh
    P *= .1; ymin = P[:, 1].min(); P[:, 1] -= ymin
    fix = lambda x: (x * .1 - np.array([0, ymin, 0]))
    # uteži MakeHuman -> naše kosti
    W = json.load(open(os.path.join(DATA, 'rigs/default_weights.mhw')))['weights']
    APP = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'HeadTop']
    for s in ('Left', 'Right'): APP += [s + x for x in ('Shoulder', 'Arm', 'ForeArm', 'Hand', 'HandEnd', 'UpLeg', 'Leg', 'Foot', 'ToeBase')]
    BI = {b: i for i, b in enumerate(APP)}
    acc = np.zeros((len(P), len(APP)))
    face_w = np.zeros(len(P)); headish = np.zeros(len(P))
    for b, lst in W.items():
        ab = BI[mh_to_app(b)]; n = b[:-2] if b[-2:] in ('.L', '.R') else b
        for vi, w in lst:
            r = remap[vi]
            if r < 0: continue
            acc[r, ab] += w
            if n.startswith(FACE): face_w[r] += w
            if n == 'head' or n.startswith(FACE): headish[r] += w
    acc /= acc.sum(1, keepdims=True) + 1e-12
    # okostje aplikacije (položaji sklepov iz MakeHuman)
    L = lambda b: fix(head_of(b))
    pos = {'Hips': L('root') * .5 + (L('upperleg01.L') + L('upperleg01.R')) * .25, 'Spine': L('spine04'), 'Spine1': L('spine03'), 'Spine2': L('spine02'),
           'Neck': L('neck01'), 'Head': L('head'), 'HeadTop': fix(tail_of('head'))}
    pos['Hips'][0] = 0
    for s, m in (('Left', 'L'), ('Right', 'R')):
        pos.update({s + 'Shoulder': L(f'clavicle.{m}'), s + 'Arm': L(f'upperarm01.{m}'), s + 'ForeArm': L(f'lowerarm01.{m}'), s + 'Hand': L(f'wrist.{m}'),
                    s + 'HandEnd': L(f'finger3-1.{m}'), s + 'UpLeg': L(f'upperleg01.{m}'), s + 'Leg': L(f'lowerleg01.{m}'), s + 'Foot': L(f'foot.{m}'),
                    s + 'ToeBase': fix(tail_of(f'foot.{m}'))})
    PARENT = {'Hips': None, 'Spine': 'Hips', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck', 'HeadTop': 'Head'}
    for s in ('Left', 'Right'):
        PARENT.update({s + 'Shoulder': 'Spine2', s + 'Arm': s + 'Shoulder', s + 'ForeArm': s + 'Arm', s + 'Hand': s + 'ForeArm', s + 'HandEnd': s + 'Hand',
                       s + 'UpLeg': 'Hips', s + 'Leg': s + 'UpLeg', s + 'Foot': s + 'Leg', s + 'ToeBase': s + 'Foot'})
    # preveri smer: lik gleda proti +Z, levi bok na +X
    assert pos['LeftArm'][0] > 0, 'levi bok bi moral biti na +X'
    nose_z = P[headish > .5][:, 2].max(); back_z = P[headish > .5][:, 2].min()
    assert nose_z - pos['Head'][2] > pos['Head'][2] - back_z - .02, 'lik ne gleda proti +Z'
    # glava brez obraza (kot pri referenci): odrežemo glavo MakeHuman in prišijemo novo gladko glavo lutke
    P, tris, acc, region_keep, nb = replace_head(P, tris, acc, pos, BI, headish)
    face = np.zeros(len(P), bool); face[region_keep:] = True
    # razdelitev (vsak trikotnik -> 4) za finejšo mišično definicijo
    P, tris, acc, face = subdivide(P, tris, acc, face)
    nb = neighbors(len(P), tris)
    for it in range(6):
        avg = np.array([P[nb[i]].mean(0) for i in range(len(P))])
        P += (.5 if it % 2 == 0 else -.53) * (avg - P)
    # normale
    def normals(P):
        fn = np.cross(P[tris[:, 1]] - P[tris[:, 0]], P[tris[:, 2]] - P[tris[:, 0]])
        n = np.zeros_like(P); [np.add.at(n, tris[:, k], fn) for k in range(3)]
        return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
    N = normals(P)
    # mišične regije
    dom = acc.argmax(1); region = np.zeros(len(P), np.uint8)
    for i in range(len(P)):
        b = APP[dom[i]]; s = b.replace('Left', '').replace('Right', ''); p = P[i]; n = N[i]
        side = 'Left' if 'Left' in b else 'Right'
        front, back = n[2] > .15, n[2] < -.15
        def t_on(a, c):
            A, C = pos[a], pos[c]; ab = C - A; return np.clip(np.dot(p - A, ab) / np.dot(ab, ab), 0, 1)
        r = 'none'
        if s == 'Arm':
            t = t_on(side + 'Arm', side + 'ForeArm')
            # sprednja/zadnja stran nadlakti glede na smer roke
            ax = pos[side + 'ForeArm'] - pos[side + 'Arm']; ax /= np.linalg.norm(ax)
            nz = n[2] - ax[2] * np.dot(n, ax)
            if t < .3: r = 'rear_delts' if nz < -.25 else 'delts'
            else: r = 'biceps' if nz > .1 else 'triceps' if nz < -.1 else ('biceps' if t > .5 else 'delts')
        elif s == 'Shoulder':
            r = 'traps' if p[1] > pos[side + 'Arm'][1] - .01 and n[2] < .3 else ('chest' if front else 'delts')
        elif s == 'ForeArm': r = 'forearms'
        elif s == 'Spine2':
            ax = abs(p[0])
            if front: r = 'chest' if p[1] > pos['Spine2'][1] - .05 else ('obliques' if ax > .09 else 'abs')
            elif back: r = 'traps' if (ax < .08 and p[1] > pos['Spine2'][1] - .02) or p[1] > pos['Spine2'][1] + .08 else 'lats'
            else: r = 'lats' if p[1] < pos['Spine2'][1] + .06 else 'delts'
        elif s == 'Spine1':
            ax = abs(p[0])
            if front: r = 'obliques' if ax > .085 else 'abs'
            elif back: r = 'lower_back' if ax < .06 else 'lats'
            else: r = 'obliques'
        elif s == 'Spine':
            ax = abs(p[0])
            if front: r = 'obliques' if ax > .09 else 'abs'
            elif back: r = 'lower_back'
            else: r = 'obliques'
        elif s == 'Neck': r = 'traps' if back or abs(p[0]) > .05 else 'none'
        elif s == 'Hips': r = 'glutes' if back and p[1] < pos['Hips'][1] + .06 else ('abs' if front and p[1] > pos['Hips'][1] + .03 and abs(p[0]) < .08 else 'none')
        elif s == 'UpLeg':
            t = t_on(side + 'UpLeg', side + 'Leg')
            if back: r = 'glutes' if t < .22 else 'hamstrings'
            elif front: r = 'quads' if t > .08 else 'none'
            else:
                lat = (p[0] - pos[side + 'UpLeg'][0]) * (1 if side == 'Left' else -1)
                r = 'quads' if lat > 0 else ('hamstrings' if n[2] < 0 else 'quads')
        elif s == 'Leg':
            t = t_on(side + 'Leg', side + 'Foot')
            r = 'calves' if n[2] < .25 and t < .75 else 'none'
        region[i] = RI[r]
    # zgladi regije (manj nazobčane meje): večinski glas sosedov
    for _ in range(3):
        newr = region.copy()
        for i in range(len(P)):
            v = np.bincount(region[nb[i]], minlength=len(REGIONS)); v[region[i]] += 1
            newr[i] = v.argmax()
        region = newr
    # žlebovi med mišicami (definicija kot pri referenci)
    gw = np.zeros(len(P))
    for i in range(len(P)):
        if (region[nb[i]] != region[i]).any(): gw[i] = 1
    ab = region == RI['abs']
    if ab.any():
        ya = P[ab, 1]; y_lo, y_hi = np.percentile(ya, 8), np.percentile(ya, 97)
        lines = [y_lo + (y_hi - y_lo) * f for f in (.3, .55, .78)]
        for i in np.where(ab)[0]:
            if abs(P[i, 0]) < .005: gw[i] = max(gw[i], .9)
            for yl in lines:
                if abs(P[i, 1] - yl) < .0045 and abs(P[i, 0]) < .075: gw[i] = max(gw[i], .85)
    gw[face] = 0
    for _ in range(3): gw = np.array([.4 * gw[i] + .6 * gw[nb[i]].mean() for i in range(len(P))])

    P -= N * (gw * .0055)[:, None]
    N = normals(P)
    # senčenje žlebov: konkavnost (laplace · normala), zglajeno
    lap = np.array([P[nb[i]].mean(0) - P[i] for i in range(len(P))])
    conc = (lap * N).sum(1)  # >0 = vdolbina
    for _ in range(2): conc = np.array([.5 * conc[i] + .5 * conc[nb[i]].mean() for i in range(len(P))])
    ao = np.clip(1 - conc / (np.percentile(np.abs(conc), 96) + 1e-9) * .5, .5, 1.0)
    ao[face] = np.maximum(ao[face], .93)
    if os.environ.get('NOAO'): ao[:] = 1
    # uteži: 4 največje
    order = np.argsort(-acc, 1)[:, :4]
    idx = order.astype(np.uint8); wts = np.take_along_axis(acc, order, 1)
    wts /= wts.sum(1, keepdims=True)
    bones = [{'name': b, 'parent': PARENT[b], 'pos': np.round(pos[b], 5).tolist()} for b in APP]
    head = {'v': 2, 'bones': bones, 'regions': REGIONS, 'nv': int(len(P)), 'nf': int(len(tris)), 'ao': True,
            'source': 'MakeHuman base mesh + targets + default rig (CC0)'}
    hj = json.dumps(head).encode(); hj += b' ' * ((4 - len(hj) % 4) % 4)
    with open(OUT, 'wb') as f:
        f.write(b'FPAV'); f.write(struct.pack('<I', len(hj))); f.write(hj)
        f.write(P.astype(np.float32).tobytes()); f.write(N.astype(np.float32).tobytes())
        f.write(tris.astype(np.uint16 if len(P) < 65536 else np.uint32).tobytes())
        f.write(idx.tobytes()); f.write((wts * 255).round().astype(np.uint8).tobytes()); f.write(region.tobytes())
        f.write((ao * 255).round().astype(np.uint8).tobytes())
    print('oglišč', len(P), 'trikotnikov', len(tris), 'višina', round(P[:, 1].max(), 3), 'm ->', OUT, os.path.getsize(OUT))

main()
