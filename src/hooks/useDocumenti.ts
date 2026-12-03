import { useSyncExternalStore } from "react";
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { useAuth } from "@/hooks/useAuth";
import { useUser } from "@/contexts/UserContext";
import { recuperoInCorso } from "@/lib/recuperoPassword";
import { eAttivita, statoDocumenti, vociAccettazione, type Avviso, type DocumentoLegale, type VoceRegistro } from "@/lib/documenti";
import { VERSIONI, oggiLocale, versioneLegale } from "@/legale/versioni";

/**
 * TERMINI E INFORMATIVA — le letture e le scritture (3 dicembre 2026).
 * Le regole stanno in `lib/documenti.ts`; qui react-query e il database.
 */

const CHIAVE = "accettazioni";

/**
 * Il proprio registro. `null` se non si può leggere (tabella non ancora
 * creata, rete assente): in quel caso NON si ferma nessuno. Meglio un
 * avviso che arriva al prossimo avvio di un'app che non si apre.
 */
export function useRegistroDocumenti() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [CHIAVE, user?.id],
    enabled: !!user,
    staleTime: 5 * 60_000,
    retry: 1,
    queryFn: async (): Promise<VoceRegistro[] | null> => {
      // Tabella non ancora nei tipi generati: si legge senza tipi.
      const { data, error } = await (supabase as any)
        .from("accettazioni")
        .select("documento, versione, azione, il")
        .eq("user_id", user!.id);
      if (error) {
        console.warn("[Politask] registro delle accettazioni non leggibile: nessun blocco", error);
        return null;
      }
      return data as unknown as VoceRegistro[];
    },
  });
}

/** Scrive nel registro (la data la mette il database). */
export async function registraDocumenti(voci: Omit<VoceRegistro, "il">[], queryClient?: QueryClient) {
  if (!voci.length) return;
  // ⚠️ Sempre `supabase.rpc(...)` sul client, mai staccato (§2, lezione 13).
  const { error } = await (supabase as any).rpc("registra_accettazioni", { p_voci: voci as unknown as Json });
  if (error) throw error;
  await queryClient?.invalidateQueries({ queryKey: [CHIAVE] });
}

/** Le voci della registrazione: Termini, clausole se Attività, informativa mostrata. */
export function vociRegistrazione(attivita: boolean) {
  return vociAccettazione(VERSIONI, oggiLocale(), { termini: true, clausole: attivita, privacy: true });
}

/* Gli avvisi chiusi in questa sessione: se il salvataggio di «Ho capito»
   non riesce, l'avviso non torna a ogni pagina (come PromemoriaScadenza). */
const chiusi = new Set<string>();
const ascoltatori = new Set<() => void>();
let giro = 0;
const iscriviti = (f: () => void) => {
  ascoltatori.add(f);
  return () => ascoltatori.delete(f);
};
export const chiaveAvviso = (a: Avviso) => `${a.tipo}:${a.versione}`;
export function chiudiAvviso(a: Avviso) {
  chiusi.add(chiaveAvviso(a));
  giro++;
  ascoltatori.forEach((f) => f());
}

/**
 * Cosa deve vedere ADESSO chi usa l'app: il blocco (Termini da accettare) o
 * un avviso. Solo a profilo completo: durante registrazione e configurazione
 * le caselle sono già nel modulo, e chi sta reimpostando la password non va
 * fermato a metà.
 */
export function useStatoDocumenti() {
  const { user } = useAuth();
  const { profile } = useUser();
  const { data: registro } = useRegistroDocumenti();
  useSyncExternalStore(iscriviti, () => giro);

  if (!user || !profile || profile.id !== user.id || !profile.is_onboarded || !registro || recuperoInCorso()) {
    return { blocco: null, avviso: null, attivita: false };
  }
  const attivita = eAttivita(profile);
  const { blocco, avviso } = statoDocumenti(VERSIONI, registro, attivita, oggiLocale());
  return { blocco, avviso: avviso && !chiusi.has(chiaveAvviso(avviso)) ? avviso : null, attivita };
}

/**
 * Vero quando Termini o informativa stanno chiedendo attenzione: le altre
 * finestre dell'avvio (recensione, scadenze) aspettano il loro turno, se no
 * si aprono una sopra l'altra.
 */
export function useDocumentiInPrimoPiano() {
  const { blocco, avviso } = useStatoDocumenti();
  return !!blocco || !!avviso;
}

/** Il testo di una versione (caricato solo quando serve, poi in memoria). */
export function useTestoLegale(documento: DocumentoLegale, versione: string | null | undefined) {
  return useQuery({
    queryKey: ["testo-legale", documento, versione],
    enabled: !!versione,
    staleTime: Infinity,
    gcTime: Infinity,
    queryFn: () => {
      const v = versioneLegale(documento, versione!);
      if (!v) throw new Error(`versione sconosciuta: ${documento} ${versione}`);
      return v.carica();
    },
  });
}
