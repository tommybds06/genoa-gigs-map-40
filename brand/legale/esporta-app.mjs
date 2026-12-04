/**
 * I TESTI LEGALI NELL'APP (3 dicembre 2026).
 *
 *   node brand/legale/esporta-app.mjs           → src/legale/<documento>-<versione>.json
 *   node brand/legale/esporta-app.mjs --forza   → riscrive anche una versione che c'è già
 *
 * La sorgente resta qui: `termini.html` e `privacy.html`, gli stessi file da
 * cui escono i PDF. Lo script prende la versione FINALE (via le parti `<del>`
 * e il riquadro del confronto, le `<ins>` diventano testo normale), la divide
 * in articoli e scrive un JSON che l'app carica solo quando serve.
 *
 * ⚠️ UNA VERSIONE NON SI RISCRIVE. Chi accetta i Termini accetta il testo
 * della versione che ha visto: se il testo cambia e il numero no, il registro
 * delle accettazioni dice il falso. Se il file della versione c'è già e il
 * testo è diverso, lo script si ferma: si cambia il numero di versione in
 * `termini.html` (e in `src/legale/versioni.ts`). `--forza` solo per una
 * versione mai pubblicata.
 *
 * Le tabelle (informativa) prendono su ogni cella il nome della colonna
 * (`data-etichetta`): sul telefono si leggono una riga alla volta.
 */
import { chromium } from "playwright";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const qui = dirname(fileURLToPath(import.meta.url));
const destinazione = join(qui, "..", "..", "src", "legale");
const forza = process.argv.includes("--forza");
mkdirSync(destinazione, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });
const pagina = await browser.newPage();
let errori = 0;

for (const documento of ["termini", "privacy"]) {
  await pagina.goto("file://" + join(qui, `${documento}.html`));
  const dati = await pagina.evaluate(() => {
    const corpo = document.body;
    corpo.querySelectorAll("del, .solo-confronto, .vuoto, tr.riga-tolta").forEach((n) => n.remove());
    corpo.querySelectorAll("ins").forEach((n) => n.replaceWith(...n.childNodes));
    corpo.querySelectorAll("table").forEach((t) => {
      const colonne = [...t.querySelectorAll("th")].map((th) => th.textContent.trim());
      t.querySelectorAll("tr").forEach((tr) =>
        [...tr.querySelectorAll("td")].forEach((td, i) => td.setAttribute("data-etichetta", colonne[i] ?? ""))
      );
    });
    corpo.querySelectorAll("[style]").forEach((n) => n.removeAttribute("style"));

    const pulito = (html) => html.replace(/\s+/g, " ").replace(/> </g, "><").trim();
    const titolo = corpo.querySelector("h1").textContent.trim();
    const riga = corpo.querySelector("p.versione").textContent.trim();
    const versione = /Versione\s+([\d.]+)/.exec(riga)?.[1] ?? null;

    const intro = [];
    const articoli = [];
    let corrente = null;
    for (const n of [...corpo.children]) {
      if (n.matches("h1, p.versione, style, script")) continue;
      if (n.tagName === "H2") {
        const testo = n.textContent.trim();
        const m = /^Art\.\s*(\d+)\s*[—-]\s*(.+)$/.exec(testo);
        corrente = {
          id: m ? `art-${m[1]}` : testo.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
          numero: m ? `Art. ${m[1]}` : null,
          nome: m ? m[2] : testo,
          html: "",
        };
        articoli.push(corrente);
        continue;
      }
      if (corrente) corrente.html += n.outerHTML;
      else intro.push(n.outerHTML);
    }
    for (const a of articoli) a.html = pulito(a.html);
    const clausole = [...corpo.querySelectorAll("ul.elenco > li")].map((li) => li.textContent.replace(/\s+/g, " ").trim());
    return { titolo, riga, versione, intro: pulito(intro.join("")), articoli, ...(clausole.length ? { clausole } : {}) };
  });

  if (!dati.versione) {
    console.error(`✗ ${documento}: non trovo il numero di versione nella riga «${dati.riga}»`);
    errori++;
    continue;
  }
  const file = join(destinazione, `${documento}-${dati.versione}.json`);
  const testo = JSON.stringify({ documento, ...dati }, null, 2) + "\n";
  if (existsSync(file) && readFileSync(file, "utf8") !== testo && !forza) {
    console.error(
      `✗ ${documento} ${dati.versione}: il testo è cambiato ma la versione no.\n` +
        `  Chi l'ha accettata ha accettato il testo di prima: cambia il numero di versione,\n` +
        `  oppure --forza se questa versione non è mai stata pubblicata.`
    );
    errori++;
    continue;
  }
  writeFileSync(file, testo);
  console.log(`✓ ${documento} ${dati.versione}: ${dati.articoli.length} articoli${dati.clausole ? `, ${dati.clausole.length} clausole` : ""} → src/legale/${documento}-${dati.versione}.json`);
}

await browser.close();
process.exit(errori ? 1 : 0);
