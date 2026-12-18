import { FreccettaIcon, SegnalaIcon } from "@/components/icons/uiIcons";
import { SchedaSegnala } from "@/components/segnala/SchedaSegnala";
import { SpuntaIcon } from "@/components/icons/uiIcons";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { MappaIcon, OrologioIcon, InfoIcon } from "@/components/icons/uiIcons";
import { annuncioScaduto } from "@/lib/scadenzaAnnunci";
import { useUser } from "@/contexts/UserContext";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { etaDaDichiarare } from "@/hooks/useDocumenti";
import { supabase } from "@/integrations/supabase/client";
import { erroreBloccato } from "@/hooks/useBlocchi";
import { toast } from "sonner";
import { timbra } from "@/lib/timbro";
import { cn } from "@/lib/utils";
import { getTagClasses } from "@/lib/tagColors";
import { LocationMiniMap } from "./LocationMiniMap";
import { SegnoVerificato } from "@/components/ui/SegnoVerificato";
import { precaricaProfiloPubblico } from "@/hooks/useProfiloPubblico";
import { registraApertura } from "@/lib/statisticheAnnunci";
import { chiediPermessoDopo } from "@/lib/notifiche/permesso";
import { Ventose } from "@/components/ui/Ventose";

interface JobProfile {
  full_name: string | null;
  avatar_url: string | null;
  address_text: string | null;
  photos?: string[] | null;
  tipo_employer?: "attivita" | "privato" | null;
  piva_verificata?: boolean;
  identita_verificata?: boolean;
}

interface Job {
  id: string;
  title: string;
  description: string | null;
  price: string | null;
  category: string | null;
  schedule?: string | null;
  tags?: string[] | null;
  neighborhood?: string | null;
  lat: number;
  lng: number;
  owner_id?: string;
  status?: string;
  created_at?: string | null;
  scade_il?: string | null;
  /** Cambiato dopo che qualcuno si era già candidato (29 novembre). */
  modificato_il?: string | null;
  /** Nascosto dopo una segnalazione (30 novembre). */
  nascosto_il?: string | null;
  /** Annuncio di un privato: area invece del pin (24 ottobre). */
  area_raggio?: number | null;
  profiles?: JobProfile | null;
}

/**
 * I bottoni che dicono uno STATO e non si premono (verifica, già candidato,
 * scaduto). Fondo incavo, che non sembra premibile; testo in inchiostro PIENO:
 * l'opacità 50% del `disabled` portava il grigio su incavo a ~2:1, e qui il
 * testo è un'informazione, non un comando spento.
 */
const STATO_SPENTO = "w-full bg-paper-sunken text-ink disabled:opacity-100";

interface JobDetailsSheetProps {
  job: Job | null;
  isOpen: boolean;
  onClose: () => void;
  showMiniMap?: boolean;
  /** Aperta dalla chat, che sta a z-[60]: la scheda deve stare sopra. */
  sopraChat?: boolean;
}

/**
 * ALTEZZA DI RIPOSO della scheda — quanto se ne vede appena tocchi un pin.
 *
 * Esattamente il blocco di testa, bottone «Candidati» e il suo spazio sotto
 * compresi — e NIENTE di quello che segue: Tommaso, 21 ottobre: «nell'anteprima
 * non si deve intravedere l'employer». Lo spazio sotto il bottone sta quindi
 * DENTRO la testa (`pb-` del blocco azione, safe area compresa), non è un
 * margine aggiunto qui. Si MISURA, non si stima: la testa cambia con il
 * titolo (una o due righe), la paga, l'orario e i tag.
 *
 * ⚠️ Era fissa a 320px, contata sul caso peggiore — e il bottone toccava il
 * bordo anche col titolo su UNA riga. Perché vaul trasla la scheda di
 * `finestra − aggancio`, ma la scheda è alta 92vh, non 100: quindi se ne vede
 * `aggancio − 8vh`, cioè 320 − 68 = 252px su un 844. Il conto va fatto
 * aggiungendo quegli 8vh, ed è `altezzaAggancio` qui sotto.
 */
const ALTEZZA_SCHEDA = 0.92;
const RISERVA_PRIMA_DELLA_MISURA = 300;

