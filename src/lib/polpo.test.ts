import { test } from "node:test";
import assert from "node:assert/strict";
import { altezzaPolpo, polpoInVista, polpoVicino } from "./polpo.ts";
import { CENTRO, ENTRATA, USCITA } from "../components/icons/polpo.ts";
import { PELO, acquaPolpo, GIRO_RIPOSO } from "./acquaPolpo.ts";

const vista = (x: Partial<Parameters<typeof polpoInVista>[0]> = {}) => ({ zoom: 12, x: 195, y: 400, larga: 390, alta: 600, ...x });

test("50 px allo zoom 12, il doppio a ogni livello, la metà tornando indietro", () => {
  assert.equal(altezzaPolpo(12), 50);
  assert.equal(altezzaPolpo(13), 100);
  assert.equal(altezzaPolpo(11), 25);
  assert.equal(altezzaPolpo(22), altezzaPolpo(17));
});

test("esce solo quando si vede tutto, e non a mappa troppo lontana", () => {
  assert.equal(polpoInVista(vista()), true);
  assert.equal(polpoInVista(vista({ y: 590 })), false); // l'acqua è sul bordo
  assert.equal(polpoInVista(vista({ y: 40 })), false); // la testa è tagliata
  assert.equal(polpoInVista(vista({ x: 10 })), false);
  assert.equal(polpoInVista(vista({ x: -200 })), false);
  assert.equal(polpoInVista(vista({ zoom: 10 })), false);
  assert.equal(polpoInVista(vista({ zoom: 16, y: 400 })), true); // enorme: basta metà mappa
});

test("i disegni si scaricano quando manca poco, non all'apertura della mappa", () => {
  // la mappa di partenza (Genova, zoom 13): il punto è circa 410 px sotto il bordo
  assert.equal(polpoVicino(vista({ zoom: 13, x: 104, y: 1010 })), false);
  assert.equal(polpoVicino(vista({ zoom: 13, x: 104, y: 800 })), true);
});

const alto = (p: { corpo: string } | null) => (p ? PELO - Math.min(...[...p.corpo.matchAll(/-?[\d.]+ (-?[\d.]+)/g)].map((m) => Number(m[1]))) : 0);

test("esce crescendo e se ne va calando: non si allunga mai oltre il logo", () => {
  const logo = alto(ENTRATA[ENTRATA.length - 1]);
  for (const p of [...ENTRATA, ...USCITA]) assert.ok(alto(p) <= logo + 1);
  for (let i = 1; i < ENTRATA.length; i++) assert.ok(alto(ENTRATA[i]) >= alto(ENTRATA[i - 1]) - 1, `entrata ${i}`);
  for (let i = 1; i < USCITA.length; i++) assert.ok(alto(USCITA[i]) <= alto(USCITA[i - 1]) + 1, `uscita ${i}`);
});

test("l'uscita parte dal logo e finisce sott'acqua", () => {
  assert.deepEqual(USCITA[0], ENTRATA[ENTRATA.length - 1]);
  assert.equal(ENTRATA[0], null);
  assert.equal(USCITA[USCITA.length - 1], null);
});

test("l'acqua: fra un giro e l'altro c'è un momento fermo, alla fine non resta niente", () => {
  assert.deepEqual(acquaPolpo("riposo", 0, CENTRO), acquaPolpo("riposo", GIRO_RIPOSO, CENTRO));
  const fine = acquaPolpo("uscita", (USCITA.length - 1) * 0.75, CENTRO);
  assert.equal(fine.sotto.length + fine.sopra.length, 0);
});
