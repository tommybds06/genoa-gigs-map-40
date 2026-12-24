import { useSyncExternalStore } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { SQUILLA_SECONDI, haPonte, motivoChiamata, pulisciSdp, type RigaChiamata } from "./testi";
import { sblocca, suonaFine, suonaLibero, suonaSquillo, zitto } from "./suoni";

/**
 * UNA CHIAMATA VOCALE (24 dicembre) — il motore, fuori da React: una sola
 * chiamata alla volta per tutta l'app, che continua cambiando pagina.
 *
 * COME SI TROVANO I DUE TELEFONI. Nessun servizio in più: la riga di
 * `chiamate` (migration 20261224130000) fa da lavagna. Chi chiama ci scrive
 * l'offerta, chi risponde la risposta; il tempo reale avvisa l'altro, e ogni
 * due secondi l'app rilegge comunque (`batti_chiamata`), perché un telefono
 * appena svegliato può perdersi un avviso.
 *
 * LA VOCE passa SOLO dal ponte (`iceTransportPolicy: "relay"`): nessuno dei
 * due vede l'indirizzo di rete dell'altro. È cifrata da telefono a telefono.
 *
 * SE CADE LA RETE (dal Wi-Fi ai dati): chi ha chiamato rifà l'offerta, l'altro
 * risponde, e si riparte. Dopo 20 secondi senza riuscirci si chiude.
 */

export type Fase = "libera" | "chiamo" | "arriva" | "collego" | "parlo" | "ricollego" | "finita";

export interface Altro {
  id: string;
  nome: string;
  avatar: string | null;
}

export interface StatoChiamata {
  fase: Fase;
  /** Ho chiamato io? */
  mia: boolean;
  id: string | null;
  chatId: string | null;
  altro: Altro | null;
  /** Di che lavoro si parla in quella chat, se si sa. */
  lavoro: string | null;
  /** Da quando si parla (ms). */
  inizio: number | null;
  muto: boolean;
  /** Ridotta a una pillola in alto: si continua a usare l'app. */
  ridotta: boolean;
  /** Perché è finita, da leggere un attimo prima che sparisca. */
  esito: string | null;
}

const LIBERA: StatoChiamata = {
  fase: "libera", mia: false, id: null, chatId: null, altro: null, lavoro: null, inizio: null, muto: false, ridotta: false, esito: null,
};

let stato = LIBERA;
const ascoltatori = new Set<() => void>();
const cambia = (pezzo: Partial<StatoChiamata>) => {
  stato = { ...stato, ...pezzo };
  ascoltatori.forEach((f) => f());
};
export const statoChiamata = () => stato;
export const useChiamata = () =>
  useSyncExternalStore(
    (f) => (ascoltatori.add(f), () => ascoltatori.delete(f)),
    () => stato
  );

/** «Guarda se sta squillando per me»: lo ascolta `GestoreChiamate`. */
export const EVENTO_IN_ARRIVO = "politask:chiamata-in-arrivo";

export const chiamatePossibili = () =>
  typeof window !== "undefined" && typeof RTCPeerConnection !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

/* ---- Il database ------------------------------------------------- */

// Le funzioni nuove non stanno nei tipi generati finché Lovable non applica la
// migration. ⚠️ Sempre SUL client (`this`), mai staccate (§2, lezione 13).
const db = supabase as unknown as SupabaseClient;
async function rpc<T>(nome: string, dati?: Record<string, unknown>): Promise<T> {
  const { data, error } = await db.rpc(nome, dati);
  if (error) throw new Error(error.message);
  return data as T;
}

/* ---- Le cose vive della chiamata in corso ------------------------- */

interface Viva {
  pc: RTCPeerConnection | null;
  voce: MediaStream | null;
  /** Il giro dell'offerta mia (chi chiama) o l'ultimo a cui ho risposto. */
  giro: number;
  timer: number[];
  battito?: number;
  /** Il tempo massimo per ricollegarsi. */
  limite?: number;
  schermo?: { release: () => Promise<void> } | null;
  occupato: boolean;
}
const nuova = (): Viva => ({ pc: null, voce: null, giro: 0, timer: [], occupato: false });
let viva = nuova();
/** Cambia a ogni chiamata: ciò che arriva da una precedente si butta. */
let sessione = 0;
let altoparlante: HTMLAudioElement | null = null;

