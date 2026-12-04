import { useLayoutEffect, useRef } from "react";
import { cerchioImperfetto } from "@/lib/formaCerchio";
import { TRATTO } from "@/lib/tratto";
import { FOTOGRAMMA, movimentoRidotto } from "@/lib/aScatti";
import { cn } from "@/lib/utils";

/**
 * LA SCELTA TONDA — il pallino di una scelta fra più voci (30 novembre).
 *
 * Tommaso: «le spunte non sono personalizzate» — nella scheda «Cosa non
 * va?» erano cerchi fatti col CSS. Ora è il CERCHIO IMPERFETTO degli avatar
 * (`lib/formaCerchio`) col filo delle card, e scelto si riempie
 * dell'inchiostro del ruolo con la spunta della casella dei 18 anni
 * (`ui/checkbox`), che si posa a scatti. Solo il disegno: il ruolo di radio
 * (`role="radio"`, `aria-checked`) lo ha la riga che lo contiene.
 */
const LATO = 24;
/* La spunta della casella (tavola 22), portata su 24. */
const SPUNTA = "M6.1 12.65 L10.15 16.8 L18.1 7.5";
/* [scala, gradi]: come la casella. */
const POSE: [number, number][] = [
  [0.55, -14],
  [1.18, 6],
  [1, 0],
];

export function SceltaTonda({ scelta, seme, employer }: { scelta: boolean; seme: string; employer: boolean }) {
  const spunta = useRef<SVGPathElement>(null);
  const prima = useRef(true);

  useLayoutEffect(() => {
    if (prima.current) {
      prima.current = false;
      return;
    }
    if (!scelta || !spunta.current || movimentoRidotto()) return;
    spunta.current.animate(
      POSE.map(([s, g]) => ({ transform: `scale(${s}) rotate(${g}deg)`, easing: "steps(1, end)" })),
      { duration: FOTOGRAMMA * POSE.length }
    );
  }, [scelta]);

  return (
    <svg aria-hidden="true" viewBox={`0 0 ${LATO} ${LATO}`} className="h-6 w-6 shrink-0 overflow-visible">
      <path
        d={cerchioImperfetto(LATO, seme)}
        // Il pieno SUBITO, senza sfumatura (3 dicembre): con 150 ms di
        // passaggio, e la spunta chiara su un fondo ancora chiaro, per i primi
        // ~100 ms dopo il tocco non si vedeva niente («c'è un lag», Tommaso).
        className={cn(
          scelta ? (employer ? "fill-employer-800" : "fill-primary-strong") : "fill-paper-sheet"
        )}
        stroke={TRATTO}
        strokeWidth={1.3}
        strokeLinejoin="round"
      />
      {scelta && (
        <path
          ref={spunta}
          d={SPUNTA}
          fill="none"
          className="stroke-paper-sheet"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ transformOrigin: "12px 12px", transformBox: "view-box" }}
        />
      )}
    </svg>
  );
}
