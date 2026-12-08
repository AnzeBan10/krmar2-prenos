// Obvestila: voda, trening (z današnjim programom) in misel dneva
import { LocalNotifications, isNative } from './native.js';
import { state, today, daysBetween } from './store.js';
import { programById } from './programs.js';
import { quoteFor, WATER_MSGS } from './quotes.js';

export const notifDefaults = () => ({ water: true, waterFrom: 9, waterTo: 21, waterEvery: 2, workout: true, workoutTime: '17:30', quote: true, quoteTime: '08:00', ...(state.notif || {}) });

const at = (dayOffset, hh, mm) => { const d = new Date(); d.setDate(d.getDate() + dayOffset); d.setHours(hh, mm, 0, 0); return d; };
const hm = (s) => s.split(':').map(Number);

function planFor(dayOffset) {
  const ap = state.activeProgram; if (!ap) return null;
  const p = programById[ap.id]; if (!p) return null;
  const d = daysBetween(ap.start, today()) + dayOffset;
  if (d < 0 || d >= p.days) return null;
  return p.day(d);
}

export async function scheduleAll() {
  if (!isNative || !LocalNotifications) return false;
  try {
    const perm = await LocalNotifications.requestPermissions();
    if (perm.display !== 'granted') return false;
    try { await LocalNotifications.createChannel({ id: 'fitpro', name: 'FitPro AI', importance: 4, vibration: true }); } catch { /* starejši Android */ }
    // počisti stara obvestila te aplikacije
    const pend = await LocalNotifications.getPending();
    if (pend.notifications?.length) await LocalNotifications.cancel({ notifications: pend.notifications.map((n) => ({ id: n.id })) });
    await LocalNotifications.cancel({ notifications: [{ id: 1001 }] }).catch(() => {});

    const N = notifDefaults(), list = [], now = Date.now();
    const trainedToday = state.history.some((h) => h.date === today());
    const push = (id, title, body, date) => { if (date.getTime() > now + 30000) list.push({ id, title, body, channelId: 'fitpro', schedule: { at: date, allowWhileIdle: true }, smallIcon: 'ic_stat_fitpro', iconColor: '#c6ff3d' }); };

    for (let i = 0; i < 14; i++) {
      if (N.quote) { const [h, m] = hm(N.quoteTime); const d = at(i, h, m); push(3000 + i, '💬 Misel dneva', quoteFor(d), d); }
      if (N.workout && !(i === 0 && trainedToday)) {
        const pl = planFor(i), [h, m] = hm(N.workoutTime);
        if (pl && pl.rest) { if (i % 7 === 0) push(4000 + i, '😌 Dan počitka', 'Danes počivaj – mišice rastejo med počitkom. Lahek sprehod paše.', at(i, h, m)); }
        else if (pl) push(4000 + i, '🏋️ Čas za trening!', `Danes na sporedu: ${pl.title.replace(/<[^>]+>/g, '')} (${pl.items.length} vaj). Pojdi v fitnes! 💪`, at(i, h, m));
        else push(4000 + i, '🏋️ Čas za trening!', 'Danes še nisi treniral. Že 20 minut naredi razliko! 💪', at(i, h, m));
      }
    }
    if (N.water) {
      const drank = state.water[today()] || 0;
      for (let i = 0; i < 3; i++) for (let h = N.waterFrom, k = 0; h <= N.waterTo; h += N.waterEvery, k++) {
        if (i === 0 && drank >= 8) break;
        push(5000 + i * 24 + h, 'Voda', WATER_MSGS[(h + i) % WATER_MSGS.length], at(i, h, 0));
      }
    }
    if (list.length) await LocalNotifications.schedule({ notifications: list });
    return true;
  } catch (e) { console.warn('obvestila', e); return false; }
}
