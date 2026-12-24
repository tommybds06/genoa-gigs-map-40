import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PUNTINE } from "@/components/icons/puntine";
import { Button } from "@/components/ui/button";
import { Ventose } from "@/components/ui/Ventose";
import { useAuth } from "@/hooks/useAuth";
import { rileggiProposte, useChiMiTiene } from "@/hooks/useProposte";
import { nonMiInteressa } from "@/lib/proposte";
import { cn } from "@/lib/utils";

/** «Non mi interessa»: l'attività non tiene più da parte, e non può rifarlo. */
export function useNonMiInteressa() {
  const queryClient = useQueryClient();
  const [inCorso, setInCorso] = useState<string | null>(null);
  const dillo = async (employerId: string, attivita: string) => {
    setInCorso(employerId);
    try {
      await nonMiInteressa(employerId);
      rileggiProposte(queryClient);
      toast.success(`${attivita} non ti tiene più da parte`, { duration: 2000 });
    } catch (e) {
      console.error("[Politask] non mi interessa", e);
      toast.error("Qualcosa è andato storto, riprova", { duration: 2300 });
    } finally {
      setInCorso(null);
    }
  };
  return { inCorso, dillo };
}

/**
 * Dentro la lettera (24 dicembre): l'attività ti tiene da parte per un
 * prossimo lavoro. Si sa subito e si può dire di no: è la condizione con cui
 * «da parte» esiste. Dopo, la stessa cosa sta in Impostazioni.
 */
export function NotaDaParte({ applicationId, className }: { applicationId: string; className?: string }) {
  const { user } = useAuth();
  const { data = [] } = useChiMiTiene(user?.id);
  const { inCorso, dillo } = useNonMiInteressa();
  const nota = data.find((d) => d.applicationId === applicationId);
  if (!nota) return null;
  const Puntina = PUNTINE[0];
  return (
    <span className={cn("linea-divisoria-sottile block pt-4", className)}>
      <span className="flex items-start gap-2.5 text-[15px] leading-snug text-ink">
        <Puntina className="mt-0.5 h-6 w-4 shrink-0 text-employer-700" />
        <span>{nota.attivita} ti tiene da parte: per un prossimo lavoro potrebbe scriverti direttamente.</span>
      </span>
      <Button variant="outline" className="mt-3 w-full" disabled={inCorso !== null} onClick={() => dillo(nota.employerId, nota.attivita)}>
        {inCorso && <Ventose className="" />}
        Non mi interessa
      </Button>
    </span>
  );
}
