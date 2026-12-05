import { Header } from "@/components/layout/Header";
import { XIcon, DocumentoIcon, AnnunciIcon, CuoreIcon } from "@/components/icons/uiIcons";
import { useState, useEffect, useMemo, useRef } from "react";
import { useMemoriaScorrimento } from "@/hooks/useMemoriaScorrimento";
import { useAuth } from "@/hooks/useAuth";
import { useUser } from "@/contexts/UserContext";
import { useAppTheme } from "@/hooks/useAppTheme";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { JobDetailsSheet } from "@/components/map/JobDetailsSheet";
import { getJobIconFromTags } from "@/lib/jobIcons";
import { useOpenJobs, useEmployerJobs, Job } from "@/hooks/useJobs";
import { useUserApplications } from "@/hooks/useApplications";
import { JobCardSkeletonList } from "@/components/skeletons/JobCardSkeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ApplicationCardSkeleton } from "@/components/applications/ApplicationCard";
import { CartaCandidatura, LetteraRisposta } from "@/components/applications/LetteraCandidatura";
import { SEZIONE, chiaveLettera, letteraChiusa, statoBusta, type Sezione, type StatoBusta } from "@/lib/statoCandidatura";
import { lettereAperte, segnaAperta } from "@/lib/lettere";
import { quartiereDi } from "@/lib/quartiere";
import { CartaCard } from "@/components/ui/CartaCard";
import { TesseraIcona } from "@/components/ui/Tessera";
import { inEvidenza, ordinaAnnunci, type Pertinenza } from "@/lib/potenziamento";
import { registraVista } from "@/lib/statisticheAnnunci";
import { useScheda } from "@/hooks/useScheda";
import { cn } from "@/lib/utils";


