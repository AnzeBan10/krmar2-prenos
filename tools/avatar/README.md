# 3D avatar FitPro

`www/models3d/avatar.bin` zgradi `build_mh_avatar.py` iz odprte človeške mreže **MakeHuman** (CC0):
mlad moški z največ mišicami, V-oblika, večje prsi/roke/noge, glava brez obraza (kot referenca
`reference/four_views_reference.png`), okostje aplikacije, mišične regije za zeleno barvanje in žlebovi med mišicami.

```
git clone --depth 1 --filter=blob:none --sparse https://github.com/makehumancommunity/makehuman.git mh
cd mh && git sparse-checkout set makehuman/data/3dobjs makehuman/data/rigs makehuman/data/targets && cd ..
pip install numpy
python3 tools/avatar/build_mh_avatar.py mh/makehuman/data www/models3d/avatar.bin
```
Oblike telesa se nastavijo v seznamu `TARGETS` na vrhu skripte.
