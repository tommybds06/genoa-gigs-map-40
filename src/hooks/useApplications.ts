import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

interface ApplicationJob {
  id: string;
  title: string;
  owner_id: string;
  tags: string[] | null;
  // Per la busta (29 novembre): paga, zona e se l'annuncio è ancora sulla mappa.
  price: string | null;
  neighborhood: string | null;
  scade_il: string | null;
  status: string | null;
  profiles: {
    full_name: string | null;
    avatar_url: string | null;
    photos: string[] | null;
    piva_verificata: boolean | null;
  } | null;
}

export interface Application {
  id: string;
  job_id: string;
  applicant_id: string;
  status: string;
  created_at: string;
  updated_at: string;
  is_reviewed: boolean;
  /** Lo stato di cui il worker ha già aperto la lettera (30 novembre). */
  esito_visto?: string | null;
  /** Perché è stata chiusa: 'altra_persona', 'chiuso', 'scaduto' (24 dicembre). */
  esito_motivo?: string | null;
  /** Le due righe scritte dall'attività a chi non ha scelto. */
  risposta_testo?: string | null;
  // Snapshot salvato alla candidatura (sopravvive alla cancellazione dell'annuncio)
  job_title: string | null;
  employer_name: string | null;
  job: ApplicationJob | null;
}

const STALE_TIME = 1000 * 60 * 2; // 2 minutes cache

export function useUserApplications(userId: string | undefined) {
  return useQuery({
    queryKey: ["applications", "user", userId],
    queryFn: async () => {
      if (!userId) return [];

      const { data, error } = await supabase
        .from("applications")
        .select(`
          *,
          jobs(
            id,
            title,
            owner_id,
            tags,
            price,
            neighborhood,
            scade_il,
            status,
            profiles(full_name, avatar_url, photos, piva_verificata)
          )
        `)
        .eq("applicant_id", userId)
        .order("created_at", { ascending: false });

      if (error) throw error;

      return (data || []).map((app) => ({
        ...app,
        job: app.jobs as ApplicationJob | null,
      })) as Application[];
    },
    staleTime: STALE_TIME,
    enabled: !!userId,
  });
}

export function useChatForApplication(jobId: string | undefined, workerId: string | undefined) {
  return useQuery({
    queryKey: ["chat", "application", jobId, workerId],
    queryFn: async () => {
      if (!jobId || !workerId) return null;

      // La riga di QUESTO lavoro; se è agganciata (una chat per coppia, 15
      // novembre) la chat vera è la principale.
      const { data, error } = await supabase
        .from("chats")
        .select("id, unita_in")
        .eq("job_id", jobId)
        .eq("worker_id", workerId)
        .maybeSingle();

      if (error) throw error;

      return data ? data.unita_in ?? data.id : null;
    },
    enabled: !!jobId && !!workerId,
  });
}
