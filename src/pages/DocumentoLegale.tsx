import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { TesseraIndietro } from "@/components/ui/Tessera";
import { TestoLegale } from "@/components/legale/TestoLegale";
import { useRegistroDocumenti } from "@/hooks/useDocumenti";
import { useAuth } from "@/hooks/useAuth";
import { useAppTheme } from "@/hooks/useAppTheme";
import { ultima, type DocumentoLegale } from "@/lib/documenti";
import { annunciataOggi, dallaData, inVigoreOggi, TITOLI } from "@/legale/versioni";
import { cn } from "@/lib/utils";

/**
 * TERMINI D'USO E INFORMATIVA PRIVACY, DA LEGGERE (3 dicembre 2026).
 * `/termini` e `/privacy`, da Impostazioni. Fuori da ProtectedRoute: si
 * leggono anche senza account (un link da fuori, una richiesta di chi non
 * è ancora iscritto).
 *
 * Sopra il testo, in una riga: quale versione è in vigore e da quando, e —
 * per chi è entrato — quando l'ha accettata. Se una versione nuova è già
 * annunciata, un interruttore per leggerla prima che entri in vigore.
 */
export default function DocumentoLegale({ documento }: { documento: DocumentoLegale }) {
  const navigate = useNavigate();
  const area = useRef<HTMLElement>(null);
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const { data: registro } = useRegistroDocumenti();
  const inVigore = inVigoreOggi(documento);
  const annunciata = annunciataOggi(documento);
  const [nuova, setNuova] = useState(false);
  const mostrata = nuova && annunciata ? annunciata : inVigore;

  const accettati = user && registro && documento === "termini" ? ultima(registro, "termini", "accettato") : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      <header className="linea-sotto-sottile sticky top-0 z-40 bg-background px-4 pb-3 pt-8">
        <div className="flex min-h-14 items-center gap-3">
          <TesseraIndietro onClick={() => navigate(-1)} />
          <h1 className="titolo-sezione min-w-0 flex-1 truncate text-2xl">{TITOLI[documento]}</h1>
        </div>
      </header>

      <main ref={area} className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-4">
        {mostrata && (
          <p className="text-sm text-foreground">
            {/* La versione la dice già la riga del documento, subito sotto. */}
            {mostrata === annunciata ? (
              <>Entra in vigore {dallaData(mostrata.inVigoreDal, "il")}.</>
            ) : (
              <>
                In vigore {dallaData(mostrata.inVigoreDal, "dal")}.
                {accettati && (
                  <> {accettati.versione === mostrata.versione ? "L'hai accettata" : `Hai accettato la versione ${accettati.versione}`} {dallaData(accettati.il, "il")}.</>
                )}
              </>
            )}
          </p>
        )}

        {annunciata && (
          <button
            type="button"
            onClick={() => {
              setNuova((v) => !v);
              area.current?.scrollTo({ top: 0 });
            }}
            className={cn("mt-2 min-h-[44px] text-left text-sm font-semibold transition-opacity active:opacity-60", theme.primaryText)}
          >
            {nuova
              ? `Torna alla versione in vigore (${inVigore?.versione})`
              : `${dallaData(annunciata.inVigoreDal, "Dal")} cambia: leggi la nuova versione`}
          </button>
        )}

        {mostrata ? (
          <div className="mt-3">
            <TestoLegale key={mostrata.versione} documento={documento} versione={mostrata.versione} contenitore={area} />
          </div>
        ) : (
          <p className="py-10 text-center text-sm text-muted-foreground">Nessuna versione in vigore.</p>
        )}
      </main>
    </div>
  );
}
