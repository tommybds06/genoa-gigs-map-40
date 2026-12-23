import { test } from "node:test";
import assert from "node:assert/strict";
import { fineDiChiLavora, finePlausibile, periodoLavoro } from "./fineLavoro.ts";

const adesso = new Date(2026, 11, 23, 12);
const niente = { fineSegnalataIl: null, fineRimandataIl: null };

test("il periodo nello storico", () => {
  assert.equal(periodoLavoro("2026-12-20", "2026-12-20", adesso), "20 dic");
  assert.equal(periodoLavoro("2026-12-19", "2026-12-20", adesso), "19–20 dic");
  assert.equal(periodoLavoro("2026-11-28", "2026-12-02", adesso), "28 nov – 2 dic");
  assert.equal(periodoLavoro("2026-11-09", "2026-12-20", adesso), "9 nov – 20 dic · 6 settimane");
  assert.equal(periodoLavoro("2026-06-01", "2026-12-01", adesso), "1 giu – 1 dic · 6 mesi");
  assert.equal(periodoLavoro("2025-12-30", "2026-01-02", adesso), "30 dic 2025 – 2 gen");
  assert.equal(periodoLavoro(null, "2026-12-20", adesso), "20 dic");
  assert.equal(periodoLavoro(null, null, adesso), null);
});

test("«ho finito»: chi può, e quando no", () => {
  assert.equal(fineDiChiLavora({ status: "hired", ...niente }, "X", adesso).puo, true);
  assert.equal(fineDiChiLavora({ status: "accepted", ...niente }, "X", adesso).puo, true);
  assert.equal(fineDiChiLavora({ status: "pending", ...niente }, "X", adesso).puo, false);
  assert.equal(fineDiChiLavora({ status: "completed", ...niente }, "X", adesso).puo, false);
  assert.equal(fineDiChiLavora({ status: "hired", ...niente, dataInizio: "2026-12-24" }, "X", adesso).puo, false);
  assert.equal(fineDiChiLavora({ status: "hired", ...niente, dataInizio: "2026-12-23" }, "X", adesso).puo, true);
  const detto = fineDiChiLavora({ status: "hired", fineSegnalataIl: "2026-12-22T10:00:00Z", fineRimandataIl: null }, "X", adesso);
  assert.equal(detto.puo, false);
  assert.match(detto.nota!, /si chiude da solo il 30 dic/);
  const solo = fineDiChiLavora({ status: "accepted", fineSegnalataIl: "2026-12-22T10:00:00Z", fineRimandataIl: null }, "X", adesso);
  assert.doesNotMatch(solo.nota!, /da solo/);
});

test("rimandata: una settimana, poi di nuovo", () => {
  const da = (iso: string) => fineDiChiLavora({ status: "hired", fineSegnalataIl: null, fineRimandataIl: iso }, "X", adesso);
  assert.equal(da("2026-12-20T10:00:00Z").puo, false);
  assert.match(da("2026-12-20T10:00:00Z").nota!, /dal 27 dic/);
  assert.equal(da("2026-12-15T10:00:00Z").puo, true);
});

test("nella chat solo se la fine è plausibile", () => {
  const c = { status: "hired", aggiornataIl: null, dataFine: null, tags: ["Cameriere", "Mesi"] };
  assert.equal(finePlausibile(c, adesso), false);
  assert.equal(finePlausibile({ ...c, tags: ["Una tantum"] }, adesso), true);
  assert.equal(finePlausibile({ ...c, dataFine: "2026-12-23" }, adesso), true);
  assert.equal(finePlausibile({ ...c, tags: ["Una tantum"], dataFine: "2026-12-30" }, adesso), false);
  assert.equal(finePlausibile({ ...c, status: "accepted", aggiornataIl: "2026-12-23T08:00:00Z" }, adesso), false);
  assert.equal(finePlausibile({ ...c, status: "accepted", aggiornataIl: "2026-12-18T08:00:00Z" }, adesso), true);
});
