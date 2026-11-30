import { forwardRef, type CSSProperties } from "react";
import { centroSchizzo, proporzioneSchizzo, schizzoDa } from "@/components/icons/inchiostro";
import { cn } from "@/lib/utils";

/**
 * UNO SCHIZZO D'INCHIOSTRO (29 novembre) — i disegni di Tommaso
 * (`icons/inchiostro.ts`). Il timbro di Politask: l'inchiostro del polpo o
 * della penna, non un timbro di gomma né un timbro postale (la prima prova,
 * «una cartolina da viaggio», bocciata).
 *
 * - Quale dei tre disegni e quanto è girato li decide il SEME (l'id della
 *   cosa): stesso schizzo a ogni disegno, ma due vicini quasi mai uguali.
 * - Gira attorno al CENTRO DELLA MACCHIA (non della tavola: le gocce la
 *   sbilanciano), così ciò che ci sta sopra resta sopra.
 * - Colore = `currentColor`: lo dà chi lo usa (lo stato, il ruolo).
 * - La misura la dà la classe (`w-6`…), l'altezza segue la tavola.
 */

export const Schizzo = forwardRef<
  SVGSVGElement,
  { seme: string; className?: string; style?: CSSProperties; gradi?: number }
>(function Schizzo({ seme, className, style, gradi }, ref) {
  const { disegno, gradi: dalSeme } = schizzoDa(seme);
  const [fx, fy] = centroSchizzo(disegno);
  return (
    <svg
      ref={ref}
      aria-hidden="true"
      viewBox={disegno.viewBox}
      className={cn("h-auto shrink-0 overflow-visible", className)}
      style={{
        aspectRatio: `1 / ${proporzioneSchizzo(disegno)}`,
        rotate: `${gradi ?? dalSeme}deg`,
        transformOrigin: `${(fx * 100).toFixed(1)}% ${(fy * 100).toFixed(1)}%`,
        ...style,
      }}
      fill="currentColor"
    >
      {disegno.tracciati.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
});
