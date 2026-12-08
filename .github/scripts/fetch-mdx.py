# Prenese slike in animacije vaj z muscledex.app v www/media/mdx (vključeno v APK)
import json, os, subprocess, sys
root = os.path.dirname(os.path.abspath(__file__))
m = json.load(open(os.path.join(root, 'mdx-map.json')))
out = sys.argv[1] if len(sys.argv) > 1 else 'www/media/mdx'
os.makedirs(out, exist_ok=True)
UA = 'Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile Safari/537.36'
ok = {}
def get(url, dst):
    r = subprocess.run(['curl', '-sfL', '-A', UA, '--retry', '2', url, '-o', dst])
    return r.returncode == 0 and os.path.getsize(dst) > 200
for ex, v in m.items():
    entry = {}
    if v.get('url') and get('https://muscledex.app' + v['url'], f'{out}/{ex}.avif'):
        entry['img'] = f'media/mdx/{ex}.avif'; entry['w'] = v['w']; entry['h'] = v['h']
    if v.get('loop'):
        for cand in ['/app/pics/motion/' + v['loop'], '/app/pics/' + v['loop'], '/app/pics/m/' + v['loop']]:
            if get('https://muscledex.app' + cand, f'{out}/{ex}.loop.avif'):
                entry['loop'] = f'media/mdx/{ex}.loop.avif'; break
    if entry: ok[ex] = entry
    print(ex, entry)
json.dump(ok, open(f'{out}/index.json', 'w'))
print('skupaj', len(ok))
