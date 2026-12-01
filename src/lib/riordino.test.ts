import { test } from "node:test";
import assert from "node:assert/strict";
import { postiDopo, postoPiuVicino, sposta } from "./riordino.ts";

test("sposta in avanti e indietro", () => {
  assert.deepEqual(sposta(["a", "b", "c", "d"], 0, 2), ["b", "c", "a", "d"]);
  assert.deepEqual(sposta(["a", "b", "c", "d"], 3, 0), ["d", "a", "b", "c"]);
  assert.deepEqual(sposta(["a", "b", "c"], 1, 1), ["a", "b", "c"]);
});

test("postiDopo dice dove finisce ogni elemento, coerente con sposta", () => {
  const lista = ["a", "b", "c", "d", "e"];
  for (let da = 0; da < lista.length; da++) {
    for (let a = 0; a < lista.length; a++) {
      const dopo = sposta(lista, da, a);
      postiDopo(lista.length, da, a).forEach((nuovo, vecchio) => assert.equal(dopo[nuovo], lista[vecchio], `${da}→${a}`));
    }
  }
});

test("postoPiuVicino sceglie il centro più vicino", () => {
  const centri = [
    { x: 60, y: 70 },
    { x: 190, y: 70 },
    { x: 320, y: 70 },
    { x: 60, y: 220 },
  ];
  assert.equal(postoPiuVicino(centri, { x: 70, y: 80 }), 0);
  assert.equal(postoPiuVicino(centri, { x: 300, y: 40 }), 2);
  assert.equal(postoPiuVicino(centri, { x: 40, y: 400 }), 3);
});