const uscita = () => {
  if (!altoparlante) {
    altoparlante = new Audio();
    altoparlante.autoplay = true;
    altoparlante.setAttribute("playsinline", "");
  }
  return altoparlante;
};

class Superata extends Error {}
/** Dopo ogni attesa: la chiamata è ancora questa? */
const ancora = (s: number) => {
  if (s !== sessione) throw new Superata();
};

async function microfono(s: number) {
  let voce: MediaStream;
  try {
    voce = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
  } catch {
    throw new Error("microfono");
  }
  if (s !== sessione) {
    voce.getTracks().forEach((t) => t.stop());
    throw new Superata();
  }
  viva.voce = voce;
  return voce;
}

async function collegamento(s: number, id: string, voce: MediaStream) {
  const { data, error } = await supabase.functions.invoke("chiavi-chiamata", { body: { chiamata: id } });
  ancora(s);
  if (error || !data?.iceServers) throw new Error("ponte");
  const pc = new RTCPeerConnection({ iceServers: data.iceServers, iceTransportPolicy: "relay", bundlePolicy: "max-bundle" });
  viva.pc = pc;
  voce.getTracks().forEach((t) => pc.addTrack(t, voce));
  pc.ontrack = (e) => {
    const a = uscita();
    a.srcObject = e.streams[0] ?? new MediaStream([e.track]);
    void a.play().catch(() => {});
  };
  pc.onconnectionstatechange = () => s === sessione && suCollegamento(pc.connectionState);
  return pc;
}

/** Il testo da mandare, coi percorsi del ponte dentro: si aspetta il primo e
 *  un attimo per gli altri, invece di spedirli uno per volta. */
async function pronto(s: number, pc: RTCPeerConnection): Promise<string> {
  await new Promise<void>((ok, no) => {
    let primo: number | undefined;
    const limite = window.setTimeout(() => (haPonte(pc.localDescription?.sdp ?? "") ? ok() : no(new Error("ponte"))), 9000);
    const fine = () => {
      window.clearTimeout(limite);
      window.clearTimeout(primo);
      ok();
    };
    const guarda = () => {
      if (pc.iceGatheringState === "complete") return fine();
      if (!primo && haPonte(pc.localDescription?.sdp ?? "")) primo = window.setTimeout(fine, 500);
    };
    pc.addEventListener("icegatheringstatechange", guarda);
    pc.addEventListener("icecandidate", guarda);
    guarda();
  });
  ancora(s);
  const testo = pulisciSdp(pc.localDescription?.sdp ?? "");
  if (!haPonte(testo)) throw new Error("ponte");
  return testo;
}

/* ---- Il giro ------------------------------------------------------ */

async function offri(s: number, daCapo = false) {
  const pc = viva.pc!;
  await pc.setLocalDescription(await pc.createOffer({ iceRestart: daCapo }));
  const testo = await pronto(s, pc);
  viva.giro = await rpc<number>("offri_chiamata", { p_id: stato.id, p_offerta: testo });
  ancora(s);
}

async function rispondiA(s: number, riga: RigaChiamata) {
  const pc = viva.pc!;
  const giro = riga.giro;
  viva.giro = giro;
  await pc.setRemoteDescription({ type: "offer", sdp: riga.offerta! });
  await pc.setLocalDescription(await pc.createAnswer());
  const testo = await pronto(s, pc);
  await rpc("rispondi_chiamata", { p_id: riga.id, p_risposta: testo, p_giro: giro });
  ancora(s);
}

function suCollegamento(come: RTCPeerConnectionState) {
  const s = sessione;
  if (come === "connected") {
    zitto();
    window.clearTimeout(viva.limite);
    cambia({ fase: "parlo", inizio: stato.inizio ?? Date.now() });
    void tieniAcceso(s);
    return;
  }
  if (come !== "disconnected" && come !== "failed") return;
  if (stato.fase !== "parlo" && stato.fase !== "ricollego") {
    // Non ci si è mai collegati: inutile insistere.
    if (come === "failed") void chiudiChiamata("Non riesco a collegare la chiamata");
    return;
  }
  if (stato.fase === "ricollego") return;
  // Un attimo di pazienza: un «disconnected» spesso torna da solo.
  viva.timer.push(
    window.setTimeout(() => {
      if (s !== sessione || stato.fase !== "parlo" || viva.pc?.connectionState === "connected") return;
      cambia({ fase: "ricollego" });
      if (stato.mia) void riprova(s);
      viva.limite = window.setTimeout(() => {
        if (s === sessione && stato.fase === "ricollego") void chiudiChiamata("Collegamento perso");
      }, 20_000);
    }, come === "failed" ? 0 : 3000)
  );
}

