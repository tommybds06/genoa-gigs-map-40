import { useMemo, useRef, useState, type PointerEvent } from "react";
import { motion, useMotionValue, useTransform, useAnimation, PanInfo } from "framer-motion";
import { DoppiaSpuntaIcon, RispondiIcon } from "@/components/icons/uiIcons";
import { DocumentoIcon, OrologioIcon } from "@/components/icons/uiIcons";
import { eSegnaposto, etichettaMessaggio, nomeAllegato, tipoAllegato } from "@/lib/allegati";
import { useAllegato } from "@/hooks/useAttachmentUrl";
import { VocaleInBolla } from "@/components/chat/Vocale";
import { MISURA_FOTO } from "@/lib/foto";
import { useMisure } from "@/hooks/useMisure";
import { formaBolla } from "@/lib/formaBolla";
import { oraMessaggio } from "@/lib/dates";
import type { Messaggio } from "@/hooks/useMessaggi";
import { cn } from "@/lib/utils";

interface MessageBubbleProps {
  message: Messaggio;
  isOwn: boolean;
  isEmployer: boolean;
  onReply: (message: Messaggio) => void;
  /** Pressione lunga (o tasto destro): il menu del messaggio, accanto alla bolla. */
  onMenu?: (message: Messaggio, bolla: DOMRect) => void;
  /** Il messaggio prima è della stessa persona, vicino nel tempo: stesso gruppo. */
  continuaGruppo: boolean;
  /** Il messaggio dopo NON è della stessa persona: chiude il gruppo. */
  chiudeGruppo: boolean;
  /** Rimanda un messaggio che non è partito. */
  onRiprova?: (message: Messaggio) => void;
  /** Tocco sulla foto: a tutto schermo (7 dicembre). */
  onApriFoto?: (message: Messaggio) => void;
}

const SWIPE_THRESHOLD = 50; // px per far scattare la risposta
const PRESSIONE_LUNGA = 450; // ms

/* ⚠️ IL MENU APERTO MENTRE LA CHAT SCORRE (29 novembre, Tommaso: «se scorri
   e riesci a selezionare un messaggio, non evidenzia quel messaggio ma una
   casella della sua dimensione a caso, nel punto in cui stavi scorrendo»).
   Il buco chiaro del velo si calcola su dove sta la bolla quando il menu si
   apre: se la chat sta ancora correndo per lo slancio del dito, la bolla se
   ne va e il buco resta lì. Quindi niente menu se qualcosa ha scorso negli
   ultimi `QUIETE` ms. Un ascoltatore solo per tutta la chat, messo alla
   prima pressione (in cattura: lo scorrimento di un contenitore non sale). */
const QUIETE = 250;
let ultimoScorrimento = 0;
let ascoltoScorrimento = false;
function ascoltaScorrimento() {
  if (ascoltoScorrimento) return;
  ascoltoScorrimento = true;
  window.addEventListener("scroll", () => (ultimoScorrimento = Date.now()), { capture: true, passive: true });
}
const TOLLERANZA_DITO = 10; // px: oltre, è uno scorrimento e non una pressione

/**
 * LA BOLLA DI UN MESSAGGIO.
 *
 * - Forma a mano (`lib/formaBolla.ts`) come ritaglio, misurata sulle sue
 *   dimensioni vere; l'angolo dal lato di chi parla è piccolo sull'ultima di
 *   un gruppo e in alto su quelle che lo continuano.
 * - Solo l'ora: la data la dice il separatore di giornata.
 * - La citazione di una risposta sta DENTRO la bolla (prima era un pezzo
 *   staccato sopra, con un'altra forma).
 * - I miei messaggi appena scritti compaiono subito (vedi `useMessaggi`):
 *   orologio finché il database non conferma, «Non inviato» se fallisce.
 * - RISPONDERE (12 novembre): trascinando la bolla verso destra, ANCHE le
 *   proprie. Prima il gesto era acceso solo sui messaggi dell'altro, e a un
 *   proprio messaggio non si poteva rispondere («non si può rispondere ad un
 *   proprio messaggio», Tommaso).
 * - PRESSIONE LUNGA (o tasto destro) → `onMenu`: Rispondi, Copia, e sui
 *   propri Elimina (per tutti e due, 7 dicembre). Per questo
 *   sul telefono il testo non si seleziona più tenendo premuto (c'è «Copia»);
 *   col mouse sì.
 * - ALLEGATI: una foto, oppure un DOCUMENTO PDF (`lib/allegati.ts`): una riga
 *   con l'icona e il nome, che si apre toccandola. È un link vero (`<a>`), con
 *   l'indirizzo firmato già pronto: aprire una finestra DOPO un'attesa, su
 *   iPhone, viene bloccato come popup.
 */
