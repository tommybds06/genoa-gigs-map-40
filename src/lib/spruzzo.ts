/**
 * LO SPRUZZO D'INCHIOSTRO del logo (24 dicembre): getto, gocce, macchia,
 * colature. Una funzione pura, dal tempo ai tracciati: la usano il logo della
 * testata (`layout/SpruzzoLogo`) e l'anteprima delle pose
 * (`brand/animazioni/inchiostro/`, che importa questo file: niente `@/`).
 *
 * Il tempo si conta in DODICESIMI di secondo da quando l'inchiostro esce
 * dalla punta: le pose chiave cadono sugli interi, il ritmo (16 al secondo,
 * deciso da Tommaso) lo dà chi disegna.
 *
 * La macchia è uno degli schizzi di Tommaso (`icons/inchiostro.ts`), con lo
 * stesso arrivo dei timbri (`ui/Timbratore`): si schiaccia, si allarga oltre,
 * rientra, si posa; poi cola via.
 */
export type Punto = [number, number];

export interface SchizzoSpruzzo {
  /** Larghezza della tavola. */
  larga: number;
  /** Centro della macchia, in unità della tavola. */
  centro: Punto;
  /** Macchia, poi le gocce. */
  tracciati: string[];
  /** Il centro di ogni goccia (non della macchia). */
  centri: Punto[];
}

export interface DatiSpruzzo {
  /** La punta del tentacolo. */
  da: Punto;
  /** Dove atterra. */
  a: Punto;
  /** Larghezza della macchia. */
  misura: number;
  /** Grossezza del getto dove esce. */
  spesso: number;
  /** Quanto si ingrossa venendo verso chi guarda (0 = per niente). */
  cresce?: number;
  /** Il punto che piega l'arco; se manca, un arco leggero. */
  mezzo?: Punto;
  disegno: SchizzoSpruzzo;
  gradi?: number;
  seme?: number;
  /** Quando comincia a colare via; se manca, resta. */
  via?: number;
}

export interface FotogrammaSpruzzo {
  getto: string[];
  macchia: {
    trasforma: string;
    d: string;
    gocce: { d: string; trasforma: string }[];
    colature: string[];
    scivola: string;
    opacita: number;
  } | null;
}

/* Un valore per ogni dodicesimo; in mezzo si interpola. */
/** Dove sono la testa e la coda del getto lungo l'arco (0–1). */
const TESTA = [0.1, 0.52, 1];
const CODA = [0, 0.02, 0.5, 1];
/** La testa del getto tocca. */
const IMPATTO = 2;
/** La macchia: [scala x, scala y]; le gocce: [distanza dal centro, scala]. */
const MACCHIA = [[0.5, 0.34], [1.16, 0.94], [0.95, 1.05], [1, 1]];
const GOCCE = [[0.35, 0.6], [1.42, 1], [1.1, 1], [1, 1]];
/** Le colature, in frazioni della misura: x, mezza larghezza, lunghezza, ritardo. */
const COLATURE = [[-0.1, 0.05, 0.46, 0], [0.09, 0.036, 0.31, 1.5]];
/** L'uscita: [quanto scende, quanto si allunga, opacità]. */
const SCIVOLA = [[0.02, 1.02, 1], [0.06, 1.05, 1], [0.13, 1.09, 1], [0.24, 1.13, 0.85], [0.39, 1.17, 0.6], [0.58, 1.21, 0.3], [0.58, 1.21, 0]];

