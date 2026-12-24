import { useQuery, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * I MESSAGGI DI UNA CHAT — in react-query, non in uno `useState`.
 *
 * ⚠️ Prima all'apertura di una chat la lista si azzerava e si riscaricava ogni
 * volta: per un attimo «Inizia la conversazione...», poi i messaggi saltavano
 * dentro, anche riaprendo una chat vista un minuto prima. Ora dalla seconda
 * apertura (entro lo `staleTime` globale) ci sono al primo fotogramma, e si
 * rileggono in background. Il tempo reale scrive direttamente nella cache.
 */

/** Solo per i messaggi MIEI appena scritti, finché il database non conferma. */
export type StatoInvio = "invio" | "errore";

export interface Messaggio {
  id: string;
  chat_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  is_read: boolean;
  reply_to_id: string | null;
  attachment_url: string | null;
  is_system?: boolean;
  /** Tolto dalla moderazione dopo una segnalazione (30 novembre). */
  nascosto_il?: string | null;
  /** Il messaggio È una proposta di lavoro (24 dicembre): in chat è una card. */
  proposta_id?: string | null;
  reply_to?: Messaggio | null;
  stato?: StatoInvio;
}

export const chiaveMessaggi = (chatId: string | undefined) => ["messaggi", chatId] as const;

function conRisposte(righe: Messaggio[]): Messaggio[] {
  const perId = new Map(righe.map((m) => [m.id, m]));
  return righe.map((m) => ({ ...m, reply_to: m.reply_to_id ? perId.get(m.reply_to_id) ?? null : null }));
}

async function leggiMessaggi(chatId: string) {
  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .eq("chat_id", chatId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return conRisposte((data ?? []) as Messaggio[]);
}

/**
 * Letti da meno di così (il precaricamento al tocco della riga, qui sotto):
 * aprendo la chat non si rileggono una seconda volta.
 */
const APPENA_LETTI = 2_000;

/**
 * Al TOCCO di una riga della lista (`pointerdown`), prima che si apra la
 * chat: la lettura parte ~100 ms prima. Se all'apertura è ancora in corso,
 * react-query non ne fa una seconda. Sempre, anche con dati recenti
 * (`staleTime: 0`): vedi `useMessaggi`.
 */
export function precaricaMessaggi(qc: QueryClient, chatId: string) {
  qc.prefetchQuery({ queryKey: chiaveMessaggi(chatId), queryFn: () => leggiMessaggi(chatId), staleTime: 0 });
}

/**
 * ⚠️ SEMPRE RILETTI ALL'APERTURA (5 dicembre). Tommaso, assunto con due
 * telefoni: la lista diceva «Complimenti! Hai ottenuto questo lavoro», ma
 * entrando nella chat il timbro non c'era. `refetchOnMount: "always"` vale
 * solo quando l'osservatore NASCE; qui nasce una volta (Messaggi resta
 * montata, §25) e all'apertura di una chat cambia solo la chiave: react-query
 * allora rilegge solo se i dati sono «vecchi» per lo `staleTime`, che di
 * serie è 60 s. Chi riapriva una chat vista meno di un minuto prima la
 * ritrovava com'era, e il tempo reale della chat copre solo da quando è
 * aperta. Ora vecchi dopo 2 s: si apre subito con quelli in memoria e si
 * rilegge dietro.
 */
export function useMessaggi(chatId: string | undefined) {
  return useQuery({
    queryKey: chiaveMessaggi(chatId),
    queryFn: () => leggiMessaggi(chatId!),
    enabled: !!chatId,
    staleTime: APPENA_LETTI,
    refetchOnMount: "always",
  });
}

/**
 * Mette un messaggio nella cache. Se c'è già (stesso id: il mio messaggio
 * istantaneo che torna dal database col tempo reale) lo sostituisce e toglie
 * lo stato «in invio»; se no lo aggiunge in fondo.
 */
export function inserisciMessaggio(qc: QueryClient, chatId: string, m: Messaggio) {
  qc.setQueryData<Messaggio[]>(chiaveMessaggi(chatId), (prima = []) => {
    const risposta = m.reply_to_id ? prima.find((x) => x.id === m.reply_to_id) ?? null : null;
    const nuovo = { ...m, reply_to: m.reply_to ?? risposta };
    const i = prima.findIndex((x) => x.id === m.id);
    if (i === -1) return [...prima, nuovo];
    const copia = [...prima];
    // `stato` esplicito: la riga che torna dal database non ce l'ha, e lo
    // spread lascerebbe appiccicato il vecchio «in invio».
    copia[i] = { ...copia[i], ...nuovo, stato: m.stato, reply_to: copia[i].reply_to ?? nuovo.reply_to };
    return copia;
  });
}

/**
 * Eliminati da QUESTO telefono e non ancora tolti: escono dopo un attimo
 * (`togliMessaggioDopo`), e intanto la cancellazione che torna col tempo
 * reale non deve toglierli prima.
 */
const tolgoDopo = new Set<string>();

/**
 * Come `togliMessaggio`, ma fra `ms`: chi elimina un suo messaggio lo vede
 * uscire quando il cartello di conferma se n'è quasi andato, non sotto il
 * velo scuro (`FinestraEliminaMessaggio`).
 */
export function togliMessaggioDopo(qc: QueryClient, id: string, ms: number) {
  tolgoDopo.add(id);
  window.setTimeout(() => {
    tolgoDopo.delete(id);
    togliMessaggio(qc, id);
  }, ms);
}

/**
 * Toglie un messaggio ELIMINATO (7 dicembre) da tutte le chat in memoria, e
 * la sua citazione dalle risposte che lo citavano (nel database
 * `reply_to_id` diventa vuoto da solo). Per id: col tempo reale una
 * cancellazione porta solo l'id, non la chat.
 */
export function togliMessaggio(qc: QueryClient, id: string) {
  if (tolgoDopo.has(id)) return;
  // `reply_to?.id` anche: l'aggiornamento delle risposte (reply_to_id vuoto)
  // può arrivare col tempo reale PRIMA della cancellazione.
  const cita = (m: Messaggio) => m.reply_to_id === id || m.reply_to?.id === id;
  qc.setQueriesData<Messaggio[]>({ queryKey: ["messaggi"] }, (prima) => {
    if (!prima?.some((m) => m.id === id || cita(m))) return prima;
    return prima
      .filter((m) => m.id !== id)
      .map((m) => (cita(m) ? { ...m, reply_to_id: null, reply_to: null } : m));
  });
}

export function aggiornaMessaggio(qc: QueryClient, chatId: string, id: string, cambi: Partial<Messaggio>) {
  qc.setQueryData<Messaggio[]>(chiaveMessaggi(chatId), (prima = []) =>
    prima.map((m) => (m.id === id ? { ...m, ...cambi } : m))
  );
}
