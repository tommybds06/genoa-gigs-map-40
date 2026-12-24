import { test } from "node:test";
import assert from "node:assert/strict";
import { GIORNI_PER_RISPONDERE, rispostaAutomatica, testoScadenza } from "./scadenzaAnnunci.ts";

const iso = (d: Date | null) => d?.toISOString() ?? null;
const a = (scade_il: string) => ({ scade_il });

test("tre giorni dopo la scadenza, al giro delle 09:30 UTC", () => {
  assert.equal(GIORNI_PER_RISPONDERE, 3);
  const adesso = Date.parse("2026-12-24T10:00:00Z");
  // Scaduto prima delle 09:30: il giro è lo stesso giorno, tre giorni dopo.
  assert.equal(iso(rispostaAutomatica(a("2026-12-23T08:00:00Z"), adesso)), "2026-12-26T09:30:00.000Z");
  assert.equal(iso(rispostaAutomatica(a("2026-12-23T09:30:00Z"), adesso)), "2026-12-26T09:30:00.000Z");
  // Scaduto dopo: a quell'ora i tre giorni non sono ancora passati.
  assert.equal(iso(rispostaAutomatica(a("2026-12-23T18:00:00Z"), adesso)), "2026-12-27T09:30:00.000Z");
});

test("a cavallo del mese e dell'anno", () => {
  assert.equal(
    iso(rispostaAutomatica(a("2026-12-29T18:00:00Z"), Date.parse("2026-12-30T00:00:00Z"))),
    "2027-01-02T09:30:00.000Z"
  );
});

test("giro già passato, o scadenza che non si sa: niente da promettere", () => {
  assert.equal(rispostaAutomatica(a("2026-12-10T08:00:00Z"), Date.parse("2026-12-24T10:00:00Z")), null);
  assert.equal(rispostaAutomatica({}, Date.now()), null);
});

test("quanto manca, scritto", () => {
  const adesso = Date.parse("2026-12-24T10:00:00Z");
  assert.equal(testoScadenza(a("2026-12-24T10:01:00Z"), adesso), "Scade tra 1 minuto");
  assert.equal(testoScadenza(a("2026-12-24T15:00:00Z"), adesso), "Scade tra 5 ore");
  assert.equal(testoScadenza(a("2026-12-27T10:00:00Z"), adesso), "Scade tra 3 giorni");
  assert.equal(testoScadenza(a("2026-12-24T09:00:00Z"), adesso), "Scaduto");
});
