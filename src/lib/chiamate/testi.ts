/**
 * LE CHIAMATE — i pezzi senza rete e senza schermo (24 dicembre): li provano i
 * test (`npm test`). Senza import, per questo.
 */

/** Lo stato di una riga di `chiamate` (migration 20261224130000). */
export type StatoRiga = "squilla" | "in_corso" | "finita" | "persa" | "annullata" | "rifiutata";

export interface RigaChiamata {
  id: string;
  chat_id: string;
  chiamante: string;
  chiamato: string;
  stato: StatoRiga;
  creata_il: string;
  risposta_il: string | null;
  giro: number;
  offerta: string | null;
  risposta: string | null;
}

/** Dopo quanto chi chiama smette da solo. ⚠️ Il database dà per morta una
 *  chiamata che squilla da 60 s (`chiamata_aperta`): qui deve essere meno. */
export const SQUILLA_SECONDI = 45;

/** «0:07», «12:45», «1:02:03». */
export function orologio(secondi: number): string {
  const s = Math.max(0, Math.floor(secondi));
  const due = (n: number) => String(n).padStart(2, "0");
  const ore = Math.floor(s / 3600);
  const minuti = Math.floor((s % 3600) / 60);
  return ore ? `${ore}:${due(minuti)}:${due(s % 60)}` : `${minuti}:${due(s % 60)}`;
}

/**
 * IL TESTO TECNICO CHE SI SCAMBIANO I DUE TELEFONI (SDP). Con il ponte il
 * browser ci mette solo l'indirizzo del ponte, ma il protocollo prevede anche
 * di citare quello vero di chi parla (`raddr`). Chrome lo azzera da sé; qui
 * si azzera comunque, e i percorsi che non passano dal ponte si tolgono:
 * l'indirizzo di rete di una persona non deve arrivare all'altra.
 */
export function pulisciSdp(sdp: string): string {
  return sdp
    .split(/\r?\n/)
    .filter((r) => !r.startsWith("a=candidate:") || / typ relay\b/.test(r))
    .map((r) =>
      r.startsWith("a=candidate:") ? r.replace(/ raddr \S+/, " raddr 0.0.0.0").replace(/ rport \d+/, " rport 0") : r
    )
    .join("\r\n");
}

/** C'è almeno un percorso dal ponte? Senza, collegarsi è impossibile. */
export const haPonte = (sdp: string) => /a=candidate:.* typ relay\b/.test(sdp);

/** Gli errori del database, per chi sta chiamando. */
export function motivoChiamata(errore: string, nome: string): string {
  if (/occupato/.test(errore)) return `${nome} è in un'altra chiamata`;
  if (/gia_in_chiamata/.test(errore)) return "Sei già in una chiamata";
  if (/chiamate_spente/.test(errore)) return `${nome} non riceve chiamate`;
  if (/troppe_chiamate/.test(errore)) return "Hai già provato tre volte: riprova più tardi, o scrivi";
  if (/non_ancora/.test(errore)) return `Potrai chiamare quando ${nome} ti avrà risposto`;
  if (/bloccato|account_eliminato/.test(errore)) return "Non puoi chiamare questa persona";
  if (/chiamata_finita|gia_risposto/.test(errore)) return "La chiamata è già finita";
  if (/microfono/.test(errore)) return "Serve il microfono: attivalo nelle impostazioni del telefono";
  return "Non sono riuscito a chiamare. Riprova";
}