/**
 * L'AGGANCIO ALTO è 1, non 0,92. Stesso conto dell'aggancio basso: vaul
 * trasla la scheda di `finestra × (1 − aggancio)`. Con 0,92 la spostava giù
 * dell'8% della finestra, ma la scheda è già alta 92vh: il suo fondo finiva
 * 68 px SOTTO lo schermo (misurato: scheda da 776 px, fondo a 912 su 844), e
 * con lui la fine dell'area che scorre. Negli annunci corti il contenuto
 * entrava giusto nell'area, quindi non c'era niente da scorrere, ma l'ultima
 * parte era fuori schermo (Tommaso, 22 ottobre: «tagliate e non si può
 * scorrere»). Con 1 la traslazione è zero: la scheda sta tutta a schermo,
 * con la cima all'8% e il fondo sul bordo.
 */
const AGGANCIO_ALTO = 1;
/** Quanto dura la discesa di una scheda di vaul (`TRANSITIONS.DURATION`). */
const DISCESA_SCHEDA_MS = 500;

/*
 * …ma solo se il contenuto la riempie. Un annuncio corto, tirato su, lasciava
 * mezza scheda di carta vuota sotto il «Dove» (Tommaso, 22 ottobre: «troppo
 * spazio bianco sotto»). Ora anche l'aggancio alto si MISURA: si ferma dove
 * finisce il contenuto (`fondoContenuto`); se il contenuto è più alto della
 * scheda resta 1, tutta aperta, e scorre. È lo stesso conto dell'aggancio
 * basso (`altezzaAggancio`), con la stessa correzione degli 8vh.
 */

function altezzaAggancio(visibile: number) {
  // Per difetto: un pixel in meno di spazio vuoto, mai un pixel di divisoria.
  return `${Math.floor(visibile + window.innerHeight * (1 - ALTEZZA_SCHEDA))}px`;
}

/**
 * SCHEDA ANNUNCIO — la gerarchia.
 *
 * L'ordine segue le domande che uno studente si fa, nell'ordine in cui se le
 * fa: *che lavoro e'* → *quanto paga* → *quando* → *chi lo offre* → *i
 * dettagli* → *dove esattamente*. Prima il profilo dell'employer stava in
 * cima con un avatar da 56px, cioe' l'elemento piu' grande della schermata era
 * la risposta alla domanda che si fa per ultima.
 *
 * ⚠️ La paga NON e' un badge pieno. Lo era, con `theme.btnFilled`: cioe' lo
 * stesso riempimento del bottone "Candidati", su una schermata che ha gia' quel
 * bottone. Sembrava premibile. Ora e' un numero grande nell'inchiostro del
 * ruolo — massimo peso visivo, zero affordance di tocco — e avendo la riga
 * tutta per se' regge anche i formati liberi tipo "150/settimana", che accanto
 * al titolo mandavano a capo tutto (era la causa delle "scritte che volano").
 *
 * ⚠️ I separatori sono `.linea-divisoria-sopra`, non `border-t`: quattro fili
 * CSS da 1px erano la cosa piu' "fatta col CSS" di una schermata in cui ogni
 * altro margine e' tagliato a mano.
 *
 * ⚠️ DUE ALTEZZE, non una. Prima era `h-[90vh]` fissa con il footer in
 * `absolute`: un annuncio da tre righe occupava comunque il 90% dello schermo,
 * con ~350px di vuoto in fondo. Ora si apre bassa (vedi `altezzaAggancio`) e si
 * trascina in su — così ha anche preso il posto della nuvoletta sulla mappa,
 * che mostrava un sottoinsieme di queste stesse cose a un tocco di distanza.
 */
