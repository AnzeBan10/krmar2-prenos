// Baza vaj: opisi, animacije (ključne poze) in pravila za AI preverjanje tehnike
// Kinematika: glej animator.js (0°=dol, 90°=naprej, 180°=gor)

export const EQUIPMENT = {
  none: { name: 'Brez opreme', icon: '🤸' },
  mat: { name: 'Podloga', icon: '🧘' },
  dumbbell: { name: 'Ročke (uteži)', icon: '🏋️' },
  barbell: { name: 'Olimpijska palica', icon: '🏋️‍♂️' },
  kettlebell: { name: 'Kettlebell (girja)', icon: '🔔' },
  pullup_bar: { name: 'Drog za zgibe', icon: '🪜' },
  bench: { name: 'Klop', icon: '🛋️' },
  bike: { name: 'Sobno kolo', icon: '🚴' },
  treadmill: { name: 'Tekoča steza', icon: '🏃' },
  machine: { name: 'Fitnes naprave (kabel, preša)', icon: '🏢' },
};

export const MUSCLES = {
  legs: 'Noge', glutes: 'Zadnjica', chest: 'Prsi', back: 'Hrbet', shoulders: 'Ramena',
  biceps: 'Biceps', triceps: 'Triceps', core: 'Trebuh / jedro', calves: 'Meča', cardio: 'Kondicija',
};

// pogoste poze
const ST = 177; // višina gležnja pri stoji
const stand = (extra = {}) => ({ hip: [100, 104], torso: 180, legN: { t: [104, ST] }, legF: { t: [98, ST] }, armN: { a: 4, b: 4 }, armF: { a: -4, b: -2 }, ...extra });
const front = (extra = {}) => ({ view: 'front', hip: [100, 104], armL: { a: -8, b: -4 }, legL: { a: -4, b: -2 }, ...extra });