async function riprova(s: number) {
  while (s === sessione && stato.fase === "ricollego") {
    try {
      await offri(s, true);
      // Offerta mandata: si aspetta la risposta prima di farne un'altra.
      await new Promise((ok) => window.setTimeout(ok, 8000));
    } catch (e) {
      if (e instanceof Superata) return;
      // La rete non c'è ancora.
      await new Promise((ok) => window.setTimeout(ok, 2000));
    }
  }
}

/** La riga com'è adesso: dal tempo reale o dal battito, in qualunque ordine. */
export async function suRiga(riga: RigaChiamata) {
  if (riga.id !== stato.id || stato.fase === "libera" || stato.fase === "finita") return;
  const s = sessione;
  if (riga.stato !== "squilla" && riga.stato !== "in_corso") {
    if (stato.fase === "arriva") return termina(null);
    return termina(riga.stato === "finita" || !stato.mia ? "Chiamata finita" : "Nessuna risposta");
  }
  // Ho risposto da un altro telefono, o da un'altra scheda.
  if (stato.fase === "arriva" && riga.stato === "in_corso") return termina(null);
  if (viva.occupato || !viva.pc) return;
  viva.occupato = true;
  try {
    if (stato.mia) {
      if (riga.risposta && riga.giro === viva.giro && viva.pc.signalingState === "have-local-offer") {
        zitto();
        if (stato.fase === "chiamo") cambia({ fase: "collego" });
        await viva.pc.setRemoteDescription({ type: "answer", sdp: riga.risposta });
      }
    } else if (riga.offerta && riga.giro > viva.giro) {
      await rispondiA(s, riga);
    }
  } catch (e) {
    if (!(e instanceof Superata)) console.warn("[Politask] chiamata: giro non riuscito", e);
  } finally {
    if (s === sessione) viva.occupato = false;
  }
}

/** Rilegge la riga e dice «ci sono»: spesso finché non si parla, poi piano. */
function battito(s: number) {
  const giro = async () => {
    if (s !== sessione) return;
    try {
      const righe = await rpc<RigaChiamata[]>("batti_chiamata", { p_id: stato.id });
      if (s === sessione && righe?.[0]) await suRiga(righe[0]);
    } catch {
      /* rete assente: al giro dopo */
    }
    if (s === sessione) viva.battito = window.setTimeout(giro, stato.fase === "parlo" ? 15_000 : 2000);
  };
  viva.battito = window.setTimeout(giro, 2000);
}

