// Zaslon AI trenerja: kamera + zaznava drže + štetje + povratne informacije + snemanje
import { RepCounter, POSE_CONNECTIONS } from './coach-engine.js';
import { MEDIA, mediaHtml } from './media.js';
import { state, save } from './store.js';
import { speak as speakRaw, vibrate } from './native.js';
import { T, exLang } from './lang.js';
const speak = (t, f) => speakRaw(T(t), f, exLang);

const $ = (s, el = document) => el.querySelector(s);

export function runCoach({ ex, target, setLabel = '' }) {
  return new Promise((resolve) => {
    const ov = document.getElementById('overlay');
    const isHold = !!ex.track.hold;
    ov.innerHTML = `
      <div class="coach">
        <video playsinline muted autoplay class="coach-video"></video>
        <canvas class="coach-canvas"></canvas>
        <div class="coach-top">
          <button class="icon-btn" data-act="close" aria-label="Zapri">✕</button>
          <div class="coach-title"><b>${ex.name}</b><span>${setLabel}</span></div>
          <button class="icon-btn" data-act="flip" aria-label="Zamenjaj kamero">🔄</button>
        </div>
        <div class="coach-hint">${ex.cam === 'front' ? '📱 Postavi telefon pred sebe – kamera naj te vidi od spredaj, od glave do stopal.' : '📱 Postavi telefon ob strani – kamera naj te vidi bočno, od glave do stopal.'}</div>
        <div class="coach-pip"><div class="pip-anim"></div><small>Pravilna izvedba</small></div>
        <div class="coach-count">
          <div class="big"><span class="c-correct">0</span><small>/${isHold ? target + ' s' : target}</small></div>
          <div class="sub">${isHold ? 'sekund s pravilno držo' : '<span class="c-total">0</span> skupaj · <span class="c-bad">0</span> nepravilnih'}</div>
          <div class="bar"><i class="c-bar"></i></div>
        </div>
        <div class="coach-cue">Nalagam AI model…</div>
        <div class="coach-countdown"></div>
        <div class="coach-bottom">
          <button class="btn ghost" data-act="rec">${state.settings.record ? '⏺ Snemam' : '⏺ Snemaj'}</button>
          <button class="btn primary" data-act="done">Končaj serijo</button>
        </div>
      </div>`;
    ov.classList.add('show');
    const video = $('.coach-video', ov), canvas = $('.coach-canvas', ov), ctx = canvas.getContext('2d');
    const cueEl = $('.coach-cue', ov), cdEl = $('.coach-countdown', ov);
    $('.pip-anim', ov).innerHTML = MEDIA[ex.id] ? mediaHtml(ex.id) : '';
    if (!MEDIA[ex.id]) $('.coach-pip', ov).style.display = 'none';
    const anim = { stop() {} };
    let front = state.settings.frontCam;
    let stream = null, landmarker = null, running = true, counter = new RepCounter(ex), lastVideoTime = -1;
    let recorder = null, chunks = [], recUrl = null, recording = state.settings.record;
    let startAt = 0, finished = false, lastCue = '';

    async function startCam() {
      if (stream) stream.getTracks().forEach((t) => t.stop());
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: front ? 'user' : 'environment', width: { ideal: 960 }, height: { ideal: 720 } }, audio: false });
      } catch (e) {
        cueEl.textContent = 'Kamera ni dostopna. Dovoli dostop do kamere v nastavitvah.'; return false;
      }
      video.srcObject = stream;
      await video.play().catch(() => {});
      return true;
    }
    function startRec() {
      try {
        const cs = canvas.captureStream(24);
        const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m));
        recorder = new MediaRecorder(cs, mime ? { mimeType: mime } : undefined);
        chunks = [];
        recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
        recorder.start(500);
      } catch (e) { console.warn('snemanje ni podprto', e); recorder = null; }
    }
    function stopRec() {
      return new Promise((res) => {
        if (!recorder || recorder.state === 'inactive') return res(null);
        recorder.onstop = () => res(URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType || 'video/webm' })));
        recorder.stop();
      });
    }

    function draw(lm, ok, bad) {
      const w = canvas.width, h = canvas.height;
      ctx.save();
      if (front) { ctx.translate(w, 0); ctx.scale(-1, 1); }
      ctx.drawImage(video, 0, 0, w, h);
      if (lm) {
        ctx.lineWidth = Math.max(3, w / 160); ctx.lineCap = 'round';
        ctx.strokeStyle = ok ? 'rgba(198,255,61,.95)' : 'rgba(255,77,109,.95)';
        for (const [a, b] of POSE_CONNECTIONS) {
          const A = lm[a], B = lm[b];
          if ((A.visibility ?? 1) < 0.3 || (B.visibility ?? 1) < 0.3) continue;
          ctx.beginPath(); ctx.moveTo(A.x * w, A.y * h); ctx.lineTo(B.x * w, B.y * h); ctx.stroke();
        }
        for (const i of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) {
          const p = lm[i]; if ((p.visibility ?? 1) < 0.3) continue;
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x * w, p.y * h, Math.max(4, w / 120), 0, 7); ctx.fill();
        }
      }
      ctx.restore();
    }

    function updateUi(r) {
      const correct = isHold ? Math.floor((r.holdOkMs || 0) / 1000) : r.correct;
      $('.c-correct', ov).textContent = correct;
      if (!isHold) { $('.c-total', ov).textContent = r.reps; $('.c-bad', ov).textContent = r.reps - r.correct; }
      $('.c-bar', ov).style.width = Math.min(100, (correct / target) * 100) + '%';
      const cue = T(r.cue || '');
      cueEl.textContent = cue; cueEl.className = 'coach-cue ' + (r.ok ? 'ok' : 'bad');
      if (r.rep) {
        if (state.settings.vibrate) vibrate(r.rep.ok ? 40 : [80, 60, 80]);
        if (state.settings.voice) speak(r.rep.ok ? String(r.correct) : r.rep.msgs[0], true);
      } else if (cue && cue !== lastCue && !r.ok && state.settings.voice) speak(cue);
      lastCue = cue;
      if (!finished && correct >= target) { finished = true; speak('Serija opravljena! Odlično!', true); setTimeout(() => finish(true), 600); }
    }

    function loop() {
      if (!running) return;
      if (video.readyState >= 2) {
        if (canvas.width !== video.videoWidth) { canvas.width = video.videoWidth; canvas.height = video.videoHeight; }
        let lm = null, r = null;
        if (landmarker && video.currentTime !== lastVideoTime) {
          lastVideoTime = video.currentTime;
          try {
            const res = landmarker.detectForVideo(video, performance.now());
            if (res.landmarks && res.landmarks[0]) {
              lm = res.landmarks[0];
              if (performance.now() >= startAt) {
                r = counter.update(lm, res.worldLandmarks?.[0], video.videoWidth / video.videoHeight);
                updateUi(r);
              }
            } else if (performance.now() >= startAt) {
              cueEl.textContent = T('Ne vidim te – stopi v kader'); cueEl.className = 'coach-cue bad';
            }
          } catch (e) { console.warn(e); }
          draw(lm, r ? r.ok : true);
          loop.lastLm = lm; loop.lastOk = r ? r.ok : true;
        } else draw(loop.lastLm, loop.lastOk);
      }
      requestAnimationFrame(loop);
    }

    async function finish(auto = false) {
      if (!running) return;
      running = false; anim.stop();
      recUrl = await stopRec();
      if (stream) stream.getTracks().forEach((t) => t.stop());
      const sum = counter.summary();
      ov.classList.remove('show'); ov.innerHTML = '';
      resolve({ ...sum, verified: true, recUrl, auto, cancelled: auto === 'cancel' });
    }

    ov.addEventListener('click', async (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'close') finish('cancel');
      if (act === 'done') finish(false);
      if (act === 'flip') { front = !front; state.settings.frontCam = front; save(); await startCam(); }
      if (act === 'rec') {
        recording = !recording; state.settings.record = recording; save();
        e.target.textContent = recording ? '⏺ Snemam' : '⏺ Snemaj';
        e.target.classList.toggle('rec', recording);
        if (recording) startRec(); else await stopRec();
      }
    });

    (async () => {
      if (!(await startCam())) return;
      requestAnimationFrame(loop);
      try {
        const { getPose } = await import('./vision.js');
        landmarker = await getPose((p) => { cueEl.textContent = `Prenašam AI model… ${Math.round(p * 100)} %`; });
      } catch (e) { cueEl.textContent = e.message; cueEl.className = 'coach-cue bad'; return; }
      if (recording) { startRec(); $('[data-act="rec"]', ov).classList.add('rec'); }
      // odštevanje
      for (const n of [3, 2, 1]) { cdEl.textContent = n; cdEl.classList.add('show'); if (state.settings.voice) speak(String(n), true); await new Promise((r) => setTimeout(r, 900)); }
      cdEl.textContent = 'ZAČNI!'; setTimeout(() => cdEl.classList.remove('show'), 700);
      startAt = performance.now();
      cueEl.textContent = T('Postavi se v začetni položaj'); cueEl.className = 'coach-cue';
    })();
  });
}
