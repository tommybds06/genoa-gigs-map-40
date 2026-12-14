import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cancellaDiagnosi, leggiDiagnosi, type VoceDiagnosi } from "@/lib/diagnosiAvvio";

/**
 * IL REGISTRO DEGLI AVVII, LEGGIBILE (14 dicembre): in Impostazioni, 5
 * tocchi sul logo. Per Tommaso, per capire dal telefono cosa succede quando
 * l'app torna in primo piano (`lib/diagnosiAvvio.ts`). «Copia» mette il
 * testo negli appunti, da incollare nella chat con Claude.
 */
const NOMI: Record<string, string> = {
  tipo: "tipo",
  scartata: "scartata da Chrome",
  sw: "service worker",
  copiaSalvata: "dalla copia",
  attesaPagina: "attesa pagina",
  paginaArrivata: "pagina arrivata",
  codiceAvviato: "codice avviato",
  primoDisegno: "primo disegno",
  inVista: "in vista",
  viaSecondi: "via (s)",
  primoFotogramma: "primo fotogramma",
  fotogrammaPiuLungo: "fotogramma più lungo",
  ms: "dopo",
  online: "in linea",
  dopo: "dopo",
  statoPagina: "stato pagina",
  filePrincipale: "codice arrivato",
  file: "file",
  messaggio: "messaggio",
  dove: "dove",
  conUtente: "con utente",
  pagina: "pagina",
  centro: "al centro",
  alto: "in alto",
  radice: "radice",
  mappa: "mappa",
};

const ora = (t: number) =>
  new Date(t).toLocaleString("it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });

function riga(v: VoceDiagnosi) {
  const dati = Object.entries(v.dati)
    .map(([k, x]) => `${NOMI[k] ?? k}: ${x === true ? "sì" : x === false ? "no" : x ?? "—"}${typeof x === "number" && !["viaSecondi", "radice"].includes(k) ? " ms" : ""}`)
    .join(" · ");
  return `${ora(v.il)} — ${v.evento}${dati ? ` · ${dati}` : ""}`;
}

export function FinestraDiagnosi({ aperta, onChiudi }: { aperta: boolean; onChiudi: () => void }) {
  const [voci, setVoci] = useState<VoceDiagnosi[]>([]);
  useEffect(() => {
    if (aperta) setVoci(leggiDiagnosi().slice().reverse());
  }, [aperta]);
  const testo = voci.map(riga).join("\n");

  return (
    <Dialog open={aperta} onOpenChange={(o) => !o && onChiudi()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="titolo-sezione font-normal">Avvii e ritorni</DialogTitle>
          <DialogDescription>Restano solo su questo telefono. Dal più recente.</DialogDescription>
        </DialogHeader>
        <div className="max-h-[50dvh] overflow-y-auto">
          {voci.length === 0 ? (
            <p className="text-sm text-muted-foreground">Ancora niente.</p>
          ) : (
            <ul className="space-y-2">
              {voci.map((v) => (
                <li key={`${v.il}-${v.evento}`} className="break-words font-mono text-[12px] leading-snug text-ink">
                  {riga(v)}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            onClick={() => {
              cancellaDiagnosi();
              setVoci([]);
            }}
          >
            Svuota
          </Button>
          <Button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(testo);
                toast.success("Copiato", { duration: 1500 });
              } catch (e) {
                console.error("[Politask] copia del registro", e);
                toast.error("Non sono riuscito a copiarlo", { duration: 1900 });
              }
            }}
            disabled={voci.length === 0}
          >
            Copia
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