export const EXERCISES = [
  {
    id: 'squat', name: 'Počep', eq: [], muscles: ['legs', 'glutes', 'core'], level: 1, type: 'reps', cam: 'side', met: 5,
    steps: ['Stopala v širini ramen, prsti rahlo navzven.', 'Boke potisni nazaj in navzdol, kot da sedaš na stol.', 'Spusti se, dokler stegna niso vzporedna s tlemi.', 'Pete ostanejo na tleh, kolena sledijo prstom.', 'Skozi pete se potisni nazaj gor in na vrhu stisni zadnjico.'],
    mistakes: ['Kolena padajo navznoter', 'Pete se dvigujejo od tal', 'Pretiran predklon trupa', 'Premalo globok počep'],
    anim: { frames: [
      { p: stand({ armN: { a: 30, b: 40 }, armF: { a: 25, b: 35 } }), d: 900, hold: 250, label: 'Vdih – spuščaj se' },
      { p: { hip: [80, 146], torso: 142, legN: { t: [104, ST] }, legF: { t: [98, ST] }, armN: { a: 100, b: 98 }, armF: { a: 96, b: 94 } }, d: 800, hold: 250, label: 'Izdih – potisni gor' },
    ] },
    track: { metric: 'knee', dir: -1, start: 155, end: 110, target: 100, targetMsg: 'Počepni globlje – stegna vzporedno s tlemi', returnMsg: 'Na vrhu se popolnoma zravnaj',
      rules: [{ phase: 'down', check: 'torsoLean', max: 55, msg: 'Prsi gor – ne nagibaj se preveč naprej' }] },
  },
  {
    id: 'pushup', name: 'Sklece', eq: [], muscles: ['chest', 'triceps', 'shoulders', 'core'], level: 2, type: 'reps', cam: 'side', met: 8,
    steps: ['Dlani postavi malo širše od ramen.', 'Telo naj bo v ravni liniji od glave do pet.', 'Stisni trebuh in zadnjico.', 'Spuščaj se, dokler prsi skoraj ne dotaknejo tal; komolci pod kotom ~45°.', 'Potisni se nazaj gor do iztegnjenih rok.'],
    mistakes: ['Povešeni boki', 'Boki previsoko (»šotor«)', 'Komolci široko vstran', 'Premajhen obseg giba'],
    anim: { frames: [
      { p: { hip: [113, 144], torso: 110, legN: { t: [44, 170], bend: -1 }, footN: -20, armN: { t: [163, 180], bend: -1 } }, d: 800, hold: 200, label: 'Vdih – spuščaj se' },
      { p: { hip: [117, 158], torso: 99, legN: { t: [44, 170], bend: -1 }, footN: -20, armN: { t: [163, 180], bend: -1 } }, d: 700, hold: 200, label: 'Izdih – potisni gor' },
    ] },
    track: { metric: 'elbow', dir: -1, start: 145, end: 105, target: 95, targetMsg: 'Spusti se nižje', returnMsg: 'Na vrhu popolnoma iztegni roke',
      require: { check: 'bodyTilt', max: 45, msg: 'Postavi se v položaj za sklece (bočno proti kameri)' },
      rules: [{ phase: 'always', check: 'hipSag', max: 0.12, msg: 'Ne povešaj bokov – stisni trebuh' }, { phase: 'always', check: 'hipPike', max: 0.15, msg: 'Spusti boke – telo v ravni liniji' }] },
  },
  {
    id: 'lunge', name: 'Izpadni korak', eq: [], muscles: ['legs', 'glutes'], level: 1, type: 'reps', cam: 'side', met: 5,
    steps: ['Stoj pokončno, roke na bokih.', 'Naredi velik korak naprej.', 'Spuščaj zadnje koleno proti tlom, dokler oba kolena nista pod ~90°.', 'Trup ostane pokončen.', 'Odrini se s sprednjo nogo nazaj v začetni položaj. Menjaj nogi.'],
    mistakes: ['Sprednje koleno daleč čez prste', 'Nagib trupa naprej', 'Prekratek korak'],
    anim: { frames: [
      { p: stand({ armN: { t: 'hipF', bend: -1 }, armF: { t: 'hipF', bend: -1 } }), d: 800, hold: 200, label: 'Korak naprej' },
      { p: { hip: [98, 136], torso: 180, legN: { t: [132, ST] }, legF: { t: [58, 171] }, footF: 50, armN: { t: 'hipF', bend: -1 }, armF: { t: 'hipF', bend: -1 } }, d: 800, hold: 250, label: 'Spusti zadnje koleno' },
    ] },
    track: { metric: 'kneeMin', dir: -1, start: 155, end: 115, target: 105, targetMsg: 'Spusti se nižje – koleni pod 90°', returnMsg: 'Vrni se v pokončen položaj',
      rules: [{ phase: 'down', check: 'torsoLean', max: 30, msg: 'Trup drži pokončno' }] },
  },
  {
    id: 'plank', name: 'Deska (plank)', eq: [], muscles: ['core', 'shoulders'], level: 1, type: 'time', cam: 'side', met: 4,
    steps: ['Podlakti položi na tla, komolci pod rameni.', 'Noge iztegni nazaj, opri se na prste.', 'Telo naj bo ravno kot deska – od glave do pet.', 'Stisni trebuh in zadnjico, enakomerno dihaj.'],
    mistakes: ['Povešen spodnji del hrbta', 'Dvignjeni boki', 'Zadrževanje diha', 'Glava visi navzdol'],
    anim: { frames: [
      { p: { hip: [99, 159], torso: 100, legN: { t: [26, 172], bend: -1 }, footN: -20, armN: { a: 0, b: 90 } }, d: 1400, hold: 300, label: 'Drži – telo ravno' },
      { p: { hip: [99, 157], torso: 100, legN: { t: [26, 172], bend: -1 }, footN: -20, armN: { a: 0, b: 90 } }, d: 1400, hold: 300, label: 'Enakomerno dihaj' },
    ] },
    track: { hold: true, require: { check: 'bodyTilt', max: 40, msg: 'Postavi se v položaj deske (bočno proti kameri)' },
      rules: [{ check: 'hipSag', max: 0.1, msg: 'Boki se povešajo – stisni trebuh!' }, { check: 'hipPike', max: 0.14, msg: 'Boki previsoko – spusti jih' }] },
  },
  {
    id: 'glute_bridge', name: 'Most (dvig bokov)', eq: [], muscles: ['glutes', 'legs', 'core'], level: 1, type: 'reps', cam: 'side', met: 3.5,
    steps: ['Lezi na hrbet, kolena pokrčena, stopala na tleh.', 'Roke položi ob telo.', 'Skozi pete dvigni boke, dokler telo od ramen do kolen ni ravno.', 'Na vrhu stisni zadnjico za 1 sekundo.', 'Počasi spusti.'],
    mistakes: ['Prekomerno usločen hrbet', 'Premalo dvignjeni boki', 'Potiskanje s prsti namesto pet'],
    anim: { frames: [
      { p: { hip: [104, 170], torso: -90, headA: -90, legN: { t: [140, 176], bend: 1 }, footN: 90, armN: { a: 88, b: 90 } }, d: 800, hold: 200, label: 'Dvigni boke' },
      { p: { hip: [104, 146], torso: -60, headA: -75, legN: { t: [140, 176], bend: 1 }, footN: 90, armN: { a: 110, b: 92 } }, d: 800, hold: 500, label: 'Stisni zadnjico' },
    ] },
    track: { metric: 'hipAngle', dir: 1, start: 135, end: 158, target: 165, targetMsg: 'Dvigni boke višje – stisni zadnjico', returnMsg: 'Boke spusti skoraj do tal', rules: [] },
  },
  {
    id: 'crunch', name: 'Trebušnjaki', eq: [], muscles: ['core'], level: 1, type: 'reps', cam: 'side', met: 3.8,
    steps: ['Lezi na hrbet, kolena pokrčena.', 'Roke prekriži na prsih.', 'Z izdihom dvigni lopatice od tal s stiskom trebuha.', 'Na vrhu zadrži, nato se počasi spusti.'],
    mistakes: ['Vlečenje za vrat', 'Sunkoviti gibi', 'Dvigovanje celega hrbta s pomočjo zaleta'],
    anim: { frames: [
      { p: { hip: [104, 172], torso: -90, headA: -95, legN: { t: [140, 176], bend: 1 }, armN: { t: 'chest', bend: 1 } }, d: 700, hold: 200, label: 'Izdih – dvigni' },
      { p: { hip: [104, 172], torso: -122, headA: -140, legN: { t: [140, 176], bend: 1 }, armN: { t: 'chest', bend: 1 } }, d: 800, hold: 300, label: 'Vdih – spusti' },
    ] },
    track: { metric: 'hipAngle', dir: -1, start: 118, end: 105, target: 102, targetMsg: 'Dvigni lopatice višje', returnMsg: 'Spusti se nazaj do tal', rules: [] },
  },
  {
    id: 'jumping_jack', name: 'Poskoki razkoračno (jumping jacks)', eq: [], muscles: ['cardio', 'legs', 'shoulders'], level: 1, type: 'reps', cam: 'front', met: 8,
    steps: ['Stoj z nogami skupaj, roke ob telesu.', 'Poskoči in razširi noge, roke dvigni nad glavo.', 'Poskoči nazaj v začetni položaj.', 'Pristajaj mehko na blazinicah stopal.'],
    mistakes: ['Roke se ne dvignejo do konca', 'Trd pristanek na petah'],
    anim: { frames: [
      { p: front(), d: 320, hold: 60, label: 'Poskoči' },
      { p: front({ armL: { a: -160, b: -172 }, legL: { a: -16, b: -16 }, lift: 6 }), d: 320, hold: 60, label: 'Roke gor, noge narazen' },
    ] },
    track: { metric: 'abduction', dir: 1, start: 45, end: 120, target: 130, targetMsg: 'Roke dvigni čisto nad glavo', returnMsg: 'Roke spusti ob telo',
      rules: [{ phase: 'top', check: 'feetApart', min: 1.3, msg: 'Noge razširi bolj narazen' }] },
  },
  {
    id: 'high_knees', name: 'Visoka kolena', eq: [], muscles: ['cardio', 'legs', 'core'], level: 1, type: 'reps', cam: 'side', met: 8,
    steps: ['Teci na mestu.', 'Kolena dviguj do višine bokov.', 'Roke aktivno nihajo.', 'Ostani na blazinicah stopal.'],
    mistakes: ['Kolena prenizko', 'Nagib nazaj'],
    anim: { frames: [
      { p: { hip: [100, 102], torso: 182, legN: { a: 92, b: 0 }, legF: { a: -2, b: -2 }, footN: 70, armN: { a: -40, b: 30 }, armF: { a: 40, b: 130 } }, d: 260, hold: 40, label: 'Koleno do boka' },
      { p: { hip: [100, 102], torso: 182, legF: { a: 92, b: 0 }, legN: { a: 1, b: 1 }, footF: 70, armF: { a: -40, b: 30 }, armN: { a: 40, b: 130 } }, d: 260, hold: 40, label: 'Menjaj' },
    ] },
    track: { metric: 'hipDiff', dir: 1, start: 25, end: 55, target: 65, targetMsg: 'Kolena dviguj višje – do bokov', returnMsg: '', rules: [] },
  },
  {
    id: 'mountain_climber', name: 'Plezalec (mountain climbers)', eq: [], muscles: ['core', 'cardio', 'shoulders'], level: 2, type: 'reps', cam: 'side', met: 8,
    steps: ['Začni v položaju visoke deske (iztegnjene roke).', 'Izmenično hitro privleci kolena proti prsim.', 'Boki ostanejo nizko, v liniji s telesom.'],
    mistakes: ['Boki previsoko', 'Ramena za dlanmi'],
    anim: { frames: [
      { p: { hip: [113, 144], torso: 110, legN: { a: 52, b: -28 }, footN: 20, legF: { a: -69, b: -69 }, footF: -20, armN: { t: [163, 180], bend: -1 } }, d: 280, hold: 40, label: 'Koleno k prsim' },
      { p: { hip: [113, 144], torso: 110, legF: { a: 52, b: -28 }, footF: 20, legN: { a: -69, b: -69 }, footN: -20, armN: { t: [163, 180], bend: -1 } }, d: 280, hold: 40, label: 'Menjaj' },
    ] },
    track: { metric: 'hipDiff', dir: 1, start: 25, end: 50, target: 60, targetMsg: 'Koleno privleci bližje prsim', returnMsg: '',
      require: { check: 'bodyTilt', max: 50, msg: 'Postavi se v položaj deske' }, rules: [{ phase: 'always', check: 'hipPike', max: 0.2, msg: 'Boki nižje' }] },
  },
  {
    id: 'wall_sit', name: 'Stol ob steni', eq: [], muscles: ['legs', 'glutes'], level: 1, type: 'time', cam: 'side', met: 3.5,
    steps: ['Hrbet nasloni na steno.', 'Zdrsni navzdol, dokler kolena niso pod 90°.', 'Kolena nad gležnji, hrbet ves čas na steni.', 'Drži položaj.'],
    mistakes: ['Kolena čez prste', 'Premalo globoko', 'Roke na stegnih'],
    scene: [{ type: 'wall', x: 70 }],
    anim: { frames: [
      { p: { hip: [80, 144], torso: 180, legN: { t: [118, ST] }, legF: { t: [114, ST] }, armN: { a: 20, b: 20 } }, d: 1500, hold: 400, label: 'Drži – kolena 90°' },
      { p: { hip: [80, 143], torso: 180, legN: { t: [118, ST] }, legF: { t: [114, ST] }, armN: { a: 20, b: 20 } }, d: 1500, hold: 400, label: 'Diha enakomerno' },
    ] },
    track: { hold: true, rules: [{ check: 'kneeRange', min: 75, max: 110, msg: 'Kolena naj bodo pod kotom ~90°' }, { check: 'torsoLean', max: 20, msg: 'Hrbet naj bo naslonjen na steno' }] },
  },
  {
    id: 'calf_raise', name: 'Dvig na prste', eq: [], muscles: ['calves'], level: 1, type: 'reps', cam: 'side', met: 3,
    steps: ['Stoj pokončno, stopala v širini bokov.', 'Dvigni se čim višje na prste.', 'Na vrhu zadrži 1 sekundo.', 'Počasi spusti pete.'],
    mistakes: ['Prehiter gib', 'Premajhen obseg'],
    anim: { frames: [
      { p: stand(), d: 600, hold: 200, label: 'Dvigni se na prste' },
      { p: stand({ hip: [101, 96], legN: { t: [105, 170] }, legF: { t: [99, 170] }, footN: 50, footF: 50 }), d: 700, hold: 400, label: 'Zadrži, počasi dol' },
    ] },
    track: { metric: 'heelLift', dir: 1, start: 0.08, end: 0.15, target: 0.19, targetMsg: 'Dvigni se višje na prste', returnMsg: 'Pete spusti do tal', rules: [] },
  },
  // ===== RočKE =====
  {
    id: 'db_curl', name: 'Upogib komolcev z ročkami (biceps)', eq: ['dumbbell'], muscles: ['biceps'], level: 1, type: 'reps', cam: 'side', met: 3.5, props: ['db'],
    steps: ['Stoj pokončno, ročki v rokah, dlani obrnjene naprej.', 'Komolce drži ob telesu.', 'Upogni komolce in dvigni ročki do ramen.', 'Počasi in nadzorovano spusti do iztegnjenih rok.'],
    mistakes: ['Zibanje s trupom', 'Komolci se premikajo naprej', 'Nepopolna iztegnitev'],
    anim: { frames: [
      { p: stand({ armN: { a: 2, b: 8 }, armF: { a: -2, b: 4 } }), d: 700, hold: 150, label: 'Izdih – dvigni' },
      { p: stand({ armN: { a: 6, b: 158 }, armF: { a: 2, b: 150 } }), d: 900, hold: 250, label: 'Vdih – počasi dol' },
    ] },
    track: { metric: 'elbow', dir: -1, start: 145, end: 70, target: 55, targetMsg: 'Dvigni ročko do konca', returnMsg: 'Popolnoma iztegni roko',
      rules: [{ phase: 'always', check: 'upperArmDrift', max: 35, msg: 'Komolec drži ob telesu' }, { phase: 'always', check: 'torsoLean', max: 15, msg: 'Ne zibaj se s trupom' }] },
  },
  {
    id: 'db_press', name: 'Potisk ročk nad glavo', eq: ['dumbbell'], muscles: ['shoulders', 'triceps'], level: 2, type: 'reps', cam: 'front', met: 4, props: ['db'],
    steps: ['Ročki drži v višini ramen, komolci pod zapestji.', 'Stisni trebuh, ne usloči hrbta.', 'Potisni ročki naravnost nad glavo.', 'Počasi spusti nazaj do ramen.'],
    mistakes: ['Usločen spodnji del hrbta', 'Neenakomeren potisk', 'Premajhen obseg'],
    anim: { frames: [
      { p: front({ armL: { a: -95, b: -178 } }), d: 700, hold: 150, label: 'Izdih – potisni' },
      { p: front({ armL: { a: -165, b: -178 } }), d: 800, hold: 250, label: 'Vdih – spusti' },
    ] },
    track: { metric: 'elbowAvg', dir: 1, start: 100, end: 150, target: 160, targetMsg: 'Potisni do iztegnjenih rok', returnMsg: 'Spusti ročki do ramen',
      rules: [{ phase: 'always', check: 'asym', max: 30, msg: 'Potiskaj enakomerno z obema rokama' }] },
  },
  {
    id: 'db_lateral', name: 'Odročenje z ročkami', eq: ['dumbbell'], muscles: ['shoulders'], level: 1, type: 'reps', cam: 'front', met: 3.5, props: ['db'],
    steps: ['Stoj pokončno z ročkama ob telesu.', 'Komolca rahlo pokrči.', 'Dvigni roki vstran do višine ramen.', 'Počasi spusti.'],
    mistakes: ['Dvigovanje nad ramena', 'Zamah s trupom', 'Dvigovanje ramen k ušesom'],
    anim: { frames: [
      { p: front({ armL: { a: -10, b: -8 } }), d: 800, hold: 150, label: 'Dvigni vstran' },
      { p: front({ armL: { a: -88, b: -95 } }), d: 900, hold: 250, label: 'Počasi spusti' },
    ] },
    track: { metric: 'abduction', dir: 1, start: 30, end: 70, target: 78, targetMsg: 'Dvigni roke do višine ramen', returnMsg: 'Spusti roke ob telo',
      rules: [{ phase: 'always', check: 'abductionMax', max: 110, msg: 'Ne dviguj višje od ramen' }, { phase: 'always', check: 'asym', max: 30, msg: 'Dviguj enakomerno' }] },
  },
  {
    id: 'db_row', name: 'Veslanje z ročkami v predklonu', eq: ['dumbbell'], muscles: ['back', 'biceps'], level: 2, type: 'reps', cam: 'side', met: 4, props: ['db'],
    steps: ['Kolena rahlo pokrči, boke potisni nazaj, trup nagni naprej (~45°).', 'Hrbet drži raven.', 'Ročki povleci proti bokom, lopatice stisni.', 'Počasi spusti do iztegnjenih rok.'],
    mistakes: ['Okrogel hrbet', 'Vlečenje s sunkom', 'Trup preveč pokončen'],
    anim: { frames: [
      { p: { hip: [82, 112], torso: 128, legN: { t: [104, ST] }, legF: { t: [98, ST] }, armN: { el: [123, 108], wr: [123, 134] }, armF: { el: [121, 108], wr: [121, 134] } }, d: 700, hold: 150, label: 'Povleci k bokom' },
      { p: { hip: [82, 112], torso: 128, legN: { t: [104, ST] }, legF: { t: [98, ST] }, armN: { el: [101, 82], wr: [102, 108] }, armF: { el: [99, 82], wr: [100, 108] } }, d: 800, hold: 250, label: 'Spusti' },
    ] },
    track: { metric: 'elbow', dir: -1, start: 145, end: 100, target: 90, targetMsg: 'Povleci višje – komolec nazaj', returnMsg: 'Popolnoma iztegni roke',
      rules: [{ phase: 'always', check: 'torsoLeanMin', min: 30, msg: 'Nagni trup bolj naprej' }] },
  },
  {
    id: 'goblet_squat', name: 'Goblet počep', eq: ['dumbbell'], alt: ['kettlebell'], muscles: ['legs', 'glutes', 'core'], level: 1, type: 'reps', cam: 'side', met: 5, props: ['db'],
    steps: ['Ročko (ali girjo) drži navpično pred prsmi.', 'Stopala malo širše od ramen.', 'Spusti se v globok počep, komolci med koleni.', 'Prsi pokonci, potisni se gor skozi pete.'],
    mistakes: ['Okrogel hrbet', 'Pete se dvigajo', 'Premalo globoko'],
    anim: { frames: [
      { p: stand({ armN: { t: 'chest', bend: 1 }, armF: { t: 'chest', bend: 1 } }), d: 900, hold: 250, label: 'Spusti se' },
      { p: { hip: [80, 148], torso: 148, legN: { t: [104, ST] }, legF: { t: [98, ST] }, armN: { t: 'chest', bend: 1 }, armF: { t: 'chest', bend: 1 } }, d: 800, hold: 250, label: 'Potisni gor' },
    ] },
    track: { metric: 'knee', dir: -1, start: 155, end: 110, target: 95, targetMsg: 'Počepni globlje', returnMsg: 'Na vrhu se zravnaj',
      rules: [{ phase: 'down', check: 'torsoLean', max: 50, msg: 'Prsi pokonci' }] },
  },
  {
    id: 'db_rdl', name: 'Romunski mrtvi dvig z ročkami', eq: ['dumbbell'], muscles: ['back', 'glutes', 'legs'], level: 2, type: 'reps', cam: 'side', met: 5, props: ['db'],
    steps: ['Stoj z ročkama pred stegni.', 'Kolena rahlo pokrčena in »zaklenjena«.', 'Boke potisni nazaj, ročki drsita ob nogah navzdol.', 'Ko začutiš nateg v zadnjih stegenskih mišicah, se vrni gor s potiskom bokov naprej.'],
    mistakes: ['Okrogel hrbet', 'Preveč pokrčena kolena (počep)', 'Ročke daleč od nog'],
    anim: { frames: [
      { p: stand({ armN: { a: 8, b: 6 }, armF: { a: 4, b: 2 } }), d: 900, hold: 200, label: 'Boke nazaj' },
      { p: { hip: [78, 110], torso: 112, legN: { t: [104, ST] }, legF: { t: [98, ST] }, armN: { a: 2, b: 0 }, armF: { a: -2, b: 0 } }, d: 900, hold: 200, label: 'Boke naprej – gor' },
    ] },
    track: { metric: 'hipAngle', dir: -1, start: 160, end: 120, target: 110, targetMsg: 'Boke potisni bolj nazaj', returnMsg: 'Na vrhu iztegni boke',
      rules: [{ phase: 'down', check: 'kneeMinVal', min: 120, msg: 'Ne počepni – kolena le rahlo pokrčena' }] },
  },
  {
    id: 'db_bench', name: 'Potisk ročk na klopi', eq: ['dumbbell', 'bench'], muscles: ['chest', 'triceps', 'shoulders'], level: 2, type: 'reps', cam: 'side', met: 5, props: ['db'],
    scene: [{ type: 'bench', x: 46, y: 152, w: 110 }],
    steps: ['Lezi na klop, stopala trdno na tleh.', 'Ročki drži nad prsmi.', 'Spusti ročki ob prsi, komolci ~45° od telesa.', 'Potisni nazaj gor.'],
    mistakes: ['Odbijanje od prsi', 'Dvigovanje zadnjice', 'Komolci široko'],
    anim: { frames: [
      { p: { hip: [82, 146], torso: 90, headA: 92, legN: { t: [46, ST], bend: -1 }, armN: { el: [134, 118], wr: [134, 91] } }, d: 800, hold: 150, label: 'Vdih – spusti' },
      { p: { hip: [82, 146], torso: 90, headA: 92, legN: { t: [46, ST], bend: -1 }, armN: { el: [126, 160], wr: [127, 134] } }, d: 800, hold: 200, label: 'Izdih – potisni' },
    ] },
    track: { metric: 'elbow', dir: 1, start: 100, end: 150, target: 160, targetMsg: 'Potisni do iztegnjenih rok', returnMsg: 'Spusti ročki do prsi', rules: [] },
  },
  // ===== OLIMPIJSKA PALICA =====
  {
    id: 'bb_deadlift', name: 'Mrtvi dvig', eq: ['barbell'], muscles: ['back', 'glutes', 'legs'], level: 3, type: 'reps', cam: 'side', met: 6, props: ['bb'],
    steps: ['Palica nad sredino stopal, stopala v širini bokov.', 'Prijemi palico, boke spusti, prsi gor, hrbet raven.', 'Potisni tla stran in dvigni palico ob nogah.', 'Na vrhu iztegni boke – ne zakloni se.', 'Nadzorovano spusti po isti poti.'],
    mistakes: ['Okrogel hrbet', 'Palica daleč od telesa', 'Boki se dvignejo prehitro', 'Pretiran zaklon na vrhu'],
    anim: { frames: [
      { p: { hip: [74, 128], torso: 116, legN: { t: [104, ST] }, legF: { t: [98, ST] }, armN: { a: 2, b: 0 }, plate: 19 }, d: 1100, hold: 200, label: 'Dvigni – hrbet raven' },
      { p: stand({ armN: { a: 8, b: 6 }, plate: 19 }), d: 1100, hold: 250, label: 'Nadzorovano spusti' },
    ], thumb: 0 },
    track: { metric: 'hipAngle', dir: 1, start: 120, end: 155, target: 164, targetMsg: 'Na vrhu popolnoma iztegni boke', returnMsg: 'Palico spusti do tal', rules: [] },
  },
  {
    id: 'bb_squat', name: 'Počep s palico', eq: ['barbell'], muscles: ['legs', 'glutes', 'core'], level: 3, type: 'reps', cam: 'side', met: 6, props: ['bb'],
    steps: ['Palico položi na zgornji del hrbta (ne na vrat).', 'Stopala v širini ramen.', 'Spusti se do vzporednice ali globlje.', 'Kolena sledijo prstom, prsi pokonci.', 'Potisni se gor.'],
    mistakes: ['Kolena navznoter', 'Okrogel hrbet', 'Pete od tal'],
    anim: { frames: [
      { p: stand({ armN: { t: [94, 50], bend: -1 }, plate: 17 }), d: 1000, hold: 250, label: 'Spusti se' },
      { p: { hip: [80, 146], torso: 142, legN: { t: [104, ST] }, legF: { t: [98, ST] }, armN: { t: [104, 90], bend: -1 }, plate: 17 }, d: 900, hold: 250, label: 'Potisni gor' },
    ] },
    track: { metric: 'knee', dir: -1, start: 155, end: 110, target: 100, targetMsg: 'Počepni globlje', returnMsg: 'Na vrhu se zravnaj',
      rules: [{ phase: 'down', check: 'torsoLean', max: 55, msg: 'Prsi gor' }] },
  },
  {
    id: 'bb_bench', name: 'Potisk s prsi (bench press)', eq: ['barbell', 'bench'], muscles: ['chest', 'triceps', 'shoulders'], level: 2, type: 'reps', cam: 'side', met: 5, props: ['bb'],
    scene: [{ type: 'bench', x: 46, y: 152, w: 110 }],
    steps: ['Lezi na klop, oči pod palico.', 'Prijem malo širši od ramen, lopatice stisnjene.', 'Spusti palico na spodnji del prsi.', 'Potisni navzgor do iztegnjenih rok.'],
    mistakes: ['Odbijanje palice od prsi', 'Dvigovanje zadnjice s klopi', 'Neenakomeren potisk'],
    anim: { frames: [
      { p: { hip: [82, 146], torso: 90, headA: 92, legN: { t: [46, ST], bend: -1 }, armN: { el: [134, 118], wr: [134, 91] }, plate: 13 }, d: 900, hold: 150, label: 'Spusti do prsi' },
      { p: { hip: [82, 146], torso: 90, headA: 92, legN: { t: [46, ST], bend: -1 }, armN: { el: [126, 160], wr: [127, 134] }, plate: 13 }, d: 900, hold: 200, label: 'Potisni gor' },
    ] },
    track: { metric: 'elbow', dir: 1, start: 100, end: 150, target: 160, targetMsg: 'Potisni do iztegnjenih rok', returnMsg: 'Spusti palico do prsi', rules: [] },
  },
  {
    id: 'bb_row', name: 'Veslanje s palico', eq: ['barbell'], muscles: ['back', 'biceps'], level: 2, type: 'reps', cam: 'side', met: 5, props: ['bb'],
    steps: ['Predklon ~45°, hrbet raven, kolena rahlo pokrčena.', 'Palico povleci proti popku.', 'Stisni lopatice.', 'Nadzorovano spusti.'],
    mistakes: ['Okrogel hrbet', 'Uporaba zaleta'],
    anim: { frames: [
      { p: { hip: [82, 112], torso: 125, legN: { t: [104, ST] }, legF: { t: [98, ST] }, armN: { a: 2, b: 0 }, plate: 17 }, d: 700, hold: 150, label: 'Povleci k popku' },
      { p: { hip: [82, 112], torso: 125, legN: { t: [104, ST] }, legF: { t: [98, ST] }, armN: { a: -80, b: 14 }, plate: 17 }, d: 800, hold: 250, label: 'Spusti' },
    ] },
    track: { metric: 'elbow', dir: -1, start: 145, end: 100, target: 90, targetMsg: 'Povleci višje', returnMsg: 'Iztegni roke',
      rules: [{ phase: 'always', check: 'torsoLeanMin', min: 30, msg: 'Nagni trup bolj naprej' }] },
  },
  // ===== KETTLEBELL =====
  {
    id: 'kb_swing', name: 'Zamah z girjo (kettlebell swing)', eq: ['kettlebell'], muscles: ['glutes', 'back', 'cardio'], level: 2, type: 'reps', cam: 'side', met: 9, props: ['kb'],
    steps: ['Stopala malo širše od ramen, girja pred teboj.', 'Boke potisni nazaj, girjo zaniha med nogami.', 'Eksplozivno iztegni boke – girja odleti do višine prsi.', 'Roke so le »vrv«, moč prihaja iz bokov.'],
    mistakes: ['Dvigovanje z rokami', 'Počep namesto zgiba v bokih', 'Zaklon na vrhu'],
    anim: { frames: [
      { p: { hip: [76, 112], torso: 122, legN: { t: [104, ST] }, legF: { t: [98, ST] }, armN: { a: -22, b: -24 } }, d: 450, hold: 60, label: 'Eksplozivno – boki naprej' },
      { p: stand({ armN: { a: 88, b: 90 }, armF: { a: 86, b: 88 } }), d: 450, hold: 60, label: 'Girja do prsi' },
    ] },
    track: { metric: 'hipAngle', dir: 1, start: 125, end: 155, target: 164, targetMsg: 'Na vrhu popolnoma iztegni boke', returnMsg: 'Boke potisni nazaj', rules: [] },
  },
  // ===== DROG =====
  {
    id: 'pullup', name: 'Zgibi', eq: ['pullup_bar'], muscles: ['back', 'biceps'], level: 3, type: 'reps', cam: 'front', met: 8,
    scene: [{ type: 'bar', y: 22, x1: 40, x2: 160 }],
    steps: ['Prijemi drog nadprijemom malo širše od ramen.', 'Vise z iztegnjenimi rokami, lopatice aktivne.', 'Povleci se navzgor, dokler brada ni nad drogom.', 'Počasi se spusti do iztegnjenih rok.'],
    mistakes: ['Zibanje / zalet', 'Brada ne pride nad drog', 'Nepopolna iztegnitev spodaj'],
    anim: { frames: [
      { p: { view: 'front', ground: false, hip: [100, 130], armL: { t: [76, 22], bend: 1 }, legL: { a: -2, b: 10 } }, d: 900, hold: 150, label: 'Povleci se gor' },
      { p: { view: 'front', ground: false, hip: [100, 96], armL: { t: [76, 22], bend: 1 }, legL: { a: -2, b: 10 } }, d: 1000, hold: 250, label: 'Počasi dol' },
    ] },
    track: { metric: 'elbowAvg', dir: -1, start: 145, end: 90, target: 80, targetMsg: 'Povleci se višje – brada nad drog', returnMsg: 'Spodaj popolnoma iztegni roke', rules: [] },
  },
  {
    id: 'hanging_knee', name: 'Dvig kolen v visenju', eq: ['pullup_bar'], muscles: ['core'], level: 2, type: 'reps', cam: 'side', met: 4,
    scene: [{ type: 'bar', y: 12, x1: 40, x2: 160 }],
    steps: ['Vise na drogu z iztegnjenimi rokami.', 'Stisni trebuh in dvigni kolena proti prsim.', 'Brez zibanja počasi spusti.'],
    mistakes: ['Zibanje', 'Prenizek dvig'],
    anim: { frames: [
      { p: { hip: [100, 118], torso: 180, armN: { t: [102, 12], bend: 1 }, legN: { a: 4, b: -22 }, legF: { a: 0, b: -26 }, footN: 40, footF: 40 }, d: 800, hold: 150, label: 'Kolena gor' },
      { p: { hip: [100, 118], torso: 186, armN: { t: [102, 12], bend: 1 }, legN: { a: 100, b: 10 }, legF: { a: 96, b: 6 }, footN: 50, footF: 50 }, d: 900, hold: 250, label: 'Počasi dol' },
    ] },
    track: { metric: 'hipAngle', dir: -1, start: 150, end: 110, target: 100, targetMsg: 'Kolena dvigni višje', returnMsg: 'Noge popolnoma spusti', rules: [] },
  },
  // ===== KLOP =====
  {
    id: 'bench_dip', name: 'Potiski na klopi (triceps)', eq: ['bench'], alt: ['none'], muscles: ['triceps', 'shoulders'], level: 1, type: 'reps', cam: 'side', met: 4,
    scene: [{ type: 'bench', x: 22, y: 128, w: 70 }],
    steps: ['Dlani položi na rob klopi za seboj.', 'Noge iztegni naprej.', 'Upogni komolce in spusti boke proti tlom.', 'Potisni se nazaj gor s tricepsi.'],
    mistakes: ['Komolci vstran', 'Ramena k ušesom', 'Premajhen obseg'],
    anim: { frames: [
      { p: { hip: [96, 128], torso: 182, legN: { t: [160, ST], bend: 1 }, armN: { t: [84, 128], bend: -1 } }, d: 800, hold: 150, label: 'Spusti se' },
      { p: { hip: [96, 152], torso: 180, legN: { t: [160, ST], bend: 1 }, armN: { t: [84, 128], bend: -1 } }, d: 800, hold: 200, label: 'Potisni gor' },
    ] },
    track: { metric: 'elbow', dir: -1, start: 150, end: 105, target: 95, targetMsg: 'Spusti se nižje', returnMsg: 'Iztegni roke', rules: [] },
  },
  {
    id: 'step_up', name: 'Stopanje na klop', eq: ['bench'], muscles: ['legs', 'glutes', 'cardio'], level: 1, type: 'reps', cam: 'side', met: 6,
    scene: [{ type: 'bench', x: 110, y: 150, w: 60 }],
    steps: ['Stoj pred klopjo.', 'Celo stopalo postavi na klop.', 'Potisni se gor skozi peto sprednje noge.', 'Nadzorovano stopi dol in menjaj.'],
    mistakes: ['Odriv z zadnjo nogo', 'Koleno navznoter'],
    anim: { frames: [
      { p: { hip: [96, 104], torso: 182, legN: { t: [124, 147] }, legF: { t: [92, ST] }, armN: { a: 10, b: 10 } }, d: 800, hold: 150, label: 'Potisni se gor' },
      { p: { hip: [123, 73], torso: 180, legN: { t: [124, 147] }, legF: { t: [121, 147] }, armN: { a: 4, b: 4 } }, d: 800, hold: 200, label: 'Stopi dol' },
    ] },
    track: { metric: 'kneeMin', dir: 1, start: 120, end: 160, target: 165, targetMsg: 'Na klopi se popolnoma zravnaj', returnMsg: '', rules: [] },
  },
  // ===== KALISTENIKA / TRIKI =====
  {
    id: 'muscle_up', name: 'Muscle-up', eq: ['pullup_bar'], muscles: ['back', 'chest', 'triceps', 'biceps'], level: 3, type: 'reps', cam: 'side', met: 9, noGround: true,
    scene: [{ type: 'bar', y: 60, x1: 30, x2: 170 }],
    steps: ['Vise na drogu z nadprijemom (lažji je »lažni« prijem – zapestja nad drogom).', 'Rahlo se zaniši in eksplozivno potegni drog proti spodnjemu delu prsi.', 'Ko si visoko, hitro prevrni zapestja in nagni prsi čez drog.', 'Potisni se navzgor do iztegnjenih rok (opora nad drogom).', 'Nadzorovano se spusti nazaj v vis.'],
    mistakes: ['Prenizek poteg – prsi ne pridejo do droga', 'Ena roka gre čez pred drugo (»kurja perut«)', 'Brez iztegnitve rok na vrhu'],
    anim: { scale: 0.62, thumb: 2, frames: [
      { p: { hip: [100, 166], torso: 180, armN: { t: [106, 60], bend: -1 }, legN: { a: 8, b: -28 }, legF: { a: 2, b: -32 }, footN: 40, footF: 40 }, d: 650, hold: 150, label: 'Eksplozivno povleci' },
      { p: { hip: [98, 124], torso: 172, armN: { t: [106, 60], bend: -1 }, legN: { a: 20, b: -20 }, legF: { a: 14, b: -24 }, footN: 40, footF: 40 }, d: 350, hold: 0, label: 'Prsi čez drog' },
      { p: { hip: [100, 98], torso: 166, armN: { t: [106, 60], bend: -1 }, legN: { a: 18, b: -16 }, legF: { a: 12, b: -20 }, footN: 40, footF: 40 }, d: 450, hold: 60, label: 'Prevrni zapestja' },
      { p: { hip: [100, 59], torso: 182, armN: { t: [106, 60], bend: -1 }, legN: { a: 6, b: 0 }, legF: { a: 0, b: -4 }, footN: 40, footF: 40 }, d: 700, hold: 350, label: 'Iztegni roke – opora' },
      { p: { hip: [100, 98], torso: 166, armN: { t: [106, 60], bend: -1 }, legN: { a: 18, b: -16 }, legF: { a: 12, b: -20 }, footN: 40, footF: 40 }, d: 600, hold: 0, label: 'Nadzorovano nazaj' },
      { p: { hip: [98, 124], torso: 172, armN: { t: [106, 60], bend: -1 }, legN: { a: 20, b: -20 }, legF: { a: 14, b: -24 }, footN: 40, footF: 40 }, d: 600, hold: 0, label: 'Nadzorovano nazaj' },
    ] },
    track: { metric: 'wristOverShoulder', dir: -1, start: 0.5, end: -0.25, target: -0.45, targetMsg: 'Potisni se višje – roke iztegni nad drogom', returnMsg: 'Spusti se v vis',
      rules: [{ phase: 'top', check: 'elbowAvg', min: 140, msg: 'Na vrhu popolnoma iztegni roke' }] },
  },
  {
    id: 'handstand', name: 'Stoja na rokah', eq: [], muscles: ['shoulders', 'core', 'triceps'], level: 3, type: 'time', cam: 'side', met: 5,
    scene: [{ type: 'wall', x: 70 }],
    steps: ['Začni ob steni: dlani v širini ramen, 10–20 cm od stene.', 'Z odrivom ene noge se zaniši v stojo, pete se naslonijo na steno.', 'Roke popolnoma iztegni, ramena potisni proti ušesom.', 'Stisni trebuh in zadnjico – telo ravna linija.', 'Ko obvladaš, odmakni pete od stene in lovi ravnotežje s prsti rok.'],
    mistakes: ['Usločen hrbet (»banana«)', 'Pokrčeni komolci', 'Glava preveč naprej'],
    anim: { scale: 0.8, frames: [
      { p: { hip: [99, 72], torso: 0, headA: 0, armN: { a: 0, b: 0 }, legN: { a: 180, b: 180 }, legF: { a: 178, b: 178 }, footN: 160, footF: 160 }, d: 1300, hold: 300, label: 'Drži – telo ravno' },
      { p: { hip: [101, 72], torso: 0, headA: 0, armN: { a: 0, b: 0 }, legN: { a: 182, b: 181 }, legF: { a: 180, b: 180 }, footN: 160, footF: 160 }, d: 1300, hold: 300, label: 'Stisni trebuh' },
    ] },
    track: { hold: true, require: { check: 'inverted', min: 0.6, msg: 'Postavi se v stojo na rokah (bočno proti kameri)' },
      rules: [{ check: 'elbowAvg', min: 150, msg: 'Iztegni roke' }, { check: 'hipAngle', min: 150, msg: 'Zravnaj telo – ne usloči hrbta' }] },
  },
  {
    id: 'l_sit', name: 'L-sed', eq: [], muscles: ['core', 'triceps'], level: 3, type: 'time', cam: 'side', met: 4,
    scene: [{ type: 'bench', x: 88, y: 157, w: 26 }],
    steps: ['Dlani položi ob boke (na tla, stol ali paralete).', 'Iztegni roke in potisni ramena navzdol.', 'Dvigni boke od tal in iztegnjene noge drži vodoravno.', 'Prste stopal iztegni, drži.'],
    mistakes: ['Pokrčena kolena', 'Noge padajo pod vodoravnico', 'Ramena k ušesom'],
    anim: { frames: [
      { p: { hip: [100, 155], torso: 182, armN: { a: 2, b: 2 }, legN: { a: 90, b: 90 }, legF: { a: 88, b: 88 }, footN: 120, footF: 120 }, d: 1300, hold: 300, label: 'Drži noge vodoravno' },
      { p: { hip: [100, 154], torso: 184, armN: { a: 2, b: 2 }, legN: { a: 92, b: 92 }, legF: { a: 90, b: 90 }, footN: 120, footF: 120 }, d: 1300, hold: 300, label: 'Ramena dol' },
    ] },
    track: { hold: true, rules: [{ check: 'hipAngle', min: 65, max: 115, msg: 'Noge drži pod kotom 90° glede na trup' }, { check: 'kneeMinVal', min: 150, msg: 'Iztegni kolena' }, { check: 'legTilt', max: 25, msg: 'Dvigni noge do vodoravnice' }] },
  },
  {
    id: 'pistol', name: 'Počep na eni nogi (pistol)', eq: [], muscles: ['legs', 'glutes', 'core'], level: 3, type: 'reps', cam: 'side', met: 6,
    steps: ['Stoj na eni nogi, drugo iztegni naprej.', 'Roke iztegni naprej za ravnotežje.', 'Počasi se spusti do dna – zadnjica blizu pete.', 'Iztegnjena noga ne sme na tla.', 'Potisni se gor skozi peto. Menjaj nogi.'],
    mistakes: ['Peta se dvigne', 'Koleno pade navznoter', 'Iztegnjena noga se dotakne tal'],
    anim: { frames: [
      { p: { hip: [100, 104], torso: 180, legN: { t: [104, ST] }, legF: { a: 22, b: 22 }, footF: 120, armN: { a: 80, b: 85 }, armF: { a: 78, b: 82 } }, d: 1100, hold: 200, label: 'Počasi dol' },
      { p: { hip: [84, 152], torso: 138, legN: { t: [104, ST] }, legF: { a: 88, b: 92 }, footF: 150, armN: { a: 100, b: 98 }, armF: { a: 96, b: 94 } }, d: 1000, hold: 250, label: 'Potisni gor' },
    ] },
    track: { metric: 'kneeMin', dir: -1, start: 150, end: 105, target: 90, targetMsg: 'Spusti se globlje', returnMsg: 'Na vrhu se zravnaj',
      rules: [{ phase: 'down', check: 'kneeMax', min: 130, msg: 'Drugo nogo drži iztegnjeno naprej' }] },
  },
  // ===== KARDIO NAPRAVE =====
  {
    id: 'bike', name: 'Sobno kolo – intervali', eq: ['bike'], muscles: ['cardio', 'legs'], level: 1, type: 'time', cam: null, met: 7,
    scene: [{ type: 'bike', x: 52, crank: [92, 160] }],
    steps: ['Sedež nastavi tako, da je koleno v spodnji točki rahlo pokrčeno.', 'Ogrevaj se 3 minute lahkotno.', '30 s hitro, 30 s počasi – ponavljaj.', 'Ohlajaj se 3 minute.'],
    mistakes: ['Previsok/prenizek sedež', 'Zibanje bokov'],
    anim: { frames: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
      const a = (i / 8) * Math.PI * 2, b = a + Math.PI;
      const pN = [92 + Math.cos(a) * 12, 160 + Math.sin(a) * 12], pF = [92 + Math.cos(b) * 12, 160 + Math.sin(b) * 12];
      return { p: { hip: [86, 118], torso: 160, legN: { t: pN, bend: 1 }, legF: { t: pF, bend: 1 }, armN: { t: [128, 112], bend: -1 }, footN: 90, footF: 90 }, d: 120, hold: 0, label: 'Enakomerno vrti' };
    }) },
  },
  {
    id: 'treadmill_run', name: 'Tek na tekoči stezi', eq: ['treadmill'], alt: ['none'], muscles: ['cardio', 'legs'], level: 1, type: 'time', cam: null, met: 9,
    scene: [{ type: 'tread', x: 30, w: 130 }],
    steps: ['Začni s hojo 3 minute.', 'Postopno povečaj hitrost do lahkotnega teka.', 'Drži pokončno držo, kratki koraki.', 'Ne drži se za ročaje.'],
    mistakes: ['Dolgi koraki s pristankom na peti', 'Držanje ročajev'],
    anim: { frames: [
      { p: { hip: [96, 101], torso: 172, legN: { a: 50, b: -10 }, legF: { a: -30, b: -80 }, footN: 90, footF: 120, armN: { a: -40, b: 50 }, armF: { a: 40, b: 130 } }, d: 230, hold: 0, label: 'Lahkoten tek' },
      { p: { hip: [96, 98], torso: 172, legN: { a: 10, b: -20 }, legF: { a: 20, b: -70 }, footN: 90, footF: 100, armN: { a: 0, b: 90 }, armF: { a: 0, b: 90 } }, d: 230, hold: 0, label: 'Lahkoten tek' },
      { p: { hip: [96, 101], torso: 172, legF: { a: 50, b: -10 }, legN: { a: -30, b: -80 }, footF: 90, footN: 120, armF: { a: -40, b: 50 }, armN: { a: 40, b: 130 } }, d: 230, hold: 0, label: 'Lahkoten tek' },
      { p: { hip: [96, 98], torso: 172, legF: { a: 10, b: -20 }, legN: { a: 20, b: -70 }, footF: 90, footN: 100, armN: { a: 0, b: 90 }, armF: { a: 0, b: 90 } }, d: 230, hold: 0, label: 'Lahkoten tek' },
    ] },
  },
];

