import { test } from "node:test";
import assert from "node:assert/strict";
import { giornoLungo, personeDaRichiamare, prossimiGiorni, prossimoGiornoUguale, quandoProposta, rigaPersona, type FonteTurno, type LavoroFatto } from "./richiama.ts";

const adesso = new Date(2026, 11, 24, 12);
const lavoro = (workerId: string, nome: string, dal: string | null, al: string | null): LavoroFatto =>
  ({ cartellinoId: `${workerId}-${al}`, workerId, nome, foto: null, mestiere: "Cameriere", tags: [], dal, al, chatId: null });
const turno = (x: Partial<FonteTurno>): FonteTurno => ({ id: "x", nome: "Marco", dataInizio: null, dataFine: null, giorni: null, orari: null, inAttesa: false, ...x });

test("quando, scritto per esteso", () => {
  assert.equal(giornoLungo("2026-12-27"), "domenica 27 dicembre");
  assert.equal(giornoLungo("2027-01-01"), "venerdì 1° gennaio");
  assert.equal(quandoProposta("2026-12-26", "2026-12-26"), "Sabato 26 dicembre");
  assert.equal(quandoProposta("2027-01-03", null), "Da domenica 3 gennaio");
  assert.equal(quandoProposta("2027-01-03", "2027-01-10"), "Dal 3 al 10 gennaio");
  assert.equal(quandoProposta("2027-01-08", "2027-01-11"), "Dall'8 all'11 gennaio");
  assert.equal(quandoProposta("2026-12-28", "2027-01-01"), "Dal 28 dicembre al 1° gennaio");
});

test("la proposta parte dallo stesso giorno della settimana", () => {
  // Il 24 dicembre 2026 è un giovedì.
  assert.equal(prossimoGiornoUguale("2026-12-19", "2026-12-24"), "2026-12-26");
  assert.equal(prossimoGiornoUguale("2026-12-17", "2026-12-24"), "2026-12-31", "un giovedì, di giovedì: non oggi");
});

test("una riga per persona, dal più recente", () => {
  const p = personeDaRichiamare(
    [lavoro("m", "Marco T.", "2026-11-02", "2026-11-02"), lavoro("m", "Marco T.", "2026-12-20", "2026-12-20"), lavoro("l", "Luca P.", "2026-11-09", "2026-11-30")],
    [
      { workerId: "s", nome: "Sara B.", foto: null, titolo: "Cameriere per sabato", tags: [], il: "2026-12-22T10:00:00Z" },
      { workerId: "l", nome: "Luca P.", foto: null, titolo: "Altro", tags: [], il: "2026-10-01T10:00:00Z" },
    ]
  );
  assert.deepEqual(p.map((x) => x.workerId), ["s", "m", "l"]);
  assert.equal(rigaPersona(p[0], adesso), "Da parte · Cameriere per sabato");
  assert.equal(rigaPersona(p[1], adesso), "Ha lavorato 2 volte, l'ultima il 20 dic");
  assert.equal(rigaPersona(p[2], adesso), "Ha lavorato qui, 9–30 nov");
  assert.equal(p[1].lavori[0].al, "2026-12-20", "l'ultimo lavoro in cima");
  assert.equal(rigaPersona({ ...p[1], lavori: [lavoro("m", "M", "2026-12-08", "2026-12-08")] }, adesso), "Ha lavorato qui l'8 dic");
  assert.equal(rigaPersona({ ...p[1], lavori: [lavoro("m", "M", null, null)] }, adesso), "Ha lavorato qui");
});

test("i prossimi giorni", () => {
  const { giornate, senzaGiorni } = prossimiGiorni(
    [
      turno({ id: "fissi", nome: "Davide", giorni: [6, 7], orari: "7:30–12:30", dataInizio: "2026-11-01" }),
      turno({ id: "uno", nome: "Marco", dataInizio: "2026-12-26", dataFine: "2026-12-26", orari: "18:00–23:00", inAttesa: true }),
      turno({ id: "oggi", nome: "Giulia", dataInizio: "2026-12-24", dataFine: "2026-12-24" }),
      turno({ id: "vario", nome: "Anna", giorni: [] }),
      turno({ id: "finito", nome: "Luca", giorni: [5], dataFine: "2026-12-20" }),
      turno({ id: "lontano", nome: "Pietro", dataInizio: "2027-01-10", dataFine: "2027-01-10" }),
      turno({ id: "dopo", nome: "Elisa", giorni: [1], dataInizio: "2027-01-04" }),
      turno({ id: "lunga", nome: "Sofia", dataInizio: "2026-12-29", inAttesa: true }),
    ],
    "2026-12-24"
  );
  assert.deepEqual(giornate.map((g) => [g.etichetta, g.turni.map((t) => t.id)]), [
    ["Oggi", ["oggi"]],
    ["Sab 26", ["fissi", "uno"]],
    ["Dom 27", ["fissi"]],
    ["Mar 29", ["lunga"]],
  ]);
  assert.deepEqual(senzaGiorni.map((t) => t.id), ["vario"]);
});
