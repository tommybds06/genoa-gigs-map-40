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
export type Motivo = "truffa" | "molestie" | "irregolare" | "falso" | "spam" | "altro";
export type EsitoSegnalazione = "tolta" | "va_bene";

export const MOTIVI: { chiave: Motivo; testo: string; riga: string }[] = [
  { chiave: "truffa", testo: "Truffa o richiesta di soldi", riga: "Chiede soldi, dati della carta, un pagamento per lavorare" },
  { chiave: "molestie", testo: "Molestie o offese", riga: "Insulti, avances, parole che mettono a disagio" },
  { chiave: "irregolare", testo: "Lavoro irregolare o pericoloso", riga: "Senza regole, rischioso, o per minorenni" },
  { chiave: "falso", testo: "Informazioni false", riga: "Chi è, la paga o il lavoro non sono quelli scritti" },
  { chiave: "spam", testo: "Spam o pubblicità", riga: "Non è un lavoro: promuove altro" },
  { chiave: "altro", testo: "Altro", riga: "Raccontaci in due righe" },
];

export const testoMotivo = (m: string) => MOTIVI.find((x) => x.chiave === m)?.testo ?? m;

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
