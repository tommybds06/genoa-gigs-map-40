import { test } from "node:test";
import assert from "node:assert/strict";
import { SEZIONE, chiaveLettera, letteraChiusa, statoBusta } from "./statoCandidatura.ts";

const adesso = new Date("2026-11-29T12:00:00Z");
const aperto = { status: "open", scade_il: "2026-11-30T12:00:00Z" };

test("le risposte dell'attività vincono sull'annuncio", () => {
  assert.equal(statoBusta({ status: "accepted", job: null }, adesso), "scelto");
  assert.equal(statoBusta({ status: "hired", job: aperto }, adesso), "assunto");
  assert.equal(statoBusta({ status: "rejected", job: aperto }, adesso), "non_scelto");
  assert.equal(statoBusta({ status: "completed", job: null }, adesso), "concluso");
});

test("in attesa solo se l'annuncio è ancora sulla mappa", () => {
  assert.equal(statoBusta({ status: "pending", job: aperto }, adesso), "in_attesa");
  assert.equal(statoBusta({ status: "pending", job: { status: "open", scade_il: "2026-11-29T11:59:00Z" } }, adesso), "scaduto");
  assert.equal(statoBusta({ status: "pending", job: { status: "closed", scade_il: "2026-12-30T00:00:00Z" } }, adesso), "chiuso");
  // Un annuncio chiuso il worker non lo legge più: arriva null.
  assert.equal(statoBusta({ status: "pending", job: null }, adesso), "chiuso");
});

test("nessuno ha risposto: chiusa dall'app, senza lettera", () => {
  const c = { status: "rejected", job: null };
  assert.equal(statoBusta({ ...c, esito_motivo: "scaduto" }, adesso), "senza_risposta");
  assert.equal(SEZIONE.senza_risposta, "chiuse");
  // Gli altri motivi sono risposte dell'attività: la lettera arriva.
  assert.equal(statoBusta({ ...c, esito_motivo: "altra_persona" }, adesso), "non_scelto");
  assert.equal(statoBusta({ ...c, esito_motivo: "chiuso" }, adesso), "non_scelto");
  assert.equal(statoBusta({ ...c, esito_motivo: null }, adesso), "non_scelto");
  const recente = { id: "e", updated_at: "2026-11-28T12:00:00Z", status: "rejected" };
  assert.equal(letteraChiusa(recente, "senza_risposta", new Set(), adesso), false);
});

test("le sezioni: scelte in cima, le finite in fondo", () => {
  assert.equal(SEZIONE.scelto, "scelte");
  assert.equal(SEZIONE.in_attesa, "attesa");
  assert.equal(SEZIONE.scaduto, "chiuse");
  assert.equal(SEZIONE.non_scelto, "chiuse");
});

test("le lettere: solo le risposte, recenti, non ancora aperte", () => {
  const recente = { id: "a", updated_at: "2026-11-28T12:00:00Z", status: "accepted" };
  const vecchia = { id: "b", updated_at: "2026-11-01T12:00:00Z", status: "accepted" };
  const nessuna = new Set<string>();
  assert.equal(letteraChiusa(recente, "scelto", nessuna, adesso), true);
  assert.equal(letteraChiusa(recente, "non_scelto", nessuna, adesso), true);
  // Non sono risposte: niente lettera.
  assert.equal(letteraChiusa(recente, "in_attesa", nessuna, adesso), false);
  assert.equal(letteraChiusa(recente, "assunto", nessuna, adesso), false);
  assert.equal(letteraChiusa(recente, "scaduto", nessuna, adesso), false);
  // Più vecchia di due settimane: niente pila di lettere al primo avvio.
  assert.equal(letteraChiusa(vecchia, "scelto", nessuna, adesso), false);
  // Aperta: resta aperta. Ma se l'esito cambia, è una lettera nuova.
  const aperte = new Set([chiaveLettera("a", "scelto")]);
  assert.equal(letteraChiusa(recente, "scelto", aperte, adesso), false);
  assert.equal(letteraChiusa(recente, "non_scelto", aperte, adesso), true);
});

test("le lettere viste nel database: esito_visto = lo stato di adesso", () => {
  const nessuna = new Set<string>();
  const vista = { id: "c", updated_at: "2026-11-28T12:00:00Z", status: "accepted", esito_visto: "accepted" };
  assert.equal(letteraChiusa(vista, "scelto", nessuna, adesso), false);
  // L'attività cambia idea dopo: la risposta nuova è una lettera da aprire.
  const cambiata = { ...vista, status: "rejected" };
  assert.equal(letteraChiusa(cambiata, "non_scelto", nessuna, adesso), true);
  // Prima della migration la colonna non c'è (undefined): conta il telefono.
  const senza = { id: "d", updated_at: "2026-11-28T12:00:00Z", status: "rejected" };
  assert.equal(letteraChiusa(senza, "non_scelto", nessuna, adesso), true);
  assert.equal(letteraChiusa(senza, "non_scelto", new Set([chiaveLettera("d", "non_scelto")]), adesso), false);
});
