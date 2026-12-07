import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { movimentoRidotto } from "@/lib/aScatti";

/**
 * IL MESSAGGIO CHE SE NE VA (7 dicembre). Tommaso: «se elimini un
 * messaggio scompare in un millisecondo dallo schermo, nessuna
 * microanimazione». Era tolto dalla memoria e smontato nello stesso
 * fotogramma, e i messaggi sotto saltavano su della sua altezza.
 *
 * Ora resta in vista per `USCITA_MESSAGGIO`: la bolla si rimpicciolisce
 * verso il suo lato sfumando, e intanto il suo spazio si chiude, così chi sta
 * sotto (o sopra, a chat incollata al fondo) scivola invece di saltare. Come
 * Telegram e Messenger su Android. Liscio e non a scatti: a scatti qui
 * sembrerebbe un difetto, come lo scotch del toast che si staccava (§30).
 *
 * Vale per ogni messaggio che sparisce: eliminato da qui, eliminato
 * dall'altro (tempo reale), un «Non inviato» tolto. Non per un cambio di
 * chat, né quando ne spariscono tanti insieme (una memoria svuotata non è
 * un'eliminazione).
 */
export const USCITA_MESSAGGIO = 320;

type ConData = { id: string; created_at: string };

/** La lista da disegnare: quella vera più i messaggi che stanno uscendo, al loro posto. */
export function useMessaggiUscenti<T extends ConData>(lista: T[], chatId: string | undefined) {
  const [uscenti, setUscenti] = useState<{ chatId: string | undefined; m: T }[]>([]);
  const prima = useRef({ chatId, lista });

  // Layout effect: il messaggio tolto torna nel disegno PRIMA che lo schermo
  // si aggiorni, quindi non c'è mai un fotogramma senza.
  useLayoutEffect(() => {
    const p = prima.current;
    if (p.lista === lista && p.chatId === chatId) return;
    prima.current = { chatId, lista };
    if (p.chatId !== chatId || movimentoRidotto()) return;
    const restano = new Set(lista.map((m) => m.id));
    const via = p.lista.filter((m) => !restano.has(m.id));
    if (via.length === 0 || via.length > 3) return;
    setUscenti((u) => [...u, ...via.map((m) => ({ chatId, m }))]);
    const ids = new Set(via.map((m) => m.id));
    window.setTimeout(() => setUscenti((u) => u.filter((x) => !ids.has(x.m.id))), USCITA_MESSAGGIO + 40);
  }, [lista, chatId]);

  return useMemo(() => {
    const righe = lista.map((m) => ({ m, uscente: false }));
    for (const { chatId: c, m } of uscenti) {
      if (c !== chatId || righe.some((r) => r.m.id === m.id)) continue;
      // Al suo posto: prima del primo messaggio più recente di lui.
      const i = righe.findIndex((r) => r.m.created_at > m.created_at);
      righe.splice(i === -1 ? righe.length : i, 0, { m, uscente: true });
    }
    return righe;
  }, [lista, uscenti, chatId]);
}
