import { useEffect, useMemo, useState, type ComponentType, type SVGProps } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { MessaggiIcon, MicrofonoIcon, TelefonoIcon } from "@/components/icons/uiIcons";
import { GenericoIcon } from "@/components/icons/roleIcons";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Ventose } from "@/components/ui/Ventose";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useCerchioImperfetto } from "@/hooks/useCerchioImperfetto";
import { cerchioImperfetto } from "@/lib/formaCerchio";
import { chiudiChiamata, muta, riduci, rispondi, useChiamata } from "@/lib/chiamate/chiamata";
import { orologio } from "@/lib/chiamate/testi";
import { cn } from "@/lib/utils";

/** Quanto si parla, aggiornato ogni mezzo secondo. */
function useTempo(inizio: number | null) {
  const [, batti] = useState(0);
  useEffect(() => {
    if (!inizio) return;
    const t = window.setInterval(() => batti((n) => n + 1), 500);
    return () => window.clearInterval(t);
  }, [inizio]);
  return inizio ? orologio((Date.now() - inizio) / 1000) : "";
}

const TINTE = {
  si: "bg-success text-paper-sheet",
  no: "bg-danger text-paper-sheet",
  quieto: "bg-paper-sunken text-ink",
  acceso: "bg-ink text-paper",
};

/** I bottoni della chiamata: cerchi a mano da 68, col nome sotto. */
function Tasto({
  icona: I,
  nome,
  tinta,
  onClick,
  premuto,
  classeIcona,
  barrata = false,
}: {
  icona: ComponentType<SVGProps<SVGSVGElement>>;
  nome: string;
  tinta: keyof typeof TINTE;
  onClick: () => void;
  premuto?: boolean;
  classeIcona?: string;
  barrata?: boolean;
}) {
  const { ref, style } = useCerchioImperfetto<HTMLSpanElement>(`chiamata-${nome}`);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={premuto}
      className="flex w-20 flex-col items-center gap-2 transition-transform active:scale-95"
    >
      <span ref={ref} style={style} className={cn("relative flex h-[68px] w-[68px] items-center justify-center rounded-full", TINTE[tinta])}>
        <I className={cn("h-7 w-7", classeIcona)} />
        {barrata && (
          <svg aria-hidden="true" viewBox="0 0 28 28" className="absolute h-7 w-7">
            {/* Prima un taglio nel colore del fondo, poi la barra: se no si
                confonde col microfono. */}
            <path d="M5.8 2.2 26 23.9" className="stroke-ink" strokeWidth={4.5} strokeLinecap="round" />
            <path d="M3.6 3.9 23.8 25.6" className="stroke-current" strokeWidth={2.6} strokeLinecap="round" />
          </svg>
        )}
      </span>
      <span className="text-[13px] text-ink-soft">{nome}</span>
    </button>
  );
}

/** Gli anelli che si allargano mentre squilla: a scatti, come la carta. */
function Onde({ classe }: { classe: string }) {
  const forme = useMemo(() => [0, 1].map((i) => cerchioImperfetto(236, `onda-${i}`)), []);
  return (
    <svg aria-hidden="true" viewBox="-6 -6 248 248" className={cn("onde-chiamata pointer-events-none absolute left-1/2 top-1/2 h-[248px] w-[248px]", classe)}>
      {forme.map((d, i) => (
        <path key={i} d={d} fill="none" stroke="currentColor" strokeWidth={3} />
      ))}
    </svg>
  );
}

/**
 * LA CHIAMATA A TUTTO SCHERMO (24 dicembre): in arrivo, mentre squilla,
 * mentre si parla. «Chat» la riduce a una pillola in alto e apre la
 * conversazione: si parla e intanto si guarda l'indirizzo, o si compila il
 * cartellino.
 *
 * ⚠️ Sta sopra le finestre di Radix, che fermano i tocchi sul `body` e si
 * chiudono al tocco fuori: qui i tocchi si riaccendono e non escono (§12).
 */
