import { forwardRef, useId, useMemo, type HTMLAttributes, type MutableRefObject } from "react";
import { useMisure } from "@/hooks/useMisure";
import { formaStampa } from "@/lib/formaStampa";
import { cerchio, generatore, semeDa, TRATTO, tracciato } from "@/lib/tratto";
import { cn } from "@/lib/utils";

/**
 * IL CARTELLO APPESO — la carta delle finestre (Dialog, AlertDialog), dal
 * 3 dicembre.
 *
 * Tommaso: le finestre a metà schermo erano «un rettangolo non
 * personalizzato» (quello di shadcn, bordo dritto da 1 px, largo quanto lo
 * schermo). Ora sono un cartello di carta appeso a UNO spago che scende dal
 * bordo dello schermo, come il «Torno subito» sulla vetrina di un negozio
 * (con due spaghi a V «sembra un cartello», Tommaso: troppo insegna).
 *
 * - Il contorno è quello di `CartaCard` (`formaStampa`, stesso tratto, angoli
 *   da 20, lo SPESSORE 1,6 px sotto).
 * - Il FORO in alto al centro, vuoto davvero (`evenodd`), con l'anello di
 *   rinforzo del cartellino della bacheca (stesse misure, stessa tinta).
 * - Lo spago è LEGATO, non infilato (Tommaso: «non sembra legato, va in giù,
 *   è troppo dritto»): scende un po' mosso fino a un piccolo NODO appena
 *   sopra la carta, e da lì fa un cappio attorno alla parte alta
 *   dell'anello: un capo passa DAVANTI ed entra nel foro, l'altro scende
 *   DIETRO la carta (disegnato prima della carta: si vede sopra il bordo e
 *   attraverso il foro). Provato prima con un nodo SULLA carta: sembrava una
 *   perlina.
 * - Calato dall'alto, oscilla e si ferma; chiudendo lo tirano su. Il
 *   movimento è in `index.css` («IL CARTELLO APPESO»): l'oscillazione sul
 *   cartello, la discesa e la salita sul contenitore della finestra, perché
 *   Radix aspetta la fine dell'animazione d'uscita solo sul suo elemento.
 *
 * ⚠️ Il perno dell'oscillazione è il capo dello spago, cioè il bordo alto
 * dello schermo: `transform-origin` vale solo se il cartello è CENTRATO in
 * verticale in un contenitore alto quanto la finestra (`index.css`).
 *
 * ⚠️ Una finestra che si chiude SMONTANDOSI (il genitore smette di
 * disegnarla) sparisce di colpo: l'uscita non parte. Si chiude con
 * `open={false}` e si smonta dopo `USCITA_CARTELLO` (`dopoUscita`).
 */

/** Quanto dura l'uscita (tirato su): uguale a `cartello-sale` in index.css. */
export const USCITA_CARTELLO = 460;

/** Esegue `fn` quando il cartello è uscito (subito con «riduci movimento»). */
export function dopoUscita(fn: () => void): void {
  const ridotto = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.setTimeout(fn, ridotto ? 0 : USCITA_CARTELLO);
}

/** Il foro: centro dal bordo alto, raggio; l'anello di rinforzo. Come il
    cartellino della bacheca (`lib/formaCartellino.ts`). */
const FORO_Y = 22;
const FORO_R = 6;
const ANELLO_R = 13;
const SPESSORE = 1.6;
/** Il nodo, appena SOPRA la carta: da lì i due capi del cappio scendono,
    uno davanti all'anello e uno dietro la carta, e si ritrovano nel foro. */
const NODO_Y = -7;
const NODO_R = 1.9;
/** Lo spago sale ben oltre lo schermo: il cartello può stare in basso. */
const SPAGO_SU = 1400;

/** La tinta dell'anello del cartellino (`SagomaCartellino`): né foglio né incavo. */
const TINTA_ANELLO = "color-mix(in srgb, hsl(var(--card)) 35%, hsl(var(--paper-sunken)))";

/** Lo spago: chiaro, perché passa sul velo scuro dietro la finestra. Spago
    da pacchi, non un filo d'inchiostro; la torsione in una tinta più scura. */
const TINTA_SPAGO = "hsl(var(--paper-line))";
const TINTA_TORSIONE = "color-mix(in srgb, hsl(var(--paper-line)) 45%, hsl(var(--paper-edge)))";

const spostaGiu = (d: string, dy: number) =>
  d.replace(/([ML])(-?[\d.]+) (-?[\d.]+)/g, (_, c, x, y) => `${c}${x} ${(Number(y) + dy).toFixed(2)}`);

