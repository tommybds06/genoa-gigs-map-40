import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { nomeCanale } from "@/lib/tempoReale";
import { CHIAVE_CANDIDATI } from "@/hooks/useCartellini";
import { CHIAVE_DA_PARTE, CHIAVE_PROPOSTE, rileggiProposte } from "@/hooks/useProposte";

/**
 * LE CANDIDATURE DAL VIVO (5 dicembre) — montato una volta in App, accanto a
 * `GestoreNotifiche`. Non disegna niente.
 *
 * Tommaso, provando il giro intero con due telefoni: il worker è stato
 * accettato mentre aveva l'app aperta e non vedeva niente finché non la
 * chiudeva e riapriva; l'attività, tornando alle candidature dell'annuncio,
 * le vedeva ancora da accettare. Le pagine della barra restano montate (§25)
 * e l'app non rilegge al ritorno in primo piano (`refetchOnWindowFocus:
 * false`): una lettura vecchia restava lì.
 *
 * - TEMPO REALE su `applications` (è nella pubblicazione dal 30 gennaio): le
 *   regole di lettura valgono anche qui, quindi il worker riceve le sue
 *   candidature e l'attività quelle ai suoi annunci, nient'altro. A ogni
 *   cambio si rilegge ciò che dipende da una candidatura: le candidature
 *   (Lista, lettere, bacheca del worker, candidati di un annuncio), gli
 *   annunci dell'attività (i conteggi), la lista delle chat (lo stato), chi
 *   si può appendere alla bacheca.
 * - AL RITORNO IN PRIMO PIANO: si rileggono le candidature, i messaggi, la
 *   lista delle chat e le letture scadute delle pagine in vista, come al
 *   cambio di scheda. Col telefono in tasca il tempo reale può essersi
 *   interrotto senza dirlo.
 */
export function AggiornaDalVivo() {
  const { user } = useAuth();
  const uid = user?.id;
  const qc = useQueryClient();

  useEffect(() => {
    if (!uid) return;
    let attesa: number | undefined;
    // Accetta = due scritture di fila (stato e chat): una rilettura sola.
    const rileggi = () => {
      window.clearTimeout(attesa);
      attesa = window.setTimeout(() => {
        qc.invalidateQueries({ queryKey: ["applications"] });
        qc.invalidateQueries({ queryKey: ["jobs", "annunci-employer"] });
        qc.invalidateQueries({ queryKey: ["chats"] });
        qc.invalidateQueries({ queryKey: [CHIAVE_CANDIDATI] });
      }, 300);
    };
    const canale = supabase
      .channel(nomeCanale(`candidature-${uid}`))
      .on("postgres_changes", { event: "*", schema: "public", table: "applications" }, rileggi)
      .subscribe();

    /* LE PROPOSTE (24 dicembre) in un canale A PARTE: se la tabella non è
       ancora nella pubblicazione, Supabase rifiuta tutto il canale, e con lui
       le candidature. */
    const proposte = supabase
      .channel(nomeCanale(`proposte-${uid}`))
      .on("postgres_changes", { event: "*", schema: "public", table: "proposte" }, () => rileggiProposte(qc))
      .subscribe();

    const torna = () => {
      if (document.visibilityState !== "visible") return;
      qc.invalidateQueries({ queryKey: [CHIAVE_PROPOSTE] });
      qc.invalidateQueries({ queryKey: [CHIAVE_DA_PARTE] });
      qc.invalidateQueries({ queryKey: ["applications"] });
      // I messaggi (la chat aperta si rilegge, le altre alla prossima
      // apertura) e la lista delle chat: un timbro arrivato col telefono in
      // tasca non è passato dal tempo reale.
      qc.invalidateQueries({ queryKey: ["messaggi"] });
      qc.invalidateQueries({ queryKey: ["chats"] });
      qc.refetchQueries({ type: "active", stale: true });
    };
    document.addEventListener("visibilitychange", torna);

    return () => {
      window.clearTimeout(attesa);
      supabase.removeChannel(canale);
      supabase.removeChannel(proposte);
      document.removeEventListener("visibilitychange", torna);
    };
  }, [uid, qc]);

  return null;
}
