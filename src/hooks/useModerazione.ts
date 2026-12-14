import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type { TipoSegnalato } from "@/lib/segnalazioni";

/**
 * LA MODERAZIONE (30 novembre) — chi è moderatore e le segnalazioni aperte.
 * Le segnalazioni di tutti le legge solo un moderatore (RLS); la copia del
 * contenuto è quella fatta dal database al momento della segnalazione.
 */

/** Sono un moderatore? (la voce in Impostazioni, la pagina). Una volta per sessione. */
export function useSonoModeratore() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["moderatore", user?.id],
    enabled: !!user,
    staleTime: Infinity,
    retry: 3, // scritto qui: non dipende dalle impostazioni generali
    // ⚠️ UN ERRORE NON È UN «NO» (14 dicembre). Prima ogni errore diventava
    // `false`, tenuto per tutta la sessione (`staleTime: Infinity`): una
    // domanda fatta con la rete ancora addormentata e la voce «Moderazione»
    // spariva fino a che l'app non si chiudeva (Tommaso: «è scomparsa la
    // sezione moderazione»). Da quando l'app resta viva per ore, congelata
    // e ripresa, un errore così dura ore. Ora l'errore si rilancia: react-
    // query riprova (3 volte), e senza risposta la domanda si rifà alla
    // prossima apertura di Impostazioni (una query senza dati è «vecchia»).
    queryFn: async () => {
      const { data, error } = await supabase.rpc("sono_moderatore");
      if (error) {
        // Prima della migration la funzione non c'è: semplicemente, no.
        if (error.code === "PGRST202") return false;
        throw error;
      }
      return data === true;
    },
  });
}

export interface SegnalazioneAperta {
  id: string;
  tipo: TipoSegnalato;
  oggetto_id: string;
  motivo: string;
  nota: string | null;
  copia: Record<string, unknown>;
  creata_il: string;
  segnalato_id: string | null;
  autore: { full_name: string | null } | null;
  segnalato: { full_name: string | null; avatar_url: string | null } | null;
}

/** Tutte le segnalazioni aperte di un oggetto, insieme. */
export interface GruppoSegnalazioni {
  chiave: string;
  tipo: TipoSegnalato;
  oggettoId: string;
  segnalatoId: string | null;
  segnalato: string;
  /** La copia più recente. */
  copia: Record<string, unknown>;
  segnalazioni: SegnalazioneAperta[];
  /** Persone diverse che l'hanno segnalato: da tre, annunci e recensioni sono nascosti. */
  persone: number;
  motivi: { motivo: string; quante: number }[];
  ultima: string;
}

export const CHIAVE_MODERAZIONE = "moderazione";

export function useSegnalazioniAperte(attiva: boolean) {
  return useQuery({
    queryKey: [CHIAVE_MODERAZIONE],
    enabled: attiva,
    queryFn: async (): Promise<GruppoSegnalazioni[]> => {
      const { data, error } = await supabase
        .from("segnalazioni")
        .select(
          "id, tipo, oggetto_id, motivo, nota, copia, creata_il, segnalato_id, autore:profiles!segnalazioni_autore_id_fkey(full_name), segnalato:profiles!segnalazioni_segnalato_id_fkey(full_name, avatar_url)"
        )
        .eq("stato", "aperta")
        .order("creata_il", { ascending: false });
      if (error) throw error;
      return raggruppa((data ?? []) as unknown as SegnalazioneAperta[]);
    },
  });
}

export function raggruppa(righe: SegnalazioneAperta[]): GruppoSegnalazioni[] {
  const gruppi = new Map<string, GruppoSegnalazioni>();
  for (const s of righe) {
    const chiave = `${s.tipo}:${s.oggetto_id}`;
    let g = gruppi.get(chiave);
    if (!g) {
      g = {
        chiave,
        tipo: s.tipo,
        oggettoId: s.oggetto_id,
        segnalatoId: s.segnalato_id,
        segnalato: s.segnalato?.full_name || "Qualcuno",
        copia: s.copia ?? {},
        segnalazioni: [],
        persone: 0,
        motivi: [],
        ultima: s.creata_il,
      };
      gruppi.set(chiave, g);
    }
    g.segnalazioni.push(s);
  }
  for (const g of gruppi.values()) {
    g.persone = g.segnalazioni.length; // una per persona per oggetto (vincolo del database)
    const conta = new Map<string, number>();
    for (const s of g.segnalazioni) conta.set(s.motivo, (conta.get(s.motivo) ?? 0) + 1);
    g.motivi = [...conta.entries()].map(([motivo, quante]) => ({ motivo, quante })).sort((a, b) => b.quante - a.quante);
  }
  // Prima le più segnalate, poi le più recenti.
  return [...gruppi.values()].sort((a, b) => b.persone - a.persone || b.ultima.localeCompare(a.ultima));
}
