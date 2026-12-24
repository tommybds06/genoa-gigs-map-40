// IL POLPO DEL GOLFO: i disegni, in numeri. Dallo schizzo di Tommaso (24 dicembre): esce PRIMA LA PUNTA, dritta, e si
// arriccia nel logo solo alla fine; se lo si tocca si srotola e scivola giù, la punta per ultima.
//
// Il tentacolo non si allunga e non si schiaccia mai: è sempre quello del logo, che SCORRE attraverso il pelo dell'acqua.
// Un disegno sono due cose: quanto ne è fuori (`fuori`, misurato lungo il tentacolo) e che direzione ha dal pelo
// dell'acqua alla punta (`dir`: gradi dalla verticale, − a sinistra, + a destra; in cinque o sei punti, 0 = acqua, 1 = punta).
// Un'unità di tempo = un dodicesimo di secondo.
import { posa, ASSE, TETA, L, M } from "../../inchiostro/strumenti/rig.mjs";
import { PELO as ACQUA } from "../../../../src/lib/acquaPolpo.ts";
export { ACQUA };
const h = L / M, iAcqua = ASSE.findIndex((p) => p[1] <= ACQUA), S0 = (iAcqua - (ACQUA - ASSE[iAcqua][1]) / (ASSE[iAcqua - 1][1] - ASSE[iAcqua][1])) * h;
/** Dove il tentacolo esce: un punto solo, sempre quello. */
export const CENTRO = ASSE[iAcqua][0];
const gradi = (a) => (a * 180) / Math.PI + 90, N = 120, teta = (s) => { const x = Math.max(0, Math.min(M, s / h)), i = Math.min(M - 1, Math.floor(x)); return TETA[i] + (TETA[i + 1] - TETA[i]) * (x - i); };
const TUTTO = L - S0; // quanto ne esce nel logo
const LOGO = Array.from({ length: N + 1 }, (_, i) => gradi(teta(S0 + (i / N) * TUTTO)));
/** Hermite monotona per nodi qualunque: non supera mai i valori dati. */
export function curva(X, Y, x) {
  if (x <= X[0]) return Y[0]; if (x >= X.at(-1)) return Y.at(-1); const n = X.length - 1, i = X.findIndex((v, j) => j < n && x < X[j + 1]);
  const q = (j) => (j < 1 || j > n ? 0 : (Y[j] - Y[j - 1]) / (X[j] - X[j - 1])), m = (j) => { if (j === 0) return q(1); if (j === n) return q(n); const a = q(j), b = q(j + 1); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
  const d = X[i + 1] - X[i], f = (x - X[i]) / d, f2 = f * f, f3 = f2 * f; return Y[i] * (2 * f3 - 3 * f2 + 1) + d * m(i) * (f3 - 2 * f2 + f) + Y[i + 1] * (3 * f2 - 2 * f3) + d * m(i + 1) * (f3 - f2);
}
const profilo = (dir) => { const X = Object.keys(dir).map(Number).sort((a, b) => a - b), Y = X.map((x) => dir[x]); return Array.from({ length: N + 1 }, (_, i) => curva(X, Y, i / N)); };
/** `chiuso`: quanto è già arricciato come il logo oltre al vero (1 = il logo). */
const logo = (stretta = 1) => LOGO.map((g, i) => { const u = i / N, k = Math.max(0, (u - 0.35) / 0.65); return g + (LOGO[N] - LOGO[Math.round(0.35 * N)]) * (stretta - 1) * k; });
const D = (t, nome, fuori, dir, punta = 1) => ({ t, nome, fuori, dir: Array.isArray(dir) ? dir : profilo(dir), punta });
export const ENTRATA = [
  D(0, "sott'acqua", 0, { 0: 0, 0.5: 20, 1: 80 }), D(3, "sott'acqua", 0, { 0: 0, 0.5: 20, 1: 80 }),
  D(4.5, "la punta", 235, { 0: -4, 0.42: 4, 0.72: 48, 1: 104 }),
  D(6, "sale", 400, { 0: -4, 0.32: -13, 0.62: 0, 1: 44 }),
  D(7.5, "sale ancora", 575, { 0: -8, 0.28: -30, 0.58: -4, 0.8: 26, 1: 40 }),
  D(9.5, "si distende", 900, { 0: -10, 0.27: -38, 0.5: -4, 0.7: 48, 1: 66 }),
  D(11.5, "si piega", 1130, { 0: -12, 0.28: -42, 0.48: -6, 0.66: 62, 0.84: 98, 1: 142 }, 0.9),
  D(13.5, "si arriccia", TUTTO, logo(1.03), 0), D(15, "il logo", TUTTO, logo(), 0),
];
export const USCITA = [
  D(0, "il logo", TUTTO, logo(), 0),
  D(1.5, "si srotola", 1200, { 0: -12, 0.27: -43, 0.47: -8, 0.65: 66, 0.82: 108, 1: 170 }, 0.8),
  D(3, "si apre", 1060, { 0: -10, 0.27: -37, 0.48: 0, 0.68: 68, 0.86: 92, 1: 128 }),
  D(4.5, "si distende", 890, { 0: -10, 0.26: -30, 0.5: 4, 0.72: 58, 1: 84 }),
  D(6, "scende", 610, { 0: -4, 0.3: -10, 0.6: 14, 0.82: 46, 1: 58 }),
  D(7.5, "scende ancora", 380, { 0: -2, 0.35: 2, 0.7: 24, 1: 50 }),
  D(8.6, "la punta", 150, { 0: 6, 0.5: 20, 1: 46 }), D(9.4, "sott'acqua", 0, { 0: 6, 0.5: 20, 1: 46 }), D(18, "sott'acqua", 0, { 0: 6, 0.5: 20, 1: 46 }),
];
export const FINE = { entrata: ENTRATA.at(-1).t, uscita: USCITA.at(-1).t };
/** Un disegno a un tempo qualunque: fra due chiave, tutto scorre insieme. */
export function aTempo(chiavi, t) { const X = chiavi.map((k) => k.t), f = (g) => curva(X, chiavi.map(g), t); return { fuori: Math.max(0, f((k) => k.fuori)), punta: f((k) => k.punta), dir: Array.from({ length: N + 1 }, (_, i) => f((k) => k.dir[i])) }; }
export const nomeA = (chiavi, t) => chiavi.filter((k) => k.t <= t + 0.01).at(-1).nome;
/** Il tentacolo del logo messo su quella linea, col punto giusto al pelo dell'acqua. `null` se è tutto sotto. */
function posato({ fuori, dir, punta }) {
  if (fuori < 40) return null; const s0 = L - fuori;
  const angoli = (s) => { const x = Math.max(0, Math.min(N, ((s - s0) / fuori) * N)), i = Math.min(N - 1, Math.floor(x)); return ((dir[i] + (dir[i + 1] - dir[i]) * (x - i) - 90) * Math.PI) / 180; };
  const p = posa({ angoli, punta }), x = s0 / h, i = Math.min(M - 1, Math.floor(x)), q = [0, 1].map((k) => p.asse[i][k] + (p.asse[i + 1][k] - p.asse[i][k]) * (x - i));
  return { ...p, sposta: [CENTRO - q[0], ACQUA - q[1]] };
}
/** Quanto è alto dal pelo dell'acqua in su. */
export const alto = (d) => ACQUA - d.sposta[1] - Math.min(...[...d.corpo.matchAll(/-?[\d.]+ (-?[\d.]+)/g)].map((m) => +m[1]));
export const ALTO_LOGO = alto(posato(ENTRATA.at(-1)));
/** ⚠️ Mai più alto del logo. Srotolandosi la testa sale: senza questo tetto, toccato, si allungava del 13% prima di andarsene
 *  (Tommaso: «non mi piace quell'allungamento»). Quello che salirebbe in più scivola sotto: si accorcia `fuori`, non il disegno. */
const TETTO = { entrata: (t) => curva([9, 12, 13.5, 15], [630, 640, 655, ALTO_LOGO], t), uscita: (t) => curva([0, 1.5, 3, 4.5, 6, 6.75, 7.5], [ALTO_LOGO, 640, 615, 575, 515, 450, 380], t) };
export function disegnoA(chiavi, t) {
  const s = aTempo(chiavi, t), tetto = TETTO[chiavi === ENTRATA ? "entrata" : "uscita"](t); let d = posato(s); if (!d || alto(d) <= tetto + 0.5) return d;
  let a = s.fuori * 0.5, b = s.fuori; for (let i = 0; i < 16; i++) { const m = (a + b) / 2; if (alto(posato({ ...s, fuori: m })) > tetto) b = m; else a = m; } return posato({ ...s, fuori: a });
}
