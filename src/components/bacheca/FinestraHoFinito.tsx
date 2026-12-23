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
import { useAppTheme } from "@/hooks/useAppTheme";
import { useUltimoAperto } from "@/hooks/useUltimoAperto";
import { rileggiLavori } from "@/hooks/useFineLavori";
import { segnalaFine } from "@/lib/bacheca";
import { GIORNI_SILENZIO } from "@/lib/fineLavoro";
import { cn } from "@/lib/utils";

export interface LavoroFinito {
  applicationId: string;
  attivita: string;
  status: "accepted" | "hired";
  /** L'attività aveva già risposto «continua»: stavolta si chiude subito. */
  rimandata: boolean;
}

/**
 * «HO FINITO», lato di chi ha lavorato (23 dicembre). Prima un lavoro lo
 * chiudeva solo l'attività: se se ne dimenticava, niente storico e niente
 * recensione. La regola sta nel database (`segnala_fine`); qui si dice prima
 * cosa succede dopo.
 */
export function FinestraHoFinito({
  lavoro,
  onChiudi,
  onFatto,
}: {
  lavoro: LavoroFinito | null;
  onChiudi: () => void;
  onFatto?: (esito: "attesa" | "concluso") => void;
}) {
  const { theme } = useAppTheme();
  const queryClient = useQueryClient();
  const [l, aperta] = useUltimoAperto(lavoro);
  const [invio, setInvio] = useState(false);
  if (!l) return null;

  const segna = async () => {
    setInvio(true);
    try {
      const esito = await segnalaFine(l.applicationId);
      rileggiLavori(queryClient);
      toast.success(esito === "concluso" ? "Lavoro concluso" : `Lo chiediamo a ${l.attivita}`, { duration: 1900 });
      onFatto?.(esito);
      onChiudi();
    } catch (e) {
      console.error("[Politask] «ho finito» non salvato", e);
      toast.error("Non sono riuscito a segnarlo, riprova");
    } finally {
      setInvio(false);
    }
  };

  return (
    <AlertDialog open={aperta} onOpenChange={(o) => !o && !invio && onChiudi()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Hai finito di lavorare da {l.attivita}?</AlertDialogTitle>
          <AlertDialogDescription>
            {l.status !== "hired"
              ? `${l.attivita} deve confermarlo. Quando lo fa, il lavoro entra nel tuo storico e puoi lasciare una recensione.`
              : l.rimandata
                ? "Il lavoro si chiude adesso: entra nel tuo storico e puoi lasciare una recensione."
                : `Lo chiediamo anche a ${l.attivita}. Se non risponde entro ${GIORNI_SILENZIO} giorni il lavoro si chiude da solo: entra nel tuo storico e puoi lasciare una recensione.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={invio}>Annulla</AlertDialogCancel>
          <AlertDialogAction
            disabled={invio}
            onClick={(e) => {
              e.preventDefault();
              segna();
            }}
            className={cn(theme.btnFilled, theme.btnFilledHover)}
          >
            {invio && <Ventose className="" />}
            Sì, ho finito
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
