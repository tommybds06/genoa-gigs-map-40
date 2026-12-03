import { test } from "node:test";
import assert from "node:assert/strict";
import { dallaData, dataLunga, statoDocumenti, versioneInVigore, versioneAnnunciata, vociAccettazione, ultima, type VoceRegistro, type Versioni } from "./documenti.ts";

const V: Versioni = {
  termini: [{ versione: "0.9", inVigoreDal: "2026-12-01" }],
  privacy: [{ versione: "0.9", inVigoreDal: "2026-12-03" }],
};
const OGGI = "2026-12-05";
const voce = (documento: VoceRegistro["documento"], versione: string, azione: VoceRegistro["azione"], il = "2026-12-04T10:00:00Z"): VoceRegistro => ({ documento, versione, azione, il });

test("chi c'era prima dei Termini si ferma: prima volta, termini e informativa", () => {
  const { blocco, avviso } = statoDocumenti(V, [], false, OGGI);
  assert.deepEqual(blocco, { prima: true, versione: "0.9", termini: true, clausole: false, privacy: "0.9" });
  assert.equal(avviso, null);
});

test("un'attività deve approvare anche le clausole", () => {
  const { blocco } = statoDocumenti(V, [], true, OGGI);
  assert.equal(blocco?.clausole, true);
});

test("registrato con tutto: niente blocco, niente avviso", () => {
  const r = [voce("termini", "0.9", "accettato"), voce("clausole", "0.9", "accettato"), voce("privacy", "0.9", "visto")];
  assert.deepEqual(statoDocumenti(V, r, true, OGGI), { blocco: null, avviso: null });
});

test("attività con i termini ma senza clausole: blocco solo per le clausole", () => {
  const r = [voce("termini", "0.9", "accettato"), voce("privacy", "0.9", "visto")];
  const { blocco } = statoDocumenti(V, r, true, OGGI);
  assert.deepEqual(blocco, { prima: false, versione: "0.9", termini: false, clausole: true, privacy: null });
});

test("un worker non deve le clausole", () => {
  const r = [voce("termini", "0.9", "accettato"), voce("privacy", "0.9", "visto")];
  assert.equal(statoDocumenti(V, r, false, OGGI).blocco, null);
});

test("prima dell'entrata in vigore della 0.9 niente blocco: c'è solo l'avviso che arriva", () => {
  assert.deepEqual(statoDocumenti(V, [], false, "2026-11-30"), {
    blocco: null,
    avviso: { tipo: "termini", versione: "0.9", dal: "2026-12-01" },
  });
});

test("versione nuova annunciata: avviso con la data, una volta sola", () => {
  const V2: Versioni = { ...V, termini: [...V.termini, { versione: "1.0", inVigoreDal: "2027-01-15" }] };
  const r = [voce("termini", "0.9", "accettato"), voce("privacy", "0.9", "visto")];
  assert.deepEqual(statoDocumenti(V2, r, false, OGGI).avviso, { tipo: "termini", versione: "1.0", dal: "2027-01-15" });
  const visto = [...r, voce("termini", "1.0", "visto")];
  assert.deepEqual(statoDocumenti(V2, visto, false, OGGI), { blocco: null, avviso: null });
});

test("versione nuova in vigore: si ferma finché non la accetta (non è la prima volta)", () => {
  const V2: Versioni = { ...V, termini: [...V.termini, { versione: "1.0", inVigoreDal: "2027-01-15" }] };
  const r = [voce("termini", "0.9", "accettato"), voce("termini", "1.0", "visto"), voce("privacy", "0.9", "visto")];
  const { blocco } = statoDocumenti(V2, r, false, "2027-01-15");
  assert.deepEqual(blocco, { prima: false, versione: "1.0", termini: true, clausole: false, privacy: null });
});

