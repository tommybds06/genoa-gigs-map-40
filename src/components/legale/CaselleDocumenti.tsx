import { useState, type ReactNode } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Ventose } from "@/components/ui/Ventose";
import { SchedaDocumento, type DaLeggere } from "@/components/legale/SchedaDocumento";
import { useTestoLegale } from "@/hooks/useDocumenti";
import type { DocumentoLegale } from "@/lib/documenti";
import { inVigoreOggi } from "@/legale/versioni";
import { cn } from "@/lib/utils";

/**
 * LE CASELLE DEI TERMINI (3 dicembre 2026) — registrazione, Scegli ruolo e
 * la schermata di chi deve ancora accettarli.
 *
 * - «Ho letto e accetto i Termini d'uso», obbligatoria.
 * - Solo per le ATTIVITÀ, una seconda casella con le clausole SCRITTE PER
 *   ESTESO accanto (artt. 1341–1342 c.c.: l'approvazione dev'essere
 *   specifica, non un rimando). Le clausole vengono dal testo stesso dei
 *   Termini (`clausole` nel JSON), così non possono divergere; finché il
 *   testo non è arrivato la casella è spenta.
 * - L'informativa SENZA casella: dice lei stessa che non richiede
 *   accettazione. Una casella «accetto l'informativa» la farebbe passare per
 *   un consenso, cioè revocabile, che non è. Basta mostrarla: chi registra
 *   segna che è stata mostrata.
 *
 * I nomi dei documenti sono bottoni che aprono il testo in una scheda: il
 * modulo sotto resta com'è. Un bottone dentro un `<label>` non spunta la
 * casella (è contenuto interattivo); `preventDefault` per sicurezza.
 */
export function CaselleDocumenti({
  attivita,
  mostraTermini = true,
  mostraPrivacy = true,
  termini,
  onTermini,
  clausole,
  onClausole,
  errori,
  employer,
}: {
  attivita: boolean;
  mostraTermini?: boolean;
  mostraPrivacy?: boolean;
  termini: boolean;
  onTermini: (v: boolean) => void;
  clausole: boolean;
  onClausole: (v: boolean) => void;
  errori: { termini?: string; clausole?: string };
  /** Il colore della spunta e dei link: inchiostro blu o arancio. */
  employer?: boolean;
}) {
  const [leggi, setLeggi] = useState<DaLeggere | null>(null);
  const versioneTermini = inVigoreOggi("termini")?.versione ?? null;
  const versionePrivacy = inVigoreOggi("privacy")?.versione ?? null;
  const { data: testoTermini } = useTestoLegale("termini", attivita ? versioneTermini : null);
  const inchiostro = employer ? "text-employer-800" : "text-primary-strong";

  const link = (documento: DocumentoLegale, versione: string | null, testo: ReactNode) => (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (versione) setLeggi({ documento, versione });
      }}
      className={cn("font-semibold underline decoration-1 underline-offset-2 transition-opacity active:opacity-60", inchiostro)}
    >
      {testo}
    </button>
  );

  return (
    <div className="space-y-3">
      {mostraTermini && (
        <div>
          <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-sm text-foreground">
            <Checkbox checked={termini} onCheckedChange={(v) => onTermini(v === true)} employer={employer} />
            <span>Ho letto e accetto i {link("termini", versioneTermini, "Termini d'uso")}</span>
          </label>
          {errori.termini && <p className="text-xs text-destructive">{errori.termini}</p>}
        </div>
      )}

      {attivita && (
        <div>
          <label className="flex cursor-pointer items-start gap-3 py-2 text-sm text-foreground">
            <Checkbox
              checked={clausole}
              onCheckedChange={(v) => onClausole(v === true)}
              employer={employer}
              disabled={!testoTermini?.clausole}
              className="mt-px"
            />
            {/* Outfit, non Shinjo come le altre etichette (regola globale su
                `label`): è una frase da leggere, su quattro righe, a 14 px. */}
            <span className="font-sans leading-snug tracking-normal">
              Come attività, approvo in modo specifico, ai sensi degli artt. 1341 e 1342 del Codice civile, queste
              clausole dei {link("termini", versioneTermini, "Termini d'uso")}:
            </span>
          </label>
          {testoTermini?.clausole ? (
            <ul className="ml-[34px] list-disc space-y-1 pl-4 text-xs leading-snug text-muted-foreground">
              {testoTermini.clausole.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          ) : (
            <div className="ml-[34px] py-1">
              <Ventose className="h-3 text-muted-foreground" etichetta="Carico le clausole" />
            </div>
          )}
          {errori.clausole && <p className="mt-1 text-xs text-destructive">{errori.clausole}</p>}
        </div>
      )}

      {mostraPrivacy && (
        <p className="text-sm leading-snug text-muted-foreground">
          Come trattiamo i tuoi dati lo spiega{" "}
          <span className="whitespace-nowrap">l'{link("privacy", versionePrivacy, "Informativa privacy")}.</span>
        </p>
      )}

      <SchedaDocumento leggi={leggi} onChiudi={() => setLeggi(null)} />
    </div>
  );
}
