import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Header } from "@/components/layout/Header";
import { BottomNav } from "@/components/layout/BottomNav";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { GalleryDialog } from "@/components/profile/GalleryDialog";
import { JobDetailsSheet } from "@/components/map/JobDetailsSheet";
import { OrologioIcon, IndietroIcon, StellaIcon, DocumentoIcon, FotoIcon, AnnunciAttiviIcon, MappaIcon, StoricoLavoriIcon, SegnalaIcon, BloccaIcon } from "@/components/icons/uiIcons";
import { GenericoIcon } from "@/components/icons/roleIcons";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useUser } from "@/contexts/UserContext";
import { getJobIconFromTags } from "@/lib/jobIcons";
import { TesseraIcona, TesseraIndietro } from "@/components/ui/Tessera";
import { LinkSocial } from "@/components/profile/LinkSocial";
import { Foglietto } from "@/components/ui/Foglietto";
import { SchedaSegnala } from "@/components/segnala/SchedaSegnala";
import { FinestraBlocca, type PersonaDaBloccare } from "@/components/blocchi/FinestraBlocca";
import { sbloccaEDillo, useStatoBlocco } from "@/hooks/useBlocchi";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { RecensioniRicevute } from "@/components/reviews/RecensioniRicevute";
import { mediaRecensioni, useRecensioniRicevute } from "@/hooks/useRecensioni";
import { FotoStampata } from "@/components/ui/FotoStampata";
import { RigheStorico } from "@/components/profile/RigheStorico";
import { numeroDa, Scotch, type StrisciaScotch } from "@/components/ui/Scotch";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { NomeConSegno } from "@/components/ui/SegnoVerificato";
import { MISURA_FOTO, ripiegaFoto, urlFoto } from "@/lib/foto";
import { useProfiloPubblico, type AnnuncioPubblico, type ProfiloPubblico } from "@/hooks/useProfiloPubblico";
import { CartaCard } from "@/components/ui/CartaCard";

// Tag durata usati prima della rinomina, ancora presenti su annunci vecchi

/* Le foto: il pezzo lungo in alto al centro, uno solo (Tommaso). Il
   disordine lo davano i pezzi in diagonale sugli angoli. */
const SCOTCH_FOTO: StrisciaScotch[] = [{ pezzo: "lungo", lato: "centro" }];

type Profile = ProfiloPubblico;
type Job = AnnuncioPubblico;

