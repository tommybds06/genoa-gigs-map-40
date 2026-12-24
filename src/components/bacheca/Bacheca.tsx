import { CSSProperties, useEffect, useRef, useState } from "react";

import { PiuIcon } from "@/components/icons/uiIcons";
import { useAuth } from "@/hooks/useAuth";
import { useCartellini } from "@/hooks/useCartellini";
import { useDaParte, useProposte } from "@/hooks/useProposte";
import { DaRichiamare } from "@/components/richiama/DaRichiamare";
import { ProssimiGiorni } from "@/components/richiama/ProssimiGiorni";
import { CartellinoCard } from "./CartellinoCard";
import { SchedaCartellino } from "./SchedaCartellino";
import { AggiungiCartellino } from "./AggiungiCartellino";
import { SagomaCartellino } from "./SagomaCartellino";
import { SPAZIO_SOPRA } from "@/lib/formaCartellino";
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
 * posto e' sempre il «+». Sopra, i prossimi giorni (chi c'è e quando);
 * sotto, «Da richiamare»: chi ha già lavorato qui e chi è da parte.
 */
export function Bacheca({ onApriChat }: BachecaProps) {
  const { user } = useAuth();
  const { data: cartellini = [], isLoading, error } = useCartellini(user?.id);
  const [apertoId, setApertoId] = useState<string | null>(null);
  const [aggiungi, setAggiungi] = useState(false);

  const attivi = cartellini.filter((c) => c.stato !== "concluso");
  const { data: proposte = [] } = useProposte(user?.id);
  const { data: daParte = [] } = useDaParte(user?.id);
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
      <ProssimiGiorni
        fonti={[
          ...attivi.map((c) => ({ id: c.id, nome: c.nome, dataInizio: c.dataInizio, dataFine: c.dataFine, giorni: c.giorni, orari: c.orari, inAttesa: false })),
          ...proposte
            .filter((p) => p.stato === "attesa")
            .map((p) => ({ id: p.id, nome: p.nomePersona, dataInizio: p.dataInizio, dataFine: p.dataFine, giorni: null, orari: p.orari, inAttesa: true })),
        ]}
        onApri={(id) => {
          const proposta = proposte.find((p) => p.id === id);
          if (!proposta) setApertoId(id);
          else if (proposta.chatId) onApriChat(proposta.chatId);
        }}
      />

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

      <DaRichiamare
        cartellini={cartellini}
        daParte={daParte}
        proposte={proposte}
        onApriChat={onApriChat}
        onApriCartellino={setApertoId}
      />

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
