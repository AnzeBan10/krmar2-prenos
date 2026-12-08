// Jezik vaj: slovenščina ali angleščina (imena, koraki, napake, faze, glasovni popravki AI)
import { EXERCISES, MUSCLES, EQUIPMENT } from './exercises.js';
import { EX_EN, LABEL_EN, CUE_EN, MUSCLES_EN, EQUIPMENT_EN } from './exercises-en.js';

export let exLang = 'sl';
export function applyExLang(lang) {
  exLang = lang === 'en' ? 'en' : 'sl';
  if (exLang !== 'en') return;
  for (const e of EXERCISES) {
    const t = EX_EN[e.id];
    if (t) { e.name = t[0]; e.steps = t[1]; e.mistakes = t[2]; }
    for (const f of e.anim.frames) if (f.label && LABEL_EN[f.label]) f.label = LABEL_EN[f.label];
  }
  for (const k in MUSCLES) if (MUSCLES_EN[k]) MUSCLES[k] = MUSCLES_EN[k];
  for (const k in EQUIPMENT) if (EQUIPMENT_EN[k]) EQUIPMENT[k].name = EQUIPMENT_EN[k];
}
// prevod sporočil AI trenerja
export const T = (s) => (exLang === 'en' && s ? CUE_EN[s] || CUE_EN[s.trim()] || s : s);