// ===== DODATNE VAJE (alternative za menjavo) =====
const base = (id) => EXERCISES.find((e) => e.id === id);
const PUSH = base('pushup');
const bench = (x, y, w) => [{ type: 'bench', x, y, w }];
const LY = { hip: [82, 146], torso: 90, headA: 92, legN: { t: [46, ST], bend: -1 } }; // leže na klopi
const BENT = { hip: [82, 112], torso: 128, legN: { t: [104, ST] }, legF: { t: [98, ST] } }; // predklon
const BACK = { hip: [100, 172], torso: -90, headA: -92 }; // leže na hrbtu

const EXTRA = [
  { ...PUSH, id: 'wide_pushup', name: 'Široke sklece', muscles: ['chest', 'shoulders', 'triceps'], level: 2,
    steps: ['Dlani postavi precej širše od ramen (1,5× širina).', 'Telo ravno od glave do pet, trebuh stisnjen.', 'Spusti prsi proti tlom – komolci gredo vstran.', 'Potisni se gor.'] },
  { ...PUSH, id: 'diamond_pushup', name: 'Diamantne sklece', muscles: ['triceps', 'chest'], level: 3,
    steps: ['Dlani postavi skupaj pod prsi – palca in kazalca tvorita »diamant«.', 'Telo ravno, trebuh stisnjen.', 'Spusti se, komolci tesno ob telesu.', 'Potisni se gor s tricepsi.'],
    mistakes: ['Komolci gredo vstran', 'Povešeni boki', 'Premajhen obseg'] },
  {
    id: 'incline_pushup', name: 'Sklece z rokami na klopi', eq: ['bench'], alt: ['none'], muscles: ['chest', 'triceps', 'shoulders'], level: 1, type: 'reps', cam: 'side', met: 6,
    scene: bench(140, 140, 44),
    steps: ['Dlani položi na rob klopi, stola ali mize.', 'Noge iztegni nazaj, telo v ravni liniji.', 'Spusti prsi do roba klopi.', 'Potisni se nazaj gor. Lažja različica klasičnih sklec.'],
    mistakes: ['Povešeni boki', 'Komolci široko vstran'],
    anim: { frames: [
      { p: { hip: [100, 118], torso: 128, legN: { t: [44, 172], bend: -1 }, footN: -20, armN: { t: [158, 138], bend: -1 } }, d: 800, hold: 200, label: 'Spusti prsi k robu' },
      { p: { hip: [106, 130], torso: 120, legN: { t: [44, 172], bend: -1 }, footN: -20, armN: { t: [158, 138], bend: -1 } }, d: 700, hold: 200, label: 'Potisni gor' },
    ] },
    track: { ...PUSH.track, require: { check: 'bodyTilt', max: 55, msg: 'Postavi se v položaj za sklece' } },
  },
  {
    id: 'decline_pushup', name: 'Sklece z nogami na klopi', eq: ['bench'], alt: ['none'], muscles: ['chest', 'shoulders', 'triceps'], level: 3, type: 'reps', cam: 'side', met: 8,
    scene: bench(16, 140, 44),
    steps: ['Stopala položi na klop ali stol, dlani na tla.', 'Telo ravno, trebuh stisnjen.', 'Spusti se z obrazom proti tlom.', 'Potisni se gor. Bolj obremeni zgornji del prsi in ramena.'],
    mistakes: ['Povešeni boki', 'Glava visi'],
    anim: { frames: [
      { p: { hip: [113, 130], torso: 98, legN: { t: [40, 134], bend: -1 }, footN: -30, armN: { t: [162, 177], bend: -1 } }, d: 800, hold: 200, label: 'Spusti se' },
      { p: { hip: [114, 146], torso: 86, legN: { t: [40, 134], bend: -1 }, footN: -30, armN: { t: [162, 177], bend: -1 } }, d: 700, hold: 200, label: 'Potisni gor' },
    ] },
    track: { ...PUSH.track, require: { check: 'bodyTilt', max: 40, msg: 'Postavi se v položaj za sklece' }, rules: [{ phase: 'always', check: 'hipPike', max: 0.15, msg: 'Spusti boke – telo v ravni liniji' }] },
  },
  { ...base('pullup'), id: 'chin_up', name: 'Zgibi s podprijemom', muscles: ['biceps', 'back'], level: 2,
    steps: ['Prijemi drog s podprijemom (dlani proti sebi) v širini ramen.', 'Vise z iztegnjenimi rokami.', 'Povleci se, dokler brada ni nad drogom.', 'Počasi se spusti. Bolj obremeni biceps kot navadni zgibi.'] },
  {
    id: 'db_pullover', name: 'Pulover z ročko', eq: ['dumbbell', 'bench'], muscles: ['back', 'chest'], level: 2, type: 'reps', cam: 'side', met: 4, props: ['db'],
    scene: bench(46, 152, 110),
    steps: ['Lezi na klop, ročko drži z obema rokama nad prsmi.', 'Komolca rahlo pokrčena.', 'Ročko v loku spuščaj za glavo, dokler ne začutiš raztega.', 'Z močjo hrbta jo vrni nad prsi.'],
    mistakes: ['Premočno krčenje komolcev', 'Usločen hrbet'],
    anim: { frames: [
      { p: { ...LY, armN: { t: [136, 92], bend: 1 } }, d: 1000, hold: 150, label: 'Lok za glavo' },
      { p: { ...LY, armN: { t: [184, 136], bend: 1 } }, d: 1000, hold: 250, label: 'Vrni nad prsi' },
    ] },
  },
  {
    id: 'superman', name: 'Superman', eq: [], muscles: ['back', 'glutes'], level: 1, type: 'reps', cam: 'side', met: 3,
    steps: ['Lezi na trebuh, roke iztegni naprej.', 'Hkrati dvigni roke, prsi in noge od tal.', 'Zadrži 2 sekundi, stisni zadnjico.', 'Počasi spusti.'],
    mistakes: ['Sunkovit gib', 'Pretiran zaklon vratu'],
    anim: { frames: [
      { p: { hip: [96, 172], torso: 90, headA: 92, legN: { a: -90, b: -90 }, legF: { a: -90, b: -90 }, footN: -90, footF: -90, armN: { a: 90, b: 90 }, armF: { a: 90, b: 90 } }, d: 800, hold: 200, label: 'Dvigni roke in noge' },
      { p: { hip: [96, 172], torso: 102, headA: 106, legN: { a: -102, b: -104 }, legF: { a: -100, b: -102 }, footN: -100, footF: -100, armN: { a: 112, b: 114 }, armF: { a: 110, b: 112 } }, d: 800, hold: 500, label: 'Zadrži, spusti' },
    ] },
  },
  {
    id: 'pike_pushup', name: 'Sklece v piki (ramena)', eq: [], muscles: ['shoulders', 'triceps'], level: 2, type: 'reps', cam: 'side', met: 6,
    steps: ['Iz položaja sklece dvigni boke visoko – telo kot obrnjen V.', 'Glava med rokama.', 'Upogni komolce in spusti teme proti tlom.', 'Potisni se nazaj gor.'],
    mistakes: ['Boki prenizko', 'Komolci vstran'],
    anim: { frames: [
      { p: { hip: [100, 90], torso: 50, headA: 40, legN: { t: [72, 162], bend: -1 }, footN: -30, armN: { t: [150, 177], bend: -1 } }, d: 800, hold: 200, label: 'Teme proti tlom' },
      { p: { hip: [104, 102], torso: 30, headA: 25, legN: { t: [72, 162], bend: -1 }, footN: -30, armN: { t: [150, 177], bend: -1 } }, d: 800, hold: 200, label: 'Potisni gor' },
    ] },
    track: { metric: 'elbow', dir: -1, start: 145, end: 110, target: 100, targetMsg: 'Spusti glavo nižje', returnMsg: 'Iztegni roke', rules: [] },
  },
  {
    id: 'db_front_raise', name: 'Predročenje z ročkami', eq: ['dumbbell'], muscles: ['shoulders'], level: 1, type: 'reps', cam: 'side', met: 3.5, props: ['db'],
    steps: ['Stoj pokončno, ročki pred stegni.', 'Z iztegnjenimi rokami dvigni ročki naprej do višine ramen.', 'Počasi spusti.'],
    mistakes: ['Zamah s trupom', 'Dvigovanje nad ramena'],
    anim: { frames: [
      { p: stand({ armN: { a: 6, b: 6 }, armF: { a: 2, b: 2 } }), d: 800, hold: 150, label: 'Dvigni naprej' },
      { p: stand({ armN: { a: 90, b: 92 }, armF: { a: 86, b: 88 } }), d: 900, hold: 250, label: 'Počasi spusti' },
    ] },
    track: { metric: 'abduction', dir: 1, start: 30, end: 70, target: 80, targetMsg: 'Dvigni do višine ramen', returnMsg: 'Spusti roke', rules: [{ phase: 'always', check: 'torsoLean', max: 15, msg: 'Ne zibaj se s trupom' }] },
  },
  { ...base('db_curl'), id: 'hammer_curl', name: 'Kladivo upogib z ročkami', muscles: ['biceps'],
    steps: ['Ročki drži z dlanmi obrnjenimi druga proti drugi (kot kladivo).', 'Komolci ob telesu.', 'Dvigni ročki do ramen brez obračanja zapestij.', 'Počasi spusti.'] },
  { ...base('db_curl'), id: 'bb_curl', name: 'Upogib s palico (biceps)', eq: ['barbell'], muscles: ['biceps'], props: ['bb'],
    anim: { frames: base('db_curl').anim.frames.map((f) => ({ ...f, p: { ...f.p, plate: 13 } })) },
    steps: ['Palico primi s podprijemom v širini ramen.', 'Komolci ob telesu, trup miren.', 'Dvigni palico do ramen.', 'Počasi spusti do iztegnjenih rok.'] },
  {
    id: 'db_overhead_ext', name: 'Triceps nad glavo z ročko', eq: ['dumbbell'], muscles: ['triceps'], level: 1, type: 'reps', cam: 'side', met: 3.5, props: ['db'],
    steps: ['Ročko drži z obema rokama nad glavo.', 'Nadlakti ostanejo ob ušesih.', 'Upogni komolce in spusti ročko za glavo.', 'Iztegni roke nazaj gor.'],
    mistakes: ['Komolci se razpirajo', 'Usločen hrbet'],
    anim: { frames: [
      { p: stand({ armN: { a: 172, b: 178 }, armF: { a: 170, b: 176 } }), d: 800, hold: 150, label: 'Spusti za glavo' },
      { p: stand({ armN: { a: 168, b: 12 }, armF: { a: 166, b: 10 } }), d: 800, hold: 250, label: 'Iztegni gor' },
    ] },
    track: { metric: 'elbow', dir: -1, start: 145, end: 90, target: 75, targetMsg: 'Spusti ročko globlje za glavo', returnMsg: 'Popolnoma iztegni roke', rules: [] },
  },
  {
    id: 'db_kickback', name: 'Triceps iztegi v predklonu', eq: ['dumbbell'], muscles: ['triceps'], level: 1, type: 'reps', cam: 'side', met: 3.5, props: ['db'],
    steps: ['Predkloni se (~45°), hrbet raven.', 'Nadlaket drži vzporedno s trupom.', 'Iztegni komolec nazaj, dokler roka ni ravna.', 'Počasi vrni.'],
    mistakes: ['Nadlaket se premika', 'Zamah'],
    anim: { frames: [
      { p: { ...BENT, armN: { a: -52, b: 30 }, armF: { a: -48, b: 32 } }, d: 700, hold: 150, label: 'Iztegni nazaj' },
      { p: { ...BENT, armN: { a: -52, b: -50 }, armF: { a: -48, b: -46 } }, d: 800, hold: 250, label: 'Počasi vrni' },
    ] },
    track: { metric: 'elbow', dir: 1, start: 110, end: 150, target: 160, targetMsg: 'Popolnoma iztegni roko', returnMsg: 'Pokrči komolec', rules: [] },
  },
  {
    id: 'sumo_squat', name: 'Sumo počep', eq: [], muscles: ['legs', 'glutes'], level: 1, type: 'reps', cam: 'front', met: 5,
    steps: ['Stopala zelo široko, prsti obrnjeni navzven.', 'Prsi pokonci, roke sklenjene pred prsmi.', 'Spusti se, kolena potiskaj navzven v smeri prstov.', 'Potisni se gor in stisni zadnjico.'],
    mistakes: ['Kolena padajo navznoter', 'Nagib naprej'],
    anim: { frames: [
      { p: front({ armL: { a: -14, b: 120 }, legL: { a: -22, b: -22 } }), d: 900, hold: 200, label: 'Spusti se – kolena ven' },
      { p: front({ armL: { a: -14, b: 120 }, legL: { a: -82, b: -6 } }), d: 800, hold: 250, label: 'Potisni gor' },
    ] },
    track: { metric: 'kneeMin', dir: -1, start: 155, end: 115, target: 105, targetMsg: 'Počepni globlje', returnMsg: 'Zravnaj se', rules: [] },
  },
  {
    id: 'bulgarian', name: 'Bolgarski počep', eq: ['bench'], alt: ['none'], muscles: ['legs', 'glutes'], level: 2, type: 'reps', cam: 'side', met: 6,
    scene: bench(26, 140, 44),
    steps: ['Stoj pred klopjo (ali stolom), zadnjo nogo položi nanjo.', 'Sprednje stopalo dovolj naprej.', 'Spusti zadnje koleno proti tlom, trup pokončen.', 'Potisni se gor skozi peto sprednje noge. Menjaj nogi.'],
    mistakes: ['Sprednje koleno navznoter', 'Prekratka razdalja do klopi'],
    anim: { frames: [
      { p: { hip: [100, 108], torso: 180, legN: { t: [126, ST] }, legF: { t: [54, 135], bend: 1 }, footF: 60, armN: { a: 4, b: 4 }, armF: { a: -4, b: -2 } }, d: 900, hold: 200, label: 'Spusti zadnje koleno' },
      { p: { hip: [96, 140], torso: 176, legN: { t: [126, ST] }, legF: { t: [54, 135], bend: 1 }, footF: 60, armN: { a: 4, b: 4 }, armF: { a: -4, b: -2 } }, d: 800, hold: 250, label: 'Potisni gor' },
    ] },
    track: { metric: 'knee', dir: -1, start: 150, end: 110, target: 100, targetMsg: 'Spusti se nižje', returnMsg: 'Zravnaj se', rules: [{ phase: 'down', check: 'torsoLean', max: 30, msg: 'Trup pokončno' }] },
  },
  {
    id: 'jump_squat', name: 'Počep s poskokom', eq: [], muscles: ['legs', 'glutes', 'cardio'], level: 2, type: 'reps', cam: 'side', met: 9,
    steps: ['Spusti se v počep.', 'Eksplozivno skoči čim višje.', 'Pristani mehko in takoj v naslednji počep.'],
    mistakes: ['Trd pristanek', 'Kolena navznoter'],
    anim: { frames: [
      { p: { hip: [80, 146], torso: 142, legN: { t: [104, ST] }, legF: { t: [98, ST] }, armN: { a: -30, b: -20 }, armF: { a: -34, b: -24 } }, d: 300, hold: 80, label: 'Eksplozivno gor' },
      { p: { hip: [100, 88], torso: 180, legN: { t: [106, 160] }, legF: { t: [100, 160] }, footN: 40, footF: 40, armN: { a: 160, b: 170 }, armF: { a: 156, b: 166 } }, d: 300, hold: 60, label: 'Skok' },
      { p: { hip: [100, 104], torso: 180, legN: { t: [104, ST] }, legF: { t: [98, ST] }, armN: { a: 20, b: 20 }, armF: { a: 16, b: 16 } }, d: 450, hold: 60, label: 'Mehak pristanek' },
    ] },
    track: { metric: 'knee', dir: -1, start: 155, end: 115, target: 105, targetMsg: 'Počepni globlje pred skokom', returnMsg: '', rules: [] },
  },
  {
    id: 'hip_thrust', name: 'Dvig bokov s hrbtom na klopi', eq: ['bench'], alt: ['none'], muscles: ['glutes', 'legs'], level: 2, type: 'reps', cam: 'side', met: 4,
    scene: bench(20, 134, 44),
    steps: ['Zgornji del hrbta nasloni na rob klopi (ali kavča).', 'Stopala na tleh, kolena pokrčena.', 'Skozi pete dvigni boke do ravne linije ramena–kolena.', 'Na vrhu močno stisni zadnjico, nato spusti.'],
    mistakes: ['Usločen spodnji del hrbta', 'Premalo dvignjeni boki'],
    anim: { frames: [
      { p: { hip: [96, 164], torso: -128, headA: -110, legN: { t: [136, ST], bend: 1 }, armN: { a: -40, b: -60 } }, d: 800, hold: 150, label: 'Dvigni boke' },
      { p: { hip: [100, 130], torso: -92, headA: -60, legN: { t: [136, ST], bend: 1 }, armN: { a: -60, b: -80 } }, d: 800, hold: 450, label: 'Stisni zadnjico' },
    ] },
    track: { metric: 'hipAngle', dir: 1, start: 130, end: 155, target: 165, targetMsg: 'Dvigni boke višje', returnMsg: 'Spusti boke', rules: [] },
  },
  {
    id: 'donkey_kick', name: 'Brca nazaj na vseh štirih', eq: [], muscles: ['glutes'], level: 1, type: 'reps', cam: 'side', met: 3.5,
    steps: ['Postavi se na vse štiri: dlani pod rameni, kolena pod boki.', 'Pokrčeno nogo potisni s peto proti stropu.', 'Na vrhu stisni zadnjico, hrbet ne usloči.', 'Vrni koleno pod bok. Menjaj nogi.'],
    mistakes: ['Usločen hrbet', 'Zibanje'],
    anim: { frames: [
      { p: { hip: [100, 128], torso: 98, headA: 100, armN: { a: 0, b: 0 }, legN: { a: 0, b: -90 }, legF: { a: 0, b: -90 }, footN: -90, footF: -90 }, d: 700, hold: 150, label: 'Peta proti stropu' },
      { p: { hip: [100, 128], torso: 98, headA: 100, armN: { a: 0, b: 0 }, legN: { a: -118, b: -180 }, legF: { a: 0, b: -90 }, footN: -200, footF: -90 }, d: 700, hold: 350, label: 'Stisni, vrni' },
    ] },
    track: { metric: 'hipAngle', dir: 1, start: 115, end: 145, target: 155, targetMsg: 'Nogo dvigni višje', returnMsg: 'Koleno vrni pod bok', rules: [] },
  },
  {
    id: 'leg_raise', name: 'Dvig nog leže', eq: [], muscles: ['core'], level: 2, type: 'reps', cam: 'side', met: 3.8,
    steps: ['Lezi na hrbet, roke ob telesu.', 'Iztegnjene noge dvigni do navpičnice.', 'Počasi jih spusti tik nad tla – spodnji del hrbta ostane na tleh.'],
    mistakes: ['Usločen spodnji del hrbta', 'Sunkovit spust'],
    anim: { frames: [
      { p: { ...BACK, legN: { a: 92, b: 92 }, legF: { a: 90, b: 90 }, footN: 180, footF: 180, armN: { a: 88, b: 90 } }, d: 900, hold: 150, label: 'Dvigni noge' },
      { p: { ...BACK, legN: { a: 178, b: 178 }, legF: { a: 176, b: 176 }, footN: 260, footF: 260, armN: { a: 88, b: 90 } }, d: 1100, hold: 250, label: 'Počasi spusti' },
    ] },
    track: { metric: 'hipAngle', dir: -1, start: 155, end: 115, target: 100, targetMsg: 'Noge dvigni višje', returnMsg: 'Noge spusti nižje', rules: [] },
  },
  {
    id: 'dead_bug', name: 'Mrtvi hrošč', eq: [], muscles: ['core'], level: 1, type: 'reps', cam: null, met: 3,
    steps: ['Lezi na hrbet, roke iztegni proti stropu, kolena pokrčena nad boki.', 'Hkrati iztegni nasprotno roko za glavo in nogo naprej.', 'Spodnji del hrbta pritisnjen ob tla.', 'Vrni in menjaj strani.'],
    mistakes: ['Hrbet se dvigne od tal', 'Prehitro'],
    anim: { frames: [
      { p: { ...BACK, armN: { a: 180, b: 180 }, armF: { a: 180, b: 180 }, legN: { a: 180, b: 90 }, legF: { a: 180, b: 90 }, footN: 180, footF: 180 }, d: 900, hold: 150, label: 'Iztegni roko in nogo' },
      { p: { ...BACK, armN: { a: 270, b: 272 }, armF: { a: 180, b: 180 }, legN: { a: 100, b: 98 }, legF: { a: 180, b: 90 }, footN: 180, footF: 180 }, d: 900, hold: 250, label: 'Vrni, menjaj' },
    ] },
  },
];
EXERCISES.push(...EXTRA);

