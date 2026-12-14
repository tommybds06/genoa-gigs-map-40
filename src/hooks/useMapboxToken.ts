import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * IL TOKEN MAPBOX, CHIESTO UNA VOLTA SOLA PER SESSIONE.
 *
 * ⚠️ Prima lo chiedevano `InteractiveMap` e `LocationMiniMap`, ognuno per conto
 * suo, dentro un `useEffect` senza cache. Siccome `PageTransition` smonta e
 * rimonta la pagina a ogni cambio di tab, ogni ritorno sulla home faceva
 * ripartire da zero l'invocazione della edge function `get-mapbox-token`: una
 * chiamata di rete **prima** che la mappa potesse cominciare a disegnarsi.
 * Da lì il quadrato grigio con «Caricamento mappa...» che compariva ogni volta
 * anche se la mappa l'avevi appena vista.
 *
 * Con react-query il token sta in cache: la prima volta si paga il giro di
 * rete, dalla seconda in poi la mappa parte nello stesso fotogramma.
 *
 * `staleTime: Infinity` perché il token non cambia durante una sessione.
 *
 * ⚠️ Fino al 14 dicembre `retry: false` («cadere subito sul ripiego»): ma
 * un solo errore (la rete appena svegliata) lasciava «Mappa non
 * disponibile» per tutta la sessione, che ora dura ore. Ora tre tentativi
 * ravvicinati (0,4 · 0,8 · 1,6 s, intanto «Caricamento mappa…»), e se il
 * token ancora non c'è si richiede al ritorno nell'app e quando torna la
 * rete. Un token arrivato non si richiede mai più.
 */
/**
 * IN LOCALE, UN TOKEN A PARTE (4 dicembre). Il token vero è limitato agli
 * indirizzi di Politask (Mapbox, «URL restrictions»): chi lo copia non lo
 * può usare sul suo sito. Ma Mapbox non accetta indirizzi IP, e in locale
 * l'app gira su `127.0.0.1:8080` (§10): lì serve un token di sviluppo, che
 * sta SOLO in `.env.local` sul Mac (ignorato da git, mai nel sito
 * pubblicato). L'anteprima di Lovable non ce l'ha e usa quello vero.
 */
const TOKEN_SVILUPPO: string | undefined = import.meta.env.DEV ? import.meta.env.VITE_MAPBOX_TOKEN_SVILUPPO : undefined;

export function useMapboxToken() {
  const { data, isLoading } = useQuery({
    queryKey: ["mapbox-token"],
    queryFn: async () => {
      if (TOKEN_SVILUPPO) return TOKEN_SVILUPPO;
      const { data, error } = await supabase.functions.invoke("get-mapbox-token");
      if (error) throw error;
      return (data?.token as string) || "";
    },
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnMount: false,
    refetchOnWindowFocus: (q) => q.state.status === "error",
    refetchOnReconnect: (q) => q.state.status === "error",
    retry: 3,
    retryDelay: (tentativo) => 400 * 2 ** tentativo,
  });

  /* Si mantiene il contratto che avevano i due componenti:
     null = sto ancora aspettando · "" = niente token, si va di ripiego. */
  return isLoading ? null : data ?? "";
}
