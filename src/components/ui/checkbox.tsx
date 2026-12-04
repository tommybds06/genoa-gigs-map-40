import * as React from "react";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";

import { formaStampa } from "@/lib/formaStampa";
import { TRATTO } from "@/lib/tratto";
import { FOTOGRAMMA, movimentoRidotto } from "@/lib/aScatti";
import { cn } from "@/lib/utils";

/**
 * LA CASELLA DI SPUNTA, DISEGNATA (29 novembre).
 *
 * Tommaso: «la spunta dei 18 anni non è personalizzata» — era quella di
 * shadcn, un quadratino CSS con la spunta di lucide. Ora:
 * - il quadrato ha il TRATTO delle card (`formaStampa`, lo stesso tremolio,
 *   un vertice ogni ~5,5 px), su carta quando è vuota;
 * - spuntata, si riempie dell'INCHIOSTRO del ruolo (`primary-strong` /
 *   `employer-800`: il pastello non regge la spunta chiara sopra, §5) e la
 *   spunta, una linea a mano un po' storta, si POSA a scatti (3 pose a
 *   12 fps), come le puntine: la carta va a scatti (§30).
 * - Il bersaglio vero è la riga intera (`<label>` di chi la usa, 44 px):
 *   il quadrato è 22 px, la misura di una lettera maiuscola alta.
 * Radix resta sotto: tastiera, `aria-checked`, `onCheckedChange`.
 */
const LATO = 22;
const CONTORNO = formaStampa(LATO, LATO, "casella", 4);
/* La spunta: due tratti con un gomito, non simmetrica, un filo in salita. */
const SPUNTA = "M5.6 11.6 L9.3 15.4 L16.6 6.9";

const POSE: [number, number][] = [
  [0.55, -14],
  [1.18, 6],
  [1, 0],
];

const Checkbox = React.forwardRef<
  React.ElementRef<typeof CheckboxPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root> & { employer?: boolean }
>(({ className, employer, checked, ...props }, ref) => {
  const spunta = React.useRef<SVGPathElement>(null);
  const primo = React.useRef(true);

  // La posa solo quando la si spunta, non al primo disegno.
  React.useLayoutEffect(() => {
    if (primo.current) {
      primo.current = false;
      return;
    }
    if (checked !== true || !spunta.current || movimentoRidotto()) return;
    spunta.current.animate(
      POSE.map(([s, g]) => ({ transform: `scale(${s}) rotate(${g}deg)`, easing: "steps(1, end)" })),
      { duration: FOTOGRAMMA * POSE.length }
    );
  }, [checked]);

  return (
    <CheckboxPrimitive.Root
      ref={ref}
      checked={checked}
      className={cn(
        "peer group relative h-[22px] w-[22px] shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    >
      <svg aria-hidden="true" viewBox={`0 0 ${LATO} ${LATO}`} className="absolute inset-0 h-full w-full overflow-visible">
        <path
          d={CONTORNO}
          className={cn(
            // Il pieno subito, senza sfumatura: vedi ui/SceltaTonda.
            "fill-paper-sheet",
            // Senza `employer` segue il ruolo della pagina: la casella dei 18
            // anni in registrazione restava arancione anche per le attività.
            employer === undefined
              ? "group-data-[state=checked]:fill-[hsl(var(--inchiostro-ruolo))]"
              : employer
                ? "group-data-[state=checked]:fill-employer-800"
                : "group-data-[state=checked]:fill-primary-strong"
          )}
          stroke={TRATTO}
          strokeWidth={1.3}
          strokeLinejoin="round"
        />
        <path
          ref={spunta}
          d={SPUNTA}
          fill="none"
          className="stroke-paper-sheet opacity-0 group-data-[state=checked]:opacity-100"
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ transformOrigin: "11px 11px", transformBox: "view-box" }}
        />
      </svg>
    </CheckboxPrimitive.Root>
  );
});
Checkbox.displayName = CheckboxPrimitive.Root.displayName;

export { Checkbox };
