import { FreccettaIcon } from "@/components/icons/uiIcons";
import { SpuntaIcon } from "@/components/icons/uiIcons";
import { useEffect, useRef, useState } from 'react';
import { useMemoriaScorrimento } from '@/hooks/useMemoriaScorrimento';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Header } from '@/components/layout/Header';
import { useAuth } from '@/hooks/useAuth';
import { useAppTheme } from '@/hooks/useAppTheme';
import { supabase } from '@/integrations/supabase/client';
import { erroreBloccato } from "@/hooks/useBlocchi";
import { PennaIcon, BidoneIcon, XIcon, AnnunciIcon, PiuIcon, OrologioIcon } from "@/components/icons/uiIcons";
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { DeleteJobDialog } from '@/components/jobs/DeleteJobDialog';
import { SchedaHoTrovato } from '@/components/jobs/SchedaHoTrovato';
import { useAllaRiattivazione } from '@/hooks/useScheda';
import { annuncioScaduto, rispostaAutomatica, scadenzaDi, testoScadenza } from "@/lib/scadenzaAnnunci";
import type { SupabaseClient } from "@supabase/supabase-js";
import { rileggiProposte, useDaParte } from "@/hooks/useProposte";
import { mettiDaParte, togliDaParte } from "@/lib/proposte";
import { getJobIconFromTags } from "@/lib/jobIcons";
import { GIORNI_LETTERA } from "@/lib/statoCandidatura";
import { TesseraIcona, TesseraIndietro } from "@/components/ui/Tessera";
import { cn } from "@/lib/utils";
import { CartaCard } from "@/components/ui/CartaCard";
import { PostIt } from "@/components/ui/PostIt";
import { Ventose } from "@/components/ui/Ventose";

/**
 * I TUOI ANNUNCI — la pagina dell'employer (rifatta l'11 novembre).
 *
 * Tommaso: «un listone poco differenziato, con due tipi di tag poco utili,
 * la possibilità di modificare quelli chiusi, nomi tagliati, informazioni
 * gestite male, poca importanza al tasto per creare annunci nuovi». E:
 * «una lista dei vecchi annunci può essere utile per ripescare qualche
 * candidato passato».
 *
 * - **Pubblica un annuncio**: il bottone grande, a tutta larghezza, in cima.
 *   Era una pillolina «Crea» accanto al titolo.
 * - **Attivi** (sulla mappa adesso), il più vicino alla scadenza per primo:
 *   card con la tessera del mestiere, il titolo intero (due righe), quanto
 *   manca e quante candidature aspettano una risposta; a destra il numero
 *   delle candidature, grande. Era «1 candidatura · scade tra 44 minuti»
 *   su una riga sola, che a 390 px si spezzava in due colonne storte.
 * - **Passati** (scaduti o chiusi): righe leggere in un riquadro solo, dal più
 *   recente, cinque alla volta. Niente «Modifica»: un annuncio che non è più
 *   sulla mappa non si corregge (si poteva, con tanto di «Salva modifiche»).
 *   Toccandoli si aprono le candidature, a cui si può ancora rispondere.
 * - Via le etichette «Scaduto»/«Chiuso» su ogni riga: lo dice la sezione,
 *   e il «quando» lo dice la riga sotto il titolo.
 * - Modifica ed Elimina stanno nella pagina dell'annuncio, non su ogni riga:
 *   tre icone per riga erano rumore, e un cestino a portata di pollice in un
 *   elenco è un incidente che aspetta di succedere.
 * - Ripubblicare NON si può (decisione di Tommaso, 11 novembre): la notifica
 *   «è scaduto» porta qui, alle candidature.
 */

interface Job {
  id: string;
  title: string;
  description: string | null;
  price: string | null;
  schedule: string | null;
  category: string | null;
  created_at: string;
  status: string;
  scade_il: string | null;
  tags: string[] | null;
  /** Nascosto dopo tre segnalazioni, o tolto dalla moderazione (30 novembre). */
  nascosto_il?: string | null;
  /** Nato da una proposta accettata («Richiama»): sta nella bacheca, non qui. */
  su_proposta?: boolean;
}

