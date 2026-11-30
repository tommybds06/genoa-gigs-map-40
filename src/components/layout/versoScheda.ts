import { createContext } from "react";

/**
 * DA DOVE A DOVE si sta andando, per le animazioni dei dettaglio
 * (`PageTransition`). Lo calcola App, FUORI da `<Routes location={…}>`:
 * ⚠️ dentro, React Router dà sempre `navigationType: "POP"` (react-router 6,
 * `useRoutes` con una location esplicita), quindi `useNavigationType()` in una
 * pagina mente. Il contesto arriva anche alla pagina che sta USCENDO, che
 * invece vede ancora il suo vecchio indirizzo.
 * - `indietro`: la navigazione è un POP (tasto/gesto indietro, `navigate(-1)`).
 * - `versoScheda`: il nuovo indirizzo è una scheda della barra in basso.
 */
export const Navigazione = createContext<{ indietro: boolean; versoScheda: boolean }>({ indietro: false, versoScheda: false });
