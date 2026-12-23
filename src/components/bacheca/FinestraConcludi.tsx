import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CampoData } from "@/components/ui/CampoData";
import { Ventose } from "@/components/ui/Ventose";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useUltimoAperto } from "@/hooks/useUltimoAperto";
import { rileggiLavori } from "@/hooks/useFineLavori";
import { concludiLavoro, oggiISO, rimandaFine } from "@/lib/bacheca";
import { giornoBreve, quandoSiChiude } from "@/lib/fineLavoro";
import { cn } from "@/lib/utils";

/** Il lavoro da concludere, come lo vede chi l'ha offerto. */
export interface LavoroDaConcludere {
  applicationId: string;
  nome: string;
  mestiere: string;
  status: "accepted" | "hired";
  dataInizio: string | null;
  dataFine: string | null;
  /** Se c'è, è stato chi ha lavorato a dire «ho finito»: si risponde. */
  fineSegnalataIl: string | null;
}

/**
 * CONCLUDERE UN LAVORO, lato attività (23 dicembre) — una finestra sola per la
 * chat, la bacheca e la domanda all'avvio.
 *
 * Due casi: chi offre conclude da sé, oppure risponde a chi ha lavorato e ha
 * detto «ho finito». In tutti e due dice che arriverà una recensione: prima
 * parlava solo dello «storico del lavoratore», e a chi offre concludere non
 * sembrava servire a niente.
 *
 * Le date sono facoltative e già scritte se il cartellino le ha: finiscono
 * nello storico di chi ha lavorato («19–20 dic»).
 */
export function FinestraConcludi({
  lavoro,
  onChiudi,
  onFatto,
}: {
  lavoro: LavoroDaConcludere | null;
  /** Chiusa senza rispondere («Più tardi», tocco fuori). */
  onChiudi: () => void;
  onFatto?: (esito: "concluso" | "continua") => void;
}) {
  const { theme } = useAppTheme();
  const queryClient = useQueryClient();
  const [l, aperta] = useUltimoAperto(lavoro);
  const [dal, setDal] = useState("");
  const [al, setAl] = useState("");
  const [inCorso, setInCorso] = useState<"concludi" | "continua" | null>(null);

  useEffect(() => {
    if (!aperta || !l) return;
    const oggi = oggiISO();
    const inizio = l.dataInizio && l.dataInizio <= oggi ? l.dataInizio : "";
    setDal(inizio);
    setAl(l.dataFine ? (l.dataFine <= oggi ? l.dataFine : inizio ? oggi : "") : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aperta, l?.applicationId]);

  if (!l) return null;
  const oggi = oggiISO();
  const dateValide = (!dal || dal <= oggi) && (!al || al <= oggi) && (!dal || !al || dal <= al);
  const risposta = !!l.fineSegnalataIl;

  const fai = async (cosa: "concludi" | "continua") => {
    setInCorso(cosa);
    try {
      if (cosa === "concludi") await concludiLavoro(l.applicationId, dal || null, al || null);
      else await rimandaFine(l.applicationId);
    } catch (e) {
      console.error("[Politask] fine del lavoro non salvata", e);
      toast.error("Qualcosa è andato storto, riprova");
      return;
    } finally {
      setInCorso(null);
    }
    rileggiLavori(queryClient);
    toast.success(cosa === "concludi" ? "Lavoro concluso" : `Lo diciamo a ${l.nome}`, { duration: 1500 });
    onFatto?.(cosa === "concludi" ? "concluso" : "continua");
    onChiudi();
  };

  return (
    <Dialog open={aperta} onOpenChange={(o) => !o && !inCorso && onChiudi()}>
      {/* Il fuoco non va da solo sulla prima data: sul telefono sembrerebbe già da compilare. */}
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="titolo-sezione px-6 font-normal leading-[1.2]">
            {!risposta
              ? "Il lavoro è finito?"
              : l.status === "hired"
                ? `${l.nome} dice che il lavoro è finito`
                : `${l.nome} dice di aver lavorato con te`}
          </DialogTitle>
          <DialogDescription>
            Se confermi, «{l.mestiere}» entra nello storico di {l.nome}, che potrà lasciarti una recensione.
          </DialogDescription>
        </DialogHeader>

        {/* Il conto alla rovescia solo per chi è stato assunto: gli altri non si chiudono da soli. */}
        {l.fineSegnalataIl && l.status === "hired" && (
          <p className="rounded-xl bg-warning-soft px-3 py-2 text-[13px] font-medium text-warning-soft-foreground">
            Se non rispondi, si chiude da solo il {giornoBreve(quandoSiChiude(l.fineSegnalataIl))}.
          </p>
        )}

        <fieldset className="min-w-0">
          <legend className="mb-1.5 text-[13px] text-muted-foreground">Quando ha lavorato (facoltativo)</legend>
          <div className="grid grid-cols-2 gap-2">
            <CampoData aria-label="Dal giorno" value={dal} max={oggi} onChange={setDal} className="pl-2.5 pr-10 tracking-tight" />
            <CampoData aria-label="Al giorno" value={al} min={dal || undefined} max={oggi} onChange={setAl} className="pl-2.5 pr-10 tracking-tight" />
          </div>
          {!dateValide && <p className="mt-1.5 text-[13px] text-danger">Controlla le date: devono essere già passate e in ordine.</p>}
        </fieldset>

        <div className="mt-1 space-y-2">
          <Button
            size="lg"
            className={cn("w-full", theme.btnFilled, theme.btnFilledHover)}
            disabled={!!inCorso || !dateValide}
            onClick={() => fai("concludi")}
          >
            {inCorso === "concludi" && <Ventose className="" />}
            {risposta ? "Sì, confermo" : "Concludi il lavoro"}
          </Button>
          {risposta && (
            <Button variant="outline" className="w-full" disabled={!!inCorso} onClick={() => fai("continua")}>
              {inCorso === "continua" && <Ventose className="" />}
              {l.status === "hired" ? "No, continua" : "No, non ha lavorato qui"}
            </Button>
          )}
          <Button variant="ghost" className="w-full" disabled={!!inCorso} onClick={onChiudi}>
            {risposta ? "Più tardi" : "Annulla"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
