import { posa } from "./rig.mjs";
const morbido = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const campana = (u, c, l) => Math.exp(-(((u - c) / l) ** 2));
const NODI = [0.38, 0.5, 0.63, 0.77, 0.9, 1];
const fra = (V, u) => { if (u <= NODI[0]) return V[0]; for (let i = 1; i < NODI.length; i++) if (u <= NODI[i]) { const t = (u - NODI[i - 1]) / (NODI[i] - NODI[i - 1]); return V[i - 1] + (V[i] - V[i - 1]) * (t * t * (3 - 2 * t)); } return V.at(-1); };
/** pende: gradi in basso (− indietro, + avanti) · c: quanto resta arricciato, dal mezzo alla punta · frusta: gradi della parte alta
 *  gobba: [dove, quanto] l'inchiostro che sale · lungo: la parte alta si tende · punta: 1 = punta distesa · sx/sy: schiaccia */
export const daParametri = (p) => posa({
  curva: (u) => fra([1, ...p.c], u),
  piega: (u) => (p.pende * campana(u, 0.17, 0.11)) / 0.195 + (p.frusta * campana(u, 0.8, 0.14)) / 0.24,
  largo: (u) => (1 + 0.25 * p.gobba[1] * campana(u, p.gobba[0], 0.09)) * (1 - 0.5 * (p.lungo - 1) * morbido(0.35, 0.7, u)),
  dorso: (u) => 1 + p.gobba[1] * campana(u, p.gobba[0], 0.075),
  allunga: (u) => 1 + (p.lungo - 1) * morbido(0.3, 0.6, u),
  sx: p.sx, sy: p.sy, punta: p.punta,
});
const F = { pende: 0, c: [1, 1, 1, 1, 1], frusta: 0, gobba: [0, 0], lungo: 1, punta: 0, sx: 1, sy: 1 };
const P = (nome, x) => ({ nome, ...F, ...x });
export const CHIAVI = [
  P("ferma", {}),
  P("si raccoglie", { pende: -4, c: [1.02, 1.03, 1.04, 1.04, 1.02], sy: 0.965, sx: 1.025 }),
  P("si raccoglie di più", { pende: -11, c: [1.04, 1.07, 1.1, 1.1, 1.05], sy: 0.9, sx: 1.065 }),
  P("carico", { pende: -16, c: [1.06, 1.1, 1.14, 1.14, 1.08], sy: 0.86, sx: 1.09, gobba: [0.12, 0.25] }),
  P("l'inchiostro sale", { pende: -17, c: [1.06, 1.11, 1.15, 1.15, 1.08], sy: 0.875, sx: 1.08, gobba: [0.27, 0.36] }),
  P("sale ancora", { pende: -14, c: [1.02, 1.07, 1.12, 1.14, 1.08], sy: 0.93, sx: 1.045, gobba: [0.45, 0.42] }),
  P("parte", { pende: -4, c: [0.88, 0.86, 0.9, 1, 1], sy: 0.99, sx: 1, gobba: [0.62, 0.42], punta: 0.3, lungo: 1.01 }),
  P("si srotola", { pende: 7, c: [0.72, 0.56, 0.54, 0.74, 0.85], sy: 1.02, sx: 0.99, gobba: [0.78, 0.45], punta: 0.8, lungo: 1.04 }),
  P("spruzza", { pende: 16, c: [0.66, 0.42, 0.24, 0.12, 0.05], sy: 1.02, sx: 0.99, gobba: [0.93, 0.5], punta: 1, lungo: 1.08 }),
  P("spruzza, tutto teso", { pende: 20, c: [0.66, 0.4, 0.18, 0, -0.08], sy: 1, sx: 1, gobba: [1.0, 0.2], punta: 1, lungo: 1.1 }),
  P("rinculo", { pende: 9, c: [0.62, 0.38, 0.14, -0.06, -0.14], frusta: -8, sy: 0.985, sx: 1.01, punta: 1, lungo: 1.05 }),
  P("rinculo pieno", { pende: -5, c: [0.68, 0.5, 0.26, 0.04, -0.06], frusta: -6, sy: 0.965, sx: 1.025, punta: 1, lungo: 1.01 }),
  P("si riarriccia", { pende: -10, c: [0.8, 0.68, 0.54, 0.42, 0.4], sy: 0.965, sx: 1.025, punta: 0.85 }),
  P("si riarriccia di più", { pende: -5, c: [0.92, 0.86, 0.8, 0.74, 0.72], sy: 0.985, sx: 1.01, punta: 0.5 }),
  P("quasi chiuso", { pende: 2, c: [0.98, 0.98, 0.97, 0.95, 0.96], sy: 1.015, sx: 0.99, punta: 0.12 }),
  P("chiude troppo", { pende: 4, c: [1.03, 1.06, 1.08, 1.08, 1.04], sy: 1.02, sx: 0.99 }),
  P("torna", { pende: 1, c: [1.01, 1.03, 1.04, 1.03, 1.02], sy: 0.985, sx: 1.01 }),
  P("si assesta", { pende: -1.5, c: [0.99, 0.985, 0.98, 0.985, 1], sy: 0.995, sx: 1.003 }),
];
/** I parametri a un tempo qualunque (in dodicesimi di secondo): fra due pose chiave, curva di Hermite monotona
 *  (non supera mai le pose chiave: niente rimbalzi inventati). */
const CAMPI = [["pende"], ["c", 0], ["c", 1], ["c", 2], ["c", 3], ["c", 4], ["frusta"], ["gobba", 0], ["gobba", 1], ["lungo"], ["punta"], ["sx"], ["sy"]];
const leggi = (p, [a, i]) => (i == null ? p[a] : p[a][i]);
export const DURATA = CHIAVI.length;
export function aTempo(t) {
  const K = [...CHIAVI, CHIAVI[0]], n = K.length - 1, i = Math.max(0, Math.min(n - 1, Math.floor(t))), f = Math.max(0, Math.min(1, t - i));
  const out = { c: [], gobba: [] };
  for (const campo of CAMPI) {
    const v = (j) => leggi(K[Math.max(0, Math.min(n, j))], campo), m = (j) => { const a = v(j) - v(j - 1), b = v(j + 1) - v(j); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
    const a = v(i), b = v(i + 1), f2 = f * f, f3 = f2 * f; const x = f === 0 ? a : a * (2 * f3 - 3 * f2 + 1) + m(i) * (f3 - 2 * f2 + f) + b * (3 * f2 - 2 * f3) + m(i + 1) * (f3 - f2);
    if (campo.length === 1) out[campo[0]] = x; else out[campo[0]][campo[1]] = x;
  }
  return out;
}
