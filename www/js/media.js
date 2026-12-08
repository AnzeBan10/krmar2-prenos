// Slike in animacije vaj (MuscledeX lik). Datoteke prenese GitHub Actions v www/media/mdx (index.json).
export const MEDIA = {};
export async function loadMedia() {
  try {
    const r = await fetch('media/mdx/index.json', { cache: 'no-store' });
    if (r.ok) Object.assign(MEDIA, await r.json());
  } catch { /* ni slik – uporabi animirano postavo */ }
}
export function mediaHtml(id, cls = '') {
  const m = MEDIA[id]; if (!m) return '';
  const src = m.loop || m.img;
  return `<img class="demo-media ${cls}" src="${src}" alt="" onerror="this.onerror=null;${m.loop && m.img ? `this.src='${m.img}'` : "this.style.display='none'"}">`;
}
export const hasMedia = (id) => !!MEDIA[id];
