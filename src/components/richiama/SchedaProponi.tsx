import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CampoData } from "@/components/ui/CampoData";
import { Ventose } from "@/components/ui/Ventose";
import { useAppTheme } from "@/hooks/useAppTheme";
import { etaDaDichiarare } from "@/hooks/useDocumenti";
import { rileggiProposte } from "@/hooks/useProposte";
import { useUltimoAperto } from "@/hooks/useUltimoAperto";
import { oggiISO, UNITA, type UnitaPaga } from "@/lib/bacheca";
import { motivoProposta, proponiLavoro } from "@/lib/proposte";
import { prossimoGiornoUguale } from "@/lib/richiama";
import { cn } from "@/lib/utils";

/** A chi, e con cosa parte il modulo (l'ultimo lavoro fatto insieme). */
export interface DaProporre {
  workerId: string;
  nome: string;
  titolo: string;
  tags: string[];
  /** Il giorno dell'ultima volta: si propone lo stesso giorno della settimana. */
  ultimoGiorno: string | null;
  orari: string | null;
  pagaImporto: number | null;
  pagaUnita: UnitaPaga | null;
  /** Ha già lavorato qui: il modulo è «come l'ultima volta». */
  giaLavorato: boolean;
}

/**
 * PROPONI UN LAVORO (24 dicembre) — a una persona sola, che ha già lavorato
 * qui o è da parte. Precompilata: di solito cambia solo il giorno. Non va
 * sulla mappa: arriva in chat, e la persona risponde «Ci sono» o «Non posso».
 */
