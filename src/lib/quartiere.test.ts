import { test } from "node:test";
import assert from "node:assert/strict";
import { quartiereVicino } from "./quartiere.ts";
import { CENTRO_QUARTIERE } from "../constants/quartieri.ts";
import { GENOA_NEIGHBORHOODS } from "../constants/geofencing.ts";

test("ogni quartiere della lista ha il suo centro", () => {
  for (const q of GENOA_NEIGHBORHOODS) assert.ok(CENTRO_QUARTIERE[q], q);
  assert.equal(Object.keys(CENTRO_QUARTIERE).length, GENOA_NEIGHBORHOODS.length);
});

test("il centro di un quartiere è in quel quartiere", () => {
  for (const [nome, c] of Object.entries(CENTRO_QUARTIERE)) assert.equal(quartiereVicino(c.lat, c.lng), nome);
});

test("il caso dello screenshot: un pin ad Albaro non è Oregina", () => {
  // Corso Italia, davanti a Boccadasse: Albaro.
  assert.equal(quartiereVicino(44.3935, 8.9705), "Albaro");
  // Due passi dal centro di Oregina.
  assert.equal(quartiereVicino(44.4238, 8.9262), "Oregina");
  assert.notEqual(quartiereVicino(44.3972, 8.9600), "Oregina");
});