export const MessageBubble = ({
  message,
  isOwn,
  isEmployer,
  onReply,
  onMenu,
  continuaGruppo,
  chiudeGruppo,
  onRiprova,
  onApriFoto,
}: MessageBubbleProps) => {
  const [, setShowReplyIcon] = useState(false);
  const tipo = tipoAllegato(message.attachment_url);
  const documento = tipo === "documento";
  /** Tolto dalla moderazione dopo una segnalazione (30 novembre): niente
      testo né allegato, solo la riga che lo dice. */
  const tolto = !!message.nascosto_il;
  const vocale = tipo === "vocale";
  // Un documento o un vocale si firmano così come sono; una foto si chiede
  // già ridimensionata. ⚠️ Un vocale MIO appena registrato si carica mentre
  // la bolla c'è già (`stato`): l'indirizzo si firma quando il file esiste.
  const { url: attachmentUrl, ripiega: ripiegaAllegato, caricata: allegatoCaricato } = useAllegato(
    vocale && message.stato ? null : message.attachment_url,
    documento || vocale ? undefined : MISURA_FOTO.grande
  );

  /* La pressione lunga. Un timer che parte al tocco e si annulla se il dito
     si sposta (è uno scorrimento, o il trascinamento della risposta) o si
     alza. `contextmenu` copre il tasto destro e, su Android, la pressione
     lunga del sistema: lì si ferma il menu nativo e si apre il nostro, una
     volta sola. */
  const pressione = useRef<{ timer: number; x: number; y: number } | null>(null);
  const menuAperto = useRef(0);
  const apriMenu = () => {
    // «In invio» no; «Non inviato» sì (Copia, Elimina: 7 dicembre).
    if (!onMenu || message.stato === "invio") return;
    if (Date.now() - menuAperto.current < 800) return;
    if (Date.now() - ultimoScorrimento < QUIETE) return;
    menuAperto.current = Date.now();
    const bolla = ref.current?.getBoundingClientRect();
    if (!bolla) return;
    if (navigator.vibrate) navigator.vibrate(10);
    onMenu(message, bolla);
  };
  const annullaPressione = () => {
    if (pressione.current) window.clearTimeout(pressione.current.timer);
    pressione.current = null;
  };
  /* Il tocco sulla foto la apre, ma non quello che chiude una pressione lunga
     (il dito che si alza dopo il menu) né la fine di uno scorrimento o del
     trascinamento per rispondere. */
  const mosso = useRef(false);
  const toccoFoto = () => {
    if (!onApriFoto || message.stato || mosso.current) return;
    if (Date.now() - menuAperto.current < 800) return;
    onApriFoto(message);
  };
  const iniziaPressione = (e: PointerEvent) => {
    mosso.current = false;
    if (e.pointerType === "mouse" || (e.target as HTMLElement).closest("a, button")) return;
    ascoltaScorrimento();
    annullaPressione();
    pressione.current = { x: e.clientX, y: e.clientY, timer: window.setTimeout(apriMenu, PRESSIONE_LUNGA) };
  };
  const muoviPressione = (e: PointerEvent) => {
    const p = pressione.current;
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > TOLLERANZA_DITO) {
      mosso.current = true;
      annullaPressione();
    }
  };
  const x = useMotionValue(0);
  const controls = useAnimation();
  const { ref, misure } = useMisure<HTMLDivElement>();

  const replyIconOpacity = useTransform(x, [0, 30, SWIPE_THRESHOLD], [0, 0.5, 1]);
  const replyIconScale = useTransform(x, [0, 30, SWIPE_THRESHOLD], [0.5, 0.8, 1]);

  // Angolo piccolo dal lato di chi parla: [alto-sx, alto-dx, basso-dx, basso-sx].
  const clipPath = useMemo(() => {
    if (!misure || misure.w === 0) return undefined;
    const piccoli: [boolean, boolean, boolean, boolean] = isOwn
      ? [false, continuaGruppo, chiudeGruppo, false]
      : [continuaGruppo, false, false, chiudeGruppo];
    return `path("${formaBolla(misure.w, misure.h, message.id, { piccoli })}")`;
  }, [misure, isOwn, continuaGruppo, chiudeGruppo, message.id]);

  // ⚠️ Il fondo segue il ruolo e il testo pure, in coppia (§5).
  const colori = isOwn
    ? isEmployer
      ? "bg-employer-700 text-employer-foreground"
      : "bg-primary text-primary-foreground"
    : "bg-paper-sunken text-foreground";
  const coloriOra = isOwn
    ? isEmployer
      ? "text-employer-foreground/75"
      : "text-primary-foreground/70"
    : "text-muted-foreground";
  const coloriCitazione = isOwn
    ? isEmployer
      ? "bg-employer-800/40 border-employer-foreground/60"
      : "bg-paper-sheet/45 border-primary-foreground/50"
    : "bg-paper-sheet/70 border-ink-soft/50";

  const handleDragEnd = async (_: unknown, info: PanInfo) => {
    if (info.offset.x > SWIPE_THRESHOLD) {
      if (navigator.vibrate) navigator.vibrate(10);
      onReply(message);
    }
    await controls.start({ x: 0, transition: { type: "spring", stiffness: 400, damping: 25 } });
    setShowReplyIcon(false);
  };

  const fallito = message.stato === "errore";

  return (
    /* `data-messaggio`: «Cerca in chat» scorre fin qui e fa lampeggiare la
       riga. `-mx-4 px-4`: la riga arriva ai bordi dello schermo (il
       contenitore ha `px-4`), così il lampo e il trascinamento li prendono.
       Il margine SCIVOLA: quando un messaggio vicino se ne va
       (`UscitaMessaggio`) questo può cambiare gruppo, e i 10 px di
       differenza a scatto si vedevano come un sobbalzo. Un messaggio nuovo
       nasce già col suo margine: la transizione non parte. */
    <div
      data-messaggio={message.id}
      className={cn(
        "group relative -mx-4 px-4 [transition:margin-top_260ms_cubic-bezier(0.4,0,0.2,1)]",
        continuaGruppo ? "mt-0.5" : "mt-3"
      )}
    >
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 rounded-full bg-muted p-2"
        style={{ opacity: replyIconOpacity, scale: replyIconScale }}
      >
        <RispondiIcon className="h-4 w-4 text-muted-foreground" />
      </motion.div>

      {/* ⚠️ Si trascina TUTTA LA RIGA, non la bolla (13 novembre, Tommaso:
          «funziona solo se trascini esattamente sopra il messaggio»): il gesto
          parte anche dallo spazio vuoto accanto, come su WhatsApp. framer mette
          da sé `touch-action: pan-y`, quindi in verticale la chat scorre. */}
      <motion.div
        className={cn("flex w-full", isOwn ? "justify-end" : "justify-start")}
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        // Solo verso destra: a sinistra la bolla non si muove.
        dragElastic={{ left: 0, right: 0.5 }}
        onDrag={(_, info) => setShowReplyIcon(info.offset.x > 20)}
        onDragEnd={handleDragEnd}
        animate={controls}
        style={{ x }}
      >
       <div className="flex max-w-[78%] flex-col">
        <div
          ref={ref}
          className={cn(
            "relative select-none px-3.5 pb-1.5 pt-2 [-webkit-touch-callout:none] md:select-auto",
            colori,
            fallito && "opacity-70"
          )}
          // Finché non c'è la misura, un raggio CSS: niente lampo squadrato.
          style={clipPath ? { clipPath } : { borderRadius: 18 }}
          onPointerDown={iniziaPressione}
          onPointerMove={muoviPressione}
          onPointerUp={annullaPressione}
          onPointerCancel={annullaPressione}
          onContextMenu={(e) => {
            if (!onMenu) return;
            ascoltaScorrimento();
            e.preventDefault();
            annullaPressione();
            apriMenu();
          }}
        >
          {message.reply_to && (
            <div className={cn("mb-1.5 rounded-lg border-l-2 px-2.5 py-1 text-xs", coloriCitazione)}>
              <p className="line-clamp-2 font-medium opacity-90">{etichettaMessaggio(message.reply_to)}</p>
            </div>
          )}

          {tolto ? (
            <p className="text-[14px] italic leading-snug opacity-80">Messaggio tolto dopo una segnalazione</p>
          ) : vocale ? (
            <VocaleInBolla
              percorso={message.attachment_url!}
              url={attachmentUrl}
              inInvio={message.stato === "invio"}
              colori={
                isOwn
                  ? isEmployer
                    ? "bg-employer-foreground text-employer-700"
                    : "bg-primary-foreground text-primary"
                  : "bg-ink text-paper-sunken"
              }
            />
          ) : documento ? (
            /* Il documento: icona, nome, «PDF». Un link vero, così si apre al
               tocco anche su iPhone. Finché l'indirizzo non è firmato è solo
               una riga, senza link. */
            <a
              href={attachmentUrl ?? undefined}
              target="_blank"
              rel="noopener noreferrer"
              draggable={false}
              className={cn(
                "-mx-1.5 mb-1.5 mt-0.5 flex min-w-[190px] items-center gap-2.5 rounded-xl px-2.5 py-2 transition-opacity active:opacity-70",
                coloriCitazione.split(" ")[0]
              )}
            >
              <DocumentoIcon className="h-7 w-7 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 break-all text-[14px] font-medium leading-snug">
                  {nomeAllegato(message.attachment_url!)}
                </span>
                <span className="block text-[11px] opacity-75">PDF · tocca per aprire</span>
              </span>
            </a>
          ) : (
            attachmentUrl && (
              <div className="-mx-1.5 mb-1.5 mt-0.5">
                <img
                  src={attachmentUrl}
                  onError={ripiegaAllegato}
                  onLoad={allegatoCaricato}
                  onClick={toccoFoto}
                  decoding="async"
                  alt="Foto"
                  role={onApriFoto ? "button" : undefined}
                  aria-label={onApriFoto ? "Apri la foto a tutto schermo" : undefined}
                  className="h-auto max-h-64 max-w-full cursor-zoom-in rounded-xl object-cover"
                />
              </div>
            )
          )}

          {!tolto && message.content && !eSegnaposto(message.content) && (
            <p className="message-content text-[15px] leading-snug md:select-text">{message.content}</p>
          )}

          <div className={cn("mt-0.5 flex items-center justify-end gap-1", coloriOra)}>
            <span className="text-[11px] tabular-nums">{oraMessaggio(message.created_at)}</span>
            {isOwn &&
              (message.stato === "invio" ? (
                <OrologioIcon className="h-3 w-3" aria-label="In invio" />
              ) : fallito ? null : (
                /* LETTO nel colore dell'ALTRO ruolo (Tommaso, 22 ottobre): blu
                   sull'arancio del worker, arancio sul blu dell'employer. Le
                   tinte sono quelle che reggono 3:1 su quella bolla: il blu
                   inchiostro (3,29) e un arancio chiaro (3,18); i colori di
                   brand pieni darebbero 2,30. Non letto: la spunta tenue. */
                <DoppiaSpuntaIcon
                  className={cn(
                    "h-4 w-4",
                    message.is_read
                      ? isEmployer
                        ? "text-[hsl(var(--brand-orange-chiaro))]"
                        : "text-[hsl(var(--letto-su-worker))]"
                      : "opacity-60"
                  )}
                  aria-label={message.is_read ? "Letto" : "Inviato"}
                />
              ))}
          </div>

          {/* Desktop: rispondere col passaggio del mouse. */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onReply(message);
            }}
            aria-label="Rispondi"
            className="absolute -left-10 top-1/2 hidden -translate-y-1/2 rounded-full p-2 opacity-0 transition-colors hover:bg-muted group-hover:opacity-100 md:block"
          >
            <RispondiIcon className="h-4 w-4 text-muted-foreground" />
          </button>
        </div>

        {fallito && (
          <button
            type="button"
            onClick={() => onRiprova?.(message)}
            className="mt-1 self-end text-xs font-medium text-danger transition-opacity active:opacity-60"
          >
            Non inviato · Tocca per riprovare
          </button>
        )}
       </div>
      </motion.div>
    </div>
  );
};