/** Lo spago dall'alto al nodo: mosso piano (un'onda lunga, ±1,3 px), che si
    raddrizza vicino al nodo, dove tira. */
function spago(cx: number, caso: () => number): string {
  const fase = caso() * Math.PI * 2;
  const punti: { x: number; y: number }[] = [];
  for (let y = -SPAGO_SU; y < NODO_Y; y += 6) {
    const tensione = Math.min(1, (NODO_Y - y) / 90);
    punti.push({ x: cx + 1.3 * tensione * Math.sin(y / 46 + fase) + (caso() * 2 - 1) * 0.25, y });
  }
  punti.push({ x: cx, y: NODO_Y });
  return tracciato(punti, false);
}

type Props = HTMLAttributes<HTMLDivElement>;

export const Cartello = forwardRef<HTMLDivElement, Props>(function Cartello({ className, children, ...resto }, avanti) {
  const { ref, misure } = useMisure<HTMLDivElement>();
  const seme = useId();

  const forma = useMemo(() => {
    if (!misure || misure.w <= 0) return null;
    const caso = generatore(semeDa(seme));
    const cx = misure.w / 2;
    const contorno = formaStampa(misure.w, misure.h, seme, 20);
    const foro = cerchio(cx, FORO_Y, FORO_R, caso);
    return {
      contorno,
      foro,
      anello: cerchio(cx, FORO_Y, ANELLO_R, caso),
      sotto: spostaGiu(contorno, SPESSORE) + spostaGiu(foro, SPESSORE),
      spago: spago(cx, caso),
      nodo: cerchio(cx, NODO_Y, NODO_R, caso),
      // Il cappio. Davanti: dal nodo, sopra il bordo e sopra l'anello, fino
      // al bordo alto del foro, dove sparisce dentro (appena gonfio a destra).
      davanti: `M${cx + 0.5} ${NODO_Y + 1}C${cx + 3.2} ${NODO_Y + 9} ${cx + 3} ${FORO_Y - FORO_R - 5} ${cx + 1.2} ${FORO_Y - FORO_R + 1.2}`,
      // Dietro: dal nodo giù dietro la carta (aperto a sinistra) e su
      // attraverso il foro, dove torna davanti.
      dietro: `M${cx - 0.5} ${NODO_Y + 1}C${cx - 4} ${NODO_Y + 9} ${cx - 3.5} ${FORO_Y - 4} ${cx - 0.6} ${FORO_Y + FORO_R + 1.5}`,
    };
  }, [misure, seme]);

  return (
    <div
      ref={(el) => {
        (ref as MutableRefObject<HTMLDivElement | null>).current = el;
        if (typeof avanti === "function") avanti(el);
        else if (avanti) avanti.current = el;
      }}
      className={cn("cartello relative isolate", className)}
      // Prima della misura (un fotogramma): un rettangolo arrotondato.
      style={forma ? undefined : { background: "hsl(var(--card))", borderRadius: 20 }}
      {...resto}
    >
      {forma && (
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 h-full w-full overflow-visible">
          {/* Il capo che gira DIETRO la carta: la carta lo copre, resta
              visibile solo attraverso il foro. */}
          <path d={forma.dietro} fill="none" stroke={TINTA_TORSIONE} strokeWidth={2.1} strokeLinecap="round" />
          <path d={forma.sotto} fill="hsl(var(--paper-line))" fillRule="evenodd" />
          <path
            d={forma.contorno + forma.foro}
            fill="hsl(var(--card))"
            fillRule="evenodd"
            stroke={TRATTO}
            strokeWidth={1.1}
            strokeLinejoin="round"
          />
          <path
            d={forma.anello + forma.foro}
            fill={TINTA_ANELLO}
            fillRule="evenodd"
            stroke={TRATTO}
            strokeWidth={1.1}
            strokeLinejoin="round"
          />
          {/* Lo spago, il capo davanti all'anello che entra nel foro, il nodo. */}
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d={forma.spago} stroke={TINTA_SPAGO} strokeWidth={2.2} />
            <path d={forma.spago} stroke={TINTA_TORSIONE} strokeWidth={0.8} strokeDasharray="1.6 3.4" />
            <path d={forma.davanti} stroke={TINTA_SPAGO} strokeWidth={2} />
            <path d={forma.davanti} stroke={TINTA_TORSIONE} strokeWidth={0.7} strokeDasharray="1.4 2.8" />
          </g>
          <path d={forma.nodo} fill={TINTA_SPAGO} stroke={TINTA_TORSIONE} strokeWidth={0.8} />
        </svg>
      )}
      {children}
    </div>
  );
});