interface Annuncio extends Job {
  candidature: number;
  /** In attesa di una risposta (`pending`). */
  daVedere: number;
}

interface Application {
  id: string;
  created_at: string;
  status: string;
  job_id: string;
  /** Perché è stata chiusa: «scaduto» = l'ha chiusa l'app, senza risposta. */
  esito_motivo?: string | null;
  /** Ha un cartellino: si decide dalla bacheca, non da qui. */
  inBacheca: boolean;
  applicant: {
    id: string;
    full_name: string | null;
    avatar_url: string | null;
    bio: string | null;
  };
}

const PASSATI_ALLA_VOLTA = 5;
const ORE_URGENTE = 6;

/** Sulla mappa adesso: aperto, non scaduto, non nascosto dopo una segnalazione. */
const attivo = (j: Job) => j.status === 'open' && !annuncioScaduto(j) && !j.nascosto_il;

const data = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }).replace('.', '') : '';

/** «il 9 nov», ma «l'8 nov» e «l'11 nov». */
const ilGiorno = (iso: string | null) => {
  const d = data(iso);
  return /^(8|11) /.test(d) ? `l'${d}` : `il ${d}`;
};

/** La riga sotto il titolo di un annuncio passato. */
const quandoPassato = (j: Job) =>
  // Segnalato (30 novembre): in attesa della moderazione, o tolto.
  j.nascosto_il && j.status === 'open'
    ? 'In revisione dopo alcune segnalazioni'
    : j.nascosto_il
      ? 'Tolto dopo una segnalazione'
      : j.status !== 'open'
        ? `Chiuso · pubblicato ${ilGiorno(j.created_at)}`
        : `Scaduto ${ilGiorno(scadenzaDi(j)?.toISOString() ?? null)}`;

const candidature = (n: number) => `${n} candidatur${n === 1 ? 'a' : 'e'}`;

