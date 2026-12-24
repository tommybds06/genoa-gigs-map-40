import { tracciati, bez, D } from "./leggi.mjs";
const T = tracciati(D);
// coordinate della tavola 1000×1000 dell'icona: alto 775, centrato (113..888 come l'immagine di Tommaso)
export const K = 775 / 167.4, X0 = 1920.65, Y0 = 84.1;
export const conv = ([x, y]) => [500 + (x - X0) * K, 500 + (y - Y0) * K];
export const forme = T.map((s) => s.map((b) => b.map(conv)));
export const contorno = forme[0];
const N = 60;
const fitto = contorno.flatMap((b, i) => Array.from({ length: N }, (_, k) => ({ i, t: k / N, p: bez(b, k / N) })));
const norm = fitto.map((q, j) => { const a = fitto[(j + fitto.length - 1) % fitto.length].p, b = fitto[(j + 1) % fitto.length].p; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
// verso interno: contorno antiorario a schermo?
const area = fitto.reduce((s, q, j) => { const b = fitto[(j + 1) % fitto.length].p; return s + q.p[0] * b[1] - b[0] * q.p[1]; }, 0) / 2;
const S = area > 0 ? -1 : 1;
export const mediale = [];
// lato esterno: dal piede sinistro (8) all'indietro fino alla punta (15), passando per 0
const giro = []; for (let i = 7; i >= 0; i--) giro.push(i); giro.push(17, 16, 15);
for (const i of giro) for (let k = N - 1; k >= 0; k -= 2) {
  const j = i * N + k, p = fitto[j].p, n = norm[j].map((v) => v * S);
  let r = 400;
  for (let q = 0; q < fitto.length; q++) { const d = Math.min(Math.abs(q - j), fitto.length - Math.abs(q - j)); if (d < 3) continue; const vx = fitto[q].p[0] - p[0], vy = fitto[q].p[1] - p[1]; const pr = vx * n[0] + vy * n[1]; if (pr <= 1e-6) continue; r = Math.min(r, (vx * vx + vy * vy) / (2 * pr)); }
  mediale.push({ i, k, c: [p[0] + n[0] * r, p[1] + n[1] * r], r });
}
