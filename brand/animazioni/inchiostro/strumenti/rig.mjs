// Il tentacolo «con le ossa»: asse centrale + distanza dall'asse. Piegando l'asse si piega il disegno.
import { bez } from "./leggi.mjs";
import { forme, contorno } from "./scheletro.mjs";
const A = [[532, 895], [535, 835], [533, 774], [514, 704], [479, 645], [440, 601], [402, 561], [362, 514], [336, 471], [320, 418], [317, 385], [322, 342], [339, 299], [373, 254], [431, 210], [472, 194], [515, 186], [558, 187], [596, 196], [629, 210], [656, 227], [678, 247], [694, 270], [704, 296], [708, 324], [706, 353], [698, 383], [685, 411], [667, 432], [641, 446], [623, 449], [606, 446], [584, 438], [559, 418], [545, 395], [540, 383]];
// ricampiona e liscia
const lungo = (P) => { const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return s; };
const ricampiona = (P, n) => { const s = lungo(P), L = s.at(-1); let j = 0; return Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * L; while (j < P.length - 2 && s[j + 1] < t) j++; const f = (t - s[j]) / (s[j + 1] - s[j] || 1); return [0, 1].map((k) => P[j][k] + (P[j + 1][k] - P[j][k]) * f); }); };
export const M = 400;
let P = ricampiona(A, M);
for (let g = 0; g < 260; g++) P = P.map((p, i) => (i === 0 || i === M ? p : [0, 1].map((k) => (P[i - 1][k] + 2 * p[k] + P[i + 1][k]) / 4)));
P = ricampiona(P, M);
export const ASSE = P;
export const L = lungo(P).at(-1);
const h = L / M;
const ang = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(M, i + 1)]; return Math.atan2(b[1] - a[1], b[0] - a[0]); });
for (let i = 1; i <= M; i++) while (ang[i] - ang[i - 1] > Math.PI) ang[i] -= 2 * Math.PI; for (let i = 1; i <= M; i++) while (ang[i] - ang[i - 1] < -Math.PI) for (let j = i; j <= M; j++) ang[j] += 2 * Math.PI;
export const TETA = ang;
const campo = (Q, T, s) => { // punto e angolo sull'asse Q (anche oltre gli estremi, in linea retta)
  const x = s / h, i = Math.max(0, Math.min(M - 1, Math.floor(x))), f = x - i;
  if (x < 0) return { p: [Q[0][0] + Math.cos(T[0]) * s * 1, Q[0][1] + Math.sin(T[0]) * s], t: T[0] };
  if (x > M) return { p: [Q[M][0] + Math.cos(T[M]) * (s - L), Q[M][1] + Math.sin(T[M]) * (s - L)], t: T[M] };
  return { p: [0, 1].map((k) => Q[i][k] + (Q[i + 1][k] - Q[i][k]) * f), t: T[i] + (T[i + 1] - T[i]) * f };
};
/** (s, d) di un punto: il più vicino sull'asse, cercato attorno a `s0`. */
function proietta(p, s0, giu, su) {
  let best = null; const a = Math.max(-60, s0 - giu), b = Math.min(L + 30, s0 + su);
  for (let s = a; s <= b; s += h / 2) { const c = campo(P, ang, s); const q = (p[0] - c.p[0]) ** 2 + (p[1] - c.p[1]) ** 2; if (!best || q < best.q) best = { q, s }; }
  // affina: annulla la componente lungo l'asse
  let s = best.s; for (let k = 0; k < 8; k++) { const c = campo(P, ang, s); const l = (p[0] - c.p[0]) * Math.cos(c.t) + (p[1] - c.p[1]) * Math.sin(c.t); s += l * 0.5; if (Math.abs(l) < 1e-4) break; }
  const c = campo(P, ang, s); const dx = p[0] - c.p[0], dy = p[1] - c.p[1];
  return { s, l: dx * Math.cos(c.t) + dy * Math.sin(c.t), d: -dx * Math.sin(c.t) + dy * Math.cos(c.t) };
}
// Il contorno, dal piede sinistro alla punta e ritorno: pezzi corti, ognuno coi suoi campioni in (s, l, d)
const PEZZO = 95, CAMP = 12;
function spezza(b) { const l = lungo(Array.from({ length: 21 }, (_, i) => bez(b, i / 20))).at(-1); const n = Math.max(1, Math.round(l / PEZZO)); return Array.from({ length: n }, (_, i) => Array.from({ length: CAMP + 1 }, (_, k) => bez(b, (i + k / CAMP) / n))); }
const pezzi = []; for (let i = 0; i < 18; i++) for (const c of spezza(contorno[i])) pezzi.push({ i, c });
// proietta seguendo il giro: esterno 7→0, 17, 16, 15 ; interno 11→14 ; piede 8,9,10
const cerca = (elenco, s0) => { let s = s0; for (const z of elenco) { const punti = z.ind; for (const k of punti) { const r = proietta(z.p.c[k], s, 40, 90); s = Math.max(s - 10, Math.min(r.s, L)); (z.p.r ??= [])[k] = r; } } };
const indietro = Array.from({ length: CAMP + 1 }, (_, k) => CAMP - k), avanti = [...indietro].reverse();
const di = (i) => pezzi.filter((p) => p.i === i);
const est = []; for (let i = 7; i >= 0; i--) est.push(...di(i).reverse()); est.push(...di(17).reverse(), ...di(16).reverse(), ...di(15).reverse());
cerca(est.map((p) => ({ p, ind: indietro })), 60);
cerca([11, 12, 13, 14].flatMap(di).map((p) => ({ p, ind: avanti })), 40);
for (const i of [8, 9, 10]) for (const p of di(i)) p.r = p.c.map((q) => proietta(q, 20, 90, 70));
export const PEZZI = pezzi;
// Ventose: rigide, ognuna col suo posto sull'asse
export const VENTOSE = forme.slice(1).map((v) => { const q = v.flatMap((b) => [0, 0.5].map((t) => bez(b, t))); const c = [0, 1].map((k) => (Math.min(...q.map((x) => x[k])) + Math.max(...q.map((x) => x[k]))) / 2); return { v, c }; });
{ // la più vicina, ma dal lato giusto: ordine dal piede alla punta
  const ordine = [[591, 778], [531, 672], [462, 576], [399, 482], [376, 378], [415, 278], [487, 228], [574, 234], [636, 286], [650, 360], [628, 412], [586, 431]];
  let s = 60; for (const o of ordine) { const v = VENTOSE.reduce((a, b) => (Math.hypot(a.c[0] - o[0], a.c[1] - o[1]) < Math.hypot(b.c[0] - o[0], b.c[1] - o[1]) ? a : b)); Object.assign(v, proietta(v.c, s, 10, 190)); s = v.s; }
}
const morbido = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** La mezza grossezza di un tentacolo disteso: si assottiglia verso la punta, che è tonda. Il disegno
 *  fermo lì è largo e finisce di colpo in un uncino: arrotolato è bello, srotolato è uno spigolo. */
