import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { srcLogo } from "@/lib/gerarchia";
import { useScheda } from "@/hooks/useScheda";
import { cn } from "@/lib/utils";

/**
 * IL LOGO DELLA TESTATA e la sua sorpresa (24 dicembre): toccato 5 volte
 * entro 3 secondi, il tentacolo si carica e spruzza l'inchiostro sulla
 * pagina (`SpruzzoLogo`). Solo qui, nelle pagine principali: in Impostazioni
 * i 5 tocchi sul logo aprono il registro degli avvii.
 *
 * Nessuna risposta ai primi tocchi e nessun ruolo di bottone, di proposito:
 * non è un comando, è una cosa che si scopre.
 *
 * Le pose (~60 KB, 26 compressi) sono in un pezzo a parte, chiesto al terzo tocco: chi non
 * gioca col logo non le scarica, e al quinto ci sono già.
 */
const TOCCHI = 5;
const ENTRO = 3000;

const carica = () => import("./SpruzzoLogo");
const SpruzzoLogo = lazy(carica);

export function LogoTestata({ employer }: { employer: boolean }) {
  const { visibile } = useScheda();
  const tocchi = useRef<number[]>([]);
  const [spruzza, setSpruzza] = useState(false);
  // Nasconde il logo fermo solo quando quello che si muove è già disegnato.
  const [pronto, setPronto] = useState(false);

  const fine = () => {
    setSpruzza(false);
    setPronto(false);
  };

  // Cambiata pagina, lo spruzzo finisce lì: non resta sopra quella nuova, e
  // tornando il logo è fermo al suo posto.
  useEffect(() => {
    if (!visibile) fine();
  }, [visibile]);

  const tocca = () => {
    if (spruzza) return;
    const adesso = Date.now();
    tocchi.current = [...tocchi.current.filter((t) => adesso - t < ENTRO), adesso];
    // Senza rete il pezzo non arriva: niente spruzzo, e nessun errore.
    if (tocchi.current.length === TOCCHI - 2) carica().catch(() => undefined);
    if (tocchi.current.length < TOCCHI) return;
    tocchi.current = [];
    carica().then(() => setSpruzza(true), () => undefined);
  };

  return (
    <div className="relative -ml-0.5 h-14 touch-manipulation select-none" onClick={tocca}>
      <img src={srcLogo(employer)} alt="Politask" draggable={false} className={cn("h-14 w-auto", spruzza && pronto && "invisible")} />
      {spruzza && visibile && (
        <Suspense fallback={null}>
          <SpruzzoLogo employer={employer} onPronto={() => setPronto(true)} onFine={fine} />
        </Suspense>
      )}
    </div>
  );
}
