# 3D človek FitPro

`www/models3d/human.bin` (+ teksture) zgradi `build_human.py` iz odprtih sredstev **MakeHuman** (CC0):
bel mišičast moški (kot kip) s pravim obrazom, brez las, z izrazitimi mišicami (žlebovi, trebušne ploščice), športnimi copati
in kratkimi športnimi hlačami. Zgoraj je gol, da se med vajo vidijo zeleno obarvane mišice.

1. Osnova (mreža, oblike, okostje, oči):
   `git clone --depth 1 --filter=blob:none --sparse https://github.com/makehumancommunity/makehuman.git mh`
   `cd mh && git sparse-checkout set makehuman/data/3dobjs makehuman/data/rigs makehuman/data/targets makehuman/data/eyes`
2. Sistemska sredstva (koža, lasje, oblačila): delovni tok `.github/workflows/mh-assets.yml` jih objavi v izdaji `mh-assets`
   (vir: makehuman_system_assets_cc0.zip). Razpakiraj v mapo, npr. `mha/`.
3. `pip install numpy pillow` in `python3 tools/avatar/build_human.py mh/makehuman/data mha www/models3d`

Postava se nastavi v seznamu `TARGETS`, dodatki (lasje, copati, obrvi) v klicih `proxy(...)`.
