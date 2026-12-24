import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { UnitaPaga } from "@/lib/bacheca";

/**
 * RICHIAMA E «DA PARTE» — le scritture (24 dicembre, migration
 * 20261224120000). Tutte dalle funzioni del database: una proposta accettata
 * fa nascere insieme il lavoro, la candidatura assunta e il cartellino, e
 * chi si può richiamare lo decide lui.
 *
 * Il client è generico finché le funzioni non sono nei tipi di Lovable (§35).
 * Sempre SUL client (§2, lezione 13).
 */
async function chiama<T>(funzione: string, argomenti: Record<string, unknown>): Promise<T> {
  const { data, error } = await (supabase as unknown as SupabaseClient).rpc(funzione, argomenti);
  if (error) throw error;
  return data as T;
}

export interface NuovaProposta {
  workerId: string;
  titolo: string;
  tags: string[];
  dataInizio: string;
  /** Uguale all'inizio = un giorno solo; null = «da quel giorno». */
  dataFine: string | null;
  orari: string;
  pagaImporto: number | null;
  pagaUnita: UnitaPaga | null;
  nota: string;
}

/** Manda la proposta e restituisce la chat in cui è arrivata. */
export const proponiLavoro = (p: NuovaProposta) =>
  chiama<string>("proponi_lavoro", {
    p_worker: p.workerId,
    p_titolo: p.titolo,
    p_tags: p.tags,
    p_data_inizio: p.dataInizio,
    p_data_fine: p.dataFine,
    p_orari: p.orari,
    p_paga_importo: p.pagaImporto,
    p_paga_unita: p.pagaUnita,
    p_nota: p.nota,
  });

export const rispondiProposta = (id: string, accetto: boolean) =>
  chiama<null>("rispondi_proposta", { p_proposta: id, p_accetto: accetto });

export const ritiraProposta = (id: string) => chiama<null>("ritira_proposta", { p_proposta: id });

/** `false` = la persona ha già detto che non le interessa. */
export const mettiDaParte = (candidaturaId: string) => chiama<boolean>("metti_da_parte", { p_candidatura: candidaturaId });

export const togliDaParte = (workerId: string) => chiama<null>("togli_da_parte", { p_worker: workerId });

/** Chi si è candidato: non vuole essere tenuto da parte da questa attività. */
export const nonMiInteressa = (employerId: string) => chiama<null>("non_mi_interessa", { p_employer: employerId });

/** Il motivo di un rifiuto del database, in parole. */
export function motivoProposta(e: unknown): string {
  const m = (e as { message?: string } | null)?.message ?? "";
  if (m.includes("bloccato")) return "Non puoi più scrivere a questa persona";
  if (m.includes("non_richiamabile")) return "Questa persona non si può più richiamare";
  if (m.includes("troppe_proposte")) return "Hai già tre proposte in attesa con questa persona";
  if (m.includes("proposta_ritirata")) return "La proposta è stata ritirata";
  if (m.includes("proposta_scaduta")) return "Il giorno della proposta è già passato";
  if (m.includes("gia_risposto")) return "A questa proposta c'è già una risposta";
  if (m.includes("date_non_valide")) return "Controlla il giorno: deve essere da oggi in poi";
  if (m.includes("account_eliminato")) return "Questo account è stato eliminato";
  return "Qualcosa è andato storto, riprova";
}
