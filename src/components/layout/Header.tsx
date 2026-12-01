import type { ReactNode } from "react";
import { useUser } from "@/contexts/UserContext";
import { srcLogo } from "@/lib/gerarchia";
import { Campanella } from "@/components/notifiche/Campanella";

interface HeaderProps {
  title?: string;
  titleColor?: string;
  showSearch?: boolean;
  /** La campanella delle notifiche, in alto a destra: sulle pagine con la
   *  barra in basso sì, sulle pagine di dettaglio (profilo pubblico) no. */
  campanella?: boolean;
  /** Altre icone accanto alla campanella (la rotellina del Profilo). */
  azioni?: ReactNode;
}

/**
 * LA TESTATA DELLE SCHEDE — Mappa, Lista, Annunci, Messaggi, Profilo (e il
 * profilo pubblico). UNA sola, dal 1° dicembre: Messaggi e Profilo ne avevano
 * una copia scritta a mano, col logo 4 px più a sinistra e senza il margine
 * sotto la riga (Tommaso: «il logo è qualche pixel più a sinistra»).
 *
 * La griglia (§25.11 in CLAUDE.md): il disegno del logo comincia a 16 px,
 * come il contenuto (`-ml-0.5`: nel file c'è ~1,7 px di bordo vuoto); la
 * riga sta a 32 px dall'alto ed è alta 56; il contenuto della pagina parte
 * 24 px sotto, a 112, senza altro margine sopra.
 */
export function Header({
  showSearch = false,
  campanella = true,
  azioni,
}: HeaderProps) {
  const { isEmployer } = useUser();

  const logoSrc = srcLogo(isEmployer);

  return (
    <header className="sticky top-0 z-40 bg-background px-4 pt-8 pb-3">
      <div className="mb-3 flex items-center justify-between">
        <img src={logoSrc} alt="Politask" className="-ml-0.5 h-14 w-auto" />
        {(campanella || azioni) && (
          <div className="-mr-2 flex items-center">
            {campanella && <Campanella />}
            {azioni}
          </div>
        )}
      </div>

      {/* Search Bar - placeholder for future use */}
      {showSearch && (
        <div className="flex items-center gap-2">
          {/* Search components can be added here */}
        </div>
      )}
    </header>
  );
}
