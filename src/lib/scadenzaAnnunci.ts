/**
 * LA SCADENZA DEGLI ANNUNCI — sorgente unica (decisa da Tommaso il 23 ottobre).
 *
 * - Un annuncio dura 7 GIORNI (Tommaso, 13 dicembre; erano 48 ore). La data
 *   la scrive il database (`jobs.scade_il`, trigger
 *   `proteggi_scadenza_annuncio`, migration
 *   `20261213120000_annunci_sette_giorni.sql`), e un utente non può spostarla.
 *   ⚠️ Il numero sta anche lì: vanno cambiati insieme.
 * - Niente più allungamento a pagamento: valeva solo per chi non sapeva di
 *   poter ripubblicare gratis, e con 48 ore la mappa restava vuota (a parità di
 *   annunci pubblicati, 7 giorni la riempiono 3,5 volte tanto).
 * - Lo scaduto sparisce da mappa, Lista e profilo pubblico, ma NON da Annunci
 *   per chi l'ha pubblicato.
 */

export const GIORNI_ANNUNCIO = 7;

interface ConScadenza {
  scade_il?: string | null;
  created_at?: string | null;
}

/**
 * La data di scadenza. Il ripiego su `created_at` vale solo per dati vecchi;
 * `null` se l'oggetto non porta nessuna delle due (un annuncio letto con una
 * select parziale): in quel caso non si sa, e non lo si dà per scaduto.
 */
export function scadenzaDi(a: ConScadenza): Date | null {
  if (a.scade_il) return new Date(a.scade_il);
  if (a.created_at) return new Date(new Date(a.created_at).getTime() + GIORNI_ANNUNCIO * 86_400_000);
  return null;
}

export function annuncioScaduto(a: ConScadenza | null | undefined, adesso: number = Date.now()): boolean {
  const scade = a ? scadenzaDi(a) : null;
  return scade !== null && scade.getTime() <= adesso;
}

/** «Scade tra 3 giorni», «Scade tra 5 ore», «Scade tra 40 minuti», «Scaduto».
 *  Sopra le 24 ore i giorni: «Scade tra 150 ore» non si legge. */
export function testoScadenza(a: ConScadenza, adesso: number = Date.now()): string {
  const scade = scadenzaDi(a);
  if (!scade) return "";
  const ms = scade.getTime() - adesso;
  if (ms <= 0) return "Scaduto";
  const minuti = Math.round(ms / 60_000);
  if (minuti < 60) return `Scade tra ${minuti} minut${minuti === 1 ? "o" : "i"}`;
  const ore = Math.round(minuti / 60);
  if (ore < 24) return `Scade tra ${ore} or${ore === 1 ? "a" : "e"}`;
  const giorni = Math.round(ore / 24);
  return `Scade tra ${giorni} giorn${giorni === 1 ? "o" : "i"}`;
}

/** Dopo la scadenza chi offre ha 3 giorni per rispondere; poi risponde l'app,
 *  con un grazie (Tommaso, 24 dicembre). ⚠️ Il numero e l'ora stanno anche nel
 *  database (`rispondi_annunci_scaduti`, ogni giorno alle 09:30 UTC). */
export const GIORNI_PER_RISPONDERE = 3;

/** Il giorno in cui rispondiamo noi; `null` se non si sa o se è già passato. */
export function rispostaAutomatica(a: ConScadenza, adesso: number = Date.now()): Date | null {
  const scade = scadenzaDi(a);
  if (!scade) return null;
  const da = new Date(scade.getTime() + GIORNI_PER_RISPONDERE * 86_400_000);
  const giro = new Date(Date.UTC(da.getUTCFullYear(), da.getUTCMonth(), da.getUTCDate(), 9, 30));
  if (giro < da) giro.setUTCDate(giro.getUTCDate() + 1);
  return giro.getTime() > adesso ? giro : null;
}

/** Per le query: «ancora visibile» = scade dopo adesso. */
export const adessoISO = () => new Date().toISOString();
