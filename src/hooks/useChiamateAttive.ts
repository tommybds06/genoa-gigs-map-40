import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { chiamatePossibili } from "@/lib/chiamate/chiamata";

/**
 * Le chiamate ci sono? Sì quando il ponte è configurato (i segreti di
 * Cloudflare nella funzione `chiavi-chiamata`) e il telefono sa farle. Finché
 * no, la cornetta in chat e la voce in Impostazioni non compaiono.
 *
 * ⚠️ Un errore non è un «no» (§12): si rilancia, e react-query riprova. Una
 * domanda per sessione.
 */
export function useChiamateAttive(): boolean {
  const { user } = useAuth();
  const { data } = useQuery({
    queryKey: ["chiamate-attive"],
    enabled: !!user && chiamatePossibili(),
    staleTime: Infinity,
    retry: 1,
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await supabase.functions.invoke("chiavi-chiamata", { body: { prova: true } });
      if (error) throw error;
      return data?.attive === true;
    },
  });
  return data === true;
}
