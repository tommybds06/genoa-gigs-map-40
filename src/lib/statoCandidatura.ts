/**
 * LO STATO DI UNA CANDIDATURA, COME LO VEDE IL WORKER (29 novembre).
 *
 * Prima c'era solo lo stato del database (`pending`, `accepted`…): una
 * candidatura su un annuncio scaduto o chiuso, a cui nessuno aveva
 * risposto, restava «In attesa» per sempre. Qui conta anche l'annuncio.
 *
 * Funzione pura, senza import: la provano i test (`npm test`).
 */

export type StatoBusta =
  | "scelto" // accettata: in prova, c'è la chat
  | "assunto"
  | "in_attesa" // nessuna risposta, annuncio ancora sulla mappa
  | "scaduto" // nessuna risposta, annuncio scaduto
  | "chiuso" // nessuna risposta, annuncio chiuso o non più leggibile
  | "non_scelto" // rifiutata
  | "senza_risposta" // l'attività non ha mai risposto: l'ha chiusa l'app (24 dicembre)
  | "concluso"; // lavoro finito

export type Sezione = "scelte" | "attesa" | "chiuse";

export const SEZIONE: Record<StatoBusta, Sezione> = {
  scelto: "scelte",
  assunto: "scelte",
  in_attesa: "attesa",
  scaduto: "chiuse",
  chiuso: "chiuse",
  non_scelto: "chiuse",
  senza_risposta: "chiuse",
  concluso: "chiuse",
};

export interface CandidaturaPerStato {
  status: string;
  /** L'annuncio, se il worker lo può ancora leggere (gli annunci CHIUSI no). */
  job: { status?: string | null; scade_il?: string | null } | null;
  /** Perché è stata chiusa (24 dicembre): «scaduto» = nessuno ha risposto. */
  esito_motivo?: string | null;
}

export function statoBusta(c: CandidaturaPerStato, adesso: Date = new Date()): StatoBusta {
  switch (c.status) {
    case "accepted":
      return "scelto";
    case "hired":
      return "assunto";
    case "rejected":
      // Nessuno ha scelto: niente lettera («una risposta per te» sarebbe
      // falso), va fra le chiuse e lo dice la sua card.
      return c.esito_motivo === "scaduto" ? "senza_risposta" : "non_scelto";
    case "completed":
      return "concluso";
  }
  // In attesa di risposta: dipende da com'è l'annuncio.
  if (!c.job || (c.job.status && c.job.status !== "open")) return "chiuso";
  if (c.job.scade_il && new Date(c.job.scade_il).getTime() <= adesso.getTime()) return "scaduto";
  return "in_attesa";
}

/**
 * LE RISPOSTE ARRIVANO COME LETTERE CHIUSE (29 novembre, prova).
 *
 * Quando l'attività risponde («ti ho scelto» o «questa volta no») il worker
 * trova una lettera sigillata con lo schizzo d'inchiostro, e l'esito lo
 * legge solo aprendola. Ogni risposta è una lettera sua: la chiave è
 * candidatura + stato, così se una candidatura cambia esito arriva una
 * lettera nuova.
 *
 * Solo le risposte RECENTI (`GIORNI_LETTERA`, dall'ultimo cambio della
 * candidatura): chi apre l'app la prima volta non deve trovarsi una pila di
 * lettere vecchie di mesi.
 */
export const GIORNI_LETTERA = 14;

export const eRisposta = (stato: StatoBusta) => stato === "scelto" || stato === "non_scelto";

export const chiaveLettera = (id: string, stato: StatoBusta) => `${id}:${stato}`;

export function letteraChiusa(
  c: { id: string; updated_at: string; status: string; esito_visto?: string | null },
  stato: StatoBusta,
  aperte: ReadonlySet<string>,
  adesso: Date = new Date()
): boolean {
  if (!eRisposta(stato)) return false;
  // Aperta: lo dice il database (`esito_visto`, lo stato di cui si è vista
  // la lettera, dal 30 novembre) o, se la scrittura non è arrivata, questo
  // telefono (`lib/lettere.ts`).
  if (c.esito_visto === c.status || aperte.has(chiaveLettera(c.id, stato))) return false;
  const eta = adesso.getTime() - new Date(c.updated_at).getTime();
  return eta < GIORNI_LETTERA * 24 * 60 * 60 * 1000;
}
