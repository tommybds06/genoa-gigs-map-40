import { useQuery, type QueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { UnitaPaga } from "@/lib/bacheca";
import type { TenutaDaParte } from "@/lib/richiama";
import { rileggiLavori } from "@/hooks/useFineLavori";

/**
 * LE PROPOSTE E CHI È «DA PARTE» — le letture (24 dicembre). Le regole del
 * database danno a ognuno solo le sue, nei due ruoli. Dal vivo:
 * `AggiornaDalVivo` ascolta la tabella `proposte`.
 */
export const CHIAVE_PROPOSTE = "proposte";
export const CHIAVE_DA_PARTE = "da-parte";

export type StatoProposta = "attesa" | "accettata" | "rifiutata" | "ritirata";

export interface Proposta {
  id: string;
  employerId: string;
  workerId: string;
  chatId: string | null;
  titolo: string;
  tags: string[];
  dataInizio: string;
  dataFine: string | null;
  orari: string | null;
  pagaImporto: number | null;
  pagaUnita: UnitaPaga | null;
  nota: string | null;
  stato: StatoProposta;
  nomeAttivita: string;
  nomePersona: string;
}

type Persona = { full_name: string | null; avatar_url?: string | null; photos?: string[] | null } | null;
const primaFoto = (p: Persona) => p?.photos?.[0] ?? p?.avatar_url ?? null;
const generico = () => supabase as unknown as SupabaseClient;

/* Prima della migration le tabelle non ci sono (PGRST205): non serve
   riprovare. Ogni altro errore resta un errore (§12): si riprova, e non si
   tiene in memoria un «nessuna proposta» falso. */
const riprova = (n: number, e: unknown) => (e as { code?: string } | null)?.code !== "PGRST205" && n < 2;

export function useProposte(utenteId: string | undefined) {
  return useQuery({
    queryKey: [CHIAVE_PROPOSTE, utenteId],
    enabled: !!utenteId,
    retry: riprova,
    queryFn: async (): Promise<Proposta[]> => {
      const { data, error } = await generico()
        .from("proposte")
        .select(`
          id, employer_id, worker_id, chat_id, titolo, tags, data_inizio, data_fine, orari,
          paga_importo, paga_unita, nota, stato, creata_il,
          attivita:profiles!proposte_employer_id_fkey ( full_name ),
          persona:profiles!proposte_worker_id_fkey ( full_name )
        `)
        .order("creata_il", { ascending: false })
        .limit(300);
      if (error) throw error;
      return ((data ?? []) as unknown as Record<string, unknown>[]).map((r) => ({
        id: r.id as string,
        employerId: r.employer_id as string,
        workerId: r.worker_id as string,
        chatId: r.chat_id as string | null,
        titolo: r.titolo as string,
        tags: (r.tags as string[] | null) ?? [],
        dataInizio: r.data_inizio as string,
        dataFine: r.data_fine as string | null,
        orari: r.orari as string | null,
        pagaImporto: r.paga_importo === null ? null : Number(r.paga_importo),
        pagaUnita: r.paga_unita as UnitaPaga | null,
        nota: r.nota as string | null,
        stato: r.stato as StatoProposta,
        nomeAttivita: (r.attivita as Persona)?.full_name || "L'attività",
        nomePersona: (r.persona as Persona)?.full_name || "Questa persona",
      }));
    },
  });
}

/** Le persone che questa attività tiene da parte. */
export function useDaParte(employerId: string | undefined) {
  return useQuery({
    queryKey: [CHIAVE_DA_PARTE, "attivita", employerId],
    enabled: !!employerId,
    retry: riprova,
    queryFn: async (): Promise<TenutaDaParte[]> => {
      const { data, error } = await generico()
        .from("da_parte")
        .select("worker_id, titolo, tags, creata_il, persona:profiles!da_parte_worker_id_fkey ( full_name, avatar_url, photos )")
        .eq("employer_id", employerId!);
      if (error) throw error;
      return ((data ?? []) as unknown as Record<string, unknown>[]).map((r) => ({
        workerId: r.worker_id as string,
        nome: (r.persona as Persona)?.full_name || "Senza nome",
        foto: primaFoto(r.persona as Persona),
        titolo: r.titolo as string,
        tags: (r.tags as string[] | null) ?? [],
        il: r.creata_il as string,
      }));
    },
  });
}

export interface ChiMiTiene {
  employerId: string;
  applicationId: string | null;
  attivita: string;
  foto: string | null;
  titolo: string;
  il: string;
}

/** Le attività che tengono da parte ME. */
export function useChiMiTiene(workerId: string | undefined) {
  return useQuery({
    queryKey: [CHIAVE_DA_PARTE, "persona", workerId],
    enabled: !!workerId,
    retry: riprova,
    queryFn: async (): Promise<ChiMiTiene[]> => {
      const { data, error } = await generico()
        .from("da_parte")
        .select("employer_id, application_id, titolo, creata_il, attivita:profiles!da_parte_employer_id_fkey ( full_name, avatar_url, photos )")
        .eq("worker_id", workerId!)
        .order("creata_il", { ascending: false });
      if (error) throw error;
      return ((data ?? []) as unknown as Record<string, unknown>[]).map((r) => ({
        employerId: r.employer_id as string,
        applicationId: r.application_id as string | null,
        attivita: (r.attivita as Persona)?.full_name || "Un'attività",
        foto: primaFoto(r.attivita as Persona),
        titolo: r.titolo as string,
        il: r.creata_il as string,
      }));
    },
  });
}

/** Dopo una proposta, una risposta o un «da parte»: tutto ciò che ne dipende. */
export function rileggiProposte(qc: QueryClient) {
  qc.invalidateQueries({ queryKey: [CHIAVE_PROPOSTE] });
  qc.invalidateQueries({ queryKey: [CHIAVE_DA_PARTE] });
  qc.invalidateQueries({ queryKey: ["messaggi"] });
  rileggiLavori(qc);
}
