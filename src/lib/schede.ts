import { movimentoRidotto } from "@/lib/aScatti";

/** Le pagine con la barra in basso (components/layout/Schede.tsx). */
export const TAB_ROUTES = ["/", "/lista", "/annunci", "/messaggi", "/profilo"];

/* LA LINGUETTA LASCIATA (5 dicembre) — Lista e Messaggi tengono la linguetta
   nell'indirizzo (`?vista=candidature`, `?vista=bacheca`). La barra in basso e
   lo swipe portavano al percorso nudo, cioè alla PRIMA linguetta: lasciata la
   Bacheca per la Mappa, tornando su Messaggi c'erano le Chat (Tommaso: «torni
   nel punto in cui eri»). Si ricorda SOLO `vista`: gli altri parametri
   (`?chat=`, `?annuncio=`, `?notifica=`) aprono qualcosa una volta sola.
   Una variabile del modulo, non `window` né il telefono (§2, lezione 8). */
const vistaLasciata = new Map<string, string>();

export function ricordaVista(percorso: string, search: string) {
  if (!TAB_ROUTES.includes(percorso)) return;
  const vista = new URLSearchParams(search).get("vista");
  if (vista) vistaLasciata.set(percorso, vista);
  else vistaLasciata.delete(percorso);
}

/** Dove porta la barra (o lo swipe) verso una scheda: con la linguetta lasciata. */
export function indirizzoScheda(percorso: string) {
  const vista = vistaLasciata.get(percorso);
  return vista ? `${percorso}?vista=${encodeURIComponent(vista)}` : percorso;
}

/** All'uscita dall'account: il prossimo parte dalle prime linguette. */
export const dimenticaViste = () => vistaLasciata.clear();

/**
 * IN CIMA (5 dicembre) — toccando nella barra la scheda in cui si è già, come
 * Instagram: le aree che scorrono di quella scheda tornano in cima. Cerca nel
 * suo posto (`data-scheda` in Schede.tsx) ogni elemento che scorre in
 * verticale ed è sceso; se è già tutto in cima non succede niente.
 */
export function tornaInCima(percorso: string) {
  const posto = document.querySelector<HTMLElement>(`[data-scheda="${percorso}"]`);
  if (!posto) return;
  const behavior: ScrollBehavior = movimentoRidotto() ? "auto" : "smooth";
  posto.querySelectorAll<HTMLElement>("*").forEach((el) => {
    if (el.scrollTop <= 0 || el.scrollHeight <= el.clientHeight) return;
    const oy = getComputedStyle(el).overflowY;
    if (oy === "auto" || oy === "scroll") el.scrollTo({ top: 0, behavior });
  });
}
