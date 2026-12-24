/**
 * IL POLPO DEL GOLFO — genera i disegni, l'anteprima e i dati per l'app.
 *   node brand/animazioni/polpo/strumenti/genera.mjs [sfondi.json]
 *
 * - lo scheletro è quello dello spruzzo (`../../inchiostro/strumenti/rig.mjs`): il tentacolo del logo, senza schiacciarlo né allungarlo;
 * - coreografia: i disegni chiave, in numeri, dallo schizzo di Tommaso. Si cambia lì;
 * - l'acqua è quella dell'app (`src/lib/acquaPolpo.ts`).
 * Scrive: `pose/*.svg` (per Illustrator), `src/components/icons/polpo.ts` (le pose a 16 al secondo) e, se gli si danno le foto
 * della mappa (JPEG in data URI, fatte dal banco), `anteprima.html`.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"; import { stripTypeScriptTypes } from "node:module";
import { ACQUA, ALTO_LOGO, CENTRO, ENTRATA, FINE, USCITA, disegnoA } from "./coreografia.mjs"; import { VENTOSE } from "../../inchiostro/strumenti/rig.mjs"; import { OMBRA_MARE as OMBRA, TAGLIO, acquaPolpo } from "../../../../src/lib/acquaPolpo.ts";
const qui = (p) => new URL(p, import.meta.url), n1 = (v) => +v.toFixed(1), n3 = (v) => +v.toFixed(3), PASSO = 12 / 16, SPUMA = "#FAF5E9";
const forme = VENTOSE.map((v) => v.v.flatMap((b, i) => (i ? b.slice(1) : b)).flatMap((q) => [n1(q[0] - v.c[0]), n1(q[1] - v.c[1])]));
/** Il contorno al suo posto; quello che sta sott'acqua non si vede, e diventa una riga dritta. */
function corpo(d) { const [dx, dy] = d.sposta, S = [...d.corpo.matchAll(/([MC])([^MCZ]+)/g)].map((m) => [m[1], m[2].trim().split(/[ ,]+/).map(Number).map((v, i) => n1(v + (i % 2 ? dy : dx)))]); let out = "", sotto = false, y0 = 0;
  for (const [c, q] of S) { const giu = c === "C" && Math.min(y0, q[1], q[3], q[5]) > ACQUA + 45; y0 = q.at(-1); if (giu) { sotto = q; continue; } if (sotto) { out += `L${sotto[4]} ${Math.min(sotto[5], 2000)}`; sotto = false; } out += c + q.join(" "); } if (sotto) out += `L${sotto[4]} ${Math.min(sotto[5], 2000)}`; return out + "Z"; }
const pose = (K, fine) => { const out = []; for (let t = 0; t <= fine + 1e-6; t += PASSO) { const d = disegnoA(K, t); out.push(d && { corpo: corpo(d), ventose: d.mosse.map((m) => [n1(m[0] + d.sposta[0]), n1(m[1] + d.sposta[1]), n3(m[2]), n3(m[3])]).map((m) => (m[1] > ACQUA + 45 ? null : m)) }); } return out; };
const entrata = pose(ENTRATA, FINE.entrata), uscita = pose(USCITA, FINE.uscita);
const ventosa = (v, [x, y, a, g]) => { const c = Math.cos(a) * g, s = Math.sin(a) * g; let d = "M"; for (let k = 0; k < v.length; k += 2) d += (k === 2 ? "C" : k ? " " : "") + n1(x + v[k] * c - v[k + 1] * s) + " " + n1(y + v[k] * s + v[k + 1] * c); return d + "Z"; };
export const svg = (fase, t, ruolo = "#A7531B", id = "pelo") => { const p = (fase === "uscita" ? uscita : entrata)[fase === "riposo" ? entrata.length - 1 : Math.round(t / PASSO)], a = acquaPolpo(fase, t, CENTRO), T = (l) => l.map((x) => `<path d="${x.d}" fill="${x.colore === "ombra" ? OMBRA : SPUMA}" fill-rule="evenodd" opacity="${(x.opaco ?? 1).toFixed(2)}"/>`).join(""); return `<clipPath id="${id}"><path d="${TAGLIO}"/></clipPath>${T(a.sotto)}${p ? `<g clip-path="url(#${id})"><path d="${p.corpo}" fill="${ruolo}"/><path d="${p.ventose.map((m, i) => (m ? ventosa(forme[i], m) : "")).join("")}" fill="${SPUMA}"/></g>` : ""}${T(a.sopra)}`; };
export { entrata, uscita, PASSO, ALTO_LOGO, CENTRO, ACQUA };
if (process.argv[1].endsWith("genera.mjs")) {
  rmSync(qui("../pose"), { recursive: true, force: true }); mkdirSync(qui("../pose"), { recursive: true });
  let n = 0; for (const [fase, K] of [["entrata", ENTRATA], ["uscita", USCITA]]) for (const k of K) { if (k.fuori && !(fase === "uscita" && k.t === 0)) writeFileSync(qui(`../pose/${String(++n).padStart(2, "0")}-${fase}-${k.nome.replace(/[^a-z]+/gi, "-")}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1060 900">${svg(fase, Math.round(k.t / PASSO) * PASSO)}</svg>\n`); }
  const ts = `/**
 * LE POSE DEL POLPO DEL GOLFO — file GENERATO, non toccarlo a mano:
 *   node brand/animazioni/polpo/strumenti/genera.mjs
 *
 * Il tentacolo del logo che esce dal mare e ci torna, a 16 pose al secondo,
 * sulla tavola 1000×1000 del tentacolo. Lo legge solo \`map/PolpoDelGolfo\`, in
 * un pezzo a parte: non importarlo altrove.
 */
export interface PosaPolpo {
  corpo: string;
  /** Per ogni ventosa: x, y, rotazione (radianti), scala; \`null\` se è sott'acqua. */
  ventose: ([number, number, number, number] | null)[];
}

/** Dove esce, e quanto è alto il logo dal pelo dell'acqua in su. */
export const CENTRO = ${n1(CENTRO)};
export const ALTO = ${Math.round(ALTO_LOGO)};

/** Le ventose, ognuna attorno al suo centro: punto di partenza, poi cubiche. */
export const VENTOSE: number[][] = ${JSON.stringify(forme)};

/** \`null\` = è tutto sott'acqua. L'ultima dell'entrata è il logo, fermo. */
export const ENTRATA: (PosaPolpo | null)[] = ${JSON.stringify(entrata)};

export const USCITA: (PosaPolpo | null)[] = ${JSON.stringify(uscita)};
`;
  writeFileSync(qui("../../../../src/components/icons/polpo.ts"), ts); console.log("disegni:", n, "· entrata", entrata.length, "pose · uscita", uscita.length, "·", Math.round(ts.length / 1024), "KB");
  if (process.argv[2]) {
    const motore = stripTypeScriptTypes(readFileSync(qui("../../../../src/lib/acquaPolpo.ts"), "utf8")).replace(/^export /gm, "");
    const html = readFileSync(qui("./anteprima.modello.html"), "utf8").replace("/*FONT*/", () => readFileSync(qui("../../../../public/fonts/outfit-v1-latin.woff2")).toString("base64")).replace("/*MOTORE*/", () => motore).replace("/*DATI*/", () => `const DATI = ${JSON.stringify({ entrata, uscita, forme, centro: n1(CENTRO), alto: Math.round(ALTO_LOGO), viste: JSON.parse(readFileSync(process.argv[2], "utf8")) })};`);
    writeFileSync(qui("../anteprima.html"), html); console.log("anteprima", Math.round(html.length / 1024), "KB");
  }
}
