import { useState, type ComponentType, type ReactNode, type SVGProps } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CartaCard } from "@/components/ui/CartaCard";
import { TesseraIcona } from "@/components/ui/Tessera";
import { Button } from "@/components/ui/button";
import { Ventose } from "@/components/ui/Ventose";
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
import { CalendarioIcon, EuroIcon, OrologioIcon, SpuntaIcon } from "@/components/icons/uiIcons";
import { useAppTheme } from "@/hooks/useAppTheme";
import { etaDaDichiarare } from "@/hooks/useDocumenti";
import { rileggiProposte, type Proposta } from "@/hooks/useProposte";
import { formatPaga, oggiISO } from "@/lib/bacheca";
import { getJobIconFromTags } from "@/lib/jobIcons";
import { motivoProposta, rispondiProposta, ritiraProposta } from "@/lib/proposte";
import { quandoProposta } from "@/lib/richiama";
import { timbra } from "@/lib/timbro";
import { cn } from "@/lib/utils";

function Riga({ icona: Icona, children }: { icona: ComponentType<SVGProps<SVGSVGElement>>; children: ReactNode }) {
  return (
    <p className="flex items-start gap-2.5 text-[15px] leading-snug text-ink">
      <Icona className="mt-px h-[18px] w-[18px] shrink-0 text-ink-soft" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

/**
 * LA PROPOSTA DI LAVORO (24 dicembre) — una card, non una bolla: è una cosa a
 * cui si risponde, e deve restare riconoscibile scorrendo. Le righe sono
 * quelle del cartellino, perché con «Ci sono» diventa quello.
 *
 * La stessa in chat e nella bacheca di chi lavora («Ti propongono»).
 * «Ci sono» chiede conferma (è un impegno); «Non posso» no: chi offre può
 * sempre farne un'altra.
 */
export function CartaProposta({
  proposta: p,
  mia,
  dove,
  onApriChat,
}: {
  proposta: Proposta;
  /** L'ha mandata chi guarda (l'attività). */
  mia: boolean;
  dove: "chat" | "bacheca";
  onApriChat?: () => void;
}) {
  const { theme } = useAppTheme();
  const queryClient = useQueryClient();
  const [conferma, setConferma] = useState(false);
  const [invio, setInvio] = useState<"si" | "no" | "ritira" | null>(null);
  const passata = p.stato === "attesa" && p.dataInizio < oggiISO();
  const paga = formatPaga(p.pagaImporto, p.pagaUnita);
  const quando = quandoProposta(p.dataInizio, p.dataFine);

  const esegui = async (cosa: "si" | "no" | "ritira") => {
    setInvio(cosa);
    try {
      if (cosa === "ritira") await ritiraProposta(p.id);
      else await rispondiProposta(p.id, cosa === "si");
      rileggiProposte(queryClient);
      setConferma(false);
      if (cosa === "si") timbra("proposta", "Lavoro accettato");
      if (cosa === "no" && dove === "bacheca") toast.success("Risposta mandata", { duration: 1500 });
    } catch (e) {
      console.error("[Politask] proposta", e);
      setConferma(false);
      // Chi non ha mai dichiarato i 18 anni: compare la schermata che li chiede.
      if (etaDaDichiarare(e, queryClient)) return;
      rileggiProposte(queryClient);
      toast.error(motivoProposta(e), { duration: 2300 });
    } finally {
      setInvio(null);
    }
  };

  const stato = (testo: string, colore = "text-ink-soft", spunta = false) => (
    <p className={cn("linea-divisoria-sottile flex items-center gap-1.5 pt-3 text-[14px]", colore)}>
      {spunta && <SpuntaIcon className="h-4 w-4 shrink-0" />}
      {testo}
    </p>
  );

  let piede: ReactNode;
  if (p.stato === "accettata") {
    piede = stato(mia ? `${p.nomePersona} ci sarà` : "Hai detto di sì: è nella tua bacheca", "font-medium text-success", true);
  } else if (p.stato === "rifiutata") {
    piede = stato(mia ? `${p.nomePersona} non può` : "Hai detto che non puoi");
  } else if (p.stato === "ritirata") {
    piede = stato("Proposta ritirata");
  } else if (passata) {
    piede = stato("Il giorno è passato senza una risposta");
  } else if (mia) {
    piede = (
      <div className="linea-divisoria-sottile flex min-h-[44px] items-center justify-between gap-2 pt-1.5">
        <p className="text-[14px] text-ink-soft">Aspetta la risposta</p>
        <button
          type="button"
          disabled={invio !== null}
          onClick={() => esegui("ritira")}
          className="-mr-2 flex min-h-[44px] items-center px-2 text-[14px] font-medium text-danger active:opacity-60 disabled:opacity-60"
        >
          {invio === "ritira" ? <Ventose className="h-4" etichetta="Ritiro in corso" /> : "Ritira"}
        </button>
      </div>
    );
  } else {
    piede = (
      <div className="grid grid-cols-2 gap-2 pt-1">
        <Button variant="outline" className="px-2" disabled={invio !== null} onClick={() => esegui("no")}>
          {invio === "no" ? <Ventose className="" /> : "Non posso"}
        </Button>
        <Button className={cn("px-2", theme.btnFilled, theme.btnFilledHover)} disabled={invio !== null} onClick={() => setConferma(true)}>
          <SpuntaIcon className="h-4 w-4" />
          Ci sono
        </Button>
      </div>
    );
  }

  const Testata = (
    <>
      <TesseraIcona icona={getJobIconFromTags(p.tags)} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] text-ink-soft">{mia ? "Hai proposto" : `${p.nomeAttivita} ti propone`}</span>
        <span className="titolo-mini block text-[18px] leading-tight text-ink">{p.titolo}</span>
      </span>
    </>
  );

  return (
    <>
      <CartaCard seme={p.id} className={cn("p-4", (p.stato === "ritirata" || p.stato === "rifiutata" || passata) && "opacity-75")}>
        {onApriChat ? (
          <button type="button" onClick={onApriChat} aria-label={`Apri la chat con ${p.nomeAttivita}`} className="flex w-full items-center gap-3 text-left active:opacity-60">
            {Testata}
          </button>
        ) : (
          <div className="flex items-center gap-3">{Testata}</div>
        )}
        <div className="mb-3 mt-3 space-y-1.5">
          <Riga icona={CalendarioIcon}>{quando}</Riga>
          {p.orari && <Riga icona={OrologioIcon}>{p.orari}</Riga>}
          {paga && <Riga icona={EuroIcon}>{paga}</Riga>}
          {p.nota && <p className="pt-1 text-[15px] leading-snug text-ink">«{p.nota}»</p>}
        </div>
        {piede}
      </CartaCard>

      <AlertDialog open={conferma} onOpenChange={(o) => !o && invio === null && setConferma(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Dici di sì a {p.nomeAttivita}?</AlertDialogTitle>
            <AlertDialogDescription>
              {quando}
              {p.orari ? `, ${p.orari}` : ""}. Il lavoro va nella tua bacheca, e {p.nomeAttivita} lo sa subito.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={invio !== null}>Annulla</AlertDialogCancel>
            <AlertDialogAction
              disabled={invio !== null}
              className={cn(theme.btnFilled, theme.btnFilledHover)}
              onClick={(e) => {
                e.preventDefault();
                esegui("si");
              }}
            >
              {invio === "si" && <Ventose className="" />}
              Sì, ci sono
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
