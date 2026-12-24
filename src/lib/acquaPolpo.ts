/**
 * L'ACQUA ATTORNO AL POLPO DEL GOLFO (24 dicembre): l'ombra sotto il pelo,
 * l'anello attorno al collo, le onde che si allargano, le bollicine e poche
 * gocce. Funzione pura (tempo → disegni), usata dall'app
 * (`components/map/PolpoDelGolfo`) e da chi genera i disegni
 * (`brand/animazioni/polpo/strumenti/genera.mjs`): per questo niente `@/`.
 *
 * Unità: la tavola 1000×1000 del tentacolo, dove il logo dal pelo dell'acqua
 * in su è alto 661. A 50 px un tratto da 22 è spesso 1,7 px: più sottile
 * sparirebbe. Tempo in dodicesimi di secondo, contato dall'inizio della fase.
 */
export type FasePolpo = "entrata" | "riposo" | "uscita";
export interface Tratto {
  d: string;
  colore: "ombra" | "spuma";
  opaco?: number;
}

type P2 = [number, number];
type Caso = () => number;

/** Il pelo dell'acqua, e la sua linea un po' mossa: sopra si vede, sotto no. */
export const PELO = 770;
export const TAGLIO = `M-900 -900H2100V${PELO + 4}C1500 ${PELO - 6} 1200 ${PELO + 12} 900 ${PELO + 6}C700 ${PELO + 14} 420 ${PELO + 14} 250 ${PELO + 4}C0 ${PELO - 6} -500 ${PELO + 8} -900 ${PELO}Z`;

/** Il mare della mappa (`streets-v12`) è #99DDFF: questa è la sua ombra. Sta
    qui e non fra i token perché segue la mappa, non il tema dell'app. */
export const OMBRA_MARE = "#6FBDE6";

/** Quanto dura un giro di onde mentre sta fuori. */
export const GIRO_RIPOSO = 42;
/** Quando la punta buca l'acqua, e quando la richiude. */
const BUCA = 3.4;
const CHIUDE = 9.4;

const caso = (seme: number): Caso => {
  let a = seme >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const n1 = (v: number) => (Math.round(v * 10) / 10).toString();
const stringi = (x: number) => Math.max(0, Math.min(1, x));

/** Una curva chiusa morbida per i punti dati. */
function chiusa(P: P2[]) {
  const n = P.length;
  let d = "M" + P[0].map(n1).join(" ");
  for (let i = 0; i < n; i++) {
    const [a, b, c, e] = [P[(i + n - 1) % n], P[i], P[(i + 1) % n], P[(i + 2) % n]];
    d += "C" + [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]].map(n1).join(" ");
  }
  return d + "Z";
}

const giro = (N: number, f: (a: number, i: number) => P2) => Array.from({ length: N }, (_, i) => f((i / N) * 2 * Math.PI, i));

/** Un anello a mano: due ovali storti uno dentro l'altro (`evenodd`), più
    grosso davanti che dietro, come una riga di spuma vista di sbieco. */
function anello(cx: number, cy: number, rx: number, ry: number, w: number, seme: number) {
  const z = caso(seme);
  const f = (k: number, verso: number) =>
    giro(16, (a) => {
      const s = 1 + (z() - 0.5) * 0.06;
      return [cx + Math.cos(a) * (rx * s - k * w), cy + verso * Math.sin(a) * (ry * s - k * w * (0.62 + 0.3 * verso * Math.sin(a)))];
    });
  return chiusa(f(0, 1)) + chiusa(f(1, -1));
}

const macchia = (cx: number, cy: number, rx: number, ry: number, seme: number) => {
  const z = caso(seme);
  return chiusa(giro(14, (a) => { const s = 1 + (z() - 0.5) * 0.07; return [cx + Math.cos(a) * rx * s, cy + Math.sin(a) * ry * s]; }));
};

function goccia(x: number, y: number, r: number, ang: number, z: Caso) {
  return chiusa(
    giro(8, (a) => {
      const coda = Math.max(0, -Math.cos(a));
      const X = Math.cos(a) * r * (1 + 0.8 * coda * coda);
      const Y = Math.sin(a) * r * (1 - 0.25 * coda) * (1 + (z() - 0.5) * 0.14);
      return [x + X * Math.cos(ang) - Y * Math.sin(ang), y + X * Math.sin(ang) + Y * Math.cos(ang)];
    })
  );
}

