import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Ventose } from "@/components/ui/Ventose";
import { USCITA_CARTELLO } from "@/components/ui/Cartello";
import { supabase } from "@/integrations/supabase/client";
import { togliMessaggioDopo, type Messaggio } from "@/hooks/useMessaggi";
import { toStoragePath } from "@/hooks/useAttachmentUrl";

/**
 * Il messaggio esce quando il cartello se n'è andato (sale e il velo sfuma in
 * `USCITA_CARTELLO`). Non prima: partito a metà, l'uscita perdeva tre
 * fotogrammi proprio quando la finestra si smonta (misurato: un buco di
 * 47 ms, ogni volta; dal vivo, senza finestra, nessuno).
 */
const RITARDO_USCITA = USCITA_CARTELLO + 40;

/**
 * «ELIMINARE IL MESSAGGIO?» (7 dicembre) — come Telegram: un proprio
 * messaggio si elimina per tutti e due, e al suo posto non resta niente.
 * Tommaso: «se lo elimini si elimina per entrambi senza tracce».
 *
 * Decide il DATABASE (`elimina_messaggio`): solo chi l'ha scritto, mai un
 * timbro; toglie anche la notifica di quel messaggio all'altro. Restituisce
 * il percorso dell'allegato, e il FILE lo cancelliamo qui dallo Storage
 * (le regole lo permettono a chi l'ha caricato). Se quello non riesce il
 * messaggio è comunque sparito per tutti e due: il file resta senza
 * nessuno che lo indichi, e lo diciamo solo in console.
 *
 * Il cartello aspetta la risposta (come Blocca): niente messaggio che
 * sparisce e poi ricompare se la rete non va.
 */
export function FinestraEliminaMessaggio({
  messaggio,
  nomeAltro,
  onChiudi,
}: {
  messaggio: Messaggio | null;
  nomeAltro: string;
  onChiudi: () => void;
}) {
  const queryClient = useQueryClient();
  const [inCorso, setInCorso] = useState(false);
  // Resta montato e si chiude con `open={false}`: se no il cartello sparisce
  // di colpo invece di uscire (§6, «LE FINESTRE»).
  const aperta = messaggio !== null;

  const conferma = async () => {
    if (!messaggio) return;
    setInCorso(true);
    try {
      const { data: allegato, error } = await supabase.rpc("elimina_messaggio", { p_messaggio: messaggio.id });
      if (error) throw error;
      // Prima il cartello se ne va, poi il messaggio esce (`UscitaMessaggio`):
      // tolto subito, la sua uscita si vedrebbe sotto il velo scuro.
      onChiudi();
      togliMessaggioDopo(queryClient, messaggio.id, RITARDO_USCITA);
      queryClient.invalidateQueries({ queryKey: ["chats"] });
      if (allegato) {
        const { error: errFile } = await supabase.storage.from("chat-attachments").remove([toStoragePath(allegato)]);
        if (errFile) console.error("[Politask] file del messaggio eliminato rimasto nello Storage", errFile);
      }
    } catch (e) {
      console.error("[Politask] eliminazione del messaggio non riuscita", e);
      toast.error("Non sono riuscito a eliminarlo", { description: "Riprova tra poco.", duration: 2300 });
    } finally {
      setInCorso(false);
    }
  };

  return (
    <AlertDialog open={aperta} onOpenChange={(o) => !o && !inCorso && onChiudi()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Eliminare il messaggio?</AlertDialogTitle>
          <AlertDialogDescription>Sparisce anche dalla chat di {nomeAltro}. Non si può annullare.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={inCorso}>Annulla</AlertDialogCancel>
          {/* `preventDefault`: Radix chiuderebbe subito, prima della risposta. */}
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault();
              void conferma();
            }}
            disabled={inCorso}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {inCorso ? <Ventose className="h-4" etichetta="Eliminazione in corso" /> : "Elimina"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