// obremenitev za predlog teže (ratio = 1RM / telesna teža, srednja raven, moški; db = na roko)
const LOAD = {
  db_curl: ['db', 0.17], hammer_curl: ['db', 0.18], db_press: ['db', 0.24], db_lateral: ['db', 0.09], db_front_raise: ['db', 0.1],
  db_row: ['db', 0.38], goblet_squat: ['db1', 0.45], db_rdl: ['db', 0.4], db_bench: ['db', 0.34], db_pullover: ['db1', 0.3],
  db_overhead_ext: ['db1', 0.25], db_kickback: ['db', 0.08], bb_deadlift: ['bb', 1.5], bb_squat: ['bb', 1.25], bb_bench: ['bb', 1.0],
  bb_row: ['bb', 0.8], bb_curl: ['bb', 0.42], kb_swing: ['kb', 0.3],
};
for (const id of ['muscle_up', 'handstand', 'l_sit', 'pistol']) { const e = EXERCISES.find((x) => x.id === id); if (e) e.skill = true; }
for (const [id, [kind, ratio]] of Object.entries(LOAD)) { const e = EXERCISES.find((x) => x.id === id); if (e) e.load = { kind, ratio }; }

// ===== FITNES NAPRAVE (prave animacije iz MuscledeX) =====
const SEAT = (x = 72) => [{ type: 'bench', x, y: 148, w: 46 }];
EXERCISES.push(
  {
    id: 'lat_pulldown', name: 'Poteg na lat napravi', eq: ['machine'], muscles: ['back', 'biceps'], level: 1, type: 'reps', cam: null, met: 5, scene: SEAT(),
    steps: ['Usedi se, kolena zatakni pod blazinice.', 'Drog primi širše od ramen z nadprijemom.', 'Prsi gor, povleci drog do zgornjega dela prsi.', 'Stisni lopatice navzdol in nazaj, nato počasi vrni.'],
    mistakes: ['Zaklon s trupom', 'Vlečenje za vrat', 'Prehiter povratek'],
    anim: { frames: [
      { p: { hip: [100, 141], torso: 180, legN: { a: 90, b: 0 }, armN: { el: [104, 62], wr: [108, 36] } }, d: 900, hold: 150, label: 'Povleci do prsi' },
      { p: { hip: [100, 141], torso: 176, legN: { a: 90, b: 0 }, armN: { el: [94, 110], wr: [106, 86] } }, d: 1000, hold: 250, label: 'Počasi gor' },
    ] },
  },
  {
    id: 'cable_row', name: 'Veslanje na kablu sede', eq: ['machine'], muscles: ['back', 'biceps'], level: 1, type: 'reps', cam: null, met: 5, scene: SEAT(70),
    steps: ['Usedi se, stopala na opori, kolena rahlo pokrčena.', 'Ročaj primi z iztegnjenimi rokami, hrbet raven.', 'Povleci ročaj proti trebuhu, komolci ob telesu.', 'Stisni lopatice, nato počasi iztegni roke.'],
    mistakes: ['Zibanje s trupom naprej-nazaj', 'Okrogel hrbet', 'Dvigovanje ramen'],
    anim: { frames: [
      { p: { hip: [96, 141], torso: 172, legN: { t: [152, 150], bend: 1 }, armN: { el: [122, 92], wr: [148, 94] } }, d: 800, hold: 150, label: 'Povleci k trebuhu' },
      { p: { hip: [96, 141], torso: 182, legN: { t: [152, 150], bend: 1 }, armN: { el: [80, 100], wr: [102, 106] } }, d: 900, hold: 250, label: 'Počasi iztegni' },
    ] },
  },
  {
    id: 'leg_press', name: 'Nožna preša', eq: ['machine'], muscles: ['legs', 'glutes'], level: 1, type: 'reps', cam: null, met: 5,
    steps: ['Usedi se, hrbet in zadnjica trdno na sedežu.', 'Stopala v širini ramen na sredino plošče.', 'Spusti ploščo, dokler kolena niso pod ~90°.', 'Potisni skozi pete, kolen na vrhu ne zakleni.'],
    mistakes: ['Zaklepanje kolen', 'Dvigovanje zadnjice s sedeža', 'Kolena navznoter'],
    anim: { frames: [
      { p: { hip: [84, 148], torso: -135, headA: -150, legN: { t: [112, 112], bend: 1 }, footN: 150, armN: { a: 20, b: 40 } }, d: 900, hold: 150, label: 'Potisni skozi pete' },
      { p: { hip: [84, 148], torso: -135, headA: -150, legN: { t: [136, 96], bend: 1 }, footN: 150, armN: { a: 20, b: 40 } }, d: 1000, hold: 200, label: 'Počasi spusti' },
    ] },
  },
  {
    id: 'leg_extension', name: 'Iztegovanje nog na napravi', eq: ['machine'], muscles: ['legs'], level: 1, type: 'reps', cam: null, met: 4, scene: SEAT(66),
    steps: ['Usedi se, hrbet ob naslon, blazinica nad gležnji.', 'Primi ročaje ob sedežu.', 'Iztegni kolena do skoraj ravnih nog, stisni sprednja stegna.', 'Počasi spusti.'],
    mistakes: ['Zamah', 'Dvigovanje zadnjice', 'Prehiter spust'],
    anim: { frames: [
      { p: { hip: [96, 141], torso: 184, legN: { a: 90, b: 2 }, legF: { a: 90, b: 0 }, armN: { a: 8, b: 20 } }, d: 800, hold: 150, label: 'Iztegni kolena' },
      { p: { hip: [96, 141], torso: 184, legN: { a: 90, b: 86 }, legF: { a: 90, b: 0 }, armN: { a: 8, b: 20 } }, d: 1000, hold: 300, label: 'Počasi spusti' },
    ] },
  },
  {
    id: 'triceps_pushdown', name: 'Potisk tricepsa na kablu', eq: ['machine'], muscles: ['triceps'], level: 1, type: 'reps', cam: null, met: 4,
    steps: ['Stoj pred kablom, drog primi z nadprijemom.', 'Komolci ob telesu, nadlakti mirne.', 'Potisni drog navzdol do iztegnjenih rok.', 'Počasi vrni do višine prsi.'],
    mistakes: ['Komolci se premikajo naprej', 'Nagibanje nad drog', 'Premajhen obseg'],
    anim: { frames: [
      { p: { hip: [100, 104], torso: 176, legN: { t: [104, 177] }, legF: { t: [98, 177] }, armN: { el: [101, 80], wr: [124, 70] }, armF: { el: [99, 80], wr: [122, 70] } }, d: 700, hold: 150, label: 'Potisni dol' },
      { p: { hip: [100, 104], torso: 176, legN: { t: [104, 177] }, legF: { t: [98, 177] }, armN: { el: [101, 80], wr: [106, 106] }, armF: { el: [99, 80], wr: [104, 106] } }, d: 900, hold: 250, label: 'Počasi gor' },
    ] },
  },
);
for (const [id, r] of [['lat_pulldown', 0.65], ['cable_row', 0.65], ['leg_press', 2.0], ['leg_extension', 0.6], ['triceps_pushdown', 0.35]]) EXERCISES.find((e) => e.id === id).load = { kind: 'stack', ratio: r };

