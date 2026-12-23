import { useQuery } from '@tanstack/react-query';
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { StoricoLavoriIcon } from "@/components/icons/uiIcons";
import { Foglietto } from "@/components/ui/Foglietto";
import { CartaCard } from "@/components/ui/CartaCard";
import { RigheStorico } from "@/components/profile/RigheStorico";
import { Ventose } from "@/components/ui/Ventose";

interface CompletedJob {
  id: string;
  job_id: string;
  created_at: string;
  // Snapshot salvato alla candidatura (sopravvive alla cancellazione dell'annuncio)
  job_title: string | null;
  employer_name: string | null;
  svolto_dal: string | null;
  svolto_al: string | null;
  job: {
    title: string;
    schedule: string | null;
    created_at: string;
    owner_id: string;
    tags: string[] | null;
  } | null;
  employer: {
    id: string;
    full_name: string | null;
  } | null;
}

interface WorkerJobHistoryProps {
  primaryTextClasses: string;
}

/**
 * ⚠️ QUESTA ERA LA LENTEZZA DEL PROFILO WORKER, e non era un'impressione.
 *
 * Prima: una query per le candidature, poi **due query per ogni candidatura**
 * dentro un `Promise.all` — dettagli dell'annuncio e profilo dell'employer.
 * Con 5 lavori completati sono **11 giri di rete**, e siccome stava in un
 * `useEffect` senza cache ripartivano tutti a ogni ritorno sul profilo
 * (`PageTransition` smonta la pagina a ogni cambio di tab). Da lì lo spinner e
 * il salto del contenuto ogni singola volta.
 *
 * Adesso: **3 query fisse**, qualunque sia il numero di lavori — le
 * candidature, poi tutti gli annunci con un `.in()`, poi tutti gli employer con
 * un altro `.in()`. E con react-query, dalla seconda visita entro un minuto
 * (`staleTime` globale) sono **zero**: il contenuto c'è già al primo
 * fotogramma, quindi niente spinner e niente salto.
 */
async function caricaStorico(userId: string): Promise<CompletedJob[]> {
  // Tipo generico finché `svolto_dal` / `svolto_al` non sono nei tipi.
  const { data: righe, error } = await (supabase as unknown as SupabaseClient)
    .from('applications')
    .select('id, job_id, created_at, job_title, employer_name, svolto_dal, svolto_al')
    .eq('applicant_id', userId)
    .eq('status', 'completed')
    .order('created_at', { ascending: false });

  if (error) throw error;
  const candidature = (righe ?? []) as Omit<CompletedJob, 'job' | 'employer'>[];
  if (candidature.length === 0) return [];

  const idAnnunci = [...new Set(candidature.map((c) => c.job_id).filter(Boolean))];
  const { data: annunci } = idAnnunci.length
    ? await supabase
        .from('jobs')
        .select('id, title, schedule, created_at, owner_id, tags')
        .in('id', idAnnunci)
    : { data: [] };

  const perId = new Map((annunci || []).map((j) => [j.id, j]));

  // ⚠️ L'ATTIVITÀ NON SOLO DALL'ANNUNCIO (19 novembre, Tommaso: «in alcuni
  // si può cliccare in altri no»). Il worker non legge gli annunci CHIUSI
  // (§18), quindi per i lavori finiti l'annuncio spesso non torna, e la riga
  // non sapeva a chi portare. Il cartellino (per candidatura) e la chat (per
  // annuncio) il worker li legge sempre: l'attività si prende da lì.
  const idCandidature = candidature.map((c) => c.id);
  const [{ data: cartellini }, { data: chat }] = await Promise.all([
    supabase.from('cartellini').select('application_id, employer_id').in('application_id', idCandidature),
    idAnnunci.length
      ? supabase.from('chats').select('job_id, employer_id').eq('worker_id', userId).in('job_id', idAnnunci)
      : Promise.resolve({ data: [] as { job_id: string | null; employer_id: string }[] }),
  ]);
  const daCartellino = new Map((cartellini || []).map((c) => [c.application_id, c.employer_id]));
  const daChat = new Map((chat || []).filter((c) => c.job_id).map((c) => [c.job_id as string, c.employer_id]));
  const attivitaDi = (c: { id: string; job_id: string }) =>
    perId.get(c.job_id)?.owner_id ?? daCartellino.get(c.id) ?? daChat.get(c.job_id) ?? null;

  const idEmployer = [...new Set(candidature.map(attivitaDi).filter((x): x is string => !!x))];
  const { data: profili } = idEmployer.length
    ? await supabase.from('profiles').select('id, full_name').in('id', idEmployer)
    : { data: [] };

  const employerPerId = new Map((profili || []).map((p) => [p.id, p]));

  return candidature.map((c) => {
    const annuncio = perId.get(c.job_id) ?? null;
    return {
      id: c.id,
      job_id: c.job_id,
      created_at: c.created_at,
      job_title: c.job_title,
      employer_name: c.employer_name,
      svolto_dal: c.svolto_dal,
      svolto_al: c.svolto_al,
      job: annuncio
        ? {
            title: annuncio.title,
            schedule: annuncio.schedule,
            created_at: annuncio.created_at,
            owner_id: annuncio.owner_id,
            tags: annuncio.tags,
          }
        : null,
      employer: (() => {
        const id = attivitaDi(c);
        // Il nome, se il profilo non torna, resta quello salvato nella candidatura.
        return id ? employerPerId.get(id) ?? { id, full_name: c.employer_name } : null;
      })(),
    };
  });
}

export const WorkerJobHistory = ({ primaryTextClasses }: WorkerJobHistoryProps) => {
  const { user } = useAuth();

  const { data: jobs = [], isLoading: loading } = useQuery({
    queryKey: ['worker-job-history', user?.id],
    queryFn: () => caricaStorico(user!.id),
    enabled: !!user?.id,
  });

  return (
    // La puntina: le righe si toccano (portano all'attività), Foglietto.
    <Foglietto seme="storico" puntina="sopraDx">
    <CartaCard seme="storico" className="p-4 mb-4">
      <h3 className="titolo-mini mb-1 flex items-center gap-2">
        <StoricoLavoriIcon className={`w-5 h-5 ${primaryTextClasses}`} />
        Storico lavori
        {jobs.length > 0 && <span className="text-ink-soft">· {jobs.length}</span>}
      </h3>
      {loading ? (
        <div className="flex items-center justify-center py-6">
          <Ventose className="h-6 w-6 text-muted-foreground" />
        </div>
      ) : jobs.length === 0 ? (
        <p className="py-3 text-sm text-ink-soft">
          Qui finiranno i lavori che concludi tramite Politask.
        </p>
      ) : (
        <RigheStorico
          righe={jobs.map((job) => ({
            id: job.id,
            titolo: job.job?.title || job.job_title || 'Lavoro',
            attivita: job.employer?.full_name || job.employer_name || 'Attività',
            data: job.created_at,
            dal: job.svolto_dal,
            al: job.svolto_al,
            tags: job.job?.tags ?? [],
            employerId: job.employer?.id ?? null,
          }))}
        />
      )}
    </CartaCard>
    </Foglietto>
  );
};