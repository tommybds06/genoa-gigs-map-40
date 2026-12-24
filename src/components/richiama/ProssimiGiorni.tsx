import { CartaCard } from "@/components/ui/CartaCard";
import { oggiISO } from "@/lib/bacheca";
import { prossimiGiorni, type FonteTurno } from "@/lib/richiama";
import { cn } from "@/lib/utils";

/**
 * I PROSSIMI GIORNI (24 dicembre) — chi c'è, giorno per giorno, per una
 * settimana. Non chiede niente di nuovo: mette in fila giorni e orari che
 * stanno già sui cartellini, più le proposte che aspettano una risposta.
 * Per l'attività i nomi delle persone, per chi lavora quelli delle attività.
 */
export function ProssimiGiorni({ fonti, onApri }: { fonti: FonteTurno[]; onApri: (id: string) => void }) {
  const { giornate, senzaGiorni } = prossimiGiorni(fonti, oggiISO());
  if (giornate.length === 0) return null;

  return (
    <section className="mb-6">
      <h3 className="titolo-mini mb-2">Prossimi giorni</h3>
      <CartaCard seme="prossimi-giorni" className="px-4 py-1.5">
        <ul>
          {giornate.map((g, i) => (
            <li key={g.giorno} className={cn("flex gap-3 py-1", i > 0 && "linea-divisoria-sottile")}>
              <span className="titolo-mini w-[68px] shrink-0 whitespace-nowrap py-2 leading-[22px] text-ink">{g.etichetta}</span>
              <ul className="min-w-0 flex-1">
                {g.turni.map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => onApri(t.id)}
                      className="flex min-h-[44px] w-full items-start justify-between gap-3 py-2 text-left active:opacity-60"
                    >
                      <span className="min-w-0 text-[15px] leading-[22px] text-ink">
                        {t.nome}
                        {t.inAttesa && <span className="block text-[13px] leading-snug text-warning-soft-foreground">aspetta la risposta</span>}
                      </span>
                      {t.orari && <span className="line-clamp-2 max-w-[52%] shrink-0 text-right text-[15px] leading-[22px] text-ink-soft">{t.orari}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        {senzaGiorni.length > 0 && (
          <p className="linea-divisoria-sottile py-3 text-[13px] leading-snug text-ink-soft">
            Senza giorni fissati: {senzaGiorni.map((t) => t.nome).join(", ")}
          </p>
        )}
      </CartaCard>
    </section>
  );
}
