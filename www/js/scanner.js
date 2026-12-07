// Prepoznava fitnes opreme s slike (ImageNet klasifikator, EfficientNet-Lite)
import { getClassifier } from './vision.js';

// ImageNet oznake -> naša oprema
const MAP = [
  [/dumbbell/i, 'dumbbell'],
  [/barbell/i, 'barbell'],
  [/horizontal bar|parallel bars|high bar/i, 'pullup_bar'],
  [/park bench|\bbench\b|balance beam/i, 'bench'],
  [/mountain bike|bicycle|tricycle|unicycle|all-terrain bike/i, 'bike'],
  [/punching bag|punch bag/i, 'none'],
  [/swimming trunks|maillot|jersey|sweatshirt|running shoe/i, 'none'],
  [/mat\b|prayer rug|doormat/i, 'mat'],
];
const WEIGHT = { none: 0.3, mat: 0.7 };

export async function classifyImage(source, onProgress) {
  const clf = await getClassifier(onProgress);
  const res = clf.classify(source);
  const cats = (res.classifications?.[0]?.categories || []).map((c) => ({ label: c.categoryName || c.displayName, score: c.score }));
  const scores = {};
  for (const c of cats) {
    for (const [re, eq] of MAP) {
      if (re.test(c.label)) { scores[eq] = (scores[eq] || 0) + c.score * (WEIGHT[eq] ?? 1); break; }
    }
  }
  const found = Object.entries(scores).filter(([eq, s]) => eq !== 'none' && s > 0.06).sort((a, b) => b[1] - a[1]).map(([eq, s]) => ({ eq, score: Math.min(0.99, s) }));
  return { found, raw: cats.slice(0, 5) };
}