const Lista = () => {
  const { user } = useAuth();
  /* ⚠️ Il profilo da UserContext, NON da `useProfile()`: quello lo rileggeva
     dal database a ogni montaggio, cioe' a ogni ritorno sulla tab
     (PageTransition smonta le pagine). Intanto la lista mostrava lo
     scheletro, e la query dei lavori — che dipende dai tag — partiva solo
     dopo: scheletro → contenuto a ogni visita. Qui serve solo `tags`, e
     UserContext ce l'ha gia' in memoria (e aggiornato quando cambiano). */
  const { profile, loading: profileLoading } = useUser();
  const { isEmployer } = useAppTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  /* La linguetta sta nell'indirizzo (`?vista=candidature`, 5 dicembre), come
     la Bacheca in Messaggi: la notifica «ha risposto» porta qui, e la barra in
     basso ritrova la linguetta lasciata (lib/schede.ts). */
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("vista") === "candidature" ? "applications" : "explore";
  const setActiveTab = (v: string) =>
    setSearchParams(v === "applications" ? { vista: "candidature" } : {}, { replace: true });
  // Esplora e Candidature ricordano ognuna la sua posizione (5 dicembre).
  const rifScorrimento = useMemoriaScorrimento(activeTab);

  // Ritorno dal profilo di chi ha pubblicato: si riapre la scheda. A ogni
  // arrivo, non al montaggio: la pagina resta montata (layout/Schede.tsx).
  useEffect(() => {
    const returnJob = location.state?.returnJob;
    if (returnJob) {
      setSelectedJob(returnJob);
      setIsDetailsOpen(true);
      navigate({ pathname: location.pathname, search: location.search }, { replace: true, state: null });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);

  const userTags = profile?.tags || [];
  const employerJobsQuery = useEmployerJobs(isEmployer ? user?.id : undefined);
  const workerJobsQuery = useOpenJobs(!isEmployer && userTags.length > 0 ? userTags : undefined);
  const { data: jobsGrezzi = [], isLoading } = isEmployer ? employerJobsQuery : workerJobsQuery;
  /* L'ordine per lo studente (lib/potenziamento.ts): i potenziati PERTINENTI
     per primi, poi gli altri; dentro, distanza dal suo quartiere e data.
     L'employer vede i suoi annunci come arrivano. */
  const pertinenza = useMemo<Pertinenza | undefined>(
    () => (isEmployer ? undefined : { tagsStudente: profile?.tags, quartiereStudente: profile?.neighborhood }),
    [isEmployer, profile?.tags, profile?.neighborhood]
  );
  const jobs = useMemo(() => (pertinenza ? ordinaAnnunci(jobsGrezzi, pertinenza) : jobsGrezzi), [jobsGrezzi, pertinenza]);
  const { data: applications = [], isLoading: applicationsLoading } = useUserApplications(
    !isEmployer ? user?.id : undefined
  );
  const loading = profileLoading || isLoading;

  const handleJobClick = (job: Job) => {
    setSelectedJob(job);
    setIsDetailsOpen(true);
  };

  return (
    <div className="h-full">
      <div className="flex flex-col h-full bg-background">
        <Header title="Lista" titleColor="text-primary" />

        <main ref={rifScorrimento} className="flex-1 px-4 pb-4 overflow-y-auto">
          {/* Tabs for Workers only */}
          {!isEmployer ? (
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              {/* ⚠️ La scheda ATTIVA usa l'inchiostro, non l'arancione.
                  Nel resto dell'app l'arancione vuol dire "azione": metterlo
                  sulla scheda in cui ti trovi gia' dice la cosa sbagliata.
                  Qui lo stato lo portano il FOGLIO rialzato e il peso del
                  testo — la posizione, non la tinta.

                  ⚠️ Tolto il contatore delle candidature: mostrava il TOTALE,
                  che non chiede niente a nessuno, ma un pallino accanto a
                  un'etichetta promette una novita'. Acceso sempre, smette di
                  essere guardato — e quando ci sara' davvero qualcosa di nuovo
                  non si notera'. Da rimettere quando esistera' lo stato
                  "aggiornata da quando l'hai vista": allora dira' "2 novita'"
                  e varra' la pena.

                  La sagoma sta sulla PISTA e non sulla linguetta: mascherare
                  entrambe farebbe tagliare la seconda dalla prima agli estremi. */}
              {/* Le linguette restano IN ALTO mentre la lista scorre (5 dicembre):
                  dentro l'area che scorre sparivano, e per cambiare linguetta si
                  doveva prima risalire — la posizione di ognuna non sarebbe servita
                  (`useMemoriaScorrimento`). Il fondo copre ciò che ci passa sotto. */}
              <div className="sticky top-0 z-20 -mx-4 bg-background px-4 pb-4">
                <TabsList className="w-full h-12 p-1 bg-muted sagoma-quartiere rounded-[19px]">
                  <TabsTrigger
                    value="explore"
                    className="linguetta flex-1 h-full rounded-[15px] font-[Shinjo,Outfit,sans-serif] [font-synthesis:none] tracking-[-0.04em] text-[15px] text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm transition-all duration-200"
                  >
                    Esplora
                  </TabsTrigger>
                  <TabsTrigger
                    value="applications"
                    className="linguetta flex-1 h-full rounded-[15px] font-[Shinjo,Outfit,sans-serif] [font-synthesis:none] tracking-[-0.04em] text-[15px] text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm transition-all duration-200"
                  >
                    Candidature
                  </TabsTrigger>
                </TabsList>
              </div>

              <TabsContent value="explore" className="mt-0 focus-visible:outline-none">
                <h2 className="titolo-sezione mb-3">
                  Impieghi per te
                </h2>
                <JobsList 
                  jobs={jobs} 
                  loading={loading} 
                  isEmployer={isEmployer} 
                  hasTags={userTags.length > 0} 
                  onJobClick={handleJobClick} 
                  pertinenza={pertinenza}
                  contaViste
                />
              </TabsContent>

              <TabsContent value="applications" className="mt-0 focus-visible:outline-none">
                <h2 className="titolo-sezione mb-3">
                  Stato candidature
                </h2>
                <ApplicationsList 
                  applications={applications} 
                  loading={applicationsLoading} 
                  userId={user?.id || ""} 
                />
              </TabsContent>
            </Tabs>
          ) : (
            <>
              <h2 className="titolo-sezione mb-3">
                I tuoi Annunci
              </h2>
              <JobsList 
                jobs={jobs} 
                loading={loading} 
                isEmployer={isEmployer} 
                hasTags={userTags.length > 0} 
                onJobClick={handleJobClick} 
              />
            </>
          )}
        </main>

        <JobDetailsSheet
          job={selectedJob ? {
            ...selectedJob,
            lat: selectedJob.lat || 0,
            lng: selectedJob.lng || 0,
            schedule: selectedJob.schedule || undefined,
            tags: selectedJob.tags || undefined,
            profiles: selectedJob.profiles || undefined,
          } : null}
          isOpen={isDetailsOpen}
          onClose={() => setIsDetailsOpen(false)}
          showMiniMap={true}
        />
      </div>
    </div>
  );
};

interface JobsListProps {
  jobs: Job[];
  loading: boolean;
  isEmployer: boolean;
  hasTags: boolean;
  onJobClick: (job: Job) => void;
  /**
   * Cosa dire sotto il titolo: la ZONA (in Lista, dove la mappa non c'è) o
   * l'ATTIVITÀ (nella lista di una zona della mappa, dove il quartiere è già
   * nel titolo e ripeterlo su ogni card non direbbe niente), o l'ORARIO
   * (nella scheda di un locale: zona e attività sono le stesse per tutti).
   */
  sottoTitolo?: "zona" | "attivita" | "orario";
  /** Annunci che corrispondono alla ricerca della mappa: tessera nei colori del pin evidenziato. */
  evidenziati?: Set<string>;
  /** Chi guarda (lo studente): decide quali potenziati sono «In evidenza». */
  pertinenza?: Pertinenza;
  /** Conta le viste per i dati del test (lib/statisticheAnnunci.ts). */
  contaViste?: boolean;
}

export function JobsList({ jobs, loading, isEmployer, hasTags, onJobClick, sottoTitolo = "zona", evidenziati, pertinenza, contaViste = false }: JobsListProps) {
  /* LE VISTE: una card è vista quando è sullo schermo per più di metà, e la
     sua scheda è quella in vista. ⚠️ Una scheda nascosta (layout/Schede.tsx)
     resta al suo posto, e per l'IntersectionObserver le sue card sono
     «sullo schermo»: per questo si guarda anche `visibile`. */
  const { visibile } = useScheda();
  const contenitore = useRef<HTMLDivElement>(null);
  const sulloSchermo = useRef(new Set<string>());
  const visibileRif = useRef(visibile);
  visibileRif.current = visibile;
  useEffect(() => {
    const el = contenitore.current;
    if (!contaViste || !el) return;
    const io = new IntersectionObserver(
      (voci) => {
        for (const v of voci) {
          const id = (v.target as HTMLElement).dataset.annuncio!;
          if (v.isIntersecting) sulloSchermo.current.add(id);
          else sulloSchermo.current.delete(id);
        }
        if (visibileRif.current) sulloSchermo.current.forEach(registraVista);
      },
      { threshold: 0.5 }
    );
    el.querySelectorAll("[data-annuncio]").forEach((c) => io.observe(c));
    return () => io.disconnect();
  }, [contaViste, jobs, loading]);
  useEffect(() => {
    if (contaViste && visibile) sulloSchermo.current.forEach(registraVista);
  }, [contaViste, visibile]);

  if (loading) {
    return <JobCardSkeletonList count={5} />;
  }

  if (jobs.length === 0) {
    return <EmptyState isEmployer={isEmployer} hasTags={hasTags} />;
  }

  /* LA CARD DELL'ANNUNCIO IN LISTA — tessera col mestiere, titolo, e una
     riga «zona · paga» (Tommaso, 21 ottobre: «tante informazioni messe male
     ed evitabili»). Il resto (tag, orario, descrizione) sta nella scheda che
     si apre toccandola. Qui restano le tre domande con cui si sceglie su cosa
     toccare: che lavoro è, dove (in Lista la mappa non c'è a dirlo), quanto
     paga (il secondo criterio: senza, per confrontare bisognerebbe aprirli
     tutti). Tolti: i tag (l'icona dice già il mestiere), l'orario, il «ieri»
     (la lista è già dalla più recente).
     La paga sta A DESTRA, in colonna sua (Tommaso: «a sinistra pieno, a
     destra bianco, sbilanciato»): è anche il posto dove l'occhio la cerca
     scorrendo, come il prezzo su Subito o la paga su Indeed, e i valori si
     confrontano in colonna invece che in mezzo a una frase.
     ⚠️ Prima la paga era «€ 9€/h» — l'euro due volte, perché il campo è
     libero e spesso lo contiene già — e in arancio pastello a ~1,9:1. */
  return (
    <div ref={contenitore} className="space-y-3 card-tilt">
      {jobs.map((job) => {
        const Icon = getJobIconFromTags(job.tags);
        // Potenziato E pertinente per chi guarda: bordo arancio e etichetta.
        const evidenza = !!pertinenza && inEvidenza(job, { ...pertinenza, corrispondenti: evidenziati });
        const zona =
          sottoTitolo === "attivita"
            ? job.profiles?.full_name || null
            : sottoTitolo === "orario"
              ? job.schedule || null
              : quartiereDi(job) || ((job.lat && job.lng) ? "Genova" : null);

        return (
          <CartaCard
            key={job.id}
            seme={job.id}
           
            data-annuncio={job.id}
            className="flex cursor-pointer items-center gap-3 p-3.5 touch-feedback"
            onClick={() => onJobClick(job)}
          >
            {/* IN EVIDENZA = la tessera nell'arancio chiaro + l'etichetta, non
                più il contorno arancione spesso (Tommaso, Atlante 17
                novembre: «bruttino»). La paga resta nell'arancio SCURO: il
                chiaro come testo non si legge (~1,9:1). */}
            <TesseraIcona icona={Icon} evidenziata={evidenza || evidenziati?.has(job.id)} />
            <div className="min-w-0 flex-1">
              <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug">{job.title}</h3>
              {zona && <p className="mt-0.5 truncate text-[13px] text-muted-foreground">{zona}</p>}
            </div>
            {(job.price || evidenza) && (
              /* L'etichetta sta nell'angolo in alto, sopra la paga: nella
                 stessa colonna non la copre mai, a qualunque altezza. */
              <div className="flex max-w-[38%] shrink-0 flex-col items-end gap-1.5">
                {evidenza && <EtichettaInEvidenza />}
                {job.price && (
                  /* Nell'inchiostro del RUOLO di chi guarda: era sempre
                     arancio, anche nell'app blu dell'employer. */
                  <p className={cn("text-right text-[15px] font-semibold leading-snug line-clamp-2", isEmployer ? "text-employer-800" : "text-primary-strong")}>
                    {job.price}
                  </p>
                )}
              </div>
            )}
          </CartaCard>
        );
      })}
    </div>
  );
}

/** «In evidenza»: l'arancio di brand pieno con l'inchiostro sopra (6,45:1). */
export function EtichettaInEvidenza() {
  return (
    <span className="sagoma-chip whitespace-nowrap rounded-full bg-brand-orange px-2 py-0.5 text-[11px] font-semibold leading-tight text-ink">
      In evidenza
    </span>
  );
}

interface ApplicationsListProps {
  applications: import("@/hooks/useApplications").Application[];
  loading: boolean;
  userId: string;
}

function ApplicationsList({ applications, loading, userId }: ApplicationsListProps) {
  if (loading) {
    return (
      <div className="space-y-3">
        {[...Array(3)].map((_, i) => (
          <ApplicationCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (applications.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <TesseraIcona icona={DocumentoIcon} misura="lg" className="mb-4" />
        <h3 className="titolo-vuoto mb-2">Nessuna candidatura</h3>
        <p className="text-muted-foreground text-sm max-w-xs">
          Non hai ancora inviato candidature. Esplora gli annunci e candidati!
        </p>
      </div>
    );
  }

  return <SezioniBuste applications={applications} userId={userId} />;
}

/** Le candidature in mucchi (29 novembre). In cima le RISPOSTE appena
 *  arrivate, come lettere chiuse (`LetteraRisposta`): aperte, restano lì
 *  aperte finché si resta nella pagina. Poi chi ti ha scelto — l'unica cosa
 *  che chiede di fare qualcosa —, quelle in attesa, le chiuse (piegate dopo
 *  le prime tre). Dentro, dalla più recente. */
type Application = import("@/hooks/useApplications").Application;

function SezioniBuste({ applications, userId }: { applications: Application[]; userId: string }) {
  const [tutteChiuse, setTutteChiuse] = useState(false);
  const [aperteOra, setAperteOra] = useState<ReadonlySet<string>>(() => new Set());
  const adesso = new Date();
  const giaAperte = lettereAperte();
  const lettere: { a: Application; stato: StatoBusta }[] = [];
  const per: Record<Sezione, { a: Application; stato: StatoBusta }[]> = { scelte: [], attesa: [], chiuse: [] };
  for (const a of applications) {
    const stato = statoBusta(a, adesso);
    if (aperteOra.has(chiaveLettera(a.id, stato)) || letteraChiusa(a, stato, giaAperte, adesso)) lettere.push({ a, stato });
    else per[SEZIONE[stato]].push({ a, stato });
  }
  const chiuseVisibili = tutteChiuse ? per.chiuse : per.chiuse.slice(0, 3);
  const titoli: Record<Sezione, string> = { scelte: "Ti hanno scelto", attesa: "In attesa", chiuse: "Chiuse" };

  const apri = (a: Application, stato: StatoBusta) => {
    segnaAperta(a.id, stato, a.status);
    setAperteOra((prima) => new Set(prima).add(chiaveLettera(a.id, stato)));
  };

  return (
    <div className="space-y-7">
      {lettere.length > 0 && (
        <section className="space-y-4">
          <h3 className="titolo-mini px-1">
            Ti hanno risposto <span className="text-ink-soft">· {lettere.length}</span>
          </h3>
          {lettere.map(({ a, stato }) => (
            <LetteraRisposta
              key={a.id}
              application={a}
              userId={userId}
              stato={stato}
              giaAperta={aperteOra.has(chiaveLettera(a.id, stato))}
              onAperta={() => apri(a, stato)}
            />
          ))}
        </section>
      )}
      {(["scelte", "attesa", "chiuse"] as Sezione[]).map((sezione) => {
        const elenco = sezione === "chiuse" ? chiuseVisibili : per[sezione];
        if (per[sezione].length === 0) return null;
        return (
          <section key={sezione} className="space-y-3">
            <h3 className="titolo-mini px-1">
              {titoli[sezione]} <span className="text-ink-soft">· {per[sezione].length}</span>
            </h3>
            {elenco.map(({ a, stato }) => (
              <CartaCandidatura key={a.id} application={a} userId={userId} stato={stato} />
            ))}
            {sezione === "chiuse" && per.chiuse.length > 3 && (
              <button
                type="button"
                onClick={() => setTutteChiuse((v) => !v)}
                className="w-full py-2 text-center text-sm font-semibold text-primary-strong active:opacity-60"
              >
                {tutteChiuse ? "Mostra meno" : per.chiuse.length - 3 === 1 ? "Mostra l'ultima" : `Mostra altre ${per.chiuse.length - 3}`}
              </button>
            )}
          </section>
        );
      })}
    </div>
  );
}

function EmptyState({ isEmployer, hasTags }: { isEmployer: boolean; hasTags: boolean }) {
  if (isEmployer) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <TesseraIcona icona={AnnunciIcon} misura="lg" className="mb-4" />
        <h3 className="titolo-vuoto mb-2">Nessun annuncio creato</h3>
        <p className="text-muted-foreground text-sm max-w-xs">
          Crea il tuo primo annuncio di lavoro per trovare lavoratori
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <TesseraIcona icona={hasTags ? XIcon : CuoreIcon} misura="lg" className="mb-4" />
      <h3 className="titolo-vuoto mb-2">
        {hasTags ? "Nessun lavoro trovato" : "Imposta i tuoi interessi"}
      </h3>
      <p className="text-muted-foreground text-sm max-w-xs mb-4">
        {hasTags 
          ? "Non ci sono lavori che corrispondono ai tuoi tag. Prova a modificarli o cerca sulla Mappa!" 
          : "Seleziona i tag nel tuo profilo per vedere i lavori personalizzati per te"
        }
      </p>
      <Link 
        to="/profilo" 
        className="px-4 py-2 bg-primary text-primary-foreground sagoma-chip rounded-full text-sm font-medium touch-feedback"
      >
        {hasTags ? "Modifica tag" : "Vai al profilo"}
      </Link>
    </div>
  );
}

export default Lista;