// brez slike lika (MuscledeX) – skrito iz seznamov
for (const id of ['wall_sit', 'bike', 'treadmill_run']) { const e = EXERCISES.find((x) => x.id === id); if (e) e.hidden = true; }
// ===== DODATNE VAJE (različice z istim, preverjenim gibom) =====
const V = (id, over) => { const b = EXERCISES.find((e) => e.id === id); return { ...b, alt: undefined, load: undefined, skill: undefined, hidden: undefined, ...over, variantOf: id }; };
const slow = (frames, k) => frames.map((f) => ({ ...f, d: Math.round(f.d * k), hold: Math.round((f.hold || 0) * k) }));
EXERCISES.push(
  // PRSI
  V('db_bench', { id: 'db_fly', name: 'Razpiranje z ročkami na klopi (fly)', muscles: ['chest', 'shoulders'], level: 2,
    steps: ['Leži na klopi, ročki nad prsmi, dlani obrnjeni druga proti drugi.', 'Komolca rahlo pokrči in ju drži tako ves čas.', 'V loku razpri roke vstran, dokler ne začutiš raztega v prsih.', 'V istem loku stisni ročki nazaj nad prsi.'],
    mistakes: ['Prenizko spuščanje (ramena)', 'Iztegnjeni komolci', 'Pretežki ročki'] }),
  V('pushup', { id: 'tempo_pushup', name: 'Počasne sklece (3 s dol)', level: 2,
    anim: { frames: slow(EXERCISES.find((e) => e.id === 'pushup').anim.frames, 1.8) },
    steps: ['Začni v položaju za sklece, telo ravno.', 'Spuščaj se počasi – šteješ do 3.', 'Na dnu se za trenutek ustavi.', 'Hitro potisni gor.'],
    mistakes: ['Prehitro spuščanje', 'Povešeni boki', 'Premajhen obseg'] }),
  V('decline_pushup', { id: 'feet_up_wide_pushup', name: 'Široke sklece z nogami na klopi', muscles: ['chest', 'shoulders', 'triceps'], level: 3,
    steps: ['Noge položi na klop, dlani široko na tla.', 'Telo ravno, trebuh stisnjen.', 'Spusti prsi proti tlom, komolci vstran.', 'Potisni se gor – poudarek na zgornjem delu prsi.'] }),
  // HRBET
  V('db_row', { id: 'db_single_row', name: 'Enoročno veslanje z ročko', muscles: ['back', 'biceps'], level: 1,
    steps: ['Eno koleno in roko nasloni na klop, hrbet vodoraven.', 'Ročko drži v drugi roki pod ramo.', 'Povleci ročko proti boku, komolec gre ob telesu nazaj.', 'Počasi spusti. Naredi vse ponovitve, nato zamenjaj stran.'],
    mistakes: ['Obračanje trupa', 'Vlečenje z roko namesto s hrbtom'] }),
  V('superman', { id: 'superman_hold', name: 'Superman zadrževanje', type: 'time', level: 1,
    steps: ['Leži na trebuhu, roke iztegnjene naprej.', 'Hkrati dvigni roke, prsi in noge od tal.', 'Zadrži položaj, pogled proti tlom.', 'Diha enakomerno.'],
    mistakes: ['Zabijanje glave nazaj', 'Prenizek dvig'] }),
  // RAMENA
  V('db_press', { id: 'arnold_press', name: 'Arnoldov potisk', muscles: ['shoulders', 'triceps'], level: 2,
    steps: ['Ročki drži pred obrazom, dlani obrnjene k tebi.', 'Med potiskom gor zavrti dlani naprej.', 'Na vrhu iztegni roke.', 'Med spuščanjem dlani zavrti nazaj k sebi.'],
    mistakes: ['Usločen hrbet', 'Prehiter gib', 'Nepopoln obrat'] }),
  V('db_press', { id: 'bb_ohp', name: 'Potisk palice nad glavo (vojaški potisk)', eq: ['barbell'], props: ['bb'], level: 3,
    anim: { frames: EXERCISES.find((e) => e.id === 'db_press').anim.frames.map((f) => ({ ...f, p: { ...f.p, plate: 13 } })) },
    steps: ['Palico drži na zgornjem delu prsi, prijem malo širši od ramen.', 'Stisni zadnjico in trebuh.', 'Potisni palico naravnost nad glavo, glava gre skozi »okno«.', 'Nadzorovano spusti na prsi.'],
    mistakes: ['Usločen spodnji hrbet', 'Palica gre naprej', 'Pomoč z nogami'] }),
  V('db_lateral', { id: 'lateral_hold', name: 'Zadrževanje odročenja', type: 'time', level: 2,
    steps: ['Dvigni ročki vstran do višine ramen.', 'Zadrži položaj, komolca rahlo pokrčena.', 'Ramena drži spuščena stran od ušes.', 'Diha enakomerno.'],
    mistakes: ['Dvigovanje ramen', 'Roke padajo pod višino ramen'] }),
  // BICEPS
  V('db_curl', { id: 'zottman_curl', name: 'Zottmanov upogib', muscles: ['biceps', 'forearms'],
    steps: ['Dvigni ročki z dlanmi obrnjenimi gor.', 'Na vrhu zavrti dlani navzdol.', 'Počasi spusti z dlanmi navzdol.', 'Spodaj zavrti nazaj in ponovi.'],
    mistakes: ['Zibanje s trupom', 'Prehitro spuščanje'] }),
  V('bb_curl', { id: 'bb_reverse_curl', name: 'Upogib s palico z nadprijemom', muscles: ['biceps', 'forearms'],
    steps: ['Palico primi z nadprijemom (dlani navzdol) v širini ramen.', 'Komolci ob telesu.', 'Dvigni palico do ramen.', 'Počasi spusti.'],
    mistakes: ['Upogibanje zapestij', 'Zamah s trupom'] }),
  V('db_curl', { id: 'slow_curl', name: 'Počasni upogib z ročkami (4 s dol)', anim: { frames: slow(EXERCISES.find((e) => e.id === 'db_curl').anim.frames, 1.7) },
    steps: ['Dvigni ročki do ramen.', 'Na vrhu stisni biceps za 1 s.', 'Spuščaj počasi – šteješ do 4.', 'Spodaj popolnoma iztegni roke.'],
    mistakes: ['Prehitro spuščanje', 'Komolci gredo naprej'] }),
  // TRICEPS
  V('bb_bench', { id: 'close_bench', name: 'Ozki potisk s prsi (triceps)', muscles: ['triceps', 'chest'], level: 3,
    steps: ['Leži na klopi, palico primi v širini ramen.', 'Komolci ostanejo tesno ob telesu.', 'Spusti palico na spodnji del prsi.', 'Potisni gor s tricepsi.'],
    mistakes: ['Prijem preozek (zapestja)', 'Komolci gredo vstran'] }),
  V('bench_dip', { id: 'slow_dip', name: 'Počasni dipi na klopi', muscles: ['triceps', 'chest'], anim: { frames: slow(EXERCISES.find((e) => e.id === 'bench_dip').anim.frames, 1.7) },
    steps: ['Dlani na rob klopi, noge iztegnjene.', 'Spuščaj se počasi 3 s, komolci nazaj.', 'Spodaj se za trenutek ustavi.', 'Potisni se gor.'] }),
  // MEČA
  V('calf_raise', { id: 'db_calf_raise', name: 'Dvig na prste z ročkami', eq: ['dumbbell'], props: ['db'], level: 1,
    steps: ['Stoj pokončno z ročkama ob telesu.', 'Dvigni se čim višje na prste.', 'Na vrhu zadrži 1 s.', 'Počasi spusti pete.'] }),
  V('calf_raise', { id: 'slow_calf_raise', name: 'Počasni dvig na prste', anim: { frames: slow(EXERCISES.find((e) => e.id === 'calf_raise').anim.frames, 1.8) },
    steps: ['Stoj na robu stopnice ali na tleh.', 'Počasi se dvigni na prste (2 s).', 'Na vrhu zadrži 2 s.', 'Počasi spusti (3 s).'] }),
  // ZADNJICA / NOGE
  V('lunge', { id: 'reverse_lunge', name: 'Vzvratni izpadni korak', muscles: ['glutes', 'legs'],
    steps: ['Stoj pokončno.', 'Z eno nogo naredi velik korak nazaj.', 'Spusti zadnje koleno skoraj do tal, sprednje koleno nad gležnjem.', 'Odrini se nazaj v stoj.'] }),
  V('sumo_squat', { id: 'db_sumo_squat', name: 'Sumo počep z ročko', eq: ['dumbbell'], props: ['db'], muscles: ['glutes', 'legs'], level: 2,
    steps: ['Stopala zelo široko, prsti obrnjeni ven.', 'Ročko drži z obema rokama med nogami.', 'Počepni, kolena potiskaj ven.', 'Dvigni se in stisni zadnjico.'] }),
  V('hip_thrust', { id: 'db_hip_thrust', name: 'Dvig bokov z ročko', eq: ['bench', 'dumbbell'], props: ['db'], level: 2,
    steps: ['Zgornji del hrbta nasloni na klop, ročko položi na boke.', 'Stopala v širini bokov.', 'Dvigni boke, da je telo vodoravno.', 'Na vrhu stisni zadnjico, počasi spusti.'] }),
  // TREBUH
  V('crunch', { id: 'bicycle_crunch', name: 'Kolesarski trebušnjaki', muscles: ['core'], level: 2,
    steps: ['Leži na hrbtu, roke za glavo.', 'Dvigni ramena in noge od tal.', 'Komolec vodi proti nasprotnemu kolenu.', 'Izmenjuj strani počasi in nadzorovano.'] }),
  V('leg_raise', { id: 'flutter_kicks', name: 'Škarje (flutter kicks)', muscles: ['core'], level: 2,
    steps: ['Leži na hrbtu, roke ob telesu ali pod zadnjico.', 'Spodnji del hrbta pritisni v tla.', 'Dvigni noge malo od tal.', 'Izmenično hitro dviguj in spuščaj nogi.'] }),
  V('plank', { id: 'plank_tap', name: 'Deska z dotiki ramen', type: 'time', level: 2,
    steps: ['Postavi se v desko na iztegnjenih rokah.', 'Z eno roko se dotakni nasprotne rame.', 'Izmenjuj roki, boki ostanejo mirni.', 'Trebuh ves čas stisnjen.'] }),
);
for (const [id, l] of [['db_fly', ['db', 0.16]], ['db_single_row', ['db', 0.4]], ['arnold_press', ['db', 0.2]], ['bb_ohp', ['bb', 0.6]], ['lateral_hold', ['db', 0.06]], ['zottman_curl', ['db', 0.14]],
  ['bb_reverse_curl', ['bb', 0.32]], ['slow_curl', ['db', 0.13]], ['close_bench', ['bb', 0.8]], ['db_calf_raise', ['db', 0.3]], ['db_sumo_squat', ['db1', 0.45]], ['db_hip_thrust', ['db1', 0.5]]]) {
  const e = EXERCISES.find((x) => x.id === id); if (e) e.load = { kind: l[0], ratio: l[1] };
}
export const byId = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));

export function availableFor(eqList) {
  const have = new Set(['none', 'mat', ...eqList]);
  return EXERCISES.filter((e) => !e.hidden && ( e.eq.every((q) => have.has(q)) || (e.alt && e.alt.every((q) => have.has(q)))));
}

export const canTrack = (ex) => !!ex.track && !!ex.cam;

// alternative za menjavo: ista glavna mišična skupina, na voljo s tvojo opremo
export function alternatives(ex, eqList) {
  const av = availableFor(eqList);
  const main = ex.muscles[0];
  return av.filter((e) => e.id !== ex.id && e.type === ex.type && (e.muscles[0] === main || (e.muscles.includes(main) && e.muscles.indexOf(main) <= 1)))
    .sort((a, b) => (b.muscles[0] === main) - (a.muscles[0] === main) || a.level - b.level);
}
