import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Tessera, TesseraIcona } from "@/components/ui/Tessera";
import { Ventose } from "@/components/ui/Ventose";
import { FreccettaIcon, MessaggiIcon, ProfiloIcon } from "@/components/icons/uiIcons";
import { Iniziali } from "@/components/bacheca/CartellinoCard";
import { useAppTheme } from "@/hooks/useAppTheme";
import { rileggiProposte, type Proposta } from "@/hooks/useProposte";
import { useUltimoAperto } from "@/hooks/useUltimoAperto";
import { formatData, formatPaga, type Cartellino } from "@/lib/bacheca";
import { periodoLavoro } from "@/lib/fineLavoro";
import { getJobIconFromTags } from "@/lib/jobIcons";
import { togliDaParte } from "@/lib/proposte";
import { quandoProposta, type PersonaDaRichiamare } from "@/lib/richiama";
import { cn } from "@/lib/utils";

/**
 * UNA PERSONA DA RICHIAMARE (24 dicembre) — i lavori fatti insieme, il
 * profilo, la chat, e «Proponi un lavoro». Solo fatti: niente note private,
 * voti o etichette sulla persona (sarebbe un giudizio tenuto di nascosto, lo
 * stesso motivo per cui sono spariti i cuori, §16).
 */
export function SchedaPersona({
  persona,
  cartellini,
  inAttesa,
  puoRichiamare,
  onChiudi,
  onProponi,
  onApriChat,
  onApriCartellino,
}: {
  persona: PersonaDaRichiamare | null;
  cartellini: Cartellino[];
  /** Le proposte a questa persona che aspettano una risposta. */
  inAttesa: Proposta[];
  /** Falso se l'account è eliminato o bloccato: restano i lavori fatti. */
  puoRichiamare: boolean;
  onChiudi: () => void;
  onProponi: () => void;
  onApriChat: (chatId: string) => void;
  onApriCartellino: (id: string) => void;
}) {
  const { theme } = useAppTheme();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [p, aperta] = useUltimoAperto(persona);
  const [tolgo, setTolgo] = useState(false);
  if (!p) return null;
  const chatId = p.lavori.find((l) => l.chatId)?.chatId ?? inAttesa.find((x) => x.chatId)?.chatId ?? null;

  const togli = async () => {
    setTolgo(true);
    try {
      await togliDaParte(p.workerId);
      rileggiProposte(queryClient);
      toast.success("Non è più da parte", { duration: 1500 });
      if (p.lavori.length === 0) onChiudi();
    } catch (e) {
      console.error("[Politask] togli da parte", e);
      toast.error("Non sono riuscito a toglierla", { duration: 2300 });
    } finally {
      setTolgo(false);
    }
  };

  return (
    <Drawer open={aperta} onOpenChange={(o) => !o && onChiudi()}>
      <DrawerContent className="max-h-[88vh]">
        <div className="min-h-0 overflow-y-auto px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <DrawerHeader className="flex items-center gap-3 p-0 pt-1 text-left">
            <Avatar seme={p.workerId} className="h-14 w-14">
              <AvatarImage src={p.foto || undefined} alt="" />
              <AvatarFallback className="bg-transparent p-0">
                <Iniziali nome={p.nome} className="text-lg" />
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <DrawerTitle className="titolo-sezione truncate text-2xl font-normal leading-[1.9375rem] tracking-[-0.05em]">{p.nome}</DrawerTitle>
              <DrawerDescription className="text-[13px] leading-snug text-ink-soft">
                {p.lavori.length > 0
                  ? `Ha lavorato qui ${p.lavori.length === 1 ? "una volta" : `${p.lavori.length} volte`}`
                  : "Da parte per un prossimo lavoro"}
              </DrawerDescription>
            </div>
            <div className="flex shrink-0 gap-2">
              {chatId && <Tessera icona={MessaggiIcon} etichetta={`Scrivi a ${p.nome}`} onClick={() => onApriChat(chatId)} />}
              <Tessera icona={ProfiloIcon} etichetta={`Profilo di ${p.nome}`} onClick={() => navigate(`/profile/${p.workerId}`)} />
            </div>
          </DrawerHeader>

          {inAttesa.map((x) => (
            <p key={x.id} className="sagoma-quartiere mt-4 bg-warning-soft px-4 py-3 text-[14px] leading-snug text-warning-soft-foreground">
              Aspetti la risposta per «{x.titolo}», {quandoProposta(x.dataInizio, x.dataFine).toLowerCase()}
            </p>
          ))}

          {p.lavori.length > 0 && (
            <section className="mt-5">
              <h3 className="titolo-mini mb-1">Lavori insieme</h3>
              <ul>
                {p.lavori.map((l, i) => {
                  const c = cartellini.find((x) => x.id === l.cartellinoId);
                  const paga = c ? formatPaga(c.pagaImporto, c.pagaUnita) : null;
                  return (
                    <li key={l.cartellinoId} className={cn(i > 0 && "linea-divisoria-sottile")}>
                      <button
                        type="button"
                        onClick={() => onApriCartellino(l.cartellinoId)}
                        className="flex min-h-[60px] w-full items-center gap-3 py-2.5 text-left active:opacity-60"
                      >
                        <TesseraIcona icona={getJobIconFromTags(l.tags)} />
                        <span className="min-w-0 flex-1">
                          <span className="titolo-mini block text-[17px] leading-tight text-ink">{l.mestiere}</span>
                          <span className="block text-[13px] text-ink-soft">{[periodoLavoro(l.dal, l.al), paga].filter(Boolean).join(" · ") || "Senza date"}</span>
                        </span>
                        <FreccettaIcon className="h-5 w-5 shrink-0 text-ink-soft" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {p.daParte && (
            <p className="linea-divisoria-sopra mt-4 pt-4 text-[15px] leading-snug text-ink">
              Da parte dal {formatData(p.daParte.il.slice(0, 10))}, per la candidatura a «{p.daParte.titolo}».
            </p>
          )}

          {puoRichiamare && (
            <Button size="lg" className={cn("mt-5 w-full", theme.btnFilled, theme.btnFilledHover)} onClick={onProponi}>
              Proponi un lavoro
            </Button>
          )}
          {p.daParte && (
            <Button variant="ghost" className="mt-2 w-full text-danger" disabled={tolgo} onClick={togli}>
              {tolgo && <Ventose className="" />}
              Non tenere più da parte
            </Button>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
