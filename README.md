# FitPro AI 💪🤖

Fitnes aplikacija za Android (slovenščina) z AI trenerjem.

## Funkcije
- **📸 Skener opreme** – poslikaš opremo (ročke, olimpijska palica, drog, klop, kolo), AI jo prepozna in predlaga vaje. Kar ni prepoznano, izbereš ročno.
- **🤖 AI trener s kamero** – med snemanjem prepozna 33 točk telesa (MediaPipe Pose), šteje **samo pravilne** ponovitve in sproti popravlja tehniko (globina počepa, povešeni boki, komolec ob telesu …), glasovno in z vibracijo. Serijo lahko posnameš in si jo ogledaš.
- **🎬 Animacije** pravilne izvedbe za vsako vajo (28 vaj) + koraki in pogoste napake.
- **📅 Programi**: 90-dnevni izziv preobrazbe (3 faze), 30-dnevni izziv počepov, 30-dnevni izziv sklec, 28-dnevni izziv deske, 21-dnevni HIIT, 6 tednov z ročkami, osebni načrt.
- **🏆 Izzivi spretnosti (kalistenika)** – 100 sklec, 30 zgibov, muscle-upi, 200 počepov, pistol počep, stoja na rokah, L-sed, 5 min deske … vse v eni seriji, preverjeno z AI; bronasta/srebrna/zlata medalja in rang.
- **📈 Napredek**: nizi, XP in nivoji, 17 dosežkov, osebni rekordi, koledar, graf teže, zgodovina, kalorije, voda.
- **🔒 Blokada družbenih omrežij** – izbrane aplikacije (Instagram, TikTok …) so zaklenjene, dokler ne opraviš treninga z dovolj pravilnimi ponovitvami, preverjenimi s kamero. Nato so odklenjene za izbrani čas ali do konca dneva.
- ⏰ Dnevni opomnik, deljenje rezultatov.

## Namestitev na telefon
1. Odpri zavihek **Releases** tega repozitorija na telefonu.
2. Prenesi najnovejši `FitPro-AI-v1.0.X.apk`.
3. Odpri datoteko in dovoli »Namestitev iz neznanih virov«.
4. Za blokado: v aplikaciji → Blokada → Vklopi → *Nastavitve → Dostopnost → FitPro AI → Vklopi*.

Vsak `push` na vejo `main` samodejno zgradi nov APK (GitHub Actions).

## Tehnično
- Capacitor 8 + vanilla JS (`www/`), MediaPipe Tasks Vision (PoseLandmarker, ImageClassifier) – modeli so priloženi v APK.
- Native Android (Java): `AppBlockerPlugin`, `BlockerAccessibilityService`, `BlockActivity`, TTS.
- Test logike AI trenerja: `node test/engine.test.mjs`.
- Lokalni preizkus v brskalniku: `npx http-server www` (blokada je tam le predogled).

> APK je podpisan z razvojnim ključem (`android/app/fitpro-debug.keystore`), da se posodobitve namestijo čez staro verzijo. Za Google Play potrebuješ svoj zasebni ključ.