const Annunci = () => {
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedJob, setSelectedJob] = useState<Annuncio | null>(null);
  /* La lista ritrova la sua posizione tornando da un annuncio (5 dicembre);
     un annuncio si apre dall'alto. */
  const rifScorrimento = useMemoriaScorrimento(selectedJob ? `annuncio:${selectedJob.id}` : 'lista');
  const [processingAppId, setProcessingAppId] = useState<string | null>(null);
  const [passatiVisibili, setPassatiVisibili] = useState(PASSATI_ALLA_VOLTA);

  // Edit/Delete dialogs
  const [deletingJob, setDeletingJob] = useState<Job | null>(null);
  const [hoTrovatoAperta, setHoTrovatoAperta] = useState(false);

  /**
   * In react-query e in UNA query sola: gli stati delle candidature arrivano
   * dentro la stessa risposta (`applications(status)`), da cui si contano
   * il totale e quelle da vedere.
   */
  const { data: jobs = [], isLoading: loading, refetch: rileggiAnnunci } = useQuery({
    // Sotto 'jobs': chi crea un annuncio o assume invalida ['jobs'], e cosi'
    // si aggiorna anche questa lista.
    queryKey: ['jobs', 'annunci-employer', user?.id],
    enabled: !!user,
    // Le candidature le mandano altri, in qualunque momento: a ogni visita si
    // mostra subito la cache e si rilegge in background.
    refetchOnMount: 'always',
    queryFn: async (): Promise<Annuncio[]> => {
      const { data, error } = await supabase
        .from('jobs')
        .select('*, applications(status)')
        .eq('owner_id', user!.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      return (data || []).filter((j) => !(j as { su_proposta?: boolean }).su_proposta).map(({ applications, ...job }) => {
        const stati = ((applications as unknown as { status: string }[] | null) ?? []).map((a) => a.status);
        return {
          ...(job as unknown as Job),
          candidature: stati.length,
          daVedere: stati.filter((s) => s === 'pending').length,
        };
      });
    },
  });

  // La pagina resta montata (layout/Schede.tsx): si rilegge a ogni ritorno.
  useAllaRiattivazione(() => rileggiAnnunci());

  // L'annuncio aperto segue la lista riletta: tornando dalla modifica
  // (`/create-job?modifica=…`) la pagina dell'annuncio mostra il testo nuovo,
  // non la copia presa quando lo si è aperto.
  useEffect(() => {
    if (!selectedJob) return;
    const fresco = jobs.find((j) => j.id === selectedJob.id);
    if (fresco && fresco !== selectedJob) setSelectedJob(fresco);
  }, [jobs, selectedJob]);

  const attivi = jobs
    .filter(attivo)
    .sort((a, b) => (scadenzaDi(a)?.getTime() ?? 0) - (scadenzaDi(b)?.getTime() ?? 0));
  const passati = jobs
    .filter((j) => !attivo(j))
    .sort((a, b) => (scadenzaDi(b)?.getTime() ?? 0) - (scadenzaDi(a)?.getTime() ?? 0));

  /** Dopo modifica o cancellazione: si rilegge TUTTO ciò che mostra annunci.
   *  ⚠️ Prima solo questa lista (`['jobs', 'annunci-employer']`): la mappa
   *  (`['jobs', 'map']`) restava con la sua copia per un minuto, e l'annuncio
   *  appena eliminato era ancora lì (Tommaso, 29 novembre). */
  const fetchJobs = () => queryClient.invalidateQueries({ queryKey: ['jobs'] });

  /* I candidati dell'annuncio aperto, in react-query (5 dicembre). Erano uno
     stato locale letto all'apertura: «Accetta» portava in chat senza
     aggiornarlo, e tornando la candidatura era ancora da accettare
     (Tommaso). Ora la chiave sta sotto `['applications']`: la rileggono
     Accetta e Rifiuta, il tempo reale (`AggiornaDalVivo`) e il ritorno alla
     pagina. */
  const chiaveCandidati = ['applications', 'annuncio', selectedJob?.id] as const;
  const { data: applications = [], isLoading: loadingApplications } = useQuery({
    queryKey: chiaveCandidati,
    enabled: !!selectedJob,
    queryFn: async (): Promise<Application[]> => {
      // `*` e tipo generico: `esito_motivo` (24 dicembre) c'è solo dopo la
      // migration, e nei tipi solo dopo il commit di Lovable.
      const { data: righe, error } = await (supabase as unknown as SupabaseClient)
        .from('applications')
        .select('*, cartellini ( id )')
        .eq('job_id', selectedJob!.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      const data = righe as unknown as {
        id: string; created_at: string; status: string; applicant_id: string; job_id: string;
        esito_motivo?: string | null; cartellini: { id: string }[] | { id: string } | null;
      }[] | null;

      // I profili in UNA query (erano una per candidato).
      const ids = [...new Set((data || []).map((a) => a.applicant_id))];
      const { data: profili } = ids.length
        ? await supabase.from('profiles').select('id, full_name, avatar_url, bio, photos').in('id', ids)
        : { data: [] };
      const perId = new Map((profili || []).map((p) => [p.id, p]));

      return (data || []).map((app) => {
        const p = perId.get(app.applicant_id);
        return {
          id: app.id,
          created_at: app.created_at,
          status: app.status,
          job_id: app.job_id,
          esito_motivo: app.esito_motivo,
          inBacheca: Array.isArray(app.cartellini) ? app.cartellini.length > 0 : !!app.cartellini,
          applicant: {
            id: app.applicant_id,
            full_name: p?.full_name || null,
            // La prima foto come avatar, se c'è.
            avatar_url: (p?.photos && p.photos.length > 0 ? p.photos[0] : p?.avatar_url) || null,
            bio: p?.bio || null,
          },
        };
      });
    },
  });
  /** Lo stato nuovo SUBITO, prima della risposta del tempo reale. */
  const segnaStato = (appId: string, status: string) =>
    queryClient.setQueryData<Application[]>(chiaveCandidati, (v) => v?.map((a) => (a.id === appId ? { ...a, status } : a)));

  const handleJobClick = (job: Annuncio) => {
    setSelectedJob(job);
  };

  /* «?annuncio=<id>»: da una notifica (nuove candidature, in scadenza,
     scaduto) si apre quell'annuncio. Si toglie subito dall'indirizzo, e lo si
     apre appena la lista c'è. `location.key`: la pagina resta montata (§25). */
  const location = useLocation();
  const daAprire = useRef<string | null>(null);
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('annuncio');
    if (!id) return;
    daAprire.current = id;
    navigate('/annunci', { replace: true });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);
  useEffect(() => {
    const id = daAprire.current;
    const job = id ? jobs.find((j) => j.id === id) : undefined;
    if (!job) return;
    daAprire.current = null;
    setSelectedJob(job);
  }, [jobs, location.key]);

  const handleBack = () => {
    setHoTrovatoAperta(false);
    setSelectedJob(null);
  };

  const handleReject = async (app: Application) => {
    setProcessingAppId(app.id);
    try {
      const { error } = await supabase
        .from('applications')
        .update({ status: 'rejected' })
        .eq('id', app.id);

      if (error) throw error;

      segnaStato(app.id, 'rejected');
      await queryClient.invalidateQueries({ queryKey: ['applications'] });
      fetchJobs();
      toast.success('Candidatura rifiutata', { duration: 1500 });
    } catch (error) {
      console.error('Error rejecting application:', error);
      toast.error('Errore nel rifiutare la candidatura', { duration: 1500 });
    } finally {
      setProcessingAppId(null);
    }
  };

  const handleAccept = async (app: Application) => {
    if (!user || !selectedJob) return;
    setProcessingAppId(app.id);

    try {
      // 1. Update application status
      const { error: updateError } = await supabase
        .from('applications')
        .update({ status: 'accepted' })
        .eq('id', app.id);

      if (updateError) throw updateError;
      // Tornando dalla chat la candidatura dice già «Accettato».
      segnaStato(app.id, 'accepted');

      // 2. La chat della COPPIA (una sola per attività e studente, 15
      //    novembre): se esiste già, passa a questo lavoro con un timbro
      //    «Nuovo lavoro: …»; se no nasce. La decide il database
      //    (`apri_chat`, migration 20261115120000_una_chat_per_coppia).
      const { data: chatId, error: chatError } = await supabase.rpc('apri_chat', { p_candidatura: app.id });
      if (chatError || !chatId) throw chatError ?? new Error('chat non aperta');

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['applications'] }),
        queryClient.invalidateQueries({ queryKey: ['chats'] }),
      ]);
      fetchJobs();

      toast.success('Candidatura accettata! Apri la chat...', { duration: 1500 });
      navigate(`/messaggi?chat=${chatId}`);
    } catch (error) {
      console.error('Error accepting application:', error);
      // Un blocco fra le due persone (migration 20261204140000): non si dice
      // chi ha bloccato chi.
      if (erroreBloccato(error)) toast.error('Non puoi più accettare questa candidatura', { duration: 1900 });
      // Tenuta da parte, ha detto «Non mi interessa» (24 dicembre).
      else if (String((error as { message?: string })?.message).includes('non_ricontattabile')) toast.error('Questa persona ha chiesto di non essere ricontattata', { duration: 2300 });
      else toast.error('Errore nell\'accettare la candidatura', { duration: 1500 });
    } finally {
      setProcessingAppId(null);
    }
  };

  /* DA PARTE (24 dicembre), anche su un annuncio passato: la persona lo sa e
     può dire di no. */
  const { data: tenute = [] } = useDaParte(user?.id);
  const cambiaDaParte = async (app: Application, tieni: boolean) => {
    setProcessingAppId(app.id);
    try {
      if (!tieni) await togliDaParte(app.applicant.id);
      else if (!(await mettiDaParte(app.id))) {
        toast.error('Questa persona ha chiesto di non essere ricontattata', { duration: 2300 });
        return;
      }
      rileggiProposte(queryClient);
      toast.success(tieni ? 'Da parte: la ritrovi in bacheca' : 'Non è più da parte', { duration: 1900 });
    } catch (error) {
      console.error('[Politask] da parte', error);
      toast.error(erroreBloccato(error) ? 'Non puoi tenere da parte questa persona' : 'Qualcosa è andato storto, riprova', { duration: 1900 });
    } finally {
      setProcessingAppId(null);
    }
  };

  const handleDeleteSuccess = () => {
    setDeletingJob(null);
    setSelectedJob(null);
    fetchJobs();
    toast.success('Annuncio eliminato!', { duration: 1500 });
  };

  const dialoghi = (
    <>
      <DeleteJobDialog
        job={deletingJob}
        isOpen={!!deletingJob}
        onClose={() => setDeletingJob(null)}
        onSuccess={handleDeleteSuccess}
      />
    </>
  );

  /* ---------------- LA PAGINA DI UN ANNUNCIO: le candidature ---------------- */
  if (selectedJob) {
    const eAttivo = attivo(selectedJob);
    const stato = eAttivo ? testoScadenza(selectedJob) : quandoPassato(selectedJob);
    /* Chi aspetta ancora qualcosa da questo annuncio, e chi ci ha lavorato
       (23 dicembre). Con qualcuno in attesa il bottone è «Ho trovato», e
       «Elimina» non c'è: cancellava le candidature senza dirlo a nessuno.
       Con un lavoro di mezzo non c'è mai: il database lo rifiuta. */
    const inAttesa = applications.filter((a) => a.status === 'pending');
    const accettate = applications.filter((a) => a.status === 'accepted' && !a.inBacheca);
    const daChiudere = inAttesa.length + accettate.length > 0;
    const persona = (a: Application) => ({
      applicationId: a.id,
      id: a.applicant.id,
      nome: a.applicant.full_name || 'Utente',
      foto: a.applicant.avatar_url,
    });
    const rispondiamoNoi = eAttivo ? null : rispostaAutomatica(selectedJob);
    const conLavoro = applications.some((a) => a.inBacheca || a.status === 'hired' || a.status === 'completed');
    /* Con delle candidature «Elimina» torna due settimane dopo la scadenza:
       prima toglierebbe dal telefono di chi si è candidato la risposta appena
       arrivata (la lettera dura 14 giorni, `GIORNI_LETTERA`). */
    const risposteLette = (scadenzaDi(selectedJob)?.getTime() ?? 0) < Date.now() - GIORNI_LETTERA * 86_400_000;
    const eliminabile = !loadingApplications && !daChiudere && !conLavoro && (applications.length === 0 || risposteLette);
    return (
      <div className="flex flex-col h-full bg-background">
        <Header />

        <main ref={rifScorrimento} className="flex-1 px-4 pb-4 overflow-y-auto">
          <div className="flex items-start gap-3 mb-3">
            <TesseraIndietro onClick={handleBack} />
            <div className="min-w-0 flex-1 pt-1">
              <h2 className="titolo-sezione text-[22px] leading-tight">{selectedJob.title}</h2>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-soft">
                {eAttivo && <OrologioIcon className="h-4 w-4 shrink-0" />}
                {eAttivo ? `Sulla mappa · ${stato.toLowerCase()}` : stato}
              </p>
            </div>
          </div>

          {/* Le azioni sull'annuncio stanno qui, non su ogni riga dell'elenco.
              Modifica solo se è ancora sulla mappa. Misura normale (44 px):
              sotto quella il bottone vuoto non ha il contorno disegnato. */}
          {/* Due metà uguali, allineate al contenuto (Atlante, 20: «decentrati
              male, stortini» — un bottone col contorno e uno senza, di
              larghezze diverse, appesi a sinistra). Senza «Modifica» (annuncio
              passato), «Elimina» prende tutta la riga. */}
          {daChiudere && (
            <Button size="lg" className={cn('mb-2 w-full', theme.btnFilled)} onClick={() => setHoTrovatoAperta(true)}>
              <SpuntaIcon className="h-5 w-5" />
              {accettate.length > 0 ? 'Ho trovato' : eAttivo ? "Togli l'annuncio dalla mappa" : 'Rispondi a tutti'}
            </Button>
          )}
          {(eAttivo || eliminabile) && (
          <div className={cn('mb-4 grid gap-2', eAttivo && eliminabile ? 'grid-cols-2' : 'grid-cols-1')}>
            {eAttivo && (
              <Button variant="outline" onClick={() => navigate(`/create-job?modifica=${selectedJob.id}`)}>
                <PennaIcon className="h-4 w-4" />
                Modifica
              </Button>
            )}
            {eliminabile && (
            <Button
              variant="outline"
              className="text-danger hover:bg-danger-soft hover:text-danger"
              onClick={() => setDeletingJob(selectedJob)}
            >
              <BidoneIcon className="h-4 w-4" />
              Elimina
            </Button>
            )}
          </div>
          )}

          {!eAttivo && applications.some((a) => a.status === 'pending') && (
            /* La nota è un post-it (18 novembre): è un promemoria, non un dato. */
            <PostIt seme={`passato-${selectedJob.id}`} staccabile className="mb-5 ml-1 max-w-[236px]">
              {rispondiamoNoi
                ? `Rispondi tu a chi si è candidato, o ${ilGiorno(rispondiamoNoi.toISOString())} lo facciamo noi con un grazie`
                : 'Non è più sulla mappa, ma a chi si è candidato puoi ancora rispondere'}
            </PostIt>
          )}

          <h3 className="titolo-mini mb-2">Candidature</h3>

          {loadingApplications ? (
            <div className="flex items-center justify-center py-12">
              <Ventose className="h-8 w-8 text-muted-foreground" />
            </div>
          ) : applications.length === 0 ? (
            <div className="text-center py-10">
              <XIcon className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
              <h3 className="titolo-vuoto mb-1">Nessuna candidatura</h3>
              <p className="text-sm text-muted-foreground">
                {eAttivo ? 'Ti avvisiamo appena qualcuno si candida.' : 'Nessuno si è candidato a questo annuncio.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {applications.map((app) => (
                <CartaCard key={app.id} seme={app.id} className="p-4">
                  <div
                    className="flex items-center gap-4 cursor-pointer touch-feedback"
                    onClick={() => navigate(`/profile/${app.applicant.id}`)}
                  >
                    <Avatar seme={app.applicant.id} className="h-14 w-14">
                      <AvatarImage src={app.applicant.avatar_url || undefined} />
                      <AvatarFallback className={`${theme.accentBg} ${theme.primaryText} font-semibold`}>
                        {(app.applicant.full_name || 'U')[0].toUpperCase()}
                      </AvatarFallback>
                    </Avatar>

                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold truncate">
                        {app.applicant.full_name || 'Utente'}
                      </h4>
                      {app.applicant.bio && (
                        <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
                          {app.applicant.bio}
                        </p>
                      )}
                    </div>
                    <FreccettaIcon className="h-5 w-5 shrink-0 text-muted-foreground" />
                  </div>

                  <div className="mt-4 flex items-center justify-between">
                    {app.status === 'pending' ? (
                      <div className="flex items-center gap-2 w-full">
                        <Button
                          onClick={() => handleReject(app)}
                          disabled={processingAppId === app.id}
                          variant="outline"
                          className="flex-1 touch-feedback"
                        >
                          {processingAppId === app.id ? (
                            <Ventose className="h-4 w-4" />
                          ) : (
                            <>
                              <XIcon className="h-3.5 w-3.5 text-ink-soft" />
                              Rifiuta
                            </>
                          )}
                        </Button>
                        <Button
                          onClick={() => handleAccept(app)}
                          disabled={processingAppId === app.id}
                          className={cn('flex-1 touch-feedback', theme.btnFilled)}
                        >
                          {processingAppId === app.id ? (
                            <Ventose className="h-4 w-4" />
                          ) : (
                            <>
                              <SpuntaIcon className="h-4 w-4" />
                              Accetta
                            </>
                          )}
                        </Button>
                      </div>
                    ) : (
                      <div className="w-full">
                        <div className="flex justify-center">
                          <StatusBadge
                            stato={
                              app.status !== 'rejected' || !app.esito_motivo
                                ? app.status
                                : app.esito_motivo === 'scaduto' ? 'senza_risposta' : 'non_scelta'
                            }
                          />
                        </div>
                        {/* Chi non è stato scelto si può ripescare (24 dicembre):
                            subito, scrivendogli, o tenendolo da parte. */}
                        {app.status === 'rejected' && (
                          <div className="mt-3 grid grid-cols-2 gap-2">
                            <Button variant="outline" className="px-2" disabled={processingAppId === app.id} onClick={() => handleAccept(app)}>
                              Ricontatta
                            </Button>
                            {tenute.some((d) => d.workerId === app.applicant.id) ? (
                              <Button className="bg-employer-50 px-2 text-employer-800" aria-pressed disabled={processingAppId === app.id} onClick={() => cambiaDaParte(app, false)}>
                                <SpuntaIcon className="h-4 w-4" />
                                Da parte
                              </Button>
                            ) : (
                              <Button variant="outline" className="px-2" aria-pressed={false} disabled={processingAppId === app.id} onClick={() => cambiaDaParte(app, true)}>
                                Tieni da parte
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </CartaCard>
              ))}
            </div>
          )}
        </main>
        <SchedaHoTrovato
          annuncio={{ id: selectedJob.id, title: selectedJob.title, sullaMappa: eAttivo }}
          aperta={hoTrovatoAperta}
          accettate={accettate.map(persona)}
          inAttesa={inAttesa.map(persona)}
          onChiudi={() => setHoTrovatoAperta(false)}
          onFatto={(assunte) => {
            setHoTrovatoAperta(false);
            // Il cartellino appena nato: lì si scrivono giorni e paga.
            if (assunte > 0) navigate('/messaggi?vista=bacheca');
          }}
        />
        {dialoghi}
      </div>
    );
  }

  /* ---------------- L'ELENCO ---------------- */
  return (
    <div className="h-full">
      <div className="flex flex-col h-full bg-background">
        <Header />

        <main ref={rifScorrimento} className="flex-1 px-4 pb-6 overflow-y-auto">
          <h2 className="titolo-sezione mb-3">I tuoi annunci</h2>

          {/* L'azione principale della pagina: grande, a tutta larghezza. */}
          <Button size="lg" className={cn('mb-6 w-full', theme.btnFilled)} onClick={() => navigate('/create-job')}>
            <PiuIcon className="h-5 w-5" />
            Pubblica un annuncio
          </Button>

          {loading ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <CartaCard key={i} seme={`scheletro-${i}`} className="p-4 animate-pulse">
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 rounded-2xl bg-muted" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 w-3/4 rounded bg-muted" />
                      <div className="h-3 w-1/2 rounded bg-muted" />
                    </div>
                  </div>
                </CartaCard>
              ))}
            </div>
          ) : jobs.length === 0 ? (
            <div className="py-8 text-center">
              <TesseraIcona icona={AnnunciIcon} misura="lg" className="mx-auto mb-4" />
              <h3 className="titolo-vuoto mb-1">Nessun annuncio</h3>
              <p className="mx-auto max-w-[280px] text-sm text-muted-foreground">
                Resta sulla mappa 7 giorni, e ti avvisiamo a ogni candidatura.
              </p>
            </div>
          ) : (
            <>
              {/* ---- ATTIVI ---- */}
              <section className="mb-7">
                <h3 className="titolo-mini mb-2">
                  Sulla mappa <span className="text-ink-soft">· {attivi.length}</span>
                </h3>
                {attivi.length === 0 ? (
                  <p className="text-sm text-ink-soft">Nessun annuncio sulla mappa in questo momento.</p>
                ) : (
                  <div className="space-y-3">
                    {attivi.map((job) => (
                      <CardAttivo key={job.id} job={job} onClick={() => handleJobClick(job)} />
                    ))}
                  </div>
                )}
              </section>

              {/* ---- PASSATI ---- */}
              {passati.length > 0 && (
                <section>
                  <h3 className="titolo-mini mb-2">
                    Passati <span className="text-ink-soft">· {passati.length}</span>
                  </h3>
                  <CartaCard seme="annunci-passati" className="px-4 py-1">
                    {passati.slice(0, passatiVisibili).map((job, i) => (
                      <button
                        key={job.id}
                        type="button"
                        onClick={() => handleJobClick(job)}
                        className={cn(
                          'flex w-full items-center gap-3 py-3 text-left active:opacity-60',
                          i > 0 && 'linea-divisoria-sottile'
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="titolo-mini line-clamp-2 text-[17px] leading-snug">{job.title}</p>
                          {/* Su un annuncio PASSATO niente «da vedere» (Tommaso, 29
                              novembre): contava le candidature senza risposta, non
                              quelle non viste, e su un annuncio finito non chiede
                              più niente. Resta solo quante ne sono arrivate. */}
                          <p className="mt-0.5 text-[13px] leading-snug text-ink-soft">
                            {quandoPassato(job)} · {job.candidature > 0 ? candidature(job.candidature) : 'nessuna candidatura'}
                          </p>
                        </div>
                        <FreccettaIcon className="h-5 w-5 shrink-0 text-muted-foreground" />
                      </button>
                    ))}
                    {passati.length > passatiVisibili && (
                      <button
                        type="button"
                        onClick={() => setPassatiVisibili((n) => n + PASSATI_ALLA_VOLTA)}
                        className="linea-divisoria-sottile w-full py-3 text-center text-sm font-medium text-employer-800 active:opacity-60"
                      >
                        Mostra altri {Math.min(PASSATI_ALLA_VOLTA, passati.length - passatiVisibili)}
                      </button>
                    )}
                  </CartaCard>
                </section>
              )}
            </>
          )}
        </main>

        {dialoghi}
      </div>
    </div>
  );
};

/** Un annuncio sulla mappa: mestiere, titolo intero, quanto manca, candidature. */
function CardAttivo({ job, onClick }: { job: Annuncio; onClick: () => void }) {
  const Icona = getJobIconFromTags(job.tags);
  const scade = scadenzaDi(job);
  const urgente = !!scade && scade.getTime() - Date.now() < ORE_URGENTE * 3600_000;
  return (
    <CartaCard
      come="button"
      seme={job.id}
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 p-3.5 text-left touch-feedback"
    >
      <TesseraIcona icona={Icona} />
      <div className="min-w-0 flex-1">
        <h3 className="titolo-mini line-clamp-2 text-[17px] leading-snug">{job.title}</h3>
        <p
          className={cn(
            'mt-1 flex items-center gap-1 text-[13px]',
            urgente ? 'font-medium text-warning-soft-foreground' : 'text-ink-soft'
          )}
        >
          <OrologioIcon className="h-3.5 w-3.5 shrink-0" />
          {testoScadenza(job)}
        </p>
        {/* «In attesa», non «da vedere»: sono le candidature a cui non hai
            ancora risposto, non quelle che non hai aperto (non lo sappiamo). */}
        {job.daVedere > 0 && (
          <p className="mt-0.5 text-[13px] font-semibold text-employer-800">
            {job.daVedere} in attesa di risposta
          </p>
        )}
      </div>
      {/* Il numero che si cerca scorrendo: in colonna sua, grande. */}
      <div className="flex shrink-0 flex-col items-center px-1">
        <span className="font-[Shinjo,Outfit,sans-serif] text-[26px] leading-none text-employer-800 [font-synthesis:none]">
          {job.candidature}
        </span>
        <span className="mt-1 text-[11px] text-ink-soft">{job.candidature === 1 ? 'candidatura' : 'candidature'}</span>
      </div>
    </CartaCard>
  );
}

export default Annunci;