/** Quattro gocce, due per lato come nello schizzo: una sale, l'altra va più
    in là un attimo dopo. Ognuna ha la sua strada, così non si accavallano. */
function gocce(dt: number, cx: number, seme: number) {
  const z = caso(seme);
  const out: string[] = [];
  for (const lato of [-1, 1]) {
    for (const j of [0, 1]) {
      // A sinistra un po' più in là: è il lato da cui il collo si sporge.
      const x0 = cx + lato * ((lato < 0 ? 172 : 138) + j * 46 + z() * 10);
      const vx = lato * (9 + j * 17 + z() * 6);
      const vy = -(82 - j * 22 + z() * 12);
      const r = 21 - j * 4 + z() * 5;
      const t = dt - j * 1.3 - (lato > 0 ? 0.5 : 0);
      const g = 29;
      if (t <= 0) continue;
      const y = PELO + vy * t + 0.5 * g * t * t;
      if (y > PELO + 12) continue;
      out.push(goccia(x0 + vx * t, y, r, Math.atan2(vy + g * t, vx), z));
    }
  }
  return out;
}

/** Tutta l'acqua a un tempo: `sotto` sta dietro al tentacolo, `sopra` davanti. */
export function acquaPolpo(fase: FasePolpo, t: number, cx: number): { sotto: Tratto[]; sopra: Tratto[] } {
  const sotto: Tratto[] = [];
  const sopra: Tratto[] = [];
  const spuma = (d: string, opaco = 1): Tratto => ({ d, colore: "spuma", opaco });

  // Quanto c'è della pozza: nasce prima di lui, si richiude dopo.
  const pozza = fase === "entrata" ? stringi((t + 0.75) / 3.5) : fase === "uscita" ? 1 - stringi((t - CHIUDE) / 4) : 1;
  if (pozza > 0.03) sotto.push({ d: macchia(cx, PELO + 6, 172 * (0.4 + 0.6 * pozza), 44 * (0.4 + 0.6 * pozza), 11), colore: "ombra" });

  if (fase === "entrata" && t < BUCA + 0.6) {
    const z = caso(8);
    for (let k = 0; k < 4; k++) {
      const eta = t - k * 0.75 + 0.4;
      const x = cx + (z() - 0.5) * 190;
      const y = PELO + (z() - 0.5) * 30;
      const r = 17 + z() * 11;
      if (eta >= 0 && eta < 2.2) sotto.push(spuma(anello(x, y, r, r * 0.86, 9, 40 + k)));
    }
  }

  // L'anello attorno al collo: c'è finché c'è lui, e la mano gli trema.
  const fuori = fase === "riposo" || (fase === "entrata" ? t >= BUCA : t < CHIUDE);
  const mano = fase === "riposo" ? Math.floor(t / 7) % 3 : 0;
  if (fuori) sotto.push(spuma(anello(cx, PELO + 5, 178, 47, 22, 60 + mano)));

  // Le onde che si allargano: quando buca, quando si chiude, e ogni tanto.
  const onde: [number, number][] = fase === "entrata" ? [[BUCA, 1], [8.5, 1.25]] : fase === "uscita" ? [[CHIUDE - 1.4, 1.1], [CHIUDE + 0.6, 0.8]] : [[2, 1]];
  for (const [nasce, forza] of onde) {
    const q = (t - nasce) / (fase === "riposo" ? 14 : 8);
    if (q < 0 || q >= 1) continue;
    const rx = 178 + 170 * forza * (1 - (1 - q) ** 2);
    sotto.push(spuma(anello(cx, PELO + 5, rx, rx * 0.262, 20 * (1 - 0.5 * q), 70 + Math.round(nasce)), Math.min(1, 1.6 * (1 - q))));
  }

  // La spuma davanti al collo.
  if (fuori) {
    const z = caso(80 + mano);
    const su: P2[] = [];
    const giu: P2[] = [];
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * (i / 8);
      const k = Math.sin(a);
      su.push([cx + Math.cos(a) * 104, PELO - 4 + k * 15 + (z() - 0.5) * 8]);
      giu.push([cx + Math.cos(a) * 114, PELO + 6 + k * 31 + (z() - 0.5) * 8]);
    }
    sopra.push(spuma(chiusa([...su, ...giu.reverse()])));
  }

  const schizzi = fase === "entrata" ? gocce(t - 8, cx, 21) : fase === "uscita" ? gocce(t - 6.6, cx, 33) : [];
  for (const d of schizzi) sopra.push(spuma(d));
  return { sotto, sopra };
}