async function tieniAcceso(s: number) {
  try {
    const blocco = (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock;
    if (viva.schermo || !blocco) return;
    const preso = await blocco.request("screen");
    if (s === sessione) viva.schermo = preso;
    else void preso.release();
  } catch {
    /* lo schermo si spegnerà da solo */
  }
}

/* ---- Quello che fa chi usa l'app ---------------------------------- */

/** Va chiamata DENTRO il tocco (il suono e il microfono lo chiedono). */
export async function avviaChiamata(d: { chatId: string; altro: Altro; lavoro: string | null }) {
  if (stato.fase !== "libera") return;
  const s = ++sessione;
  viva = nuova();
  sblocca();
  cambia({ ...LIBERA, fase: "chiamo", mia: true, chatId: d.chatId, altro: d.altro, lavoro: d.lavoro });
  try {
    const voce = await microfono(s);
    const id = await rpc<string>("chiama", { p_chat: d.chatId });
    if (s !== sessione) {
      // Ci ha ripensato mentre partiva: non deve squillare a nessuno.
      void rpc("chiudi_chiamata", { p_id: id }).catch(() => {});
      return;
    }
    cambia({ id });
    suonaLibero();
    viva.timer.push(
      window.setTimeout(() => {
        if (s === sessione && stato.fase === "chiamo") void chiudiChiamata("Nessuna risposta", true);
      }, SQUILLA_SECONDI * 1000)
    );
    await collegamento(s, id, voce);
    await offri(s);
    battito(s);
  } catch (e) {
    if (e instanceof Superata || s !== sessione) return;
    const errore = (e as Error).message;
    // Ci siamo chiamati nello stesso momento: arriva la sua, si risponde a quella.
    if (/ti_sta_chiamando/.test(errore)) {
      termina(null);
      window.dispatchEvent(new Event(EVENTO_IN_ARRIVO));
      return;
    }
    console.warn("[Politask] chiamata non partita", errore);
    void chiudiChiamata(/ponte/.test(errore) ? "Non riesco a collegare la chiamata" : motivoChiamata(errore, d.altro.nome));
  }
}

/** Sta squillando per me. */
export function arriva(riga: RigaChiamata, altro: Altro, lavoro: string | null) {
  if (stato.fase !== "libera" && stato.fase !== "finita") return;
  if (riga.stato !== "squilla") return;
  const s = ++sessione;
  viva = nuova();
  cambia({ ...LIBERA, fase: "arriva", id: riga.id, chatId: riga.chat_id, altro, lavoro });
  suonaSquillo();
  battito(s);
  // Se il telefono di chi chiama si è spento, la riga resta: qui si smette.
  viva.timer.push(window.setTimeout(() => s === sessione && stato.fase === "arriva" && termina(null), 60_000));
}

export async function rispondi() {
  if (stato.fase !== "arriva" || !stato.id) return;
  const s = sessione;
  const id = stato.id;
  sblocca();
  zitto();
  cambia({ fase: "collego" });
  // Fino in fondo qui dentro: il battito non deve rispondere anche lui.
  viva.occupato = true;
  try {
    const voce = await microfono(s);
    await collegamento(s, id, voce);
    // L'offerta di solito c'è già; se no arriva fra un attimo.
    for (let giri = 0; giri < 12; giri++) {
      const riga = (await rpc<RigaChiamata[]>("batti_chiamata", { p_id: id }))?.[0];
      ancora(s);
      if (!riga || riga.stato !== "squilla") throw new Error("chiamata_finita");
      if (riga.offerta) {
        await rispondiA(s, riga);
        viva.occupato = false;
        return;
      }
      await new Promise((ok) => window.setTimeout(ok, 700));
      ancora(s);
    }
    throw new Error("ponte");
  } catch (e) {
    if (e instanceof Superata || s !== sessione) return;
    const errore = (e as Error).message;
    console.warn("[Politask] non riesco a rispondere", errore);
    void chiudiChiamata(/ponte/.test(errore) ? "Non riesco a collegare la chiamata" : motivoChiamata(errore, stato.altro?.nome ?? ""));
  }
}

/** Chiude, da qualunque punto. `nessuno`: ha squillato a vuoto. */
export async function chiudiChiamata(esito?: string, nessuno = false) {
  const { id, fase } = stato;
  if (fase === "libera" || fase === "finita") return;
  termina(fase === "arriva" ? null : esito ?? "Chiamata finita");
  if (!id) return;
  for (let giri = 0; giri < 3; giri++) {
    try {
      await rpc("chiudi_chiamata", { p_id: id, p_nessuno: nessuno });
      return;
    } catch {
      // Senza rete: si riprova. Al peggio la chiude il database fra un minuto.
      await new Promise((ok) => window.setTimeout(ok, 1500));
    }
  }
}

function termina(esito: string | null) {
  const s = ++sessione;
  const v = viva;
  viva = nuova();
  zitto();
  v.timer.forEach((t) => window.clearTimeout(t));
  window.clearTimeout(v.battito);
  window.clearTimeout(v.limite);
  v.voce?.getTracks().forEach((t) => t.stop());
  if (v.pc) {
    v.pc.onconnectionstatechange = null;
    v.pc.ontrack = null;
    v.pc.close();
  }
  void v.schermo?.release().catch(() => {});
  if (altoparlante) altoparlante.srcObject = null;
  if (!esito) return cambia(LIBERA);
  suonaFine();
  cambia({ fase: "finita", esito, ridotta: false });
  window.setTimeout(() => s === sessione && cambia(LIBERA), 1900);
}

export function muta() {
  const muto = !stato.muto;
  viva.voce?.getAudioTracks().forEach((t) => (t.enabled = !muto));
  cambia({ muto });
}
export const riduci = (ridotta: boolean) => cambia({ ridotta });

/** Tornando in primo piano: il telefono può aver spento il blocco schermo. */
export function tornaInVista() {
  if (stato.fase === "parlo") {
    viva.schermo = null;
    void tieniAcceso(sessione);
  }
}