export function SchedaProponi({
  a,
  onChiudi,
  onMandata,
}: {
  a: DaProporre | null;
  onChiudi: () => void;
  onMandata: (chatId: string) => void;
}) {
  const { theme } = useAppTheme();
  const queryClient = useQueryClient();
  // Resta montata con l'ultima persona, così chiudendo scende (§16).
  const [chi, aperta] = useUltimoAperto(a);
  const [titolo, setTitolo] = useState("");
  const [piuGiorni, setPiuGiorni] = useState(false);
  const [dal, setDal] = useState("");
  const [al, setAl] = useState("");
  const [orari, setOrari] = useState("");
  const [importo, setImporto] = useState("");
  const [unita, setUnita] = useState<UnitaPaga | null>(null);
  const [nota, setNota] = useState("");
  const [invio, setInvio] = useState(false);

  useEffect(() => {
    if (!a) return;
    setTitolo(a.titolo);
    setPiuGiorni(false);
    setDal(a.ultimoGiorno ? prossimoGiornoUguale(a.ultimoGiorno, oggiISO()) : "");
    setAl("");
    setOrari(a.orari ?? "");
    setImporto(a.pagaImporto === null ? "" : String(a.pagaImporto).replace(".", ","));
    setUnita(a.pagaUnita ?? "ora");
    setNota("");
  }, [a]);

  if (!chi) return null;

  const oggi = oggiISO();
  const numero = importo.trim() === "" ? null : Number(importo.replace(",", "."));
  const importoValido = numero === null || (Number.isFinite(numero) && numero >= 0);
  const giornoValido = !!dal && dal >= oggi;
  const fineValida = !piuGiorni || !al || al >= dal;
  const pronta = titolo.trim().length >= 3 && giornoValido && fineValida && importoValido;

  const manda = async () => {
    setInvio(true);
    try {
      const chat = await proponiLavoro({
        workerId: chi.workerId,
        titolo: titolo.trim(),
        tags: chi.tags,
        dataInizio: dal,
        dataFine: piuGiorni ? al || null : dal,
        orari: orari.trim(),
        pagaImporto: numero,
        pagaUnita: numero === null ? null : unita,
        nota: nota.trim(),
      });
      rileggiProposte(queryClient);
      // Niente toast: si apre la chat e la proposta è lì.
      onMandata(chat);
    } catch (e) {
      console.error("[Politask] proposta non mandata", e);
      if (!etaDaDichiarare(e, queryClient)) toast.error(motivoProposta(e), { duration: 2300 });
    } finally {
      setInvio(false);
    }
  };

  const chip = (attiva: boolean) =>
    cn("sagoma-chip rounded-full px-3.5 py-2 text-sm font-medium transition active:scale-95", attiva ? theme.btnFilled : "bg-paper-sunken text-ink");

  return (
    <Drawer open={aperta} onOpenChange={(o) => !o && !invio && onChiudi()}>
      <DrawerContent className="max-h-[92vh]">
        <div className="min-h-0 overflow-y-auto px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <DrawerHeader className="p-0 pt-1 text-left">
            <DrawerTitle className="titolo-sezione text-2xl font-normal leading-[1.9375rem] tracking-[-0.05em]">
              Proponi un lavoro a {chi.nome}
            </DrawerTitle>
            <DrawerDescription className="mt-1 text-[15px] text-ink-soft">
              {chi.giaLavorato ? "Come l'ultima volta: cambia quello che serve." : "Quando, a che ora e quanto."}
            </DrawerDescription>
          </DrawerHeader>

          <div className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="proposta-titolo">Che lavoro è</Label>
              <Input id="proposta-titolo" value={titolo} maxLength={100} onChange={(e) => setTitolo(e.target.value)} />
            </div>

            <div>
              <Label>Quando</Label>
              <div className="mb-2.5 mt-1.5 flex gap-2">
                <button type="button" aria-pressed={!piuGiorni} className={chip(!piuGiorni)} onClick={() => setPiuGiorni(false)}>
                  Un giorno
                </button>
                <button type="button" aria-pressed={piuGiorni} className={chip(piuGiorni)} onClick={() => setPiuGiorni(true)}>
                  Più giorni
                </button>
              </div>
              {piuGiorni ? (
                <div className="grid grid-cols-2 gap-2">
                  <label className="block font-sans tracking-normal">
                    <span className="mb-1 block text-[13px] text-ink-soft">Dal</span>
                    <CampoData value={dal} min={oggi} onChange={setDal} />
                  </label>
                  <label className="block font-sans tracking-normal">
                    <span className="mb-1 block text-[13px] text-ink-soft">Al (se lo sai)</span>
                    <CampoData value={al} min={dal || oggi} onChange={setAl} aria-invalid={!fineValida} />
                  </label>
                </div>
              ) : (
                <CampoData value={dal} min={oggi} onChange={setDal} aria-label="Il giorno" />
              )}
              {dal && !giornoValido && <p className="mt-1.5 text-[13px] text-danger">Scegli un giorno da oggi in poi</p>}
              {!fineValida && <p className="mt-1.5 text-[13px] text-danger">La fine viene prima dell'inizio</p>}
              <Input className="mt-2" placeholder="Orario, es. 18–23" value={orari} maxLength={200} onChange={(e) => setOrari(e.target.value)} aria-label="Orario" />
            </div>

            <div>
              <Label htmlFor="proposta-paga">Paga</Label>
              <div className="mt-1.5 flex items-center gap-2">
                <div className="w-28 shrink-0">
                  <Input id="proposta-paga" inputMode="decimal" placeholder="0" value={importo} onChange={(e) => setImporto(e.target.value)} aria-invalid={!importoValido} />
                </div>
                <span className="text-[15px] text-ink-soft">€</span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {UNITA.map((u) => (
                  <button key={u.valore} type="button" aria-pressed={unita === u.valore} className={chip(unita === u.valore)} onClick={() => setUnita(u.valore)}>
                    {u.etichetta}
                  </button>
                ))}
              </div>
              {!importoValido && <p className="mt-1.5 text-[13px] text-danger">Scrivi un numero, tipo 9 o 9,50</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="proposta-nota">Vuoi aggiungere qualcosa?</Label>
              <Textarea id="proposta-nota" className="resize-none" rows={2} maxLength={300} placeholder="Facoltativo" value={nota} onChange={(e) => setNota(e.target.value)} />
            </div>
          </div>

          <p className="mb-4 mt-4 text-[13px] leading-snug text-ink-soft">
            Non va sulla mappa: arriva in chat solo a questa persona, che risponde sì o no.
          </p>
          <Button size="lg" className={cn("w-full", theme.btnFilled, theme.btnFilledHover)} disabled={!pronta || invio} onClick={manda}>
            {invio && <Ventose className="" />}
            Manda la proposta
          </Button>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
