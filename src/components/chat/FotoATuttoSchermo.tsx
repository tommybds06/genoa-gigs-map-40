import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as PE } from "react";
import { createPortal } from "react-dom";
import { XIcon } from "@/components/icons/uiIcons";
import { Ventose } from "@/components/ui/Ventose";
import { useAllegato } from "@/hooks/useAttachmentUrl";
import { MISURA_FOTO } from "@/lib/foto";
import { eSegnaposto } from "@/lib/allegati";
import { etichettaGiorno, oraMessaggio } from "@/lib/dates";
import type { Messaggio } from "@/hooks/useMessaggi";

/**
 * LA FOTO DELLA CHAT A TUTTO SCHERMO (7 dicembre) — toccando una foto in una
 * bolla, o in «Cerca in chat».
 *
 * La foto INTERA, non ritagliata: in chat si mandano foto di documenti,
 * turni, scontrini, che vanno lette fino al bordo. Per questo niente
 * Polaroid quadrata qui (la pila del profilo ritaglia: §22). Fondo
 * d'inchiostro, come ogni visore di foto: il contenuto prima di tutto.
 *
 * Gesti, lisci (è il dito che comanda, `lib/aScatti`):
 * - a sinistra / a destra → la foto dopo / prima di questa chat;
 * - giù → si chiude (il fondo sfuma seguendo il dito);
 * - due dita → ingrandisce attorno al punto fra le dita; doppio tocco →
 *   2,5× sul punto toccato, o torna intera; ingrandita, un dito la sposta;
 * - un tocco → nasconde e mostra testata e didascalia.
 * Le trasformazioni si scrivono negli stili, mai nello stato: un gesto non
 * ridisegna React.
 *
 * ⚠️ È un portal SOPRA un'eventuale scheda di Radix/vaul aperta («Cerca in
 * chat»): ferma il `pointerdown` e dichiara `pointer-events: auto`, se no il
 * suo tocco chiuderebbe la scheda sotto o non arriverebbe (§12).
 */

const ZOOM_DOPPIO = 2.5;
const ZOOM_MAX = 4;
const SOGLIA_ASSE = 10; // px prima di decidere se il gesto è orizzontale o verticale
const SOGLIA_CHIUSURA = 120; // px verso il basso
const VELOCITA = 0.45; // px/ms: un colpo veloce vale anche sotto soglia
const DOPPIO_TOCCO = 300; // ms

type Gesto =
  | { tipo: "nessuno" }
  | { tipo: "forse"; x0: number; y0: number; t0: number }
  | { tipo: "scorri"; x0: number; t0: number; dx: number }
  | { tipo: "chiudi"; y0: number; t0: number; dy: number }
  | { tipo: "sposta"; x0: number; y0: number; tx0: number; ty0: number; dopoPizzico?: boolean }
  | { tipo: "pizzico"; d0: number; s0: number; qx: number; qy: number };

