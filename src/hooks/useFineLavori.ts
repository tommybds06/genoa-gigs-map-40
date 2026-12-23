import { useQuery, type QueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { LavoroDaConcludere } from "@/components/bacheca/FinestraConcludi";
import { CHIAVE_CANDIDATI, CHIAVE_CARTELLINI } from "@/hooks/useCartellini";

/** Dopo aver chiuso, assunto o segnato la fine di un lavoro: tutto ciò che ne dipende. */
export function rileggiLavori(qc: QueryClient) {
  for (const chiave of ["applications", "jobs", "chats", CHIAVE_CARTELLINI, CHIAVE_CANDIDATI, "worker-job-history"]) {
    qc.invalidateQueries({ queryKey: [chiave] });
  }
}

/**
 * Chi ha detto «ho finito» e aspetta la risposta di questa attività. Dalle
 * CANDIDATURE e non dai cartellini: chi ha lavorato senza che nessuno
 * premesse «Assumi» un cartellino non ce l'ha. Chiave sotto
 * ['applications']: la rilegge `AggiornaDalVivo` appena arriva.
 *
 * Tipo generico: le colonne nuove entrano nei tipi quando Lovable applica la
 * migration 20261223120000.
 */
export function useFiniDaConfermare(employerId: string | undefined) {
  return useQuery({
    queryKey: ["applications", "fini-da-confermare", employerId],
    enabled: !!employerId,
    retry: false,
    queryFn: async (): Promise<LavoroDaConcludere[]> => {
      const { data, error } = await (supabase as unknown as SupabaseClient)
        .from("applications")
        .select(`
          id, status, job_title, fine_segnalata_il,
          job:jobs!inner ( owner_id, title ),
          worker:profiles!applications_applicant_id_fkey ( full_name ),
          cartellini ( data_inizio, data_fine )
        `)
        .eq("job.owner_id", employerId!)
        .in("status", ["accepted", "hired"])
        .not("fine_segnalata_il", "is", null)
        .order("fine_segnalata_il", { ascending: true });
      if (error) throw error;
      type Date_ = { data_inizio: string | null; data_fine: string | null };
      type Riga = {
        id: string;
        status: "accepted" | "hired";
        job_title: string | null;
        fine_segnalata_il: string;
        job: { title: string } | null;
        worker: { full_name: string | null } | null;
        cartellini: Date_ | Date_[] | null;
      };
      return ((data ?? []) as unknown as Riga[]).map((r) => {
        const c = Array.isArray(r.cartellini) ? r.cartellini[0] : r.cartellini;
        return {
          applicationId: r.id,
          nome: r.worker?.full_name || "Chi ha lavorato",
          mestiere: r.job?.title || r.job_title || "Lavoro",
          status: r.status,
          dataInizio: c?.data_inizio ?? null,
          dataFine: c?.data_fine ?? null,
          fineSegnalataIl: r.fine_segnalata_il,
        };
      });
    },
  });
}

/** La notifica «dice che il lavoro è finito» riapre la domanda, anche se in
 *  questa sessione era stata rimandata (l'ascolta `PromemoriaScadenza`). */
export const EVENTO_CONFERMA_FINE = "politask:conferma-fine";
export function apriConfermaFine(applicationId: string) {
  window.dispatchEvent(new CustomEvent<string>(EVENTO_CONFERMA_FINE, { detail: applicationId }));
}