test("informativa nuova: avviso «aggiornata»; mai vista: avviso senza «aggiornata»", () => {
  const V2: Versioni = { ...V, privacy: [...V.privacy, { versione: "1.0", inVigoreDal: "2027-02-01" }] };
  const r = [voce("termini", "0.9", "accettato"), voce("privacy", "0.9", "visto")];
  assert.deepEqual(statoDocumenti(V2, r, false, "2027-02-01").avviso, { tipo: "privacy", versione: "1.0", aggiornata: true });
  const senza = [voce("termini", "0.9", "accettato")];
  assert.deepEqual(statoDocumenti(V, senza, false, OGGI).avviso, { tipo: "privacy", versione: "0.9", aggiornata: false });
});

test("prima i Termini che cambiano, poi l'informativa", () => {
  const V2: Versioni = {
    termini: [...V.termini, { versione: "1.0", inVigoreDal: "2027-01-15" }],
    privacy: [...V.privacy, { versione: "1.0", inVigoreDal: "2026-12-04" }],
  };
  const r = [voce("termini", "0.9", "accettato"), voce("privacy", "0.9", "visto")];
  assert.equal(statoDocumenti(V2, r, false, OGGI).avviso?.tipo, "termini");
});

test("in vigore e annunciata a seconda del giorno", () => {
  const vs = [{ versione: "0.9", inVigoreDal: "2026-12-01" }, { versione: "1.0", inVigoreDal: "2027-01-15" }];
  assert.equal(versioneInVigore(vs, "2027-01-14")?.versione, "0.9");
  assert.equal(versioneInVigore(vs, "2027-01-15")?.versione, "1.0");
  assert.equal(versioneAnnunciata(vs, "2027-01-14")?.versione, "1.0");
  assert.equal(versioneAnnunciata(vs, "2027-01-15"), null);
});

test("le voci da registrare in registrazione", () => {
  assert.deepEqual(vociAccettazione(V, OGGI, { termini: true, clausole: true, privacy: true }), [
    { documento: "termini", versione: "0.9", azione: "accettato" },
    { documento: "clausole", versione: "0.9", azione: "accettato" },
    { documento: "privacy", versione: "0.9", azione: "visto" },
  ]);
  assert.deepEqual(vociAccettazione(V, OGGI, { termini: true, clausole: false, privacy: false }).length, 1);
});

test("l'ultima accettazione dei Termini", () => {
  const r = [voce("termini", "0.9", "accettato", "2026-12-04T10:00:00Z"), voce("termini", "1.0", "accettato", "2027-01-16T08:00:00Z")];
  assert.equal(ultima(r, "termini", "accettato")?.versione, "1.0");
  assert.equal(ultima(r, "clausole", "accettato"), null);
});

test("date in italiano: il primo col °, «dall'8», «l'11»", () => {
  assert.equal(dataLunga("2026-12-01"), "1° dicembre 2026");
  assert.equal(dataLunga("2026-12-03"), "3 dicembre 2026");
  assert.equal(dallaData("2026-12-01", "dal"), "dal 1° dicembre 2026");
  assert.equal(dallaData("2026-12-08", "dal"), "dall'8 dicembre 2026");
  assert.equal(dallaData("2026-12-11", "il"), "l'11 dicembre 2026");
  assert.equal(dallaData("2026-12-18", "Dal"), "Dal 18 dicembre 2026");
  assert.equal(dallaData("2027-01-11", "Dal"), "Dall'11 gennaio 2027");
});

test("un momento si legge nell'ora del telefono, non in UTC", () => {
  // 23:30 UTC del 3 dicembre = 00:30 del 4 a Genova (i test girano con TZ=Europe/Rome).
  const atteso = new Date("2026-12-03T23:30:00Z").getDate() === 4 ? "4 dicembre 2026" : "3 dicembre 2026";
  assert.equal(dataLunga("2026-12-03T23:30:00Z"), atteso);
  assert.equal(dataLunga("2026-12-03T23:30:00+00:00"), atteso);
});

