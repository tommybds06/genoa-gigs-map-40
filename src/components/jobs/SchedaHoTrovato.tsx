import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { SceltaTonda } from "@/components/ui/SceltaTonda";
import { Ventose } from "@/components/ui/Ventose";
import { useAppTheme } from "@/hooks/useAppTheme";
import { erroreBloccato } from "@/hooks/useBlocchi";
import { rileggiProposte } from "@/hooks/useProposte";
import { chiudiAnnuncio, hoTrovato } from "@/lib/bacheca";
import { timbra } from "@/lib/timbro";
import { cn } from "@/lib/utils";

export interface PersonaDaScegliere {
  applicationId: string;
  id: string;
  nome: string;
  foto: string | null;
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
 *
 * DUE PASSI (24 dicembre), una sola azione in fondo: prima chi hai scelto,
 * poi cosa dire agli altri — due righe uguali per tutti (se non scrivi
 * niente ringrazia l'app) e chi vuoi tenere da parte per la prossima volta.
 * Senza nessun altro il secondo passo non c'è.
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
  /** Chi non ha ancora avuto risposta. */
  inAttesa: PersonaDaScegliere[];
  onChiudi: () => void;
  onFatto: (assunte: number) => void;
}) {
  const { theme, isEmployer } = useAppTheme();
  const queryClient = useQueryClient();
  const [scelte, setScelte] = useState<string[]>([]);
  const [nessuno, setNessuno] = useState(false);
  const [invio, setInvio] = useState(false);
  const [passo, setPasso] = useState<"scelta" | "altri">("scelta");
  const [messaggio, setMessaggio] = useState("");
  const [daParte, setDaParte] = useState<string[]>([]);
  const refArea = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aperta) return;
    setScelte([]);
    // Senza nessuno di accettato non c'è niente da scegliere.
    setNessuno(accettate.length === 0);
    setPasso(accettate.length === 0 ? "altri" : "scelta");
    setMessaggio("");
    setDaParte([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aperta]);

  const altri = [...accettate.filter((p) => !scelte.includes(p.applicationId)), ...inAttesa];
  const pronta = scelte.length > 0 || nessuno;
  const primo = accettate.find((p) => p.applicationId === scelte[0]);

  const cambia = (id: string) => {
    setNessuno(false);
    setScelte((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };

  const conferma = async () => {
    setInvio(true);
    try {
      const risposta = { messaggio, daParte: daParte.filter((id) => altri.some((p) => p.applicationId === id)) };
      if (scelte.length > 0) await hoTrovato(annuncio.id, scelte, risposta);
      else await chiudiAnnuncio(annuncio.id, risposta);
      rileggiProposte(queryClient);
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

  const avanti = () => {
    setPasso("altri");
    refArea.current?.scrollTo({ top: 0 });
  };

  const riga = "flex min-h-[60px] w-full items-center gap-3 py-2 text-left active:opacity-60";
  const Volto = ({ p }: { p: PersonaDaScegliere }) => (
    <Avatar seme={p.id} className="h-11 w-11">
      <AvatarImage src={p.foto || undefined} alt="" />
      <AvatarFallback className={`${theme.accentBg} ${theme.primaryText} font-semibold`}>{p.nome[0].toUpperCase()}</AvatarFallback>
    </Avatar>
  );
  const bottone = cn("mt-5 h-auto min-h-14 w-full whitespace-normal py-2 leading-tight", theme.btnFilled, theme.btnFilledHover);
  const assumi = scelte.length === 1 ? `Assumi ${primo?.nome ?? ""}` : `Assumi ${scelte.length} persone`;
  const titoloAltri = scelte.length > 0 ? "E gli altri?" : annuncio.sullaMappa ? "Togli l'annuncio dalla mappa" : "Rispondi a tutti";
  const quanti = altri.length === 1 ? "A una persona arriva" : `A ${altri.length} persone arriva`;

  return (
    <Drawer open={aperta} onOpenChange={(o) => !o && !invio && onChiudi()}>
      <DrawerContent className="max-h-[92vh]">
        <div ref={refArea} className="min-h-0 overflow-y-auto px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <DrawerHeader className="p-0 pt-1 text-left">
            <DrawerTitle className="titolo-sezione text-2xl font-normal leading-[1.9375rem] tracking-[-0.05em]">
              {passo === "scelta" ? "Chi hai scelto?" : titoloAltri}
            </DrawerTitle>
            <DrawerDescription className="mt-1 text-[15px] leading-snug text-ink-soft">
              {passo === "scelta"
                ? annuncio.title
                : altri.length > 0
                  ? `${quanti} subito la risposta${annuncio.sullaMappa ? ", e l'annuncio esce dalla mappa" : ""}.`
                  : annuncio.sullaMappa
                    ? "Nessuno aspetta una risposta."
                    : annuncio.title}
            </DrawerDescription>
          </DrawerHeader>

          {passo === "scelta" ? (
            <>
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
                      <Volto p={p} />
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
              {inAttesa.length > 0 && (
                <p className="mt-2 text-[13px] leading-snug text-ink-soft">
                  Hai scelto qualcuno a cui non hai ancora risposto? Prima premi «Accetta» sulla sua candidatura.
                </p>
              )}
              {altri.length > 0 || !pronta ? (
                <Button size="lg" className={bottone} disabled={!pronta} onClick={avanti}>
                  Avanti
                </Button>
              ) : (
                <Button size="lg" className={bottone} disabled={invio} onClick={conferma}>
                  {invio && <Ventose className="" />}
                  {assumi}
                </Button>
              )}
            </>
          ) : (
            <>
              {altri.length > 0 && (
                <>
                  <div className="mt-4 space-y-1.5">
                    <Label htmlFor="messaggio-altri">Due righe per tutti</Label>
                    <Textarea
                      id="messaggio-altri"
                      className="resize-none"
                      rows={3}
                      maxLength={400}
                      placeholder="Facoltativo"
                      value={messaggio}
                      onChange={(e) => setMessaggio(e.target.value)}
                    />
                    <p className="text-[13px] leading-snug text-ink-soft">Se non scrivi niente, ringraziamo noi per la candidatura.</p>
                  </div>

                  <section className="linea-divisoria-sopra mt-4 pt-4">
                    <h3 className="titolo-mini">Vuoi tenere da parte qualcuno?</h3>
                    <p className="mt-0.5 text-[13px] leading-snug text-ink-soft">
                      La prossima volta la proposta gliela mandi tu, dalla bacheca. Glielo diciamo insieme alla risposta, e può dire di no.
                    </p>
                    <div className="mt-1">
                      {altri.map((p, i) => {
                        const tenuta = daParte.includes(p.applicationId);
                        return (
                          <button
                            key={p.applicationId}
                            type="button"
                            role="checkbox"
                            aria-checked={tenuta}
                            aria-label={`Tieni da parte ${p.nome}`}
                            onClick={() =>
                              setDaParte((d) => (d.includes(p.applicationId) ? d.filter((x) => x !== p.applicationId) : [...d, p.applicationId]))
                            }
                            className={cn(riga, i > 0 && "linea-divisoria-sottile")}
                          >
                            <Volto p={p} />
                            <span className="titolo-mini min-w-0 flex-1 truncate text-ink">{p.nome}</span>
                            <SceltaTonda scelta={tenuta} seme={`parte-${p.applicationId}`} employer={isEmployer} />
                          </button>
                        );
                      })}
                    </div>
                  </section>
                </>
              )}
              <Button size="lg" className={bottone} disabled={invio} onClick={conferma}>
                {invio && <Ventose className="" />}
                {scelte.length > 0
                  ? `${assumi} e rispondi agli altri`
                  : altri.length > 0
                    ? "Rispondi a tutti"
                    : "Togli dalla mappa"}
              </Button>
              {accettate.length > 0 && (
                <Button variant="ghost" className="mt-1 w-full" disabled={invio} onClick={() => setPasso("scelta")}>
                  Torna indietro
                </Button>
              )}
            </>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