export function JobDetailsSheet({ job, isOpen, onClose, showMiniMap = false, sopraChat = false }: JobDetailsSheetProps) {
  const { isEmployer } = useUser();
  const { theme } = useAppTheme();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const [hasApplied, setHasApplied] = useState(false);
  const [segnala, setSegnala] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);

  /* Il profilo di chi lo offre si legge PRIMA che lo si tocchi: chi apre la
     riga «chi lo offre» lo trova già (hooks/useProfiloPubblico.ts). Dopo un
     attimo, per non contendere la rete alla scheda stessa. */
  const ownerId = job?.owner_id;

  // I dati del test: ogni volta che uno studente apre la scheda
  // (lib/statisticheAnnunci.ts; chi l'ha pubblicato non conta).
  const idAperto = isOpen && !isEmployer ? job?.id : undefined;
  useEffect(() => {
    if (idAperto) registraApertura(idAperto);
  }, [idAperto]);

  useEffect(() => {
    if (!isOpen || !ownerId) return;
    const t = window.setTimeout(() => precaricaProfiloPubblico(queryClient, ownerId), 400);
    return () => window.clearTimeout(t);
  }, [isOpen, ownerId, queryClient]);

  /* ⚠️ Il punto di aggancio va CONTROLLATO, non lasciato a vaul. Il suo stato
     interno vive nella Root, che qui non si smonta mai: chi aprisse la scheda,
     la trascinasse in alto e la chiudesse, la ritroverebbe gia' aperta tutta
     al giro dopo. Lo rimettiamo basso a ogni chiusura.
     ⚠️ Ma a scheda GIÀ SCESA (18 dicembre, Tommaso: «se si clicca il profilo
     da un annuncio ti ci porta in maniera un pochino scattosa»). Rimesso
     basso nell'istante della chiusura, vaul portava la scheda all'aggancio
     basso in UN fotogramma (misurato: da 68 a 567 px, e il velo da 1 a 0) e
     solo da lì la faceva scendere: succedeva chiudendo da aperta tutta, cioè
     con «Vedi profilo» e col tocco fuori. Ora si rimette basso dopo la
     discesa (i 500 ms di vaul), o subito se la si riapre prima. */
  const [alta, setAlta] = useState(false);
  useEffect(() => {
    if (isOpen) {
      setAlta(false);
      return;
    }
    const t = window.setTimeout(() => {
      setAlta(false);
      setConMappa(false);
    }, DISCESA_SCHEDA_MS);
    return () => window.clearTimeout(t);
  }, [isOpen]);

  /* ⚠️ LA MAPPA PICCOLA NASCE QUANDO SI VEDE (18 dicembre). Era creata a
     ogni apertura, anche a scheda bassa, dove il «Dove» è fuori vista: una
     mappa Mapbox intera (contesto grafico, programmi, piastrelle) nello
     stesso istante in cui la scheda doveva partire. Misurato col processore
     4× più lento: la scheda partiva a 250 ms dal tocco e perdeva fotogrammi
     salendo; senza la mappa a 167 ms, liscia. Ora nasce quando la scheda è
     tirata su, a salita finita, e poi resta finché la scheda non si chiude.
     In più una «map load» in meno per ogni annuncio solo sbirciato. */
  const [conMappa, setConMappa] = useState(false);
  useEffect(() => {
    if (!alta || conMappa) return;
    const t = window.setTimeout(() => setConMappa(true), DISCESA_SCHEDA_MS);
    return () => window.clearTimeout(t);
  }, [alta, conMappa]);

  /* La testa vive nel portal del drawer, che esiste solo a scheda aperta:
     per questo un ref a callback e non `useMisure` (che misura al montaggio
     del componente, quando qui il nodo non c'è ancora). `offsetTop` è
     relativo a DrawerContent (fixed) e, come `offsetHeight`, ignora la
     traslazione di vaul. */
  const [fondoTesta, setFondoTesta] = useState<number | null>(null);
  const osservatoreTesta = useRef<ResizeObserver | null>(null);
  const refTesta = useCallback((el: HTMLDivElement | null) => {
    osservatoreTesta.current?.disconnect();
    osservatoreTesta.current = null;
    if (!el) return;
    const leggi = () => setFondoTesta(el.offsetTop + el.offsetHeight);
    leggi();
    osservatoreTesta.current = new ResizeObserver(leggi);
    osservatoreTesta.current.observe(el);
  }, []);
  /* Dove finisce il CONTENUTO della scheda (dalla sua cima): stesso metodo
     della testa — ref a callback, ResizeObserver (la minimappa arriva dopo e
     allunga il contenuto), `offsetTop` relativo a DrawerContent. */
  const [altezzaContenuto, setAltezzaContenuto] = useState<number | null>(null);
  const osservatoreContenuto = useRef<ResizeObserver | null>(null);
  const refContenuto = useCallback((el: HTMLDivElement | null) => {
    osservatoreContenuto.current?.disconnect();
    osservatoreContenuto.current = null;
    if (!el) return;
    const leggi = () => setAltezzaContenuto(el.offsetHeight);
    leggi();
    osservatoreContenuto.current = new ResizeObserver(leggi);
    osservatoreContenuto.current.observe(el);
  }, []);

  /* LA LINEETTA DELLA HOME (1° dicembre, §25.10). Sull'iPhone installato in
     fondo allo schermo ci sono ~34 px riservati (`safe-area-inset-bottom`).
     A scheda BASSA il bottone deve starne sopra: sotto la testa c'è uno
     spazio alto così. A scheda ALTA quello spazio non serve più, e restava
     come un buco fra il bottone e «chi lo offre», allungando il contenuto
     di 34 px: un annuncio che su Android entrava, sull'iPhone scorreva
     (Tommaso). Ora lo spazio si chiude quando la scheda sale (`alta`), con
     la curva di vaul; gli agganci si calcolano già a spazio chiuso per
     l'alto e aperto per il basso, così non cambiano durante l'animazione.
     La misura la dà una sonda alta quanto il riquadro (0 su Android). */
  const [margineBasso, setMargineBasso] = useState(0);
  const osservatoreSonda = useRef<ResizeObserver | null>(null);
  const refSonda = useCallback((el: HTMLSpanElement | null) => {
    osservatoreSonda.current?.disconnect();
    osservatoreSonda.current = null;
    if (!el) return;
    const leggi = () => setMargineBasso(el.offsetHeight);
    leggi();
    osservatoreSonda.current = new ResizeObserver(leggi);
    osservatoreSonda.current.observe(el);
  }, []);

  const bassa = (fondoTesta ?? RISERVA_PRIMA_DELLA_MISURA) + margineBasso;
  /* Dove finisce il contenuto a scheda ALTA: subito sotto la testa, perché
     lo spazio della lineetta lì è chiuso. */
  const fondoContenuto = fondoTesta != null && altezzaContenuto != null ? fondoTesta + altezzaContenuto : null;
  const altezzaScheda = typeof window === "undefined" ? 0 : window.innerHeight * ALTEZZA_SCHEDA;
  const contenutoCorto = fondoContenuto != null && fondoContenuto < altezzaScheda && fondoContenuto > bassa;
  /* ⚠️ Lo STESSO array finché i valori non cambiano (Tommaso, 24 ottobre:
     «quando la tiri giù c'è un lag»). vaul, a ogni ridisegno con un array
     nuovo, crede che gli agganci siano cambiati e rimette la scheda
     sull'aggancio corrente. Alla chiusura la pagina ridisegna la scheda
     (`isOpen` → false), e la scheda trascinata giù a 823 px saltava indietro
     a 568 in UN fotogramma, poi ripartiva verso il fondo: uno scatto
     all'indietro prima di ogni chiusura. Misurato fotogramma per fotogramma. */
  const basso = altezzaAggancio(bassa);
  const alto = contenutoCorto ? altezzaAggancio(fondoContenuto) : AGGANCIO_ALTO;
  const agganci = useMemo(() => [basso, alto], [basso, alto]);

  /* ⚠️ TRASCINATA GIÙ CON CALMA, TORNAVA SU (18 dicembre). Con gli agganci,
     vaul chiude la scheda solo con un colpo veloce: lasciata piano va
     all'aggancio più vicino. Misurato sul banco: tirata giù fino a lasciarne
     fuori 20 px, risaliva a scheda bassa. Le altre schede dell'app si
     chiudono oltre un quarto della loro altezza (la regola di vaul senza
     agganci): qui lo stesso, a scheda bassa, sulla parte che si vede.
     Da alta, una trascinata giù porta alla bassa, come in Apple Maps. */
  const inizioDito = useRef<number | null>(null);
  const lasciata = (e: PointerEvent | React.PointerEvent) => {
    const da = inizioDito.current;
    inizioDito.current = null;
    if (alta || da == null) return;
    if (e.pageY - da <= bassa * 0.25) return;
    /* vaul ha appena mandato la scheda verso l'aggancio basso: la si manda
       invece giù da DOVE È, con la sua stessa curva (come fa vaul quando
       chiude da sé). Senza, risaliva di colpo all'aggancio e poi scendeva. */
    const scheda = (e.target as Element | null)?.closest<HTMLElement>("[data-vaul-drawer]");
    if (scheda) {
      scheda.style.transition = "transform 0.5s cubic-bezier(0.32, 0.72, 0, 1)";
      scheda.style.transform = "translate3d(0, 100%, 0)";
    }
    onClose();
  };

  // Check if worker has already applied when drawer opens
  useEffect(() => {
    const checkApplicationStatus = async () => {
      if (!job || !user || isEmployer) return;

      setCheckingStatus(true);
      try {
        const { data, error } = await supabase
          .from('applications')
          .select('id')
          .eq('job_id', job.id)
          .eq('applicant_id', user.id)
          .maybeSingle();

        if (!error && data) {
          setHasApplied(true);
        } else {
          setHasApplied(false);
        }
      } catch (error) {
        console.error('Error checking application status:', error);
      } finally {
        setCheckingStatus(false);
      }
    };

    if (isOpen && job) {
      checkApplicationStatus();
    }
  }, [isOpen, job, user, isEmployer]);

  if (!job) return null;

  /* Inchiostro del ruolo. ⚠️ NON `theme.primaryText`: per il worker quello e'
     `text-primary`, cioe' l'arancio pastello, che su carta fa 1,9:1 — era il
     colore delle intestazioni DESCRIZIONE e POSIZIONE, illeggibili. Le
     varianti `-ink` esistono per questo (4,66 e 5,86). */
  const inchiostroRuolo = isEmployer ? "text-employer-800" : "text-primary-strong";

  const employerName = job.profiles?.full_name || "Employer";
  const employerPhotos = job.profiles?.photos;
  const employerAvatar = employerPhotos && employerPhotos.length > 0
    ? employerPhotos[0]
    : job.profiles?.avatar_url || null;
  // Un privato non ha indirizzo: si mostra solo la zona (24 ottobre).
  const privato = job.profiles?.tipo_employer === "privato" || !!job.area_raggio;
  const employerAddress = privato ? null : job.profiles?.address_text || null;
  // Nella scheda solo il segno POSITIVO («Attività verificata»).
  // «Privato non verificato» lo si legge entrando nel profilo (Tommaso, 25
  // ottobre): qui, sotto il nome, pesava come un avvertimento.
  const verifica = !privato && job.profiles?.piva_verificata ? ("attivita_verificata" as const) : null;
  const employerInitials = employerName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();

  const tagVisibili = (job.tags || []).filter(tag => tag.toLowerCase() !== 'altro');
  const haMiniMappa = showMiniMap && !!job.lat && !!job.lng && job.lat !== 0 && job.lng !== 0;

  const handleEmployerClick = () => {
    if (job.owner_id) {
      // Stamp the job onto the CURRENT history entry so pressing back restores it
      navigate(location.pathname + location.search, {
        replace: true,
        state: { ...(location.state as object | null), returnJob: job },
      });
      navigate(`/profile/${job.owner_id}`);
      onClose();
    }
  };

  const scaduto = annuncioScaduto(job);

  const handleApply = async () => {
    if (!user || !job || hasApplied || isApplying) return;

    setIsApplying(true);
    try {
      const { error } = await supabase
        .from('applications')
        .insert({
          job_id: job.id,
          applicant_id: user.id,
          // Snapshot: preserva titolo ed employer anche se l'annuncio verrà cancellato
          job_title: job.title,
          employer_name: job.profiles?.full_name ?? null,
        });

      if (error) {
        if (error.code === '23505') {
          // Duplicate - already applied
          setHasApplied(true);
          toast.info('Hai già inviato la candidatura per questo lavoro', { duration: 1500 });
        } else if (etaDaDichiarare(error, queryClient)) {
          // Manca la data di nascita (iscritto prima che la chiedessimo):
          // compare la schermata che la chiede (`CancelloDocumenti`).
          toast.info('Prima conferma la tua data di nascita', { duration: 1900 });
        } else if (error.message?.includes('annuncio_non_attivo')) {
          // Il database rifiuta le candidature agli annunci scaduti o chiusi
          // (migration 20261023120000): capita se scade mentre lo si guarda.
          toast.error('Questo annuncio non accetta più candidature', { duration: 1900 });
        } else if (erroreBloccato(error)) {
          // Un blocco fra le due persone (migration 20261204140000). Non si
          // dice chi ha bloccato chi.
          toast.error('Non puoi candidarti a questo annuncio', { duration: 1900 });
        } else {
          throw error;
        }
      } else {
        setHasApplied(true);
        // Invalidate applications cache for instant UI refresh
        await queryClient.invalidateQueries({ queryKey: ['applications'] });
        timbra('candidatura', 'Candidatura inviata');
        // Dopo la candidatura: «ti avvisiamo quando ti scelgono» (§28).
        chiediPermessoDopo('candidatura');
      }
    } catch (error) {
      console.error('Error applying to job:', error);
      toast.error('Errore nell\'invio della candidatura', { duration: 1500 });
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <>
    <Drawer
      open={isOpen}
      onOpenChange={(open) => !open && onClose()}
      /* ⚠️ Gli agganci li calcola vaul sull'altezza della FINESTRA, non su
         quella della scheda (alta 92vh, per lasciare in cima un po' di mappa):
         vedi `altezzaAggancio` per il basso, `AGGANCIO_ALTO` e
         `fondoContenuto` per l'alto. */
      snapPoints={agganci}
      activeSnapPoint={alta ? agganci[1] : agganci[0]}
      // ⚠️ Confronto col valore DI QUESTO giro: l'aggancio alto ora cambia
      // con la misura (px o 1), non è più una costante.
      setActiveSnapPoint={(p) => setAlta(p === agganci[1])}
      onRelease={(e) => lasciata(e)}
      /* ⚠️ Qui non ci sono campi da scrivere, ma vaul segue la tastiera di
         QUALUNQUE campo a fuoco: scrivendo la nota in «Segnala», che si apre
         sopra, accorciava questa scheda (height in px) e non la rimetteva
         più (Tommaso, 30 novembre: «si bugga l'annuncio e scorre in maniera
         sbagliata»). Riprodotto sul banco accorciando la finestra. */
      repositionInputs={false}
    >
      <DrawerContent
        className={cn("h-[92vh]", sopraChat && "z-[70]")}
        overlayClassName={sopraChat ? "z-[70]" : undefined}
        onPointerDownCapture={(e) => (inizioDito.current = e.pageY)}
      >
        <div className="flex flex-col h-full min-h-0">
          {/* ---- TESTA: quello che si vede senza trascinare ----
                 Non scorre. Il titolo resta agganciato in alto anche a scheda
                 aperta tutta, che è il comportamento di Apple Maps. */}
          <div ref={refTesta} className="shrink-0 px-4 pt-1">
            {/* ⚠️ `p-0` perché DrawerHeader porta `p-4` suo e qui l'inset lo
                   mette il contenitore: sommandoli si finiva a 40px da
                   sinistra, fuori dalla griglia a 16 del resto dell'app. */}
            <DrawerHeader className="text-left p-0 gap-0">
              {/* ⚠️ Le misure sono ripetute come utility di proposito:
                  DrawerTitle porta di suo `text-lg leading-none font-semibold`,
                  e le utility di Tailwind battono `@layer components` — la sola
                  classe `.titolo-sezione` sarebbe rimasta a 18px. */}
              <DrawerTitle className="titolo-sezione text-2xl leading-[1.9375rem] font-normal tracking-[-0.05em]">
                {job.title}
              </DrawerTitle>

              {job.price && (
                /* Shinjo a 22px (era 28: più grande del titolo, che è 24 —
                   la paga è la SECONDA domanda, Atlante 17 novembre): uso da
                   DISPLAY, non un'etichetta di campo — sopra i 18px l'irregolarita' del tratto legge come
                   carattere, non come rumore. `break-words` perche' il campo
                   della paga e' libero. */
                <p
                  className={cn(
                    "mt-1.5 font-[Shinjo,Outfit,sans-serif] [font-synthesis:none] tracking-[-0.045em] text-[22px] leading-[1.15] break-words",
                    inchiostroRuolo
                  )}
                >
                  {job.price}
                </p>
              )}

              {job.schedule && (
                <div className="mt-2.5 flex items-center gap-2">
                  <OrologioIcon className={cn("w-[18px] h-[18px] shrink-0", inchiostroRuolo)} />
                  <span className="text-[15px] text-foreground">{job.schedule}</span>
                </div>
              )}

              {/* Cambiato DOPO le candidature (migration 20261129120000): chi
                  si era candidato è stato avvisato, chi arriva ora lo sa. */}
              {job.modificato_il && (
                <p className="mt-1.5 text-[13px] text-ink-soft">
                  Modificato il{" "}
                  {new Date(job.modificato_il).toLocaleDateString("it-IT", { day: "numeric", month: "short" })}
                </p>
              )}

              {tagVisibili.length > 0 && (
                /* ⚠️ `sagoma-chip`: erano gli unici `rounded-full` dell'app
                   senza il margine tagliato. L'altezza deve restare sopra i
                   30px (py-2 + text-sm = 33,5) o la maschera si schiaccia. */
                <div className="mt-3.5 flex flex-wrap gap-2">
                  {tagVisibili.map((tag) => (
                    <span
                      key={tag}
                      className={cn(
                        "px-4 py-2 sagoma-chip rounded-full text-sm font-medium",
                        getTagClasses(tag)
                      )}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </DrawerHeader>

            {/* ---- AZIONE — dentro la testa, non in fondo ----
                Con i punti di aggancio il fondo della scheda sta sotto la
                piega: un footer là sotto sarebbe invisibile finché non
                trascini. L'azione principale non si merita un trascinamento,
                quindi sale qui — che è poi dove la mettono Apple Maps e Google
                Maps nella loro scheda bassa.
                `size="lg"` invece di `h-14 rounded-xl shadow-material-md`
                scritto a mano: è la size che accende la sagoma disegnata (vedi
                compoundVariants in ui/button.tsx). */}
            <div className="pt-3 pb-6">
              {isEmployer ? (
                <div className="flex items-center justify-center gap-2 py-3 text-muted-foreground">
                  <InfoIcon className="w-[18px] h-[18px] shrink-0" />
                  <span className="text-[13px]">
                    {scaduto ? "Questo annuncio è scaduto: non è più sulla mappa" : "Stai vedendo l'anteprima del tuo annuncio"}
                  </span>
                </div>
              ) : checkingStatus ? (
                <Button size="lg" className={STATO_SPENTO} disabled>
                  <Ventose className="w-5 h-5" />
                  Verifica...
                </Button>
              ) : hasApplied ? (
                <Button size="lg" className={STATO_SPENTO} disabled>
                  <SpuntaIcon className="w-5 h-5" />
                  Candidatura inviata
                </Button>
              ) : job.nascosto_il ? (
                /* Nascosto dopo una segnalazione (30 novembre): ci si arriva
                   solo da una chat o da una notifica. */
                <Button size="lg" className={STATO_SPENTO} disabled>
                  <SegnalaIcon className="w-5 h-5" />
                  Annuncio in revisione
                </Button>
              ) : scaduto ? (
                /* Scaduto (lib/scadenzaAnnunci.ts): si arriva qui solo da un
                   link diretto, una chat o un profilo — dalla mappa è sparito.
                   Il bottone dice perché non si può, invece di sparire. */
                <Button size="lg" className={STATO_SPENTO} disabled>
                  <OrologioIcon className="w-5 h-5" />
                  Annuncio scaduto
                </Button>
              ) : (
                /* ⚠️ `theme.btnFilled` nel className: `variant="default"` è
                   arancione anche per l'employer, perché `--primary` non è
                   ribaltato sotto `[data-ruolo]`. Così il fondo segue il ruolo
                   e la sagoma resta. */
                <Button
                  size="lg"
                  className={cn("w-full text-base", theme.btnFilled, theme.btnFilledHover)}
                  onClick={handleApply}
                  disabled={isApplying}
                >
                  {isApplying ? (
                    <>
                      <Ventose className="w-5 h-5" />
                      Invio...
                    </>
                  ) : (
                    'Candidati'
                  )}
                </Button>
              )}
            </div>
          </div>

          {/* Lo spazio della lineetta della Home: aperto a scheda bassa,
              chiuso quando sale (vedi `margineBasso`). */}
          <span ref={refSonda} aria-hidden className="pointer-events-none invisible absolute left-0 top-0 w-0 h-[env(safe-area-inset-bottom,0px)]" />
          <div
            aria-hidden
            className="shrink-0 motion-safe:[transition:height_500ms_cubic-bezier(0.32,0.72,0,1)]"
            style={{ height: alta ? 0 : margineBasso }}
          />

          {/* ---- IL RESTO: scorre ---- */}
          <div className="flex-1 min-h-0 overflow-y-auto px-4">
            {/* Un contenitore solo, per misurare dove finisce il contenuto
                (vedi `fondoContenuto`). Il fondo ha l'aria e la safe area,
                così l'ultima riga non tocca il bordo. */}
            <div ref={refContenuto} className="pb-[max(1.5rem,env(safe-area-inset-bottom,0px))]">
            {/* 2. CHI LO OFFRE — una riga, non un blocco.
                   Nessuna superficie sotto: le divisorie sopra e sotto la
                   delimitano gia', e una campitura in piu' su una schermata di
                   sole campiture tagliate sarebbe rumore. L'indirizzo non e'
                   qui: sta sotto la mappa, dove serve. */}
            <button
              onClick={handleEmployerClick}
              className="linea-divisoria-sottile w-full flex items-center gap-3 py-3 text-left transition-colors active:bg-accent/40"
            >
              <Avatar seme={job.owner_id || employerName} className="w-11 h-11 shrink-0">
                <AvatarImage src={employerAvatar || undefined} alt={employerName} />
                <AvatarFallback className={cn(theme.accentBg, theme.accentText, "text-base")}>
                  {employerInitials}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                {/* In Shinjo: e' un nome proprio in posizione di intestazione,
                    ed era l'unico titolo della scheda rimasto in Outfit. */}
                {/* «Attività verificata» (24 ottobre): qui, accanto a chi lo
                    offre, è dove si decide di fidarsi. Dal 26 ottobre è un
                    segno accanto al nome, non una pillola sotto. */}
                <p className="flex items-center gap-1.5">
                  <span className="titolo-mini min-w-0 truncate">{employerName}</span>
                  {verifica && <SegnoVerificato employer className="h-[18px] w-[18px]" />}
                </p>
                <p className="text-[13px] text-muted-foreground">Vedi profilo</p>
              </div>
              <FreccettaIcon className="w-5 h-5 text-muted-foreground shrink-0" />
            </button>

            {/* 3. I DETTAGLI */}
            {job.description && (
              <div className="linea-divisoria-sottile pt-4 pb-1">
                <h3 className="titolo-mini mb-1.5">Descrizione</h3>
                <p className="text-[15px] leading-[1.6] text-foreground whitespace-pre-line">
                  {job.description}
                </p>
              </div>
            )}

            {/* 4. DOVE — mappa senza didascalia centrata: l'indirizzo lo
                   stampiamo qui sotto, allineato a sinistra come tutto il
                   resto. Passare `neighborhood`/`address` alla minimappa
                   accendeva il suo blocco di testo CENTRATO. */}
            <div className="linea-divisoria-sottile mt-4 pt-4 pb-5">
              <h3 className="titolo-mini mb-2.5">Dove</h3>
              {haMiniMappa ? (
                <>
                  <LocationMiniMap lat={job.lat} lng={job.lng} tags={job.tags} raggio={job.area_raggio ?? undefined} crea={conMappa} />
                  <div className="mt-2.5 flex items-start gap-2">
                    <MappaIcon className={cn("w-4 h-4 mt-[3px] shrink-0", inchiostroRuolo)} />
                    <p className="text-[15px] text-foreground">
                      {job.neighborhood || "Zona non specificata"}
                      {employerAddress && (
                        <span className="text-muted-foreground"> · {employerAddress}</span>
                      )}
                      {job.area_raggio && (
                        <span className="text-muted-foreground"> · posizione approssimativa</span>
                      )}
                    </p>
                  </div>
                </>
              ) : (
                /* Ripiego senza coordinate. ⚠️ Il quadrato con l'icona era
                   `theme.primary` + `text-primary-foreground`: per l'employer
                   fa inchiostro su blu scuro — il bug ricorrente numero uno.
                   Qui il fondo e' tenue e l'icona sta nell'inchiostro. */
                <div className={cn("flex items-center gap-3 px-4 py-3.5 sagoma-quartiere rounded-[19px]", theme.accentBg)}>
                  <MappaIcon className={cn("w-6 h-6 shrink-0", inchiostroRuolo)} />
                  <div className="min-w-0">
                    <p className="titolo-mini">{job.neighborhood || "Zona non specificata"}</p>
                    {employerAddress && (
                      <p className="text-[13px] text-muted-foreground truncate">{employerAddress}</p>
                    )}
                    {/* Il pin di un privato non è casa sua (24 ottobre): è il
                        centro di un'area spostato a caso. Sulla mappa, a scheda
                        aperta, il cerchio attorno al pin dice la stessa cosa. */}
                    {job.area_raggio && (
                      <p className="text-[13px] text-muted-foreground">
                        Posizione approssimativa, entro {job.area_raggio} m
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Segnala: discreta, in fondo, dove chi la cerca la trova e chi
                legge l'annuncio non ci inciampa. Non sui propri annunci. */}
            {user && job.owner_id !== user.id && (
              <button
                type="button"
                onClick={() => setSegnala(true)}
                className="linea-divisoria-sottile flex min-h-[44px] w-full items-center gap-2 pt-3 text-[14px] text-ink-soft active:opacity-60"
              >
                <SegnalaIcon className="h-4 w-4 shrink-0" />
                Segnala l'annuncio
              </button>
            )}
            </div>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
    {/* FUORI dalla scheda dell'annuncio, non dentro: in React gli eventi
        risalgono l'albero dei COMPONENTI (§12), e scorrere i motivi
        trascinava anche la scheda sotto (Tommaso, 30 novembre: «si bugga
        l'annuncio e scorre in maniera sbagliata»). */}
    <SchedaSegnala
      aperta={segnala}
      onChiudi={() => setSegnala(false)}
      tipo="annuncio"
      oggettoId={job.id}
      descrizione={`l'annuncio «${job.title}»`}
    />
    </>
  );
}
