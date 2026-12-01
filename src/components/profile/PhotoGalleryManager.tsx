import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { PiuIcon, XIcon } from "@/components/icons/uiIcons";
import { ManigliaIcon } from "@/components/icons/uiIcons";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { FotoStampata } from "@/components/ui/FotoStampata";
import { MAX_BYTE_FOTO, ridimensionaFoto } from "@/lib/foto";
import { MISURA_FOTO, ripiegaFoto, urlFoto } from "@/lib/foto";
import { Ventose } from "@/components/ui/Ventose";
import { PostIt } from "@/components/ui/PostIt";
import { FOTOGRAMMA, movimentoRidotto } from "@/lib/aScatti";
import { postiDopo, postoPiuVicino, sposta, type Punto } from "@/lib/riordino";

interface PhotoGalleryManagerProps {
  photos: string[];
  onPhotosChange: (photos: string[]) => void;
  userId: string;
  isEmployer?: boolean;
  maxPhotos?: number;
}

export function PhotoGalleryManager({
  photos,
  onPhotosChange,
  userId,
  isEmployer = false,
  maxPhotos = 10,
}: PhotoGalleryManagerProps) {
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const riordino = useRiordino(photos, onPhotosChange);
  // LE FOTO APPENA CARICATE SI SVILUPPANO come una Polaroid (19 novembre):
  // dalla carta vuota all'immagine in quattro pose. Solo quelle caricate qui,
  // adesso: non quelle che arrivano col profilo. Una volta sola.
  const [daSviluppare, setDaSviluppare] = useState<Set<string>>(() => new Set());
  const sviluppata = (url: string) =>
    setDaSviluppare((s) => {
      const n = new Set(s);
      n.delete(url);
      return n;
    });

  // Inchiostri, non pastelli: sono testo e icone su carta (§5).
  const primaryColor = isEmployer ? "text-employer-800" : "text-primary-strong";

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const remainingSlots = maxPhotos - photos.length;
    if (remainingSlots <= 0) {
      toast.error(`Massimo ${maxPhotos} foto consentite`);
      return;
    }

    const filesToUpload = Array.from(files).slice(0, remainingSlots);
    setIsUploading(true);

    try {
      const uploadedUrls: string[] = [];

      for (const originale of filesToUpload) {
        // Validate file type
        if (!originale.type.startsWith("image/")) {
          toast.error(`${originale.name} non è un'immagine valida`);
          continue;
        }

        // Ridimensionata nel telefono PRIMA di partire (lib/foto.ts): il
        // limite vale sul file che parte, non sullo scatto originale.
        const file = await ridimensionaFoto(originale);
        if (file.size > MAX_BYTE_FOTO) {
          toast.error(`${originale.name} supera i 5MB`);
          continue;
        }

        const fileExt = file.name.split(".").pop();
        const fileName = `${userId}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from("profile-photos")
          .upload(fileName, file);

        if (uploadError) {
          console.error("Upload error:", uploadError);
          toast.error(`Errore caricamento ${file.name}`);
          continue;
        }

        const { data: urlData } = supabase.storage
          .from("profile-photos")
          .getPublicUrl(fileName);

        uploadedUrls.push(urlData.publicUrl);
      }

      if (uploadedUrls.length > 0) {
        setDaSviluppare((s) => new Set([...s, ...uploadedUrls]));
        onPhotosChange([...photos, ...uploadedUrls]);
        toast.success(
          uploadedUrls.length === 1
            ? "Foto aggiunta!"
            : `${uploadedUrls.length} foto aggiunte!`
        );
      }
    } catch (error) {
      console.error("Upload error:", error);
      toast.error("Errore durante il caricamento");
    } finally {
      setIsUploading(false);
      // Reset input
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleRemove = (index: number) => {
    const newPhotos = photos.filter((_, i) => i !== index);
    onPhotosChange(newPhotos);
    toast.success("Foto rimossa");
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium">
          Foto ({photos.length}/{maxPhotos})
        </label>
        {/* Con una foto sola non c'è niente da riordinare. */}
        {photos.length > 1 && (
          <span className="text-xs text-muted-foreground">
            Tieni premuta una foto per spostarla
          </span>
        )}
      </div>

      {/* Foto STAMPATE (ui/FotoStampata), come nel profilo: cornice di carta
          col tratto delle card, scotch, la prima con «Foto profilo» scritto
          nel margine basso come su una Polaroid — al posto dell'etichetta
          colorata e dell'anello, che la distinguevano «col CSS». */}
      <div ref={riordino.refGriglia} className="relative grid grid-cols-3 gap-x-3 gap-y-5 pt-2">
        {photos.map((photo, index) => (
          <div
            key={photo}
            ref={(el) => {
              riordino.celle.current[index] = el;
            }}
            onPointerDown={(e) => riordino.premi(e, index)}
            // Il menu del telefono sulla pressione lunga di un'immagine
            // («Scarica immagine» su Android, l'anteprima su iPhone).
            onContextMenu={(e) => e.preventDefault()}
            className="group relative cursor-grab select-none [-webkit-touch-callout:none] active:cursor-grabbing"
          >
            <FotoStampata
              seme={photo}
              employer={isEmployer}
              scotch={[{ pezzo: "lungo", lato: "centro" }]}
              fondo={
                index === 0 ? (
                  <span className="text-[11px] font-medium text-ink-soft">Foto profilo</span>
                ) : undefined
              }
            >
              <img
                src={urlFoto(photo, MISURA_FOTO.miniatura)}
                onError={ripiegaFoto(photo)}
                decoding="async"
                alt={`Foto ${index + 1}`}
                className={cn("h-full w-full object-cover [-webkit-touch-callout:none]", daSviluppare.has(photo) && "foto-si-sviluppa")}
                draggable={false}
              />
              {daSviluppare.has(photo) && (
                <span
                  aria-hidden="true"
                  className="velo-sviluppo pointer-events-none absolute inset-0"
                  onAnimationEnd={() => sviluppata(photo)}
                />
              )}

              {/* Maniglia: solo col mouse, dove il trascinamento c'è davvero. */}
              <div className="absolute left-1 top-1 opacity-0 transition-opacity group-hover:opacity-100">
                <div className="rounded bg-ink/50 p-1">
                  <ManigliaIcon className="h-3 w-3 text-paper-sheet" />
                </div>
              </div>

              {/* ⚠️ SEMPRE visibile: era `opacity-0 group-hover:opacity-100`,
                  cioè sul telefono la foto non si poteva togliere. */}
              <button
                type="button"
                onClick={() => handleRemove(index)}
                aria-label={`Togli la foto ${index + 1}`}
                className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-ink/60 text-paper-sheet touch-feedback"
              >
                <XIcon className="h-3 w-3" />
              </button>
            </FotoStampata>
          </div>
        ))}

        {/* Il posto libero: una stampa vuota, tratteggiata, dritta. */}
        {photos.length < maxPhotos && (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="block w-full transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FotoStampata seme="aggiungi" vuota storta={false}>
              <div className="flex h-full w-full flex-col items-center justify-center gap-1">
                {isUploading ? (
                  <Ventose className={cn("h-6 w-6", primaryColor)} />
                ) : (
                  <>
                    <PiuIcon className={cn("h-6 w-6", primaryColor)} />
                    <span className={cn("text-xs font-medium", primaryColor)}>Aggiungi</span>
                  </>
                )}
              </div>
            </FotoStampata>
          </button>
        )}
      </div>

      {/* Niente riquadro «Aggiungi almeno una foto» a galleria vuota (24
          ottobre): era un rettangolo col bordo CSS che ripeteva la stampa
          vuota «Aggiungi» qui sopra. Basta la riga in fondo. */}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleUpload}
        className="hidden"
      />

      {/* Una NOTA: il post-it (Tommaso, 19 novembre), a sinistra e inclinato
          a sinistra (in configurazione, sopra, ce n'è uno a destra). */}
      <div className="pl-1 pt-1">
        <PostIt seme="prima-foto" staccabile gradi={-2.5} className="max-w-[230px]">
          La prima foto sarà la tua immagine profilo
        </PostIt>
      </div>
    </div>
  );
}

/* =====================================================================
 * IL RIORDINO COL DITO (1° dicembre). Tommaso: «c'è scritto trascina per
 * riordinare, ma non te lo fa fare… la polaroid si presta: è come
 * spiccicarla da un punto per attaccarla in un altro». Era il trascinamento
 * HTML5, che esiste solo col mouse: sul telefono il dito non lo accende.
 *
 * - TIENI PREMUTO (350 ms) e la stampa SI STACCA: a scatti, 12 fps (la carta
 *   va a scatti, §30), si alza, si inclina verso il lato da cui la tieni e
 *   resta un filo più grande. Su Android una vibrazione breve.
 * - Poi SEGUE IL DITO, liscia (il dito va liscio). Le altre si fanno da parte
 *   a scatti, tre pose. Vicino al bordo dell'area che scorre la pagina
 *   scorre da sola.
 * - LASCIATA, scivola al suo posto e SI RIATTACCA (le pose della puntina che
 *   si pianta, in piccolo); solo allora cambia l'ordine.
 * - Se il dito si muove PRIMA dei 350 ms è uno scorrimento: la pagina scorre
 *   come sempre. Una volta staccata, lo scorrimento si ferma
 *   (`preventDefault` su `touchmove`, che deve essere non passivo: per
 *   questo il listener è a mano e non `onTouchMove` di React).
 * - Col mouse niente attesa: basta trascinare.
 *
 * Durante il gesto non si ridisegna niente: posizioni e pose stanno negli
 * stili (`translate`, `scale`, `rotate`, separati dalla `rotate` della
 * stampa, che così resta storta). L'ordine nuovo si scrive una volta sola,
 * alla fine, e nello stesso commit gli stili tornano a zero
 * (`useLayoutEffect`): nessun salto.
 * ===================================================================== */

const ATTESA_STACCO = 350;
const SOGLIA_MOVIMENTO = 8;
/** [scala, gradi] — si stacca: un angolo si alza, poi tutta. Le ultime due
    uguali: con `steps(1, end)` l'ultima chiave arriva solo alla fine. */
const POSE_STACCA: [number, number][] = [
  [1.03, 0.4],
  [1.08, 0.8],
  [1.1, 1],
  [1.1, 1],
];
/** Si riattacca: preme, rimbalza, si assesta (come `POSE_PIANTA`, in piccolo). */
const POSE_ATTACCA: [number, number][] = [
  [1.1, 1],
  [1.02, -0.35],
  [0.97, 0.15],
  [1, 0],
  [1, 0],
];
const GRADI_STACCATA = 4;

interface Posto {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Gesto {
  puntatore: number;
  tipo: string;
  indice: number;
  el: HTMLElement;
  x0: number;
  y0: number;
  cx: number;
  cy: number;
  timer: number | null;
  staccata: boolean;
  verso: number;
  p0: Punto;
  posti: Posto[];
  bersaglio: number;
  scorrevole: HTMLElement | null;
  raf: number | null;
}

function contenitoreCheScorre(el: HTMLElement | null): HTMLElement | null {
  for (let e = el?.parentElement; e; e = e.parentElement) {
    const o = getComputedStyle(e).overflowY;
    if ((o === "auto" || o === "scroll") && e.scrollHeight > e.clientHeight) return e;
  }
  return null;
}

/** Sposta una stampa a `x, y` dal suo posto: a scatti, tre pose. */
function spostaA(el: HTMLElement, x: number, y: number) {
  const a = `${x}px ${y}px`;
  if (el.style.translate === a) return;
  const da = getComputedStyle(el).translate;
  el.getAnimations().forEach((an) => an.cancel());
  el.style.translate = a;
  if (movimentoRidotto()) return;
  el.animate([{ translate: da === "none" ? "0px 0px" : da }, { translate: a }], {
    duration: FOTOGRAMMA * 3,
    easing: "steps(3, start)",
  });
}

function pulisci(el: HTMLElement) {
  el.getAnimations().forEach((an) => an.cancel());
  el.style.translate = "";
  el.style.scale = "";
  el.style.rotate = "";
  el.style.zIndex = "";
  el.style.willChange = "";
  delete el.dataset.staccata;
}

/** Si riattacca al suo posto: le pose da staccata a ferma. */
function riattacca(el: HTMLElement, verso: number) {
  pulisci(el);
  if (movimentoRidotto()) return;
  el.animate(
    POSE_ATTACCA.map(([s, g]) => ({ scale: `${s}`, rotate: `${(g * GRADI_STACCATA * verso).toFixed(2)}deg`, easing: "steps(1, end)" })),
    { duration: FOTOGRAMMA * (POSE_ATTACCA.length - 1) }
  );
}

function useRiordino(photos: string[], onPhotosChange: (p: string[]) => void) {
  const refGriglia = useRef<HTMLDivElement>(null);
  const celle = useRef<(HTMLDivElement | null)[]>([]);
  const gesto = useRef<Gesto | null>(null);
  // Dopo che l'ordine nuovo è scritto: quale stampa si riattacca, e con che verso.
  const daRiattaccare = useRef<{ foto: string; verso: number } | null>(null);
  const fotoRif = useRef(photos);
  fotoRif.current = photos;
  const cambiaRif = useRef(onPhotosChange);
  cambiaRif.current = onPhotosChange;

  const nelGriglia = (cx: number, cy: number): Punto => {
    const g = refGriglia.current!.getBoundingClientRect();
    return { x: cx - g.left, y: cy - g.top };
  };

  const aggiorna = useCallback(() => {
    const g = gesto.current;
    if (!g?.staccata || !refGriglia.current) return;
    const p = nelGriglia(g.cx, g.cy);
    const dx = p.x - g.p0.x;
    const dy = p.y - g.p0.y;
    g.el.style.translate = `${dx}px ${dy}px`;
    const mio = g.posti[g.indice];
    const centri = g.posti.map((q) => ({ x: q.x + q.w / 2, y: q.y + q.h / 2 }));
    const t = postoPiuVicino(centri, { x: mio.x + mio.w / 2 + dx, y: mio.y + mio.h / 2 + dy });
    if (t === g.bersaglio) return;
    g.bersaglio = t;
    const dopo = postiDopo(g.posti.length, g.indice, t);
    celle.current.forEach((el, i) => {
      if (!el || i === g.indice || i >= g.posti.length) return;
      const q = g.posti[dopo[i]];
      spostaA(el, q.x - g.posti[i].x, q.y - g.posti[i].y);
    });
  }, []);

  // Vicino al bordo dell'area che scorre, la pagina scorre da sola.
  const scorriDaSola = useCallback(() => {
    const g = gesto.current;
    if (!g?.staccata) return;
    const sc = g.scorrevole;
    if (sc) {
      const r = sc.getBoundingClientRect();
      const alto = r.top + 70;
      // In fondo c'è spesso una pulsantiera fissa (Salva, Configura): ~90 px.
      const basso = Math.min(r.bottom, window.innerHeight) - 110;
      // Solo finché c'è ancora griglia da raggiungere da quella parte: oltre,
      // la pagina correrebbe fino in fondo al modulo.
      const gr = refGriglia.current?.getBoundingClientRect();
      let v = 0;
      if (g.cy < alto && gr && gr.top < alto) v = -Math.min(14, (alto - g.cy) / 4);
      else if (g.cy > basso && gr && gr.bottom > basso) v = Math.min(14, (g.cy - basso) / 4);
      if (v !== 0) {
        const prima = sc.scrollTop;
        sc.scrollTop += v;
        if (sc.scrollTop !== prima) aggiorna();
      }
    }
    g.raf = requestAnimationFrame(scorriDaSola);
  }, [aggiorna]);

  const stacca = useCallback(() => {
    const g = gesto.current;
    const griglia = refGriglia.current;
    if (!g || g.staccata || !griglia) return;
    g.timer = null;
    const gr = griglia.getBoundingClientRect();
    g.posti = fotoRif.current.map((_, i) => {
      const r = celle.current[i]!.getBoundingClientRect();
      return { x: r.left - gr.left, y: r.top - gr.top, w: r.width, h: r.height };
    });
    g.p0 = nelGriglia(g.cx, g.cy);
    g.bersaglio = g.indice;
    // Si alza dal lato da cui la tieni.
    const mio = g.posti[g.indice];
    g.verso = g.p0.x < mio.x + mio.w / 2 ? -1 : 1;
    g.staccata = true;
    g.scorrevole = contenitoreCheScorre(griglia);
    const el = g.el;
    el.style.zIndex = "30";
    el.style.willChange = "translate";
    // Sollevata dalla carta: l'ombra si allunga (index.css, «IL RIORDINO»).
    el.dataset.staccata = "";
    const [s, k] = POSE_STACCA[POSE_STACCA.length - 1];
    el.style.scale = `${s}`;
    el.style.rotate = `${k * GRADI_STACCATA * g.verso}deg`;
    if (!movimentoRidotto()) {
      el.animate(
        [{ scale: "1", rotate: "0deg", easing: "steps(1, end)" }, ...POSE_STACCA.map(([sc, gr2]) => ({ scale: `${sc}`, rotate: `${(gr2 * GRADI_STACCATA * g.verso).toFixed(2)}deg`, easing: "steps(1, end)" }))],
        { duration: FOTOGRAMMA * POSE_STACCA.length }
      );
    }
    try {
      navigator.vibrate?.(8);
    } catch {
      /* non tutti i telefoni */
    }
    g.raf = requestAnimationFrame(scorriDaSola);
  }, [scorriDaSola]);

  const lascia = useCallback(() => {
    const g = gesto.current;
    gesto.current = null;
    if (!g) return;
    if (g.timer) window.clearTimeout(g.timer);
    if (g.raf) cancelAnimationFrame(g.raf);
    if (!g.staccata) return;
    const da = g.posti[g.indice];
    const a = g.posti[g.bersaglio];
    const fine = `${a.x - da.x}px ${a.y - da.y}px`;
    const fatto = () => {
      if (g.bersaglio === g.indice) {
        // Torna dov'era: si riattacca lì, l'ordine non cambia.
        celle.current.forEach((el) => el && el !== g.el && pulisci(el));
        riattacca(g.el, g.verso);
        return;
      }
      daRiattaccare.current = { foto: fotoRif.current[g.indice], verso: g.verso };
      cambiaRif.current(sposta(fotoRif.current, g.indice, g.bersaglio));
    };
    if (movimentoRidotto()) {
      g.el.style.translate = fine;
      fatto();
      return;
    }
    // Lasciata, scivola al suo posto: è ancora la spinta del dito, liscia.
    const corsa = g.el.animate([{ translate: g.el.style.translate || "0px 0px" }, { translate: fine }], {
      duration: 140,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    });
    g.el.style.translate = fine;
    corsa.onfinish = fatto;
    corsa.oncancel = fatto;
  }, []);

  // L'ordine nuovo è scritto: nello stesso commit le stampe sono già al loro
  // posto nel DOM, quindi gli spostamenti si azzerano senza salti.
  useLayoutEffect(() => {
    const r = daRiattaccare.current;
    if (!r) return;
    daRiattaccare.current = null;
    celle.current.forEach((el, i) => {
      if (!el) return;
      if (photos[i] === r.foto) riattacca(el, r.verso);
      else pulisci(el);
    });
  }, [photos]);

  const premi = useCallback(
    (e: React.PointerEvent<HTMLElement>, indice: number) => {
      if (gesto.current || e.button !== 0) return;
      // La X per togliere la foto è un bottone: lì niente riordino.
      if ((e.target as HTMLElement).closest("button")) return;
      if (fotoRif.current.length < 2) return;
      gesto.current = {
        puntatore: e.pointerId,
        tipo: e.pointerType,
        indice,
        el: e.currentTarget,
        x0: e.clientX,
        y0: e.clientY,
        cx: e.clientX,
        cy: e.clientY,
        timer: e.pointerType === "mouse" ? null : window.setTimeout(stacca, ATTESA_STACCO),
        staccata: false,
        verso: 1,
        p0: { x: 0, y: 0 },
        posti: [],
        bersaglio: indice,
        scorrevole: null,
        raf: null,
      };
    },
    [stacca]
  );

  useEffect(() => {
    const muovi = (e: PointerEvent) => {
      const g = gesto.current;
      if (!g || e.pointerId !== g.puntatore) return;
      g.cx = e.clientX;
      g.cy = e.clientY;
      if (!g.staccata) {
        if (Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < SOGLIA_MOVIMENTO) return;
        if (g.tipo === "mouse") stacca();
        else {
          // Il dito si è mosso prima dello stacco: è uno scorrimento.
          if (g.timer) window.clearTimeout(g.timer);
          gesto.current = null;
          return;
        }
      }
      aggiorna();
    };
    const su = (e: PointerEvent) => {
      if (gesto.current && e.pointerId === gesto.current.puntatore) lascia();
    };
    // Staccata, il dito non fa più scorrere la pagina.
    const tocco = (e: TouchEvent) => {
      if (gesto.current?.staccata && e.cancelable) e.preventDefault();
    };
    window.addEventListener("pointermove", muovi);
    window.addEventListener("pointerup", su);
    window.addEventListener("pointercancel", su);
    // Sulla griglia, non sulla finestra: un `touchmove` non passivo fa
    // aspettare il codice a OGNI scorrimento su cui è in ascolto.
    const griglia = refGriglia.current;
    griglia?.addEventListener("touchmove", tocco, { passive: false });
    return () => {
      window.removeEventListener("pointermove", muovi);
      window.removeEventListener("pointerup", su);
      window.removeEventListener("pointercancel", su);
      griglia?.removeEventListener("touchmove", tocco);
      const g = gesto.current;
      if (g?.timer) window.clearTimeout(g.timer);
      if (g?.raf) cancelAnimationFrame(g.raf);
      gesto.current = null;
    };
  }, [aggiorna, lascia, stacca]);

  return { refGriglia, celle, premi };
}
