import { useQuery, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";

/**
 * BLOCCA (4 dicembre, Fase B di Segnala/Blocca) — migration
 * `20261204140000_blocchi.sql`.
 *
 * Si blocca una PERSONA. Da lì in poi il database rifiuta i messaggi in tutte
 * e due le direzioni, le candidature, «Accetta» e «Assumi», e nasconde gli
 * annunci dell'una all'altra. Chi è bloccato non lo sa: in chat legge solo
 * che non può più scrivere.
 *
 * Ognuno legge solo i blocchi che ha fatto (`useMieiBlocchi`). Per sapere
 * se l'ALTRO ha bloccato me c'è `stato_blocco`, che risponde solo su chi
 * chiede: 'io', 'altro' o niente.
 */

const CHIAVE = "blocchi";
const CHIAVE_STATO = "stato-blocco";

export interface Bloccato {
  id: string;
  creatoIl: string;
  nome: string;
  avatar: string | null;
  ruolo: "worker" | "employer" | null;
}

/** Le persone che ho bloccato, dalla più recente. */
export function useMieiBlocchi() {
  const { user } = useAuth();
  return useQuery({
    queryKey: [CHIAVE, user?.id],
    enabled: !!user,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Bloccato[]> => {
      const { data, error } = await supabase
        .from("blocchi")
        .select("bloccato, creato_il")
        // Le regole del database danno già solo i miei: detto anche qui.
        .eq("chi_blocca", user!.id)
        .order("creato_il", { ascending: false });
      // Prima della migration la tabella non c'è: nessun blocco.
      if (error) {
        console.warn("[Politask] blocchi non letti", error.message);
        return [];
      }
      const righe = data ?? [];
      if (!righe.length) return [];
      const { data: profili } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url, role")
        .in("id", righe.map((r) => r.bloccato));
      const perId = new Map((profili ?? []).map((p) => [p.id, p]));
      return righe.map((r) => {
        const p = perId.get(r.bloccato);
        return {
          id: r.bloccato,
          creatoIl: r.creato_il,
          nome: p?.full_name || "Utente",
          avatar: p?.avatar_url ?? null,
          ruolo: (p?.role as Bloccato["ruolo"]) ?? null,
        };
      });
    },
  });
}

export type StatoBlocco = "io" | "altro" | null;

/**
 * C'è un blocco fra me e questa persona? 'io' = l'ho bloccata io (vince se
 * c'è anche l'altro verso), 'altro' = mi ha bloccato lei. Se la funzione non
 * c'è ancora o la rete cade: nessun blocco, come prima.
 */
export function useStatoBlocco(altroId: string | null | undefined, opzioni?: { dalVivo?: boolean }) {
  const { user } = useAuth();
  return useQuery({
    queryKey: [CHIAVE_STATO, user?.id, altroId],
    enabled: !!user && !!altroId && altroId !== user.id,
    /* Si rilegge a ogni apertura (5 dicembre: Tommaso ha bloccato da un
       telefono e sull'altro la chat aperta mostrava ancora il campo). Chi è
       bloccato non può leggere la riga del blocco, quindi il tempo reale
       non glielo porta: con la chat aperta (`dalVivo`) si chiede ogni 20 s,
       una funzione leggera. Se scrive prima, il rifiuto rilegge lo stesso. */
    staleTime: 0,
    refetchInterval: opzioni?.dalVivo ? 20_000 : false,
    queryFn: async (): Promise<StatoBlocco> => {
      // ⚠️ Sempre `supabase.rpc(...)` sul client, mai staccato (§2, lezione 13).
      const { data, error } = await supabase.rpc("stato_blocco", { p_altro: altroId! });
      if (error) {
        console.warn("[Politask] stato del blocco non letto", error.message);
        return null;
      }
      return data === "io" || data === "altro" ? data : null;
    },
  });
}

/** Dopo un blocco o uno sblocco: tutto ciò che il blocco cambia. */
async function rileggi(queryClient: QueryClient, altroId: string) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: [CHIAVE] }),
    queryClient.invalidateQueries({ queryKey: [CHIAVE_STATO] }),
    // Gli annunci dell'altro spariscono (o tornano) da mappa, Lista, zone.
    queryClient.invalidateQueries({ queryKey: ["jobs"] }),
    // Gli annunci attivi nel suo profilo pubblico.
    queryClient.invalidateQueries({ queryKey: ["profilo-pubblico", altroId] }),
  ]);
}

export async function blocca(queryClient: QueryClient, mioId: string, altroId: string) {
  // `chi_blocca` lo riscrive comunque il database (`prepara_blocco`). Due
  // volte non è un errore: l'upsert non fa niente.
  const { error } = await supabase
    .from("blocchi")
    .upsert({ chi_blocca: mioId, bloccato: altroId }, { onConflict: "chi_blocca,bloccato", ignoreDuplicates: true });
  if (error) throw error;
  await rileggi(queryClient, altroId);
}

export async function sblocca(queryClient: QueryClient, mioId: string, altroId: string) {
  const { error } = await supabase.from("blocchi").delete().eq("chi_blocca", mioId).eq("bloccato", altroId);
  if (error) throw error;
  await rileggi(queryClient, altroId);
}

/** Il database ha rifiutato per un blocco? (messaggio, candidatura, Accetta, Assumi) */
export function erroreBloccato(errore: unknown): boolean {
  return String((errore as { message?: string } | null)?.message ?? "").includes("bloccato");
}

/** Dopo un rifiuto per blocco: lo stato si rilegge, e la chat mostra la riga giusta. */
export function rileggiStatoBlocco(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: [CHIAVE_STATO] });
}

/** Sblocca e lo dice; un errore si vede (§2, lezione 13). */
export async function sbloccaEDillo(queryClient: QueryClient, mioId: string, persona: { id: string; nome: string }) {
  try {
    await sblocca(queryClient, mioId, persona.id);
    toast(`Hai sbloccato ${persona.nome}`, { duration: 1900 });
    return true;
  } catch (e) {
    console.error("[Politask] sblocco non riuscito", e);
    toast.error("Non sono riuscito a sbloccare", { description: "Riprova tra poco.", duration: 2300 });
    return false;
  }
}
