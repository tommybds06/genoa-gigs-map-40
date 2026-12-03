import { useState, type RefObject } from "react";
import { FreccettaIcon } from "@/components/icons/uiIcons";
import { CartaCard } from "@/components/ui/CartaCard";
import { Ventose } from "@/components/ui/Ventose";
import { useTestoLegale } from "@/hooks/useDocumenti";
import { movimentoRidotto } from "@/lib/aScatti";
import type { DocumentoLegale } from "@/lib/documenti";
import { cn } from "@/lib/utils";

/**
 * IL TESTO DI TERMINI O INFORMATIVA, da leggere (3 dicembre 2026).
 * Usato dalla pagina (`/termini`, `/privacy`) e dalla scheda dal basso
 * (registrazione, avvisi). L'HTML viene dai JSON di `src/legale/`, generati
 * dalla nostra sorgente (brand/legale): è testo nostro, non degli utenti.
 *
 * L'indice è chiuso di serie: sedici righe da 44 px prima del primo
 * articolo spingerebbero il testo fuori dallo schermo. Toccando un articolo
 * si scorre SOLO il contenitore che scorre (`contenitore`), non con
 * `scrollIntoView`, che sposta anche la scheda e la pagina sotto (§18).
 */
export function TestoLegale({
  documento,
  versione,
  contenitore,
}: {
  documento: DocumentoLegale;
  versione: string;
  /** L'elemento che scorre (la pagina o la scheda). */
  contenitore?: RefObject<HTMLElement>;
}) {
  const { data, isLoading } = useTestoLegale(documento, versione);
  const [indice, setIndice] = useState(false);

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Ventose className="h-4 text-muted-foreground" />
      </div>
    );
  }
  if (!data) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Non riesco a caricare il testo. Controlla la connessione e riprova.</p>;
  }

  const vai = (id: string) => {
    const el = document.getElementById(`${documento}-${id}`);
    const box = contenitore?.current;
    if (!el || !box) return;
    const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 12;
    box.scrollTo({ top, behavior: movimentoRidotto() ? "auto" : "smooth" });
  };

  return (
    <article className="testo-legale">
      <p className="text-[0.8125rem] italic text-muted-foreground">{data.riga}</p>
      {data.intro && <div className="mt-3" dangerouslySetInnerHTML={{ __html: data.intro }} />}

      <CartaCard seme={`indice-${documento}`} ritaglia className="my-4">
        <button
          type="button"
          onClick={() => setIndice((v) => !v)}
          aria-expanded={indice}
          className="flex min-h-[48px] w-full items-center justify-between px-4 transition-colors active:bg-muted/70"
        >
          <span className="titolo-mini">Indice</span>
          <FreccettaIcon className={cn("h-4 w-4 text-muted-foreground transition-transform", indice ? "-rotate-90" : "rotate-90")} />
        </button>
        {indice && (
          <ol className="indice-legale pb-2">
            {data.articoli.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => vai(a.id)}
                  className="flex min-h-[44px] w-full items-baseline gap-2 px-4 py-2 text-left text-sm leading-snug transition-colors active:bg-muted/70"
                >
                  <span className="w-7 shrink-0 text-muted-foreground">{a.numero?.replace("Art. ", "") ?? ""}</span>
                  <span>{a.nome}</span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </CartaCard>

      {data.articoli.map((a) => (
        <section key={a.id} id={`${documento}-${a.id}`}>
          <h2>{a.numero ? `${a.numero} — ${a.nome}` : a.nome}</h2>
          <div dangerouslySetInnerHTML={{ __html: a.html }} />
        </section>
      ))}
    </article>
  );
}
