/**
 * I PDF di un documento legale: la versione finale e quella con le modifiche
 * segnate.   node brand/legale/pdf.mjs privacy | termini
 */
import { chromium } from "playwright";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const qui = dirname(fileURLToPath(import.meta.url));
const documento = process.argv[2];
const nome = { privacy: "Politask-Informativa-privacy", termini: "Politask-Termini-d-uso" }[documento];
if (!nome) throw new Error("privacy o termini?");
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage();
await p.goto("file://" + join(qui, `${documento}.html`));
const versione = await p.evaluate(() => {
  const v = document.querySelector(".versione").cloneNode(true);
  v.querySelectorAll("del").forEach((d) => d.remove());
  return v.textContent.match(/\d+(\.\d+)+/)[0];
});
for (const [classe, coda] of [["finale", ""], ["confronto", "-modifiche"]]) {
  await p.evaluate((c) => { document.body.className = c; }, classe);
  const file = join(qui, `${nome}-v${versione}${coda}.pdf`);
  await p.pdf({ path: file, preferCSSPageSize: true, printBackground: true });
  console.log(file);
}
await browser.close();