/** Numeri casuali che si ripetono uguali con lo stesso seme. */
function casuale(seme: number) {
  let a = seme >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const posto = (n: number, t: number) => {
  const i = Math.max(0, Math.min(n - 1, Math.floor(t)));
  return { i, j: Math.min(n - 1, i + 1), f: Math.max(0, Math.min(1, t - i)) };
};
const fra = (v: number[], t: number) => {
  const { i, j, f } = posto(v.length, t);
  return v[i] + (v[j] - v[i]) * f;
};
const fraPiu = (v: number[][], t: number) => {
  const { i, j, f } = posto(v.length, t);
  return v[i].map((x, k) => x + (v[j][k] - x) * f);
};
const n1 = (v: number) => String(Math.round(v * 10) / 10);
const scrivi = (v: number[]) => v.map(n1).join(" ");

/** Una curva chiusa e morbida per i punti dati (Catmull-Rom → cubiche). */
function chiusa(p: Punto[]) {
  const n = p.length;
  let d = `M${scrivi(p[0])}`;
  for (let i = 0; i < n; i++) {
    const [a, b, c, e] = [p[(i + n - 1) % n], p[i], p[(i + 1) % n], p[(i + 2) % n]];
    d += `C${scrivi([b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]])}`;
  }
  return `${d}Z`;
}

/** Una goccia in volo: tonda davanti, si assottiglia dietro. */
function goccia([x, y]: Punto, r: number, angolo: number, lunga: number, z: () => number) {
  const punti: Punto[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 2 * Math.PI;
    const dietro = Math.max(0, -Math.cos(a));
    const gx = Math.cos(a) * r * (1 + lunga * dietro ** 2);
    const gy = Math.sin(a) * r * (1 - 0.35 * Math.min(1, lunga) * dietro) * (1 + (z() - 0.5) * 0.14);
    punti.push([x + gx * Math.cos(angolo) - gy * Math.sin(angolo), y + gx * Math.sin(angolo) + gy * Math.cos(angolo)]);
  }
  return chiusa(punti);
}

/** Una colatura: il gambo storto che si assottiglia, la goccia in fondo. */
function colatura(x: number, y0: number, y: number, w: number) {
  const h = y - y0;
  return `M${scrivi([x - w * 0.72, y0])}C${scrivi([
    x - w * 0.75, y0 + h * 0.4, x - w * 0.34, y0 + h * 0.5, x - w * 0.44, y - w * 1.3,
    x - w * 0.62, y - w * 0.7, x - w, y - w * 0.3, x - w, y + w * 0.3,
    x - w, y + w * 1.35, x + w, y + w * 1.35, x + w, y + w * 0.3,
    x + w, y - w * 0.35, x + w * 0.56, y - w * 0.75, x + w * 0.4, y - w * 1.4,
    x + w * 0.3, y0 + h * 0.5, x + w * 0.8, y0 + h * 0.35, x + w * 0.74, y0,
  ])}Z`;
}

export function spruzzo(tempo: number, dati: DatiSpruzzo): FotogrammaSpruzzo {
  const { da, a, misura, spesso, cresce = 0, disegno, gradi = 0, seme = 7, via } = dati;
  const getto: string[] = [];
  if (tempo < 0) return { getto, macchia: null };

  // L'arco dalla punta al bersaglio.
  const lungo = Math.hypot(a[0] - da[0], a[1] - da[1]);
  const m = dati.mezzo ?? [(da[0] + a[0]) / 2, (da[1] + a[1]) / 2 - lungo * 0.22];
  const suArco = (u: number): Punto => {
    const v = 1 - u;
    return [v * v * da[0] + 2 * v * u * m[0] + u * u * a[0], v * v * da[1] + 2 * v * u * m[1] + u * u * a[1]];
  };
  const verso = (u: number) =>
    Math.atan2(2 * (1 - u) * (m[1] - da[1]) + 2 * u * (a[1] - m[1]), 2 * (1 - u) * (m[0] - da[0]) + 2 * u * (a[0] - m[0]));

  // Il getto: un nastro irregolare che finisce in una pallina.
  const testa = fra(TESTA, tempo);
  const coda = fra(CODA, tempo);
  if (tempo < 3 && testa - coda > 0.02) {
    const z = casuale(seme * 31 + Math.floor(tempo));
    const n = Math.max(6, Math.round(12 * (testa - coda)) + 3);
    const onda = z() * 6;
    const staccato = coda > 0.03;
    const r = spesso * (1 + cresce * testa) * (tempo < 1 ? 0.5 + 0.22 * tempo : tempo >= IMPATTO ? 0.4 : 0.72);
    const fine = testa - (r * 0.5) / lungo; // il nastro entra nella pallina
    const sopra: Punto[] = [];
    const sotto: Punto[] = [];
    for (let i = 0; i <= n; i++) {
      const q = i / n;
      const u = coda + Math.max(0.01, fine - coda) * q;
      const p = suArco(u);
      const g = verso(u);
      const capo = i > 0 ? 1 : staccato ? 0.12 : 0.9;
      const w = spesso * (1 + cresce * u) * (0.17 + 0.2 * q * q + 0.09 * Math.sin(q * 11 + onda) * Math.sin(Math.PI * q)) * capo;
      sopra.push([p[0] + Math.sin(g) * w, p[1] - Math.cos(g) * w]);
      sotto.push([p[0] - Math.sin(g) * w, p[1] + Math.cos(g) * w]);
    }
    getto.push(chiusa([...sopra, ...sotto.reverse()]), goccia(suArco(testa), r, verso(testa), 0.55, z));
  }

  // Le gocce che gli scappano, ognuna col suo ritardo e il suo scarto.
  const z = casuale(seme);
  for (let k = 0; k < 7; k++) {
    const ritardo = 0.35 + z() * 1.5;
    const lato = (z() - 0.5) * 0.24 * misura * (k % 2 ? 1 : 1.5);
    const r = spesso * (0.13 + z() * 0.2);
    const corre = 0.36 + z() * 0.14;
    const sparisce = 0.55 + z() * 0.4;
    const u = (tempo - ritardo) * corre;
    if (u <= 0.13 || u >= sparisce) continue;
    const p = suArco(u);
    const g = verso(u);
    const s = lato * Math.sin(Math.PI * Math.min(1, u * 0.8));
    const grande = r * (1 + cresce * u) * (u > sparisce - 0.12 ? 0.6 : 1);
    getto.push(goccia([p[0] - Math.sin(g) * s, p[1] + Math.cos(g) * s + lungo * 0.05 * u * u], grande, g, 1.1, z));
  }

  const dopo = tempo - IMPATTO;
  if (dopo < 0) return { getto, macchia: null };

  // La macchia, le sue gocce (sulla retta dal centro) e le colature.
  const [mx, my] = fraPiu(MACCHIA, dopo);
  const [lontano, scala] = fraPiu(GOCCE, dopo);
  const k = misura / disegno.larga;
  const [cx, cy] = disegno.centro;
  const uscita = via === undefined ? -1 : tempo - via;
  const [giu, allunga, opacita] = uscita < 0 ? [0, 1, 1] : fraPiu(SCIVOLA, uscita);
  const colature: string[] = [];
  for (const [x, w, h, ritardo] of COLATURE) {
    const q = Math.max(0, Math.min(1, (dopo - 4 - ritardo) / 9));
    if (q <= 0) continue;
    const scesa = (1 - (1 - q) ** 2) * h + (uscita > 0 ? Math.min(0.2, uscita * 0.035) : 0);
    colature.push(colatura(a[0] + x * misura, a[1] + 0.12 * misura, a[1] + (0.17 + scesa) * misura, w * misura));
  }
  const qui = `translate(${n1(a[0])} ${n1(a[1])}) rotate(${gradi})`;
  const cima = a[1] - misura * 0.5; // si allunga dall'alto
  return {
    getto,
    macchia: {
      trasforma: `${qui} scale(${(k * mx).toFixed(3)} ${(k * my).toFixed(3)}) translate(${-cx} ${-cy})`,
      d: disegno.tracciati[0],
      gocce: disegno.tracciati.slice(1).map((d, i) => {
        const [bx, by] = disegno.centri[i];
        return {
          d,
          trasforma: `${qui} scale(${k.toFixed(3)}) translate(${n1((bx - cx) * lontano)} ${n1((by - cy) * lontano)}) scale(${scala.toFixed(2)}) translate(${n1(-bx)} ${n1(-by)})`,
        };
      }),
      colature,
      scivola: uscita < 0 ? "" : `translate(0 ${n1(giu * misura + cima)}) scale(1 ${allunga.toFixed(3)}) translate(0 ${n1(-cima)})`,
      opacita,
    },
  };
}

/** Un fotogramma come contenuto di un `<g>` (solo numeri e disegni nostri). */
export function spruzzoSvg({ getto, macchia }: FotogrammaSpruzzo): string {
  const traccia = (d: string, t?: string) => `<path d="${d}"${t ? ` transform="${t}"` : ""}/>`;
  const volo = getto.map((d) => traccia(d)).join("");
  if (!macchia) return volo;
  return `${volo}<g transform="${macchia.scivola}" opacity="${macchia.opacita}">${macchia.colature.map((d) => traccia(d)).join("")}${traccia(macchia.d, macchia.trasforma)}${macchia.gocce.map((g) => traccia(g.d, g.trasforma)).join("")}</g>`;
}
