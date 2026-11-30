import { supabase } from "@/integrations/supabase/client";

/**
 * SEGNALA (30 novembre, Fase A di Segnala/Blocca) — migration
 * `20261130140000_segnalazioni.sql`.
 *
 * Si segnalano quattro cose; la COPIA del contenuto e la persona segnalata le
 * scrive il database (`prepara_segnalazione`), l'app manda solo cosa, quale e
 * perché. Le decide un moderatore in /moderazione (`decidiSegnalazione`).
 */

export type TipoSegnalato = "annuncio" | "profilo" | "messaggio" | "recensione";
export type Motivo = "truffa" | "molestie" | "irregolare" | "falso" | "inappropriato" | "spam" | "altro";
export type EsitoSegnalazione = "tolta" | "va_bene";

interface VoceMotivo {
  chiave: Motivo;
  testo: string;
  riga: string;
}

/**
 * I MOTIVI, DIVERSI PER OGNI COSA (30 novembre, Tommaso: «la segnalazione di
 * un profilo ha gli stessi campi di quella di un annuncio… lavoro irregolare
 * o informazioni false per un profilo non è tanto convincente»). Le chiavi
 * sono le stesse per tutti (il database ne conosce sette, e le dice per
 * esteso nelle notifiche: `motivo_segnalazione`); cambia come si chiamano e
 * quali si offrono.
 */
export const MOTIVI: Record<TipoSegnalato, VoceMotivo[]> = {
  annuncio: [
    { chiave: "truffa", testo: "Truffa o richiesta di soldi", riga: "Chiede soldi, dati della carta, un pagamento per lavorare" },
    { chiave: "irregolare", testo: "Lavoro irregolare o pericoloso", riga: "Senza regole, rischioso, o per minorenni" },
    { chiave: "falso", testo: "Informazioni false", riga: "La paga, il lavoro o chi lo offre non sono quelli scritti" },
    { chiave: "inappropriato", testo: "Testi o foto inappropriati", riga: "Offensivi, volgari o fuori luogo" },
    { chiave: "spam", testo: "Spam o pubblicità", riga: "Non è un lavoro: promuove altro" },
    { chiave: "altro", testo: "Altro", riga: "Raccontaci in due righe" },
  ],
  profilo: [
    { chiave: "falso", testo: "Profilo falso", riga: "Si spaccia per un'altra persona o attività" },
    { chiave: "inappropriato", testo: "Foto o testi inappropriati", riga: "Offensivi, volgari o fuori luogo" },
    { chiave: "molestie", testo: "Comportamento molesto", riga: "Insulti, avances, insistenze che mettono a disagio" },
    { chiave: "truffa", testo: "Truffa o richiesta di soldi", riga: "Chiede soldi o i dati della carta" },
    { chiave: "spam", testo: "Spam o pubblicità", riga: "Usa il profilo per promuovere altro" },
    { chiave: "altro", testo: "Altro", riga: "Raccontaci in due righe" },
  ],
  messaggio: [
    { chiave: "molestie", testo: "Molestie o offese", riga: "Insulti, avances, parole che mettono a disagio" },
    { chiave: "truffa", testo: "Truffa o richiesta di soldi", riga: "Chiede soldi, dati della carta, un pagamento per lavorare" },
    { chiave: "inappropriato", testo: "Foto o contenuti inappropriati", riga: "Immagini o testi fuori luogo" },
    { chiave: "spam", testo: "Spam o pubblicità", riga: "Messaggi in serie, o che promuovono altro" },
    { chiave: "altro", testo: "Altro", riga: "Raccontaci in due righe" },
  ],
  recensione: [
    { chiave: "molestie", testo: "Offensiva o volgare", riga: "Insulti o parole fuori luogo" },
    { chiave: "falso", testo: "Falsa", riga: "Chi l'ha scritta non ha lavorato qui" },
    { chiave: "inappropriato", testo: "Dati personali o contenuti inappropriati", riga: "Nomi, numeri, informazioni private" },
    { chiave: "spam", testo: "Spam o pubblicità", riga: "Non parla del lavoro" },
    { chiave: "altro", testo: "Altro", riga: "Raccontaci in due righe" },
  ],
};

/** Il motivo come lo ha visto chi ha segnalato quel tipo di cosa. */
export const testoMotivo = (m: string, tipo: TipoSegnalato) =>
  MOTIVI[tipo].find((x) => x.chiave === m)?.testo ?? MOTIVI.annuncio.find((x) => x.chiave === m)?.testo ?? m;

/** «Altro» senza due parole non dice niente a chi deve decidere (lo
    controlla anche il database: `altro_con_nota`). */
export const NOTA_MINIMA = 10;
export const NOTA_MASSIMA = 500;

export const notaValida = (motivo: Motivo | null, nota: string) =>
  !!motivo && nota.trim().length <= NOTA_MASSIMA && (motivo !== "altro" || nota.trim().length >= NOTA_MINIMA);

export type EsitoInvio = "inviata" | "gia" | "errore";

export async function inviaSegnalazione(
  autoreId: string,
  tipo: TipoSegnalato,
  oggettoId: string,
  motivo: Motivo,
  nota: string
): Promise<EsitoInvio> {
  const { error } = await supabase.from("segnalazioni").insert({
    autore_id: autoreId,
    tipo,
    oggetto_id: oggettoId,
    motivo,
    nota: nota.trim() || null,
  });
  if (!error) return "inviata";
  // Una per persona per oggetto: la seconda volta è «l'avevi già segnalato».
  if (error.code === "23505") return "gia";
  console.error("[Politask] segnalazione non inviata", error);
  return "errore";
}

/** Solo per i moderatori (lo controlla il database). Quante ne ha chiuse. */
export async function decidiSegnalazione(tipo: TipoSegnalato, oggettoId: string, esito: EsitoSegnalazione) {
  const { data, error } = await supabase.rpc("decidi_segnalazione", { p_tipo: tipo, p_oggetto: oggettoId, p_esito: esito });
  if (error) throw error;
  return data ?? 0;
}
