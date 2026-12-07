import { useLayoutEffect, useRef, type ReactNode } from "react";
import { USCITA_MESSAGGIO } from "@/hooks/useMessaggiUscenti";
import { cn } from "@/lib/utils";

/**
 * IL MESSAGGIO CHE SE NE VA (7 dicembre): avvolge un messaggio che esce, che
 * sfuma e si rimpicciolisce verso il suo lato mentre il suo spazio si chiude.
 * Quali messaggi escono lo decide `useMessaggiUscenti`, che spiega il perché.
 */
export function UscitaMessaggio({ mio, children }: { mio: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const altezza = el.offsetHeight;
    el.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(0.86)" }], {
      duration: 180,
      easing: "cubic-bezier(0.4, 0, 1, 1)",
      fill: "forwards",
    });
    el.animate([{ height: `${altezza}px` }, { height: "0px" }], {
      duration: USCITA_MESSAGGIO - 60,
      delay: 60,
      // Dolce ai due capi: con una curva che parte di scatto (ease-out) chi
      // sta vicino si muoveva di 16 px in un fotogramma.
      easing: "cubic-bezier(0.4, 0, 0.2, 1)",
      fill: "forwards",
    });
  }, []);
  // `-mx-4 px-4`: la riga del messaggio arriva ai bordi dello schermo (§18),
  // e `overflow-hidden` la taglierebbe. `overflow-hidden` serve allo spazio
  // che si chiude; tiene dentro anche il margine sopra la bolla.
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={cn("pointer-events-none -mx-4 overflow-hidden px-4", mio ? "origin-right" : "origin-left")}
    >
      {children}
    </div>
  );
}
