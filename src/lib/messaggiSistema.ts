/**
 * I MESSAGGI AUTOMATICI IN CHAT — scritti dall'app, non da una persona.
 *
 * ⚠️ Un messaggio salvato UNA volta lo leggono DUE persone. Il messaggio
 * d'assunzione era salvato con la voce del worker («🎉 Complimenti! Sei stato
 * assunto…») e la chat lo stampava così com'era: l'employer leggeva i
 * complimenti per un'assunzione che aveva fatto lui (Tommaso, 22 ottobre).
 *
 * Quindi:
 * - nel database si salva un testo NEUTRO (`MESSAGGIO_ASSUNZIONE`), che regge
 *   anche dove viene mostrato così com'è (una versione vecchia dell'app);
 * - in chat e in anteprima il testo si scrive SECONDO CHI LEGGE
 *   (`testoDiSistema`): il worker vede i complimenti, l'employer chi ha
 *   assunto;
 * - niente emoji (Tommaso: via i coriandoli), e niente «assunto» al
 *   maschile per il worker, come nel resto dell'app.
 *
 * I messaggi vecchi, già nel database con l'emoji, si riconoscono e si
 * mostrano allo stesso modo.
 */

export const MESSAGGIO_ASSUNZIONE = "Assunzione confermata per questo incarico.";

/** Tutti i testi con cui un'assunzione è stata salvata, vecchi compresi. */
const TESTI_ASSUNZIONE = [MESSAGGIO_ASSUNZIONE, "🎉 Complimenti! Sei stato assunto per questo incarico."];

/**
 * La chiusura automatica (pg_cron, `chiudi_lavori_scaduti`) scrive «Il lavoro
 * si è chiuso automaticamente: era previsto fino al GG/MM.» col mittente
 * employer, perché `sender_id` non può essere vuoto.
 */
const INIZIO_CHIUSURA_AUTOMATICA = "Il lavoro si è chiuso automaticamente";

/**
 * Una chat per coppia (15 novembre): quando la stessa attività riprende lo
 * stesso studente per un altro annuncio la chat è quella di prima, e il
 * database ci scrive «Nuovo lavoro: <titolo>» (`cambia_lavoro_chat`). È il
 * timbro che divide la conversazione per lavoro, come i giorni.
 */
const INIZIO_NUOVO_LAVORO = "Nuovo lavoro:";

/**
 * Le PROPOSTE di «Richiama» (24 dicembre): la proposta la manda l'attività, la
 * risposta la firma chi risponde. In chat la prima è una card
 * (`richiama/CartaProposta`); in lista e nei timbri il testo si scrive per
 * chi legge, come l'assunzione.
 */
const INIZIO_PROPOSTA = "Proposta di lavoro:";
const INIZIO_PROPOSTA_SI = "Proposta accettata:";
const INIZIO_PROPOSTA_NO = "Proposta rifiutata:";

/**
 * Le CHIAMATE (24 dicembre): firmate da chi ha chiamato, quindi il testo
 * cambia per chi legge: la stessa riga è «Nessuna risposta» per chi ha
 * chiamato e «Chiamata persa» per l'altro. ⚠️ Non stanno in `INIZI`: sono
 * parole che una persona può scrivere, e per riconoscerle c'è `is_system`.
 */
const CHIAMATA_FATTA = /^Chiamata di \d+ (second|minut)[oi]\.$/;
const CHIAMATA_SENZA_RISPOSTA = "Chiamata senza risposta.";
const CHIAMATA_RIFIUTATA = "Chiamata non accettata.";

const INIZI = [INIZIO_CHIUSURA_AUTOMATICA, INIZIO_NUOVO_LAVORO, INIZIO_PROPOSTA, INIZIO_PROPOSTA_SI, INIZIO_PROPOSTA_NO];

/** È un messaggio scritto dall'app? Dal testo: solo il RIPIEGO dell'anteprima quando la
 *  vista non porta ancora `is_system` (vedi `anteprimaMessaggio`). */
export function eMessaggioDiSistema(contenuto: string | null | undefined): boolean {
  const t = (contenuto || "").trim();
  return TESTI_ASSUNZIONE.includes(t) || INIZI.some((i) => t.startsWith(i));
}

export interface Lettore {
  isEmployer: boolean;
  /** Il nome dell'altra persona della chat (per l'employer: chi ha assunto). */
  nomeAltro?: string | null;
  /** L'ha firmato chi legge? (Conta per le chiamate.) */
  mio?: boolean;
}

/** Il testo di un messaggio automatico, scritto per chi lo sta leggendo. */
export function testoDiSistema(contenuto: string | null | undefined, lettore: Lettore): string {
  const t = (contenuto || "").trim();
  if (TESTI_ASSUNZIONE.includes(t)) {
    return lettore.isEmployer
      ? `Hai assunto ${lettore.nomeAltro || "questa persona"} per questo lavoro.`
      : "Complimenti! Hai ottenuto questo lavoro.";
  }
  const altro = lettore.nomeAltro || (lettore.isEmployer ? "Questa persona" : "L'attività");
  const dopo = (inizio: string) => t.slice(inizio.length).trim();
  if (t.startsWith(INIZIO_PROPOSTA)) return `${lettore.isEmployer ? "Hai proposto" : "Ti propone"}: ${dopo(INIZIO_PROPOSTA)}`;
  if (t.startsWith(INIZIO_PROPOSTA_SI)) return `${lettore.isEmployer ? `${altro} ci sarà` : "Hai detto di sì"}: ${dopo(INIZIO_PROPOSTA_SI)}`;
  if (t.startsWith(INIZIO_PROPOSTA_NO)) return `${lettore.isEmployer ? `${altro} non può` : "Hai detto che non puoi"}: ${dopo(INIZIO_PROPOSTA_NO)}`;
  if (t === CHIAMATA_SENZA_RISPOSTA) return lettore.mio ? "Nessuna risposta" : "Chiamata persa";
  if (t === CHIAMATA_RIFIUTATA) return lettore.mio ? "Nessuna risposta" : "Hai rifiutato la chiamata";
  if (CHIAMATA_FATTA.test(t)) return t.slice(0, -1);
  // Per sicurezza, un'eventuale emoji iniziale su altri testi automatici.
  return t.replace(/^\p{Extended_Pictographic}️?\s*/u, "");
}

/** Che messaggio automatico è: decide l'icona e il colore del «timbro» in chat. */
export function tipoDiSistema(contenuto: string | null | undefined): "assunzione" | "chiusura" | "lavoro" | "proposta" | "chiamata" | "altro" {
  const t = (contenuto || "").trim();
  // «Ci sarà» è un'assunzione a tutti gli effetti: stesso verde.
  if (TESTI_ASSUNZIONE.includes(t) || t.startsWith(INIZIO_PROPOSTA_SI)) return "assunzione";
  if (t.startsWith(INIZIO_PROPOSTA) || t.startsWith(INIZIO_PROPOSTA_NO)) return "proposta";
  if (t.startsWith(INIZIO_CHIUSURA_AUTOMATICA)) return "chiusura";
  if (t.startsWith(INIZIO_NUOVO_LAVORO)) return "lavoro";
  if (t === CHIAMATA_SENZA_RISPOSTA || t === CHIAMATA_RIFIUTATA || CHIAMATA_FATTA.test(t)) return "chiamata";
  return "altro";
}
