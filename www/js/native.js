// Most do Android (Capacitor). V brskalniku deluje simulacija, da je aplikacijo mogoče preizkusiti.
import { Capacitor, registerPlugin } from '../lib/capacitor-core.js';
export const isNative = (() => { try { return Capacitor.isNativePlatform(); } catch { return false; } })();

const webBlocker = {
  async isAccessibilityEnabled() { return { enabled: false, available: false, usage: false, overlay: false }; },
  async openUsageSettings() { alert('Na telefonu se tu odprejo nastavitve »Dostop do podatkov o uporabi«.'); },
  async openOverlaySettings() { alert('Na telefonu se tu odprejo nastavitve »Prikaz čez druge aplikacije«.'); },
  async openAppSettings() { alert('Na telefonu se tu odprejo nastavitve aplikacije.'); },
  async openAccessibilitySettings() { alert('Na telefonu se tu odprejo nastavitve dostopnosti.'); },
  async getInstalledApps() {
    return { apps: [
      { packageName: 'com.instagram.android', label: 'Instagram' }, { packageName: 'com.zhiliaoapp.musically', label: 'TikTok' },
      { packageName: 'com.facebook.katana', label: 'Facebook' }, { packageName: 'com.snapchat.android', label: 'Snapchat' },
      { packageName: 'com.google.android.youtube', label: 'YouTube' }, { packageName: 'com.twitter.android', label: 'X' },
      { packageName: 'com.reddit.frontpage', label: 'Reddit' }, { packageName: 'com.whatsapp', label: 'WhatsApp' },
    ] };
  },
  async configure() { return {}; },
  async getStatus() { return { enabled: false, accessibility: false }; },
};

export const AppBlocker = isNative ? registerPlugin('AppBlocker') : webBlocker;
export const LocalNotifications = isNative ? registerPlugin('LocalNotifications') : null;

export const SOCIAL_PACKAGES = [
  'com.instagram.android', 'com.zhiliaoapp.musically', 'com.ss.android.ugc.trill', 'com.facebook.katana', 'com.facebook.lite',
  'com.snapchat.android', 'com.google.android.youtube', 'com.twitter.android', 'com.reddit.frontpage', 'com.pinterest',
  'com.facebook.orca', 'com.whatsapp', 'org.telegram.messenger', 'com.discord', 'tv.twitch.android.app', 'com.linkedin.android',
  'com.instagram.barcelona', 'com.bereal.ft', 'com.netflix.mediaclient', 'com.tumblr', 'com.vkontakte.android',
];

export function vibrate(ms = 40) { try { navigator.vibrate && navigator.vibrate(ms); } catch { /* */ } }

let voices = [];
try { speechSynthesis.onvoiceschanged = () => { voices = speechSynthesis.getVoices(); }; voices = speechSynthesis.getVoices(); } catch { /* */ }
let lastSpoken = '', lastSpokenT = 0;
export function speak(text, force = false, lang = 'sl') {
  try {
    if (!text || (!isNative && !window.speechSynthesis)) return;
    const now = Date.now();
    if (!force && text === lastSpoken && now - lastSpokenT < 5000) return;
    if (!force && now - lastSpokenT < 1500) return;
    lastSpoken = text; lastSpokenT = now;
    if (isNative) { AppBlocker.speak({ lang, text: text.replace(/[^\p{L}\p{N}\s.,!?–-]/gu, '') }).catch(() => {}); return; }
    const u = new SpeechSynthesisUtterance(text.replace(/[💪🔥✅❌]/gu, ''));
    const v = lang === 'en' ? voices.find((x) => /^en/i.test(x.lang)) : voices.find((x) => /^sl/i.test(x.lang)) || voices.find((x) => /^(hr|sr|bs)/i.test(x.lang));
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = lang === 'en' ? 'en-US' : 'sl-SI';
    u.rate = 1.05;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch { /* */ }
}

export async function scheduleReminder(hhmm) {
  if (!LocalNotifications) return false;
  try {
    const perm = await LocalNotifications.requestPermissions();
    if (perm.display !== 'granted') return false;
    await LocalNotifications.cancel({ notifications: [{ id: 1001 }] });
    if (!hhmm) return true;
    const [h, m] = hhmm.split(':').map(Number);
    await LocalNotifications.schedule({ notifications: [{
      id: 1001, title: 'Čas je za trening 💪', body: 'Tvoj današnji trening te čaka. Ne prekini niza!',
      schedule: { on: { hour: h, minute: m }, allowWhileIdle: true },
    }] });
    return true;
  } catch (e) { console.warn(e); return false; }
}
