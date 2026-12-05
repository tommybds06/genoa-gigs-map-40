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
import { useAuth } from "@/hooks/useAuth";
import { useUltimoAperto } from "@/hooks/useUltimoAperto";
import { blocca } from "@/hooks/useBlocchi";

/**
 * «BLOCCARE …?» (4 dicembre) — la conferma prima di bloccare, la stessa dal
 * profilo pubblico e dalla chat. Dice cosa cambia per QUESTA coppia: a un
 * worker che blocca un'attività spariscono gli annunci; un'attività che
 * blocca un worker non riceve più le sue candidature. Lo sblocco non chiede
 * conferma (si torna come prima), ma dice cosa è successo.
 *
 * Testi senza genere: «Hai bloccato Sara», mai «Sara è stata bloccata».
 */

export interface PersonaDaBloccare {
  id: string;
  nome: string;
  ruolo: "worker" | "employer" | null;
}

export function FinestraBlocca({
  persona,
  onChiudi,
  onBloccato,
}: {
  persona: PersonaDaBloccare | null;
  onChiudi: () => void;
  onBloccato?: () => void;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [inCorso, setInCorso] = useState(false);
  // Il nome resta scritto mentre il cartello esce (il genitore mette
  // `persona` a null nello stesso momento in cui chiude).
  const [vista, aperta] = useUltimoAperto(persona);

  const effetto =
    vista?.ruolo === "employer"
      ? "Non potrete più scrivervi e non vedrai più i suoi annunci."
      : "Non potrete più scrivervi e non potrà più candidarsi ai tuoi annunci.";

  const conferma = async () => {
    if (!user || !persona) return;
    setInCorso(true);
    try {
      await blocca(queryClient, user.id, persona.id);
      toast(`Hai bloccato ${persona.nome}`, { description: "Puoi sbloccare quando vuoi, anche da Impostazioni.", duration: 2300 });
      onChiudi();
      onBloccato?.();
    } catch (e) {
      console.error("[Politask] blocco non riuscito", e);
      toast.error("Non sono riuscito a bloccare", { description: "Riprova tra poco.", duration: 2300 });
    } finally {
      setInCorso(false);
    }
  };

  return (
    <AlertDialog open={aperta} onOpenChange={(o) => !o && !inCorso && onChiudi()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Bloccare {vista?.nome}?</AlertDialogTitle>
          <AlertDialogDescription>
            {effetto} Non riceve nessun avviso. Puoi sbloccare quando vuoi, anche da Impostazioni.
          </AlertDialogDescription>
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
            {inCorso ? <Ventose className="h-4" etichetta="Blocco in corso" /> : "Blocca"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
