/**
 * IL TENTACOLO CHE SPRUZZA — genera le pose, l'anteprima e i dati per l'app.
 *   node brand/animazioni/inchiostro/strumenti/genera.mjs
 *
 * - leggi / scheletro: il tentacolo dal logo vero (`logo-worker-scuro-v1.svg`) e il suo asse centrale.
 * - rig: ogni punto del disegno sa a che altezza dell'asse sta e quanto ne dista; piegando l'asse si piega il disegno.
 *   La posa ferma differisce dal logo dello 0,1% dei pixel. Le ventose si spostano e girano, non si deformano.
 * - coreografia: le 18 pose chiave, in numeri. Si cambia lì.
 * - lo spruzzo è quello dell'app (`src/lib/spruzzo.ts`); la macchia, gli schizzi di Tommaso (`icons/inchiostro.ts`).
 * Scrive: `pose/*.svg` (per Illustrator), `anteprima.html`, `src/components/icons/tentacolo.ts` (le pose a 16 al secondo).
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"; import { stripTypeScriptTypes } from "node:module";
import { CHIAVI, DURATA, aTempo, daParametri } from "./coreografia.mjs"; import { K, X0, Y0 } from "./scheletro.mjs";
import { VENTOSE } from "./rig.mjs"; import { SCHIZZI } from "./schizzi.mjs"; import { bez } from "./leggi.mjs";
import { spruzzo as inchiostro, spruzzoSvg } from "../../../../src/lib/spruzzo.ts";
const comeSvg = (f, colore) => `<g fill="${colore}">${spruzzoSvg(f)}</g>`;
const qui = (p) => new URL(p, import.meta.url), n1 = (v) => +v.toFixed(1), n3 = (v) => +v.toFixed(3);
const TAVOLA = [2100, 1240], GIU = 150, ESCE = 8, SCENA = { a: [1640, 540], misura: 600, spesso: 70, gradi: 14, seme: 5 };
const posaA = (t) => daParametri(aTempo(Math.min(t, DURATA)));
// 1. le pose per Illustrator, tutte sulla stessa tavola
rmSync(qui("../pose"), { recursive: true, force: true }); mkdirSync(qui("../pose"), { recursive: true });
CHIAVI.forEach((k, i) => { const p = posaA(i); const ink = i >= ESCE ? comeSvg(inchiostro(i - ESCE, { ...SCENA, da: posaA(Math.min(i, 10)).punta, disegno: SCHIZZI[1] }), "#382D24") : ""; const nome = `${String(i + 1).padStart(2, "0")}-${k.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z]+/gi, "-")}`;
  writeFileSync(qui(`../pose/${nome}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${TAVOLA.join(" ")}">\n<g id="inchiostro" transform="translate(0 ${GIU})">${ink}</g>\n<path id="tentacolo" transform="translate(0 ${GIU})" fill="#A7531B" fill-rule="evenodd" d="${p.d}"/>\n</svg>\n`); });
// 2. l'anteprima
const pose = {}; for (const passo of [1, 0.75, 0.5]) for (let t = 0; t < DURATA; t += passo) { const p = posaA(t); pose[t] ??= { c: p.corpo.replace(/-?\d+\.\d+/g, (v) => n1(+v)), m: p.mosse.map((m) => [n1(m[0]), n1(m[1]), n3(m[2]), n3(m[3])]), s: [n3(p.sx), n3(p.sy)], p: p.punta.map(n1) }; }
const ventose = VENTOSE.map((v) => v.v.map((b, i) => (i ? "" : [n1(b[0][0] - v.c[0]), n1(b[0][1] - v.c[1])].join(" ") + " ") + b.slice(1).map((q) => [n1(q[0] - v.c[0]), n1(q[1] - v.c[1])].join(" ")).join(" ")).join(" "));
const logo = readFileSync(qui("../../../../public/images/logo-worker-scuro-v1.svg"), "utf8"); const lettere = [...logo.matchAll(/<path[^>]*? d="([^"]+)"/g)].map((m) => m[1]).slice(0, 7);
const font = readFileSync(qui("../../../../public/fonts/outfit-v1-latin.woff2")).toString("base64");
const motore = stripTypeScriptTypes(readFileSync(qui("../../../../src/lib/spruzzo.ts"), "utf8")).replace(/^export /gm, "") + "\nconst inchiostro = spruzzo, comeSvg = (f, c) => `<g fill=\"${c}\">${spruzzoSvg(f)}</g>`;";
const html = readFileSync(qui("./anteprima.modello.html"), "utf8").replace("/*FONT*/", () => font).replace("/*MOTORE*/", () => motore).replace("/*DATI*/", () => `const DATI = ${JSON.stringify({ pose, ventose, lettere, schizzi: SCHIZZI, nomi: CHIAVI.map((k) => k.nome), durata: DURATA })};`);
writeFileSync(qui("../anteprima.html"), html); console.log("pose:", CHIAVI.length, "· anteprima:", Math.round(html.length / 1024), "KB · solo dati delle pose a 12:", Math.round(JSON.stringify(Object.fromEntries(Object.entries(pose).filter(([t]) => Number.isInteger(+t)))).length / 1024), "KB");
// 3. i dati per l'app: le pose a 16 al secondo, già nelle unità del file del logo (viewBox 1852.43 -6.045 515.833 198.114)
const PASSO = 12 / 16, n2 = (v) => +v.toFixed(2), sullogo = ([x, y]) => [X0 + (x - 500) / K, Y0 + (y - 500) / K];
const inLogo = (d) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => sullogo([+x, +y]).map(n2).join(" "));
const perApp = []; for (let t = 0; t < DURATA; t += PASSO) { const p = posaA(t); perApp.push({ corpo: inLogo(p.corpo), punta: sullogo(p.punta).map(n2), schiaccia: [n3(p.sx), n3(p.sy)], ventose: p.mosse.map((m) => [...sullogo(m).map(n2), n3(m[2]), n3(m[3])]) }); }
const forme = VENTOSE.map((v) => v.v.flatMap((b, i) => (i ? b.slice(1) : b)).flatMap((q) => [n2((q[0] - v.c[0]) / K), n2((q[1] - v.c[1]) / K)]));
writeFileSync(qui("../../../../src/components/icons/tentacolo.ts"), `/**
 * LE POSE DEL TENTACOLO DEL LOGO — file GENERATO, non toccarlo a mano:
 *   node brand/animazioni/inchiostro/strumenti/genera.mjs
 *
 * Il tentacolo di \`logo-worker-scuro-v1.svg\` piegato con uno scheletro, ${perApp.length} pose
 * a 16 al secondo, nelle unità di quel file. Lo legge solo \`layout/SpruzzoLogo\`,
 * in un pezzo a parte: non importarlo altrove, sono ~60 KB (26 compressi).
 */
export interface PosaTentacolo {
  corpo: string;
  punta: [number, number];
  schiaccia: [number, number];
  /** Per ogni ventosa: x, y, rotazione (radianti), scala. */
  ventose: [number, number, number, number][];
}

export const VISTA_LOGO = "1852.430 -6.045 515.833 198.114";

/** Le lettere «olitask», dal file del logo. */
export const LETTERE: string[] = ${JSON.stringify(lettere)};

/** Le ventose, ognuna attorno al suo centro: punto di partenza, poi cubiche. */
export const VENTOSE: number[][] = ${JSON.stringify(forme)};

/** Il centro di ogni goccia degli schizzi (\`icons/inchiostro.ts\`), nello stesso ordine. */
export const CENTRI_GOCCE: [number, number][][] = ${JSON.stringify(SCHIZZI.map((s) => s.centri))};

export const POSE: PosaTentacolo[] = [
${perApp.map((p) => "  " + JSON.stringify(p)).join(",\n")},
];
`);
console.log("pose per l'app:", perApp.length);
