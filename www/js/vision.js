// Nalaganje MediaPipe modelov (lokalni WASM, modeli se prenesejo enkrat in shranijo v predpomnilnik)
import { FilesetResolver, PoseLandmarker, ImageClassifier } from '../lib/mediapipe/vision_bundle.mjs';

// Modeli so priloženi v APK (www/models, prenese jih GitHub Actions); internet je rezerva.
const LOCAL = (f) => new URL('../models/' + f, import.meta.url).href;
const MODELS = {
  pose: [
    LOCAL('pose_landmarker_full.task'),
    'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task',
    'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task',
  ],
  poseLite: [
    LOCAL('pose_landmarker_lite.task'),
    'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task',
    'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
  ],
  classifier: [
    LOCAL('image_classifier.tflite'),
    'https://storage.googleapis.com/mediapipe-models/image_classifier/efficientnet_lite2/float32/latest/efficientnet_lite2.tflite',
    'https://storage.googleapis.com/mediapipe-models/image_classifier/efficientnet_lite0/float32/1/efficientnet_lite0.tflite',
  ],
};

let fileset = null;
async function getFileset() {
  if (!fileset) fileset = await FilesetResolver.forVisionTasks(new URL('../lib/mediapipe', import.meta.url).href.replace(/\/$/, ''));
  return fileset;
}

async function fetchModel(urls, onProgress) {
  const cacheName = 'fitpro-models-v1';
  let cache = null;
  try { cache = await caches.open(cacheName); } catch { /* ni Cache API */ }
  for (const url of urls) {
    try {
      const local = url.includes('/models/') && !url.includes('mediapipe-models');
      if (cache && !local) {
        const hit = await cache.match(url);
        if (hit) return new Uint8Array(await hit.arrayBuffer());
      }
      const res = await fetch(url);
      if (!res.ok) continue;
      const total = +res.headers.get('content-length') || 0;
      const reader = res.body.getReader();
      const chunks = []; let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value); got += value.length;
        onProgress && total && onProgress(got / total);
      }
      const buf = new Uint8Array(got); let o = 0;
      for (const c of chunks) { buf.set(c, o); o += c.length; }
      if (cache && !local) { try { await cache.put(url, new Response(buf.slice())); } catch { /* polno */ } }
      return buf;
    } catch (e) { console.warn('model fetch fail', url, e); }
  }
  throw new Error('Modela ni bilo mogoče prenesti. Preveri internetno povezavo (potrebno samo prvič).');
}

let poseP = null;
export function getPose(onProgress, lite = false) {
  if (!poseP) {
    poseP = (async () => {
      const fs = await getFileset();
      const buf = await fetchModel(lite ? MODELS.poseLite : MODELS.pose, onProgress);
      const mk = (delegate) => PoseLandmarker.createFromOptions(fs, {
        baseOptions: { modelAssetBuffer: buf, delegate },
        runningMode: 'VIDEO', numPoses: 1,
        minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
      });
      try { return await mk('GPU'); } catch (e) { console.warn('GPU ni na voljo, uporabljam CPU', e); return mk('CPU'); }
    })().catch((e) => { poseP = null; throw e; });
  }
  return poseP;
}

let clsP = null;
export function getClassifier(onProgress) {
  if (!clsP) {
    clsP = (async () => {
      const fs = await getFileset();
      const buf = await fetchModel(MODELS.classifier, onProgress);
      const mk = (delegate) => ImageClassifier.createFromOptions(fs, { baseOptions: { modelAssetBuffer: buf, delegate }, maxResults: 15, scoreThreshold: 0.01, runningMode: 'IMAGE' });
      try { return await mk('GPU'); } catch { return mk('CPU'); }
    })().catch((e) => { clsP = null; throw e; });
  }
  return clsP;
}
