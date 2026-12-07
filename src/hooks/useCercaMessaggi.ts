import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { perLike, senzaAccenti } from "@/lib/chatLista";
import type { Messaggio } from "@/hooks/useMessaggi";

/**
 * IL TESTO DEI MESSAGGI DI TUTTE LE CHAT (7 dicembre), per «Cerca nelle chat».
 * I messaggi l'app li ha in memoria solo per le chat aperte: qui li cerca il
 * database, con `cerca_messaggi` (migration `20261207160000`), che ignora
 * accenti e maiuscole e lascia fuori automatici, tolti e segnaposto.
 *
 * Se la funzione non c'è ancora (codice pubblicato prima della migration) si
 * ripiega su un `ilike`: le maiuscole le ignora, gli accenti no. L'ordine
 * rispetto alla migration è quindi indifferente.
 *
 * ⚠️ La funzione non sta nei tipi generati finché Lovable non applica la
 * migration: si chiama con un TIPO generico, ma sempre SUL client (§2,
 * lezione 13: un metodo staccato dal client perde `this`).
 *
 * Il filtro vero (accenti, cosa si cerca di un documento, evidenza) lo
 * rifà l'app con `cercaMessaggi`: è la stessa regola di «Cerca in chat».
 */
export const LIMITE_RICERCA = 80;

const COLONNE = "id, chat_id, sender_id, content, created_at, is_read, reply_to_id, attachment_url, is_system, nascosto_il";

async function cerca(testo: string): Promise<Messaggio[]> {
  const generico = supabase as unknown as SupabaseClient;
  const { data, error } = await generico.rpc("cerca_messaggi", { p_testo: testo });
  if (!error) return (data ?? []) as Messaggio[];
  // PGRST202: la funzione non c'è (la migration non è ancora applicata).
  if (error.code !== "PGRST202") throw error;
  const { data: righe, error: errore } = await supabase
    .from("messages")
    .select(COLONNE)
    .ilike("content", `%${perLike(testo)}%`)
    .order("created_at", { ascending: false })
    .limit(LIMITE_RICERCA);
  if (errore) throw errore;
  return (righe ?? []) as Messaggio[];
}

export function useCercaMessaggi(testo: string, utenteId: string | undefined) {
  const pulito = testo.trim();
  return useQuery({
    queryKey: ["cerca-messaggi", utenteId, pulito],
    queryFn: () => cerca(pulito),
    enabled: !!utenteId && senzaAccenti(pulito).length >= 2,
    staleTime: 30_000,
    // Scrivendo una lettera in più restano i risultati di prima finché non
    // arrivano i nuovi: la lista non sparisce a ogni tasto.
    placeholderData: keepPreviousData,
  });
}