export function FotoATuttoSchermo({
  foto,
  apertaSu,
  mioId,
  nomeAltro,
  onChiudi,
  onMostraInChat,
}: {
  /** Le foto della chat, dalla più vecchia. */
  foto: Messaggio[];
  /** L'id del messaggio della foto da cui si parte; null = chiuso. */
  apertaSu: string | null;
  mioId: string | undefined;
  nomeAltro: string;
  onChiudi: () => void;
  onMostraInChat: (idMessaggio: string) => void;
}) {
  const [indice, setIndice] = useState(0);
  const [interfaccia, setInterfaccia] = useState(true);
  const fondo = useRef<HTMLDivElement>(null);
  const striscia = useRef<HTMLDivElement>(null);
  const corrente = useRef<HTMLImageElement | null>(null);
  const zoom = useRef({ s: 1, tx: 0, ty: 0 });
  const dita = useRef(new Map<number, { x: number; y: number }>());
  const gesto = useRef<Gesto>({ tipo: "nessuno" });
  const ultimoTocco = useRef<{ t: number; x: number; y: number } | null>(null);
  const tocco = useRef<number | undefined>();
  const fermo = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // All'apertura: la foto toccata, interfaccia visibile, niente zoom.
  useLayoutEffect(() => {
    if (!apertaSu) return;
    const i = foto.findIndex((m) => m.id === apertaSu);
    setIndice(Math.max(0, i));
    setInterfaccia(true);
    zoom.current = { s: 1, tx: 0, ty: 0 };
    if (!fermo) {
      fondo.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
      striscia.current?.animate([{ transform: "scale(0.96)" }, { transform: "none" }], { duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
    }
    // Solo all'apertura: le foto che cambiano mentre è aperta non la riportano indietro.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apertaSu]);

  useLayoutEffect(() => {
    if (striscia.current) striscia.current.style.transform = "";
  }, [indice]);

  // Esc (col computer): chiude il visore e non la scheda sotto.
  useEffect(() => {
    if (!apertaSu) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onChiudi();
    };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [apertaSu, onChiudi]);

  // Una foto eliminata mentre la si guarda (anche dall'altro): si resta nei limiti, o si chiude.
  useEffect(() => {
    if (!apertaSu) return;
    if (foto.length === 0) onChiudi();
    else if (indice > foto.length - 1) setIndice(foto.length - 1);
  }, [foto.length, indice, apertaSu, onChiudi]);

  const scriviZoom = useCallback((anima = false) => {
    const img = corrente.current;
    if (!img) return;
    const { s, tx, ty } = zoom.current;
    const t = s === 1 && tx === 0 && ty === 0 ? "none" : `translate(${tx}px, ${ty}px) scale(${s})`;
    if (anima && !fermo) {
      img.animate([{ transform: getComputedStyle(img).transform }, { transform: t }], { duration: 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
    }
    img.style.transform = t;
  }, [fermo]);

  /** Lo spostamento massimo perché la foto ingrandita non lasci vuoti ai lati. */
  const limita = () => {
    const img = corrente.current;
    if (!img) return;
    const z = zoom.current;
    const W = img.clientWidth, H = img.clientHeight;
    // La foto disegnata dentro l'elemento (`object-contain`).
    const r = img.naturalWidth && img.naturalHeight ? Math.min(W / img.naturalWidth, H / img.naturalHeight) : 1;
    const w = (img.naturalWidth || W) * r * z.s, h = (img.naturalHeight || H) * r * z.s;
    const mx = Math.max(0, (w - W) / 2), my = Math.max(0, (h - H) / 2);
    z.tx = Math.min(mx, Math.max(-mx, z.tx));
    z.ty = Math.min(my, Math.max(-my, z.ty));
  };

  // La foto occupa tutto lo schermo e si ingrandisce dal suo centro.
  const centro = () => ({ cx: window.innerWidth / 2, cy: window.innerHeight / 2 });

  const azzeraStriscia = (anima: boolean) => {
    const el = striscia.current;
    if (!el) return;
    if (anima && !fermo) el.animate([{ transform: getComputedStyle(el).transform }, { transform: "none" }], { duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
    el.style.transform = "";
    if (fondo.current) fondo.current.style.opacity = "";
  };

  const vai = (verso: 1 | -1) => {
    const el = striscia.current;
    const W = window.innerWidth;
    const prossimo = indice + verso;
    if (!el || prossimo < 0 || prossimo >= foto.length) return azzeraStriscia(true);
    // La striscia resta spostata finché la foto nuova non è al centro: la
    // rimette a posto l'effetto sul cambio d'indice, nello stesso disegno.
    const fine = () => {
      zoom.current = { s: 1, tx: 0, ty: 0 };
      setIndice(prossimo);
    };
    if (fermo) return fine();
    el.animate([{ transform: getComputedStyle(el).transform }, { transform: `translateX(${-verso * W}px)` }], {
      duration: 200,
      easing: "cubic-bezier(0.33, 1, 0.68, 1)",
    }).onfinish = fine;
    el.style.transform = `translateX(${-verso * W}px)`;
  };

  const chiudi = (dalBasso = false) => {
    const el = striscia.current;
    if (fermo || !el) return onChiudi();
    const da = getComputedStyle(el).transform;
    el.animate([{ transform: da }, { transform: `translateY(${dalBasso ? window.innerHeight : 0}px) ${dalBasso ? "" : "scale(0.96)"}` }], {
      duration: 180,
      easing: "ease-in",
    });
    fondo.current?.animate([{ opacity: getComputedStyle(fondo.current).opacity }, { opacity: 0 }], { duration: 180, easing: "ease-in" }).finished.then(onChiudi, onChiudi);
  };

  const giu = (e: PE<HTMLDivElement>) => {
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    dita.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const z = zoom.current;
    if (dita.current.size === 2) {
      const [a, b] = [...dita.current.values()];
      const { cx, cy } = centro();
      const mx = (a.x + b.x) / 2 - cx, my = (a.y + b.y) / 2 - cy;
      gesto.current = { tipo: "pizzico", d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, s0: z.s, qx: (mx - z.tx) / z.s, qy: (my - z.ty) / z.s };
      azzeraStriscia(false);
      return;
    }
    gesto.current = z.s > 1
      ? { tipo: "sposta", x0: e.clientX, y0: e.clientY, tx0: z.tx, ty0: z.ty }
      : { tipo: "forse", x0: e.clientX, y0: e.clientY, t0: performance.now() };
  };

  const muovi = (e: PE<HTMLDivElement>) => {
    if (!dita.current.has(e.pointerId)) return;
    dita.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesto.current;
    const z = zoom.current;
    if (g.tipo === "pizzico" && dita.current.size >= 2) {
      const [a, b] = [...dita.current.values()];
      const { cx, cy } = centro();
      const s = Math.min(ZOOM_MAX, Math.max(0.8, (g.s0 * Math.hypot(a.x - b.x, a.y - b.y)) / g.d0));
      const mx = (a.x + b.x) / 2 - cx, my = (a.y + b.y) / 2 - cy;
      zoom.current = { s, tx: mx - s * g.qx, ty: my - s * g.qy };
      scriviZoom();
    } else if (g.tipo === "sposta") {
      z.tx = g.tx0 + e.clientX - g.x0;
      z.ty = g.ty0 + e.clientY - g.y0;
      limita();
      scriviZoom();
    } else if (g.tipo === "forse") {
      const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
      if (Math.hypot(dx, dy) < SOGLIA_ASSE) return;
      gesto.current = Math.abs(dx) > Math.abs(dy)
        ? { tipo: "scorri", x0: g.x0, t0: g.t0, dx }
        : dy > 0 ? { tipo: "chiudi", y0: g.y0, t0: g.t0, dy } : { tipo: "nessuno" };
      muovi(e);
    } else if (g.tipo === "scorri") {
      g.dx = e.clientX - g.x0;
      // Elastico sulla prima e sull'ultima.
      const bordo = (indice === 0 && g.dx > 0) || (indice === foto.length - 1 && g.dx < 0);
      if (striscia.current) striscia.current.style.transform = `translateX(${bordo ? g.dx / 3 : g.dx}px)`;
    } else if (g.tipo === "chiudi") {
      g.dy = Math.max(0, e.clientY - g.y0);
      if (striscia.current) striscia.current.style.transform = `translateY(${g.dy}px) scale(${1 - Math.min(0.15, g.dy / 2000)})`;
      if (fondo.current) fondo.current.style.opacity = String(Math.max(0.2, 1 - g.dy / 400));
    }
  };

  const su = (e: PE<HTMLDivElement>) => {
    if (!dita.current.has(e.pointerId)) return;
    const pos = dita.current.get(e.pointerId)!;
    dita.current.delete(e.pointerId);
    const g = gesto.current;
    const z = zoom.current;
    if (g.tipo === "pizzico") {
      if (dita.current.size === 1) {
        // Resta un dito: continua spostando. ⚠️ Quando si alza NON è un
        // tocco (nasconderebbe la testata alla fine di ogni pizzico).
        const [d] = [...dita.current.values()];
        gesto.current = { tipo: "sposta", x0: d.x, y0: d.y, tx0: z.tx, ty0: z.ty, dopoPizzico: true };
        return;
      }
      if (z.s < 1.05) zoom.current = { s: 1, tx: 0, ty: 0 };
      else limita();
      scriviZoom(true);
      gesto.current = { tipo: "nessuno" };
      return;
    }
    if (dita.current.size > 0) return;
    gesto.current = { tipo: "nessuno" };
    if (g.tipo === "scorri") {
      const v = g.dx / Math.max(1, performance.now() - g.t0);
      if (g.dx < -window.innerWidth / 5 || v < -VELOCITA) return vai(1);
      if (g.dx > window.innerWidth / 5 || v > VELOCITA) return vai(-1);
      return azzeraStriscia(true);
    }
    if (g.tipo === "chiudi") {
      const v = g.dy / Math.max(1, performance.now() - g.t0);
      if (g.dy > SOGLIA_CHIUSURA || v > VELOCITA) return chiudi(true);
      return azzeraStriscia(true);
    }
    if (g.tipo === "forse" || (g.tipo === "sposta" && !g.dopoPizzico && Math.hypot(pos.x - g.x0, pos.y - g.y0) < SOGLIA_ASSE)) {
      // Un tocco. Il secondo entro poco = doppio tocco; se no, dopo l'attesa, l'interfaccia.
      const ora = performance.now();
      const prima = ultimoTocco.current;
      if (prima && ora - prima.t < DOPPIO_TOCCO && Math.hypot(pos.x - prima.x, pos.y - prima.y) < 30) {
        window.clearTimeout(tocco.current);
        ultimoTocco.current = null;
        if (z.s > 1) zoom.current = { s: 1, tx: 0, ty: 0 };
        else {
          const { cx, cy } = centro();
          const px = pos.x - cx, py = pos.y - cy;
          zoom.current = { s: ZOOM_DOPPIO, tx: px - ZOOM_DOPPIO * px, ty: py - ZOOM_DOPPIO * py };
          limita();
        }
        scriviZoom(true);
        return;
      }
      ultimoTocco.current = { t: ora, x: pos.x, y: pos.y };
      tocco.current = window.setTimeout(() => setInterfaccia((x) => !x), DOPPIO_TOCCO);
    }
  };

  useEffect(() => () => window.clearTimeout(tocco.current), []);

  if (!apertaSu || foto.length === 0) return null;
  const m = foto[Math.min(indice, foto.length - 1)];
  const chi = m.sender_id === mioId ? "Tu" : nomeAltro;
  const didascalia = m.content && !eSegnaposto(m.content) ? m.content : "";

  return createPortal(
    <div
      data-senza-swipe-tab
      className="fixed inset-0 z-[82] select-none overflow-hidden"
      style={{ pointerEvents: "auto", touchAction: "none" }}
      role="dialog"
      aria-modal="true"
      aria-label={`Foto di ${chi}`}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div ref={fondo} className="absolute inset-0 bg-ink" />
      <div
        ref={striscia}
        className="absolute inset-0"
        onPointerDown={giu}
        onPointerMove={muovi}
        onPointerUp={su}
        onPointerCancel={su}
      >
        {[-1, 0, 1].map((d) => {
          const f = foto[indice + d];
          if (!f) return null;
          return (
            <div key={f.id} className="absolute inset-0 flex items-center justify-center" style={{ transform: d ? `translateX(${d * 100}%)` : undefined }}>
              <FotoGrande
                percorso={f.attachment_url!}
                refImg={d === 0 ? (el) => { corrente.current = el; } : undefined}
              />
            </div>
          );
        })}
      </div>

      {/* Testata e didascalia: un tocco le nasconde. */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-ink/80 to-transparent pb-8 pt-[env(safe-area-inset-top,0px)] text-paper transition-opacity duration-200"
        style={{ opacity: interfaccia ? 1 : 0 }}
      >
        <div className="flex min-h-14 items-center gap-3 px-4 pt-2">
          <button
            type="button"
            onClick={() => chiudi()}
            className="pointer-events-auto -ml-2 flex h-11 w-11 items-center justify-center rounded-full transition-transform active:scale-95"
            aria-label="Chiudi"
            tabIndex={interfaccia ? 0 : -1}
          >
            <XIcon className="h-6 w-6" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold">{chi}</p>
            <p className="text-[13px] text-paper/75">
              {etichettaGiorno(m.created_at)}, {oraMessaggio(m.created_at)}
              {foto.length > 1 && ` · ${indice + 1} di ${foto.length}`}
            </p>
          </div>
        </div>
      </div>
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/85 to-transparent px-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))] pt-10 text-paper transition-opacity duration-200"
        style={{ opacity: interfaccia ? 1 : 0 }}
      >
        {didascalia && <p className="mb-3 line-clamp-4 text-[15px] leading-snug">{didascalia}</p>}
        <button
          type="button"
          onClick={() => onMostraInChat(m.id)}
          className="pointer-events-auto text-[14px] font-medium text-paper underline underline-offset-4 transition-opacity active:opacity-60"
          tabIndex={interfaccia ? 0 : -1}
        >
          Mostra nella chat
        </button>
      </div>
    </div>,
    document.body
  );
}

/** Una foto, nella misura grande e intera (`object-contain`). */
function FotoGrande({ percorso, refImg }: { percorso: string; refImg?: (el: HTMLImageElement | null) => void }) {
  const { url, ripiega, caricata } = useAllegato(percorso, MISURA_FOTO.grande);
  const [pronta, setPronta] = useState(false);
  return (
    <>
      {!pronta && <Ventose className="absolute h-4 text-paper/70" etichetta="Caricamento della foto" />}
      {url && (
        <img
          ref={refImg}
          src={url}
          alt=""
          draggable={false}
          decoding="async"
          onError={ripiega}
          onLoad={() => {
            setPronta(true);
            caricata?.();
          }}
          className="h-full w-full object-contain"
          style={{ transformOrigin: "50% 50%", willChange: "transform" }}
        />
      )}
    </>
  );
}
