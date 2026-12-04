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
      const { data, error } = await supabase
        .from("accettazioni")
        .select("documento, versione, azione, il")
        .eq("user_id", user!.id);
      if (error) {
        console.warn("[Politask] registro delle accettazioni non leggibile: nessun blocco", error);
        return null;
      }
      return data as VoceRegistro[];
    },
  });
}

const CHIAVE_ETA = "eta-dichiarata";

/**
 * I 18 ANNI DICHIARATI (4 dicembre). Data di nascita e conferma stanno in
 * `profili_riservati`; chi si è iscritto prima che le chiedessimo (worker
 * prima del 24 ottobre, employer prima del 1° dicembre) non le ha. Il
 * database (migration `20261204120000_chiusure_sicurezza.sql`) senza di
 * loro rifiuta candidature e annunci nuovi: qui si chiedono una volta.
 * `null` se non si può leggere: nessun blocco, come per il registro.
 */
export function useEtaDichiarata() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [CHIAVE_ETA, user?.id],
    enabled: !!user,
    staleTime: 5 * 60_000,
    retry: 1,
    queryFn: async (): Promise<boolean | null> => {
      const { data, error } = await supabase
        .from("profili_riservati")
        .select("data_nascita, maggiorenne_confermato_il")
        .eq("id", user!.id)
        .maybeSingle();
      if (error) {
        console.warn("[Politask] dichiarazione dei 18 anni non leggibile: nessun blocco", error);
        return null;
      }
      return !!data?.data_nascita && !!data?.maggiorenne_confermato_il;
    },
  });
}

/** Dopo aver salvato la data: la schermata se ne va da sola. */
export const rileggiEta = (queryClient: QueryClient) => queryClient.invalidateQueries({ queryKey: [CHIAVE_ETA] });

/**
 * Il database ha rifiutato una candidatura o un annuncio perché manca la
 * data di nascita (`eta_non_dichiarata`): si rilegge, e compare la schermata
 * che la chiede. Vero se era quello l'errore.
 */
export function etaDaDichiarare(errore: unknown, queryClient: QueryClient): boolean {
  if (!String((errore as { message?: string } | null)?.message ?? "").includes("eta_non_dichiarata")) return false;
  void rileggiEta(queryClient);
  return true;
}

/** Scrive nel registro (la data la mette il database). */
export async function registraDocumenti(voci: Omit<VoceRegistro, "il">[], queryClient?: QueryClient) {
  if (!voci.length) return;
  // ⚠️ Sempre `supabase.rpc(...)` sul client, mai staccato (§2, lezione 13).
  const { error } = await supabase.rpc("registra_accettazioni", { p_voci: voci as unknown as Json });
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
  const { data: etaOk } = useEtaDichiarata();
  useSyncExternalStore(iscriviti, () => giro);

  if (!user || !profile || profile.id !== user.id || !profile.is_onboarded || recuperoInCorso()) {
    return { blocco: null, eta: false, avviso: null, attivita: false };
  }
  const attivita = eAttivita(profile);
  // Prima i Termini, poi i 18 anni, poi gli avvisi: una cosa alla volta.
  const { blocco, avviso } = registro
    ? statoDocumenti(VERSIONI, registro, attivita, oggiLocale())
    : { blocco: null, avviso: null };
  const eta = !blocco && etaOk === false;
  return {
    blocco,
    eta,
    avviso: !blocco && !eta && avviso && !chiusi.has(chiaveAvviso(avviso)) ? avviso : null,
    attivita,
  };
}

/**
 * Vero quando Termini o informativa stanno chiedendo attenzione: le altre
 * finestre dell'avvio (recensione, scadenze) aspettano il loro turno, se no
 * si aprono una sopra l'altra.
 */
export function useDocumentiInPrimoPiano() {
  const { blocco, eta, avviso } = useStatoDocumenti();
  return !!blocco || eta || !!avviso;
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
