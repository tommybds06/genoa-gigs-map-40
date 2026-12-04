import { FreccettaIcon } from "@/components/icons/uiIcons";
import { CSSProperties, useEffect, useRef, useState } from "react";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { PiuIcon } from "@/components/icons/uiIcons";
import { useAuth } from "@/hooks/useAuth";
import { useCartellini } from "@/hooks/useCartellini";
import { cn } from "@/lib/utils";
import { formatData } from "@/lib/bacheca";
import { CartellinoCard, Iniziali } from "./CartellinoCard";
import { SchedaCartellino } from "./SchedaCartellino";
import { AggiungiCartellino } from "./AggiungiCartellino";
import { SagomaCartellino } from "./SagomaCartellino";
import { SPAZIO_SOPRA } from "@/lib/formaCartellino";
import { MISURA_FOTO, ripiegaFoto, urlFoto } from "@/lib/foto";
import { CartaCard } from "@/components/ui/CartaCard";
import { dondola } from "@/lib/aScatti";

interface BachecaProps {
  /** La chat si apre nella stessa pagina (Messaggi), non con un cambio di URL. */
  onApriChat: (chatId: string) => void;
}

/**
 * LA BACHECA DELL'EMPLOYER — chi lavora con te, e chi stai provando.
 *
 * Due cartellini per riga, appesi con una puntina e un po' storti. L'ultimo
 * posto e' sempre il «+». Sotto, chiusa, la sezione dei conclusi: restano
 * consultabili ma non occupano la bacheca.
 */
export function Bacheca({ onApriChat }: BachecaProps) {
  const { user } = useAuth();
  const { data: cartellini = [], isLoading, error } = useCartellini(user?.id);
  const [apertoId, setApertoId] = useState<string | null>(null);
  const [aggiungi, setAggiungi] = useState(false);

  const attivi = cartellini.filter((c) => c.stato !== "concluso");
  const conclusi = cartellini.filter((c) => c.stato === "concluso");
  // La scheda legge dalla query, non da una copia: dopo un salvataggio o
  // un'assunzione mostra subito lo stato vero.
  const aperto = cartellini.find((c) => c.id === apertoId) ?? null;

  // I cartellini già appesi quando la bacheca si è caricata: quelli che
  // arrivano dopo (appesi dal «+» o comparsi con un'assunzione) entrano con
  // la puntina che si pianta. Dopo la prima volta diventano «visti».
  const visti = useRef<Set<string> | null>(null);
  if (visti.current === null && !isLoading) visti.current = new Set(cartellini.map((c) => c.id));
  useEffect(() => {
    if (!visti.current) return;
    cartellini.forEach((c) => visti.current!.add(c.id));
  }, [cartellini]);

  if (isLoading) {
    return (
      <div className="bacheca" aria-busy="true">
        {[0, 1].map((i) => (
          <div key={i} className="cartellino-vuoto animate-pulse">
            <SagomaCartellino seme={`attesa-${i}`} variante="tratteggiata" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    console.error("Bacheca:", error);
    return (
      <CartaCard seme="bacheca-vuota" className="p-6 text-center">
        <h2 className="titolo-vuoto mb-2">Bacheca non disponibile</h2>
        <p className="text-sm text-muted-foreground">Non riesco a caricarla adesso. Riprova tra poco.</p>
      </CartaCard>
    );
  }

  return (
    <>
      {attivi.length === 0 && (
        <p className="mb-3 text-[15px] text-muted-foreground">
          Appendi qui chi lavora con te, o chi stai provando. Chi assumi in chat compare da solo.
        </p>
      )}

      <div className="bacheca">
        {attivi.map((c) => (
          <CartellinoCard key={c.id} c={c} nuovo={!!visti.current && !visti.current.has(c.id)} onClick={() => setApertoId(c.id)} />
        ))}

        <button
          type="button"
          onClick={() => setAggiungi(true)}
          className="cartellino-vuoto block w-full text-muted-foreground touch-feedback focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-2xl"
          style={{ "--storto": attivi.length % 2 === 0 ? "-0.8deg" : "1deg" } as CSSProperties}
        >
          {/* Stessa forma a cartellino, tratteggiata, col foro e l'anello ma
              senza puntina: è un posto libero, non ancora appeso. */}
          <SagomaCartellino seme="aggiungi" variante="tratteggiata" />
          <span
            className="relative flex h-full flex-col items-center justify-center gap-2"
            style={{ paddingTop: SPAZIO_SOPRA / 2 }}
          >
            <PiuIcon className="h-7 w-7" />
            <span className="font-[Shinjo,Outfit,sans-serif] text-[17px] tracking-[-0.04em] [font-synthesis:none]">
              Aggiungi
            </span>
          </span>
        </button>
      </div>

      {conclusi.length > 0 && (
        <Collapsible className="mt-8">
          <CollapsibleTrigger className="group linea-divisoria-sopra flex w-full items-center justify-between pt-4 text-left">
            <span className="titolo-mini">Conclusi · {conclusi.length}</span>
            <FreccettaIcon className="rotate-90 h-5 w-5 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul className="mt-2">
              {conclusi.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => setApertoId(c.id)}
                    // Niente linea fra le righe (Tommaso, 3 dicembre): bastano
                    // la foto e lo spazio, la linea resta solo sopra «Conclusi».
                    className="flex w-full items-center gap-3 py-2.5 text-left active:bg-accent/40"
                  >
                    <div className="sagoma-foto h-10 w-10 shrink-0 overflow-hidden bg-paper-sunken">
                      {c.foto ? (
                        <img src={urlFoto(c.foto, MISURA_FOTO.avatar, true)} onError={ripiegaFoto(c.foto)} alt="" className="h-full w-full object-cover" decoding="async" />
                      ) : (
                        <Iniziali nome={c.nome} className="text-sm" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium">{c.nome}</p>
                      <p className="truncate text-[13px] text-muted-foreground">
                        {c.mestiere}
                        {c.dataInizio && ` · dal ${formatData(c.dataInizio)}`}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </CollapsibleContent>
        </Collapsible>
      )}

      <SchedaCartellino
        cartellino={aperto}
        onClose={() => {
          // CHIUDENDO LA SCHEDA IL CARTELLINO DONDOLA sulla sua puntina
          // (Tommaso, 19 novembre): lo si è appena «riappeso». Parte mentre
          // la scheda scende e lo scopre. Verso dal seme: non tutti uguali.
          if (apertoId) {
            const el = document.querySelector(`[data-cartellino="${CSS.escape(apertoId)}"]`);
            dondola(el, { ampiezza: 1.3, verso: apertoId.charCodeAt(0) % 2 ? 1 : -1, ritardo: 140 });
          }
          setApertoId(null);
        }}
        onApriChat={(id) => {
          setApertoId(null);
          onApriChat(id);
        }}
      />
      <AggiungiCartellino aperto={aggiungi} onClose={() => setAggiungi(false)} />
    </>
  );
}
