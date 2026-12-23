import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { SceltaTonda } from "@/components/ui/SceltaTonda";
import { Ventose } from "@/components/ui/Ventose";
import { useAppTheme } from "@/hooks/useAppTheme";
import { erroreBloccato } from "@/hooks/useBlocchi";
import { rileggiLavori } from "@/hooks/useFineLavori";
import { chiudiAnnuncio, hoTrovato } from "@/lib/bacheca";
import { timbra } from "@/lib/timbro";
import { cn } from "@/lib/utils";

export interface PersonaDaScegliere {
  applicationId: string;
  id: string;
  nome: string;
  foto: string | null;
}

/** Cosa arriva a chi non è stato scelto, detto prima di premere. */
function rispostaAgliAltri(altri: number, conScelte: boolean): string {
  if (altri === 0) return "";
  if (altri === 1) return `${conScelte ? "All'altra persona" : "A chi si è candidato"} arriva subito la risposta: hai scelto qualcun altro.`;
  return `${conScelte ? `Alle altre ${altri}` : `Alle ${altri}`} persone arriva subito la risposta: non sono state scelte.`;
}

/**
 * «HO TROVATO» (23 dicembre) — chi offre dice chi ha scelto, e l'app fa il
 * resto: assume, toglie l'annuncio dalla mappa, risponde a tutti gli altri.
 *
 * Nasce dal primo annuncio vero: la persona era stata trovata, ma «Assumi»
 * (in chat) e «togli l'annuncio» (qui, sotto «Elimina») non sembravano la
 * stessa cosa, e chi non era stato scelto è rimasto in attesa. «Assumi» in
 * chat resta: questa è la stessa azione vista dall'annuncio.
 *
 * Si sceglie solo fra chi è già stato accettato (la regola è del database):
 * con gli altri nessuno ha ancora parlato.
 */
export function SchedaHoTrovato({
  annuncio,
  aperta,
  accettate,
  inAttesa,
  onChiudi,
  onFatto,
}: {
  annuncio: { id: string; title: string; sullaMappa: boolean };
  aperta: boolean;
  accettate: PersonaDaScegliere[];
  /** Quante candidature non hanno ancora avuto risposta. */
  inAttesa: number;
  onChiudi: () => void;
  onFatto: (assunte: number) => void;
}) {
  const { theme, isEmployer } = useAppTheme();
  const queryClient = useQueryClient();
  const [scelte, setScelte] = useState<string[]>([]);
  const [nessuno, setNessuno] = useState(false);
  const [invio, setInvio] = useState(false);

  useEffect(() => {
    if (!aperta) return;
    setScelte([]);
    // Senza nessuno di accettato non c'è niente da scegliere.
    setNessuno(accettate.length === 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aperta]);

  const altri = accettate.length - scelte.length + inAttesa;
  const pronta = scelte.length > 0 || nessuno;
  const primo = accettate.find((p) => p.applicationId === scelte[0]);

  const cambia = (id: string) => {
    setNessuno(false);
    setScelte((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };

  const conferma = async () => {
    setInvio(true);
    try {
      if (scelte.length > 0) await hoTrovato(annuncio.id, scelte);
      else await chiudiAnnuncio(annuncio.id);
      rileggiLavori(queryClient);
      if (scelte.length > 0) timbra("assunzione", scelte.length === 1 ? "Assunzione fatta" : "Assunzioni fatte");
      else toast.success(annuncio.sullaMappa ? "Annuncio tolto dalla mappa" : "Risposta mandata", { duration: 1900 });
      onFatto(scelte.length);
    } catch (e) {
      console.error("[Politask] «ho trovato» non riuscito", e);
      toast.error(erroreBloccato(e) ? "Non puoi più assumere una di queste persone" : "Qualcosa è andato storto, riprova");
    } finally {
      setInvio(false);
    }
  };

  const riga = "flex min-h-[60px] w-full items-center gap-3 py-2 text-left active:opacity-60";

  return (
    <Drawer open={aperta} onOpenChange={(o) => !o && !invio && onChiudi()}>
      <DrawerContent className="max-h-[88vh]">
        <div className="min-h-0 overflow-y-auto px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <DrawerHeader className="p-0 pt-1 text-left">
            <DrawerTitle className="titolo-sezione text-2xl font-normal leading-[1.9375rem] tracking-[-0.05em]">
              {accettate.length > 0 ? "Chi hai scelto?" : annuncio.sullaMappa ? "Togli l'annuncio dalla mappa" : "Rispondi a tutti"}
            </DrawerTitle>
            <DrawerDescription className="mt-1 text-[15px] text-ink-soft">{annuncio.title}</DrawerDescription>
          </DrawerHeader>

          {accettate.length > 0 && (
            <div className="mt-3">
              {accettate.map((p, i) => {
                const scelta = scelte.includes(p.applicationId);
                return (
                  <button
                    key={p.applicationId}
                    type="button"
                    role="checkbox"
                    aria-checked={scelta}
                    onClick={() => cambia(p.applicationId)}
                    className={cn(riga, i > 0 && "linea-divisoria-sottile")}
                  >
                    <Avatar seme={p.id} className="h-11 w-11">
                      <AvatarImage src={p.foto || undefined} alt="" />
                      <AvatarFallback className={`${theme.accentBg} ${theme.primaryText} font-semibold`}>
                        {p.nome[0].toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <span className="titolo-mini min-w-0 flex-1 truncate text-ink">{p.nome}</span>
                    <SceltaTonda scelta={scelta} seme={p.applicationId} employer={isEmployer} />
                  </button>
                );
              })}
              <button
                type="button"
                role="checkbox"
                aria-checked={nessuno}
                onClick={() => {
                  setScelte([]);
                  setNessuno((n) => !n);
                }}
                className={cn(riga, "linea-divisoria-sottile")}
              >
                <span className="min-w-0 flex-1 text-[15px] text-ink">
                  {accettate.length === 1 ? "Un'altra persona, o nessuno" : "Nessuna di queste persone"}
                </span>
                <SceltaTonda scelta={nessuno} seme="nessuno" employer={isEmployer} />
              </button>
            </div>
          )}

          <p className="mt-3 text-[15px] leading-snug text-ink">
            {!pronta
              ? "Agli altri arriva subito la risposta" + (annuncio.sullaMappa ? ", e l'annuncio esce dalla mappa." : ".")
              : (annuncio.sullaMappa ? "L'annuncio esce dalla mappa. " : "") + rispostaAgliAltri(altri, scelte.length > 0)}
          </p>
          {inAttesa > 0 && (
            <p className="mt-1.5 text-[13px] text-ink-soft">
              Hai scelto qualcuno a cui non hai ancora risposto? Prima premi «Accetta» sulla sua candidatura.
            </p>
          )}

          <Button
            size="lg"
            className={cn("mt-4 h-auto min-h-14 w-full whitespace-normal py-2 leading-tight", theme.btnFilled, theme.btnFilledHover)}
            disabled={!pronta || invio}
            onClick={conferma}
          >
            {invio && <Ventose className="" />}
            {!pronta
              ? "Conferma"
              : scelte.length === 1
              ? `Assumi ${primo?.nome ?? ""}`
              : scelte.length > 1
                ? `Assumi ${scelte.length} persone`
                : annuncio.sullaMappa
                  ? "Togli dalla mappa"
                  : "Manda la risposta"}
          </Button>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
