import { test } from "node:test";
import assert from "node:assert/strict";
import { haPonte, motivoChiamata, orologio, pulisciSdp } from "./testi.ts";

test("il tempo della chiamata", () => {
  assert.equal(orologio(0), "0:00");
  assert.equal(orologio(7.9), "0:07");
  assert.equal(orologio(765), "12:45");
  assert.equal(orologio(3723), "1:02:03");
  assert.equal(orologio(-3), "0:00");
});

const SDP = [
  "v=0",
  "c=IN IP4 0.0.0.0",
  "a=candidate:1 1 udp 2113937151 192.168.1.23 54321 typ host generation 0",
  "a=candidate:2 1 udp 1677729535 151.38.10.20 54321 typ srflx raddr 192.168.1.23 rport 54321",
  "a=candidate:3 1 udp 33562367 104.30.1.2 61000 typ relay raddr 151.38.10.20 rport 54321 generation 0",
  "a=mid:0",
  "",
].join("\r\n");

test("l'indirizzo di rete di chi parla non esce dal telefono", () => {
  const pulito = pulisciSdp(SDP);
  assert.ok(!pulito.includes("192.168.1.23"), "indirizzo di casa");
  assert.ok(!pulito.includes("151.38.10.20"), "indirizzo pubblico");
  assert.ok(pulito.includes("104.30.1.2 61000 typ relay raddr 0.0.0.0 rport 0 generation 0"));
  assert.ok(pulito.includes("a=mid:0") && pulito.endsWith("\r\n"));
});

test("senza ponte non ci si collega", () => {
  assert.equal(haPonte(pulisciSdp(SDP)), true);
  assert.equal(haPonte("a=candidate:1 1 udp 1 10.0.0.1 1 typ host"), false);
});

test("i motivi, in parole", () => {
  assert.equal(motivoChiamata("occupato", "Marco"), "Marco è in un'altra chiamata");
  assert.equal(motivoChiamata("chiamate_spente", "Marco"), "Marco non riceve chiamate");
  assert.match(motivoChiamata("non_ancora", "Anna"), /quando Anna ti avrà risposto/);
  assert.match(motivoChiamata("boh", "Anna"), /Riprova/);
});