/** «3,5», non «3.5»: la virgola dei decimali, in italiano. */
const votoItaliano = (n: number) => n.toLocaleString("it-IT", { maximumFractionDigits: 1 });

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('it-IT', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

const PublicProfile = () => {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const { theme } = useAppTheme();
  const { isEmployer } = useUser();
  
  // In cache e precaricato dalla scheda dell'annuncio (hooks/useProfiloPubblico.ts).
  const { data: dati, isLoading: loading } = useProfiloPubblico(userId);
  const profile = dati?.profilo ?? null;
  const jobs = dati?.annunci ?? [];
  const completedJobs = dati?.conclusi ?? [];
  const { data: reviews = [] } = useRecensioniRicevute(profile?.role === "employer" ? userId : undefined);
  const reviewStats = mediaRecensioni(reviews);
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState(0);
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [isJobDetailsOpen, setIsJobDetailsOpen] = useState(false);
  const { user } = useAuth();
  /** Cosa si sta segnalando da qui: il profilo o una recensione (30 novembre). */
  const [segnala, setSegnala] = useState<{ tipo: "profilo" | "recensione"; id: string; descrizione: string } | null>(null);
  /** Blocca (4 dicembre): 'io' = l'ho bloccata io, e qui si sblocca. */
  const queryClient = useQueryClient();
  const { data: statoBlocco } = useStatoBlocco(userId);
  const [daBloccare, setDaBloccare] = useState<PersonaDaBloccare | null>(null);
  const [sbloccando, setSbloccando] = useState(false);

  const nextPhoto = () => {
    if (profile?.photos && profile.photos.length > 1) {
      setCurrentPhotoIndex((prev) => (prev + 1) % profile.photos.length);
    }
  };

  const prevPhoto = () => {
    if (profile?.photos && profile.photos.length > 1) {
      setCurrentPhotoIndex((prev) => (prev - 1 + profile.photos.length) % profile.photos.length);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-0 flex-1 flex-col bg-background">
        <Header showSearch={false} campanella={false} />
        <main className="flex-1 pb-[calc(5rem+max(env(safe-area-inset-bottom,0px),0.5rem)-0.5rem)] px-4">
          <div className="py-4 space-y-6">
            {/* Loading skeleton */}
            <div className="flex justify-center">
              <Skeleton className="w-32 h-32 rounded-full" />
            </div>
            <div className="text-center space-y-2">
              <Skeleton className="h-8 w-48 mx-auto" />
              <Skeleton className="h-4 w-32 mx-auto" />
            </div>
            <Skeleton className="h-32 w-full rounded-2xl" />
            <Skeleton className="h-48 w-full rounded-2xl" />
          </div>
        </main>
        <BottomNav />
      </div>
    );
  }

  // Un account eliminato resta come lapide (chat e recensioni lo citano):
  // il suo profilo non ha più niente da mostrare.
  if (!profile || profile.eliminato_il) {
    return (
      <div className="flex min-h-0 flex-1 flex-col bg-background">
        <Header showSearch={false} campanella={false} />
        <main className="flex-1 flex items-center justify-center px-4">
          <div className="text-center">
            <h2 className="titolo-vuoto mb-2">{profile ? "Account eliminato" : "Profilo non trovato"}</h2>
            <p className="text-muted-foreground mb-4">
              {profile ? "Questa persona ha eliminato il suo account." : "L'utente richiesto non esiste."}
            </p>
            <Button onClick={() => navigate(-1)}>
              <IndietroIcon className="w-4 h-4 mr-2" />
              Torna indietro
            </Button>
          </div>
        </main>
        <BottomNav />
      </div>
    );
  }

  const displayName = profile.full_name || "Utente";
  const initials = displayName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  const hasPhotos = profile.photos && profile.photos.length > 0;
  const avatarUrl = hasPhotos ? profile.photos[0] : profile.avatar_url;

  // Determine if viewing a worker or employer profile
  const isWorkerProfile = profile.role === "worker";
  // I PRIVATI mostrano solo il quartiere, le attività l'indirizzo. I WORKER
  // niente (1° dicembre, Tommaso): il loro quartiere serve solo a ordinare
  // gli annunci e alle notifiche, come dicono i Termini (art. 6.3).
  const privato = !isWorkerProfile && profile.tipo_employer === "privato";
  const luogo = isWorkerProfile ? null : privato ? profile.neighborhood : profile.address_text;
  const verifica = isWorkerProfile
    ? null
    : privato
      ? profile.identita_verificata
        ? null
        : ("privato_non_verificato" as const)
      : profile.piva_verificata
        ? ("attivita_verificata" as const)
        : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      <Header showSearch={false} campanella={false} />

      <main className="flex-1 pb-[calc(5rem+max(env(safe-area-inset-bottom,0px),0.5rem)-0.5rem)] overflow-y-auto">
        {/* Back Button */}
        <div className="px-4 py-2">
          <TesseraIndietro onClick={() => navigate(-1)} />
        </div>

        {/* Profile Header - CV Style */}
        <div className="px-4 pb-6">
          {/* Avatar - Large, Circular, Centered */}
          <div className="flex justify-center mb-4">
            {/* Cerchio imperfetto (ui/avatar): via il bordo bianco e l'ombra,
                che il ritaglio taglierebbe a tratti. */}
            {/* Lo scotch è un FRATELLO dell'avatar: il cerchio imperfetto è un
                ritaglio, e lo taglierebbe. Un pezzettino piccolo, al centro. */}
            <div className="relative">
              <Avatar seme={userId} className="w-32 h-32">
                <AvatarImage src={avatarUrl || undefined} alt={displayName} className="object-cover" />
                <AvatarFallback className={`${isWorkerProfile ? 'bg-accent text-primary-strong' : 'bg-employer-50 text-employer-800'} text-4xl font-bold`}>
                  {initials}
                </AvatarFallback>
              </Avatar>
              <Scotch pezzo="strappato" lato="centro" seme={numeroDa(userId || "avatar")} employer={!isWorkerProfile} scala={0.8} />
            </div>
          </div>

          {/* L'INTESTAZIONE: tre righe, non cinque (Tommaso, 24 ottobre). Erano
              nome, pillola del ruolo, indirizzo, sito e una fila di stelle,
              ognuno su una riga sua e centrato: un elenco, non un'intestazione.
              - Via la pillola «Employer»/«Worker»: a un profilo ci si arriva da
                un annuncio o da una candidatura, il ruolo lo si sa già (e lo
                dice il colore).
              - Voto e zona in UNA riga, come Airbnb e Google Maps: «★ 3,5 (6) ·
                piazza delle erbe». Una stella sola: col numero scritto, la fila
                di cinque ripeteva lo stesso dato. Toccandolo si va alle recensioni. */}
          <div className="text-center mb-4">
            {/* La verifica è un segno accanto al nome, non una pillola sotto
                (Tommaso, 26 ottobre). «Privato non verificato» resta scritto. */}
            {/* Il segno in linea, come l'ultima parola: un nome lungo va a
                capo e il segno lo segue, invece di restare a metà altezza. */}
            <h1 className="text-2xl font-bold leading-tight [overflow-wrap:anywhere]">
              <NomeConSegno
                nome={displayName}
                verificato={verifica === "attivita_verificata"}
                employer={!isWorkerProfile}
                classeSegno="h-6 w-6"
              />
            </h1>
            {verifica === "privato_non_verificato" && (
              <div><StatusBadge stato={verifica} className="mt-2" /></div>
            )}
            {(reviewStats || luogo) && (
              <p className="mt-2 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-muted-foreground">
                {reviewStats && !isWorkerProfile && (
                  <button
                    type="button"
                    onClick={() => document.getElementById("recensioni")?.scrollIntoView({ behavior: "smooth", block: "start" })}
                    aria-label={`${votoItaliano(reviewStats.avg)} su 5, ${reviewStats.count} recensioni: vai alle recensioni`}
                    className="inline-flex items-center gap-1 transition-opacity active:opacity-60"
                  >
                    <StellaIcon className="h-4 w-4 text-employer-800" />
                    <span className="font-semibold text-foreground">{votoItaliano(reviewStats.avg)}</span>
                    <span>({reviewStats.count})</span>
                  </button>
                )}
                {reviewStats && !isWorkerProfile && luogo && <span aria-hidden="true">·</span>}
                {luogo && (
                  <span className="inline-flex items-center gap-1">
                    <MappaIcon className="h-4 w-4 shrink-0" />
                    {luogo}
                  </span>
                )}
              </p>
            )}

            {/* Prima qui non c'erano: si scrivevano nell'onboarding e li vedeva
                solo il proprietario. Per un'attività il sito e l'Instagram sono
                il modo di capire chi è prima di candidarsi. */}
            <LinkSocial social={profile.social_links} employer={!isWorkerProfile} className="mt-1" />
          </div>
        </div>

        {/* Photo Gallery */}
        {profile.photos && profile.photos.length > 1 && (
          <div className="px-4 pb-6">
            <Foglietto seme="riquadro-foto" employer={!isWorkerProfile} scotch={[{ pezzo: "corto", lato: "sopraSx" }]}>
            <CartaCard seme="profilo-pubblico-0" className="p-5">
              <div className="flex items-center gap-2 mb-4">
                <FotoIcon className={`w-5 h-5 ${isWorkerProfile ? 'text-primary-strong' : 'text-employer-800'}`} />
                <h3 className="titolo-mini">Foto</h3>
                <span className="text-muted-foreground text-sm">({profile.photos.length})</span>
              </div>
              
              {/* Foto STAMPATE (ui/FotoStampata): ognuna storta a modo suo e
                  tenuta da un pezzo di scotch diverso. Più spazio fra le
                  righe: lo scotch esce sopra la foto. ⚠️ Il fuoco da tastiera
                  resta sul bottone, fuori dalla stampa. */}
              <div className="grid grid-cols-3 gap-x-3 gap-y-5 pt-2">
                {profile.photos.map((photo, index) => (
                  <button
                    key={index}
                    onClick={() => {
                      setGalleryIndex(index);
                      setIsGalleryOpen(true);
                    }}
                    aria-label={`Apri la foto ${index + 1}`}
                    className="block w-full rounded-xl transition-transform active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <FotoStampata
                      seme={photo}
                      employer={!isWorkerProfile}
                      scotch={SCOTCH_FOTO}
                    >
                      <img src={urlFoto(photo, MISURA_FOTO.miniatura)} onError={ripiegaFoto(photo)} alt={`Foto ${index + 1}`} className="h-full w-full object-cover" loading="lazy" decoding="async" />
                    </FotoStampata>
                  </button>
                ))}
              </div>
            </CartaCard>
            </Foglietto>
          </div>
        )}

        {/* Photo Gallery Dialog */}
        <GalleryDialog
          isOpen={isGalleryOpen}
          onClose={() => setIsGalleryOpen(false)}
          photos={profile.photos || []}
          currentIndex={galleryIndex}
          onIndexChange={setGalleryIndex}
          employer={!isWorkerProfile}
        />

        {isWorkerProfile && (
          <>
            {/* Sezione 1: Presentazione (Bio) */}
            <div className="px-4 pb-6">
              <Foglietto seme="presentazione" employer={false} scotch={[{ pezzo: "cortoB", lato: "sopraDx" }]}>
              <CartaCard seme="profilo-pubblico-1" className="p-5">
                <div className="flex items-center gap-2 mb-3">
                  <DocumentoIcon className="w-5 h-5 text-primary-strong" />
                  <h3 className="titolo-mini">Presentazione</h3>
                </div>
                <p className="text-foreground leading-relaxed">
                  {profile.bio || "Nessuna presentazione inserita."}
                </p>
              </CartaCard>
              </Foglietto>
            </div>

            {/* Sezione 2: Esperienze (if available) */}
            {profile.experience && (
              <div className="px-4 pb-6">
                <Foglietto seme="esperienze" employer={false} scotch={[{ pezzo: "corto", lato: "sopraSx" }]}>
                <CartaCard seme="profilo-pubblico-2" className="p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <GenericoIcon className="w-5 h-5 text-primary-strong" />
                    <h3 className="titolo-mini">Esperienze</h3>
                  </div>
                  <p className="text-foreground leading-relaxed">{profile.experience}</p>
                </CartaCard>
                </Foglietto>
              </div>
            )}

            {/* Sezione 3: Storico lavori Completati */}
            <div className="px-4 pb-6">
              {/* Qui lo storico si LEGGE (le righe non portano da nessuna parte): lo
                  scotch, come le altre sezioni. Nel proprio Profilo invece
                  ha la puntina, perché le righe si toccano. */}
              <Foglietto seme="storico" employer={false} scotch={[{ pezzo: "cortoB", lato: "sopraDx" }]}>
              <CartaCard seme="profilo-pubblico-3" className="p-5">
                <h3 className="titolo-mini mb-1 flex items-center gap-2">
                  <StoricoLavoriIcon className="w-5 h-5 text-primary-strong" />
                  Storico lavori
                  {completedJobs.length > 0 && <span className="text-ink-soft">· {completedJobs.length}</span>}
                </h3>
                
                {completedJobs.length === 0 ? (
                  <p className="py-3 text-sm text-ink-soft">Ancora nessun lavoro concluso su Politask.</p>
                ) : (
                  <RigheStorico
                    righe={completedJobs.map((job) => ({
                      id: job.applicationId,
                      titolo: job.title,
                      attivita: job.employerName,
                      data: job.completedAt,
                      dal: job.dal,
                      al: job.al,
                      tags: job.tags,
                    }))}
                  />
                )}
              </CartaCard>
              </Foglietto>
            </div>
          </>
        )}

        {/* EMPLOYER PROFILE SECTIONS */}
        {!isWorkerProfile && (
          <>
            {/* Bio Section */}
            {profile.bio && (
              <div className="px-4 pb-6">
                <Foglietto seme="chi-siamo" employer scotch={[{ pezzo: "cortoB", lato: "sopraDx" }]}>
                <CartaCard seme="profilo-pubblico-4" className="p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <DocumentoIcon className="w-5 h-5 text-employer-800" />
                    <h3 className="titolo-mini">Chi siamo</h3>
                  </div>
                  <p className="text-foreground leading-relaxed">{profile.bio}</p>
                </CartaCard>
                </Foglietto>
              </div>
            )}

            {/* Looking For Section */}
            {profile.looking_for && (
              <div className="px-4 pb-6">
                <Foglietto seme="chi-cerchiamo" employer scotch={[{ pezzo: "corto", lato: "sopraSx" }]}>
                <CartaCard seme="profilo-pubblico-5" className="p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <GenericoIcon className="w-5 h-5 text-employer-800" />
                    <h3 className="titolo-mini">Chi cerchiamo</h3>
                  </div>
                  <p className="text-foreground leading-relaxed">{profile.looking_for}</p>
                </CartaCard>
                </Foglietto>
              </div>
            )}

            {/* Reviews Section — `id`: ci porta il voto in testa al profilo.
                `scroll-mt` perché lo scotch sopra la card resti in vista. */}
            <div id="recensioni" className="scroll-mt-6 px-4 pb-6">
              <Foglietto seme="recensioni" employer scotch={[{ pezzo: "cortoB", lato: "sopraDx" }]}>
              <CartaCard seme="profilo-pubblico-6" className="p-5">
                <div className="flex items-center gap-2 mb-3">
                  <StellaIcon className="w-5 h-5 text-employer-800" />
                  <h3 className="titolo-mini">Recensioni</h3>
                </div>
                <RecensioniRicevute
                  recensioni={reviews}
                  mioId={user?.id}
                  onSegnala={(r) => setSegnala({ tipo: "recensione", id: r.id, descrizione: `una recensione di ${r.worker_name}` })}
                />
              </CartaCard>
              </Foglietto>
            </div>

            {/* Active Jobs Section */}
            <div className="px-4 pb-6">
              <CartaCard seme="profilo-pubblico-7" className="p-5">
                <div className="flex items-center gap-2 mb-4">
                  <AnnunciAttiviIcon className="w-5 h-5 text-employer-800" />
                  <h3 className="titolo-mini">Annunci attivi</h3>
                </div>
                
                {jobs.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-center">
                    {/* La stessa icona del titolo, nel blu dell'attività (il
                        profilo è suo, non di chi guarda): era la tessera nel
                        colore di chi guarda, con un'altra icona (Atlante, 43). */}
                    <AnnunciAttiviIcon className="mb-3 h-10 w-10 text-employer-800" />
                    <p className="text-muted-foreground text-sm">Nessun annuncio attivo</p>
                  </div>
                ) : (
                  /* RIGHE, non card dentro la card (Tommaso, 23 ottobre: «brutto»).
                     Prima: un riquadro grigio con un bordo CSS da 1 px dentro la
                     card disegnata, l'icona in un quadratino CSS pastello e la
                     paga «€ 9€/h» col doppio euro. Ora la stessa riga della Lista
                     — tessera col mestiere, titolo, orario, paga a destra in
                     inchiostro — divise dalla linea sottile come la lista chat. */
                  <div className="-mb-2">
                    {jobs.map((job, i) => {
                      const Icon = getJobIconFromTags(job.tags);
                      return (
                        <button
                          key={job.id}
                          onClick={() => {
                            setSelectedJob(job);
                            setIsJobDetailsOpen(true);
                          }}
                          className={cn(
                            "flex w-full items-center gap-3 py-3 text-left transition-colors active:bg-accent/40",
                            i > 0 && "linea-divisoria-sottile"
                          )}
                        >
                          <TesseraIcona icona={Icon} />
                          <div className="min-w-0 flex-1">
                            <h4 className="line-clamp-2 text-[15px] font-semibold leading-snug">{job.title}</h4>
                            {job.schedule && (
                              <p className="mt-0.5 flex items-center gap-1.5 truncate text-[13px] text-muted-foreground">
                                <OrologioIcon className="h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">{job.schedule}</span>
                              </p>
                            )}
                          </div>
                          {job.price && (
                            <p
                              className={cn(
                                "line-clamp-2 max-w-[38%] shrink-0 text-right text-[15px] font-semibold leading-snug",
                                // L'inchiostro del ruolo di chi guarda, come in Lista: mai il pastello.
                                isEmployer ? "text-employer-800" : "text-primary-strong"
                              )}
                            >
                              {job.price}
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </CartaCard>
            </div>
          </>
        )}

        {/* Segnala: in fondo, discreta (30 novembre). Non sul proprio profilo.
            Niente margine sotto: lo spazio sopra la barra lo dà già il `pb-20`
            della pagina (con `pb-8` restavano ~60 px vuoti, Tommaso). */}
        {user && userId && userId !== user.id && (
          <div className="-mt-2 flex flex-wrap items-center gap-x-6 px-4">
            <button
              type="button"
              onClick={() =>
                setSegnala({ tipo: "profilo", id: userId, descrizione: `il profilo di ${profile.full_name || "questa persona"}` })
              }
              className="flex min-h-[44px] items-center gap-2 text-[14px] text-ink-soft active:opacity-60"
            >
              <SegnalaIcon className="h-4 w-4 shrink-0" />
              Segnala il profilo
            </button>
            {/* Blocca, accanto a Segnala: tutte e due «qualcosa non va con
                questa persona». Chi è bloccato non lo vede scritto da nessuna
                parte (qui resta «Blocca» anche per lui). */}
            {statoBlocco === "io" ? (
              <button
                type="button"
                disabled={sbloccando}
                onClick={async () => {
                  setSbloccando(true);
                  await sbloccaEDillo(queryClient, user.id, { id: userId, nome: displayName });
                  setSbloccando(false);
                }}
                className="flex min-h-[44px] items-center gap-2 text-[14px] text-ink-soft active:opacity-60 disabled:opacity-60"
              >
                <BloccaIcon className="h-4 w-4 shrink-0" />
                Sblocca
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setDaBloccare({ id: userId, nome: displayName, ruolo: (profile.role as PersonaDaBloccare["ruolo"]) ?? null })
                }
                className="flex min-h-[44px] items-center gap-2 text-[14px] text-ink-soft active:opacity-60"
              >
                <BloccaIcon className="h-4 w-4 shrink-0" />
                Blocca
              </button>
            )}
          </div>
        )}
        <FinestraBlocca persona={daBloccare} onChiudi={() => setDaBloccare(null)} />
        <SchedaSegnala
          aperta={!!segnala}
          onChiudi={() => setSegnala(null)}
          tipo={segnala?.tipo ?? "profilo"}
          oggettoId={segnala?.id ?? ""}
          descrizione={segnala?.descrizione ?? ""}
        />

        {/* Job Details Sheet */}
        <JobDetailsSheet 
          job={selectedJob ? {
            id: selectedJob.id,
            title: selectedJob.title,
            description: selectedJob.description,
            price: selectedJob.price,
            category: selectedJob.category,
            schedule: selectedJob.schedule,
            tags: selectedJob.tags,
            lat: 0,
            lng: 0,
            owner_id: userId || "",
            status: "open",
            neighborhood: selectedJob.neighborhood || profile?.neighborhood || null,
            profiles: profile ? {
              full_name: profile.full_name,
              avatar_url: profile.avatar_url,
              photos: profile.photos,
              address_text: profile.address_text
            } : undefined
          } : null} 
          isOpen={isJobDetailsOpen} 
          onClose={() => setIsJobDetailsOpen(false)} 
        />
      </main>

      <BottomNav />
    </div>
  );
};

export default PublicProfile;