const TONDO = 19;
const snella = (s) => { const u = Math.max(0, Math.min(1, s / L)); const r = u < 0.5 ? 95 : TONDO + (95 - TONDO) * ((1 - u) / 0.5) ** 0.72; const e = s - (L - TONDO); return e > 0 ? r * Math.sqrt(Math.max(0, 1 - (e / TONDO) ** 2)) : r; };
const n2 = (v) => v.toFixed(2).replace(/\.?0+$/, "");
/** Una posa. `curva(u)` = quanto resta della curvatura vera (1 = com'è, 0 = dritto), `piega(u)` = gradi in più per tratto unitario,
 *  `largo(u)` = grossezza, `allunga(u)` = lunghezza; u = 0 al piede, 1 in punta.
 *  `angoli(s)` = la direzione dell'asse data punto per punto, al posto di tutto il resto (il polpo del golfo). */
export function posa({ curva = () => 1, piega = () => 0, largo = () => 1, dorso = () => 1, allunga = () => 1, giro = 0, sx = 1, sy = 1, punta: distesa = 0, angoli = null } = {}) {
  const T = [ang[0] + giro], Q = [P[0]], W = [], WD = [], LL = [];
  for (let i = 0; i <= M; i++) { const u = i / M; W.push(largo(u)); WD.push(largo(u) * dorso(u)); LL.push(allunga(u)); }
  if (angoli) T[0] = angoli(0);
  for (let i = 1; i <= M; i++) { const u = (i - 0.5) / M; T.push(angoli ? angoli(i * h) : T[i - 1] + (ang[i] - ang[i - 1]) * curva(u) + (piega(u) * Math.PI) / 180 / M); const t = (T[i] + T[i - 1]) / 2, l = h * (LL[i] + LL[i - 1]) / 2; Q.push([Q[i - 1][0] + Math.cos(t) * l, Q[i - 1][1] + Math.sin(t) * l]); }
  // stessa integrazione sull'asse vero, per togliere l'errore di campionamento
  const R = [P[0]]; for (let i = 1; i <= M; i++) { const t = (ang[i] + ang[i - 1]) / 2; R.push([R[i - 1][0] + Math.cos(t) * h, R[i - 1][1] + Math.sin(t) * h]); }
  const resto = R.map((r, i) => { const dx = P[i][0] - r[0], dy = P[i][1] - r[1], a = T[i] - ang[i]; return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)]; });
  for (let i = 0; i <= M; i++) Q[i] = [Q[i][0] + resto[i][0], Q[i][1] + resto[i][1]];
  const val = (V, s) => { const x = Math.max(0, Math.min(M, s / h)), i = Math.min(M - 1, Math.floor(x)); return V[i] + (V[i + 1] - V[i]) * (x - i); };
  const terra = ([x, y]) => [532 + (x - 532) * sx, 887 + (y - 887) * sy];
  const porta = ({ s, l, d, vent }) => { const c = campo(Q, T, s), w = val(d < 0 ? WD : W, s); const k = distesa * morbido(0.5, 0.72, s / L); if (k > 0) { const pulita = snella(s); d = d + ((vent ? pulita * 0.32 : (d < 0 ? -1 : 1) * pulita) - d) * k; if (!vent) l *= 1 - k; } return terra([c.p[0] + Math.cos(c.t) * l - Math.sin(c.t) * d * w, c.p[1] + Math.sin(c.t) * l + Math.cos(c.t) * d * w]); };
  const seg = pezzi.map((p) => cubica(p.r.map(porta)));
  // continuità: l'inizio di ogni pezzo è la fine di quello prima
  seg.forEach((b, i) => { const a = seg[(i + seg.length - 1) % seg.length]; b[0] = a[3]; });
  const dd = (bs) => `M${bs[0][0].map(n2).join(" ")}` + bs.map((b) => `C${b.slice(1).map((q) => q.map(n2).join(" ")).join(" ")}`).join("") + "Z";
  const mosse = []; const vent = VENTOSE.map((v) => { const c = porta({ s: v.s, l: 0, d: v.d, vent: true }), a = campo(Q, T, v.s).t - campo(P, ang, v.s).t, g = 0.35 + 0.65 * val(W, v.s); mosse.push([c[0], c[1], a, g]); return v.v.map((b) => b.map(([x, y]) => { const X = (x - v.c[0]) * g, Y = (y - v.c[1]) * g; return [c[0] + (X * Math.cos(a) - Y * Math.sin(a)) * sx, c[1] + (X * Math.sin(a) + Y * Math.cos(a)) * sy]; })); });
  const punta = campo(Q, T, L);
  return { d: dd(seg) + vent.map(dd).join(""), corpo: dd(seg), ventose: vent.map(dd), mosse, sx, sy, punta: terra(punta.p), versoPunta: punta.t, asse: Q };
}
/** Una cubica che passa per i campioni: estremi e tangenti fissi, lunghezza delle maniglie ai minimi quadrati. */
function cubica(q) {
  const a = q[0], b = q.at(-1), n = q.length - 1;
  const uni = (p, r) => { const l = Math.hypot(r[0] - p[0], r[1] - p[1]) || 1; return [(r[0] - p[0]) / l, (r[1] - p[1]) / l]; };
  const est2 = (p0, p1, p2) => uni([0, 0], [-3 * p0[0] + 4 * p1[0] - p2[0], -3 * p0[1] + 4 * p1[1] - p2[1]]);
  const t1 = est2(q[0], q[1], q[2]), t2 = est2(q[n], q[n - 1], q[n - 2]);
  let u = lungo(q); const tot = u.at(-1) || 1; u = u.map((v) => v / tot); let out;
  for (let g = 0; g < 6; g++) {
    let c11 = 0, c12 = 0, c22 = 0, x1 = 0, x2 = 0;
    q.forEach((p, i) => { const t = u[i], m = 1 - t, B0 = m * m * m + 3 * m * m * t, B3 = t * t * t + 3 * m * t * t, k1 = 3 * m * m * t, k2 = 3 * m * t * t; const r = [p[0] - a[0] * B0 - b[0] * B3, p[1] - a[1] * B0 - b[1] * B3]; c11 += k1 * k1; c22 += k2 * k2; c12 += k1 * k2 * (t1[0] * t2[0] + t1[1] * t2[1]); x1 += k1 * (r[0] * t1[0] + r[1] * t1[1]); x2 += k2 * (r[0] * t2[0] + r[1] * t2[1]); });
    const det = c11 * c22 - c12 * c12; let l1 = tot / 3, l2 = tot / 3; if (Math.abs(det) > 1e-9) { l1 = (x1 * c22 - x2 * c12) / det; l2 = (c11 * x2 - c12 * x1) / det; } if (!(l1 > tot * 0.02 && l1 < tot * 1.2)) l1 = tot / 3; if (!(l2 > tot * 0.02 && l2 < tot * 1.2)) l2 = tot / 3;
    out = [a, [a[0] + t1[0] * l1, a[1] + t1[1] * l1], [b[0] + t2[0] * l2, b[1] + t2[1] * l2], b];
    u = u.map((t, i) => { if (i === 0 || i === n) return t; let v = t; for (let k = 0; k < 3; k++) { const p = bez(out, v), e = 1e-4, p2 = bez(out, v + e); const dx = (p2[0] - p[0]) / e, dy = (p2[1] - p[1]) / e; v -= ((p[0] - q[i][0]) * dx + (p[1] - q[i][1]) * dy) / (dx * dx + dy * dy || 1); } return Math.max(0, Math.min(1, v)); });
  }
  return out;
}
