import { useQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { StatoLavoro, statoLavoro, UnitaPaga } from "@/lib/bacheca";

/**
 * La bacheca del WORKER: i lavori in cui un employer l'ha appeso alla sua
 * bacheca (in prova o assunto). Legge gli stessi cartellini che l'employer
 * modifica — il worker li può solo leggere (RLS della migration cartellini).
 *
 * Tre query fisse, non una per card: i cartellini con candidatura, annuncio
 * e attività dentro; le recensioni già lasciate; le chat.
 *
 * ⚠️ Chiave sotto 'applications': ReviewPrompt, dopo una recensione, invalida
 * ['applications'] — così la card passa da «Da recensire» a «Concluso» da sola.
 */

export const CHIAVE_LAVORI_WORKER = ["applications", "bacheca-worker"];

export interface LavoroWorker {
  id: string;
  applicationId: string;
  jobId: string;
  employerId: string;
  chatId: string | null;
  stato: StatoLavoro;
  dataInizio: string | null;
  dataFine: string | null;
  pagaImporto: number | null;
  pagaUnita: UnitaPaga | null;
  pagaAnnuncio: string | null;
  /** Giorni ISO della settimana (1 = lunedì). Null = non fissati. */
  giorni: number[] | null;
  orari: string | null;
  /** I tag dell'annuncio: decidono l'icona del mestiere. */
  tags: string[];
  attivita: string;
  foto: string | null;
  ruolo: string;
  /** Lo stato della candidatura e «ho finito» (23 dicembre): lib/fineLavoro.ts. */
  status: string;
  fineSegnalataIl: string | null;
  fineRimandataIl: string | null;
}

interface RigaCartellino {
  id: string;
  application_id: string;
  job_id: string;
  employer_id: string;
  data_inizio: string | null;
  data_fine: string | null;
  paga_importo: number | string | null;
  paga_unita: string | null;
  giorni: number[] | null;
  orari: string | null;
  employer: { full_name: string | null; avatar_url: string | null; photos: string[] | null } | null;
  job: { title: string; price: string | null; tags: string[] | null } | null;
  candidatura: {
    status: string;
    job_title: string | null;
    employer_name: string | null;
    fine_segnalata_il: string | null;
    fine_rimandata_il: string | null;
  } | null;
}

async function carica(workerId: string): Promise<LavoroWorker[]> {
  // Tipo generico finché le colonne nuove (`fine_…_il`) non sono nei tipi.
  const { data: righe, error } = await (supabase as unknown as SupabaseClient)
    .from("cartellini")
    .select(`
      id, application_id, job_id, employer_id,
      data_inizio, data_fine, paga_importo, paga_unita, giorni, orari, created_at,
      employer:profiles!cartellini_employer_id_fkey ( full_name, avatar_url, photos ),
      job:jobs!cartellini_job_id_fkey ( title, price, tags ),
      candidatura:applications!cartellini_application_id_fkey ( status, job_title, employer_name, fine_segnalata_il, fine_rimandata_il )
    `)
    .eq("worker_id", workerId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  const data = (righe ?? []) as unknown as RigaCartellino[];
  if (data.length === 0) return [];

  const idLavori = [...new Set(data.map((r) => r.job_id))];
  const [{ data: recensioni }, { data: chats }] = await Promise.all([
    supabase.from("reviews").select("job_id").eq("worker_id", workerId).in("job_id", idLavori),
    // Una riga agganciata (una chat per coppia) porta alla principale.
    supabase.from("chats").select("id, job_id, employer_id, unita_in").eq("worker_id", workerId).in("job_id", idLavori),
  ]);
  const recensiti = new Set((recensioni || []).map((r) => r.job_id));
  const chatPer = new Map((chats || []).map((c) => [`${c.job_id}:${c.employer_id}`, c.unita_in ?? c.id]));

  const lavori = data.flatMap((r): LavoroWorker[] => {
    const stato = statoLavoro(r.candidatura?.status, recensiti.has(r.job_id), r.data_fine);
    if (!stato) return [];
    const p = r.employer;
    return [{
      id: r.id,
      applicationId: r.application_id,
      jobId: r.job_id,
      employerId: r.employer_id,
      chatId: chatPer.get(`${r.job_id}:${r.employer_id}`) ?? null,
      stato,
      dataInizio: r.data_inizio,
      dataFine: r.data_fine,
      pagaImporto: r.paga_importo === null ? null : Number(r.paga_importo),
      pagaUnita: (r.paga_unita as UnitaPaga | null) ?? null,
      pagaAnnuncio: r.job?.price ?? null,
      giorni: r.giorni,
      orari: r.orari,
      tags: r.job?.tags || [],
      attivita: p?.full_name || r.candidatura?.employer_name || "Attività",
      foto: p?.photos && p.photos.length > 0 ? p.photos[0] : p?.avatar_url ?? null,
      ruolo: r.job?.title || r.candidatura?.job_title || "Lavoro",
      status: r.candidatura?.status ?? "",
      fineSegnalataIl: r.candidatura?.fine_segnalata_il ?? null,
      fineRimandataIl: r.candidatura?.fine_rimandata_il ?? null,
    }];
  });

  // Le concluse in fondo, dopo le attive; dentro ogni gruppo, l'ordine di arrivo.
  return [...lavori.filter((l) => l.stato !== "concluso"), ...lavori.filter((l) => l.stato === "concluso")];
}

export function useLavoriWorker(workerId: string | undefined) {
  return useQuery({
    queryKey: [...CHIAVE_LAVORI_WORKER, workerId],
    queryFn: () => carica(workerId!),
    enabled: !!workerId,
    retry: false,
  });
}
