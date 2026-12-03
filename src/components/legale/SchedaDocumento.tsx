import { useRef } from "react";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { TestoLegale } from "@/components/legale/TestoLegale";
import { useUltimoAperto } from "@/hooks/useUltimoAperto";
import type { DocumentoLegale } from "@/lib/documenti";
import { TITOLI } from "@/legale/versioni";

export interface DaLeggere {
  documento: DocumentoLegale;
  versione: string;
}

/**
 * Termini o informativa in una scheda dal basso, alta quasi tutto lo schermo:
 * da dove leggerli non deve far perdere il modulo che si sta compilando
 * (registrazione) né la schermata dei Termini da accettare. Le pagine
 * `/termini` e `/privacy` sono per Impostazioni.
 *
 * Resta montata con l'ultimo testo (`useUltimoAperto`): chiudendo scende
 * piena, non vuota (§16).
 * `z-[90]`: sopra la schermata dei Termini da accettare (z-[85]).
 * `repositionInputs={false}`: nessun campo qui, ma sotto ce ne sono (§34).
 */
export function SchedaDocumento({ leggi, onChiudi }: { leggi: DaLeggere | null; onChiudi: () => void }) {
  const area = useRef<HTMLDivElement>(null);
  const [mostra, aperta] = useUltimoAperto(leggi);
  return (
    <Drawer open={aperta} onOpenChange={(o) => !o && onChiudi()} repositionInputs={false}>
      <DrawerContent className="z-[90] h-[92vh]" overlayClassName="z-[90]">
        <DrawerTitle className="titolo-sezione px-4 pb-1 text-2xl leading-8">{mostra ? TITOLI[mostra.documento] : ""}</DrawerTitle>
        <DrawerDescription className="sr-only">Il testo completo, da leggere.</DrawerDescription>
        <div ref={area} className="min-h-0 flex-1 overflow-y-auto px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {mostra && <TestoLegale key={`${mostra.documento}-${mostra.versione}`} documento={mostra.documento} versione={mostra.versione} contenitore={area} />}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
