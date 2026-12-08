// Posnetki/demonstracije vaj (npr. iz MuscledeX). Ključ = id vaje, vrednost = pot do .mp4/.webm/.gif/.webp v www/media/ ali URL.
// Ko je posnetek dodan, se prikaže namesto animirane postave.
export const MEDIA = {
  // squat: 'media/squat.mp4',
};
export function mediaHtml(id, cls = '') {
  const src = MEDIA[id]; if (!src) return '';
  return /\.(mp4|webm|mov)$/i.test(src)
    ? `<video class="demo-media ${cls}" src="${src}" autoplay loop muted playsinline></video>`
    : `<img class="demo-media ${cls}" src="${src}" alt="">`;
}
