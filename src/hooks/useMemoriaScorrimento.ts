import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

/** Quanti fotogrammi si aspetta che il contenuto torni lungo abbastanza. */
const FOTOGRAMMI_MAX = 20;

/**
 * LA POSIZIONE PER LINGUETTA (5 dicembre) — Tommaso: «come Instagram: torni
 * dove eri». Fra le schede della barra c'è già (le pagine restano montate e
 * solo nascoste, §25: misurato, la posizione resta). Si perdeva DENTRO una
 * pagina, dove due linguette (Esplora | Candidature, Chat | Bacheca)
 * condividono la stessa area che scorre: passando all'altra la posizione
 * veniva tagliata sull'altezza nuova, e tornando non c'era più.
 *
 * Restituisce il ref da mettere sull'area che scorre (un ref a callback: in
 * Annunci l'area cambia elemento fra lista e annuncio). Ogni `chiave` ha la
 * sua posizione; una chiave mai vista parte dall'alto.
 *
 * ⚠️ Il contenuto della linguetta nuova NON c'è ancora quando la chiave
 * cambia: `TabsContent` di Radix lo monta in un secondo giro (Presence), e
 * una posizione rimessa subito veniva tagliata a 0 (misurato: 329 → 0). Ora
 * la si rimette appena l'area è lunga abbastanza, fotogramma per fotogramma
 * (di solito al primo, prima del disegno), e intanto le posizioni «tagliate»
 * non si registrano. Il dito che tocca l'area vince sempre.
 */
export function useMemoriaScorrimento(chiave: string) {
  const posizioni = useRef(new Map<string, number>());
  const attuale = useRef(chiave);
  const elemento = useRef<HTMLElement | null>(null);
  /** C'è una posizione da rimettere: le altre non si registrano. */
  const inAttesa = useRef(false);
  const giro = useRef(0);

  const segna = useCallback(() => {
    if (inAttesa.current || !elemento.current) return;
    posizioni.current.set(attuale.current, elemento.current.scrollTop);
  }, []);

  const lascia = useCallback(() => {
    cancelAnimationFrame(giro.current);
    inAttesa.current = false;
  }, []);

  const rimetti = useCallback(() => {
    cancelAnimationFrame(giro.current);
    const el = elemento.current;
    if (!el) return;
    const meta = posizioni.current.get(attuale.current) ?? 0;
    inAttesa.current = true;
    let fotogrammi = 0;
    const prova = () => {
      if (!inAttesa.current || elemento.current !== el) return;
      if (el.scrollHeight - el.clientHeight >= meta || fotogrammi++ >= FOTOGRAMMI_MAX) {
        el.scrollTop = meta;
        inAttesa.current = false;
        return;
      }
      giro.current = requestAnimationFrame(prova);
    };
    prova();
  }, []);

  const rif = useCallback(
    (el: HTMLElement | null) => {
      const vecchio = elemento.current;
      vecchio?.removeEventListener("scroll", segna);
      vecchio?.removeEventListener("touchstart", lascia);
      vecchio?.removeEventListener("wheel", lascia);
      elemento.current = el;
      if (!el) return;
      el.addEventListener("scroll", segna, { passive: true });
      el.addEventListener("touchstart", lascia, { passive: true });
      el.addEventListener("wheel", lascia, { passive: true });
      rimetti();
    },
    [segna, lascia, rimetti]
  );

  useLayoutEffect(() => {
    if (attuale.current === chiave) return;
    attuale.current = chiave;
    rimetti();
  }, [chiave, rimetti]);

  useEffect(() => () => cancelAnimationFrame(giro.current), []);

  return rif;
}