export function SchermataChiamata() {
  const c = useChiamata();
  const { isEmployer, theme } = useAppTheme();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const tempo = useTempo(c.fase === "parlo" || c.fase === "ricollego" ? c.inizio : null);

  if (c.fase === "libera" || !c.altro) return null;

  if (c.ridotta) {
    return (
      <button
        type="button"
        onClick={() => riduci(false)}
        aria-label={`Torna alla chiamata con ${c.altro.nome}`}
        className="pointer-events-auto fixed left-1/2 top-[calc(env(safe-area-inset-top,0px)+1px)] z-[83] flex min-h-[44px] -translate-x-1/2 items-start"
      >
        <span className="sagoma-chip flex h-[31px] items-center gap-2 rounded-full bg-success px-4 text-[13px] font-medium text-paper-sheet">
          <TelefonoIcon className="h-3.5 w-3.5" />
          <span className="tabular-nums">{c.fase === "parlo" ? tempo : c.fase === "ricollego" ? "Mi ricollego" : "Chiamo"}</span>
        </span>
      </button>
    );
  }

  const squilla = c.fase === "chiamo" || c.fase === "arriva";
  const allaChat = () => {
    riduci(true);
    if (!(pathname === "/messaggi" && document.querySelector(`[data-chat-aperta="${c.chatId}"]`))) {
      navigate(`/messaggi?chat=${c.chatId}`, { replace: pathname === "/messaggi" && search.includes("chat=") });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={c.fase === "arriva" ? `${c.altro.nome} ti sta chiamando` : `Chiamata con ${c.altro.nome}`}
      onPointerDown={(e) => e.stopPropagation()}
      data-senza-swipe-tab
      className={cn(
        "pointer-events-auto fixed inset-0 z-[83] flex flex-col items-center justify-between bg-background px-6",
        // Compare e se ne va sfumando: è uno strato sopra l'app, non una pagina.
        c.fase === "finita" ? "chiamata-esce" : "chiamata-entra",
        "pb-[calc(2.5rem+env(safe-area-inset-bottom,0px))] pt-[calc(4.5rem+env(safe-area-inset-top,0px))]"
      )}
    >
      <div className="flex w-full flex-1 flex-col items-center justify-center text-center">
        <div className="relative">
          {squilla && <Onde classe={isEmployer ? "text-employer" : "text-primary"} />}
          <Avatar seme={c.altro.id} className="relative h-36 w-36">
            <AvatarImage src={c.altro.avatar || undefined} />
            <AvatarFallback className={cn("titolo-sezione !text-5xl", theme.accentBg, theme.primaryText)}>
              {(c.altro.nome || "U")[0].toUpperCase()}
            </AvatarFallback>
          </Avatar>
        </div>
        <h2 className="titolo-sezione mt-16 text-[28px] leading-tight">{c.altro.nome}</h2>
        {c.lavoro && (
          <p className="mt-1.5 flex max-w-full items-center gap-1.5 text-[14px] text-ink-soft">
            <GenericoIcon className="h-4 w-4 shrink-0" />
            <span className="truncate">{c.lavoro}</span>
          </p>
        )}
        <div className="mt-5 flex h-8 items-center justify-center gap-2.5 text-[15px] text-ink" aria-live="polite">
          {c.fase === "chiamo" && (
            <>
              <span>Sta squillando</span>
              <Ventose className="h-3.5" etichetta="" />
            </>
          )}
          {c.fase === "arriva" && <span>Ti sta chiamando</span>}
          {c.fase === "collego" && (
            <>
              <span>Vi collego</span>
              <Ventose className="h-3.5" etichetta="" />
            </>
          )}
          {c.fase === "ricollego" && (
            <>
              <span className="text-warning-soft-foreground">La rete è caduta, mi ricollego</span>
              <Ventose className="h-3.5 text-warning-soft-foreground" etichetta="" />
            </>
          )}
          {c.fase === "parlo" && <span className="titolo-mini !text-[22px] tabular-nums">{tempo}</span>}
          {c.fase === "finita" && <span>{c.esito}</span>}
        </div>
      </div>

      <div className="flex h-[104px] items-start justify-center gap-6">
        {c.fase === "arriva" ? (
          <>
            <Tasto icona={TelefonoIcon} nome="Rifiuta" tinta="no" classeIcona="rotate-[135deg]" onClick={() => void chiudiChiamata()} />
            <span className="w-8" />
            <Tasto icona={TelefonoIcon} nome="Rispondi" tinta="si" onClick={() => void rispondi()} />
          </>
        ) : (
          c.fase !== "finita" && (
            <>
              <Tasto icona={MicrofonoIcon} nome="Muto" tinta={c.muto ? "acceso" : "quieto"} premuto={c.muto} barrata={c.muto} onClick={muta} />
              <Tasto icona={TelefonoIcon} nome="Chiudi" tinta="no" classeIcona="rotate-[135deg]" onClick={() => void chiudiChiamata()} />
              <Tasto icona={MessaggiIcon} nome="Chat" tinta="quieto" onClick={allaChat} />
            </>
          )
        )}
      </div>
    </div>
  );
}
