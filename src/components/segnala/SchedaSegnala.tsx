import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Ventose } from "@/components/ui/Ventose";
import { SceltaTonda } from "@/components/ui/SceltaTonda";
import { useAuth } from "@/hooks/useAuth";
import { useAppTheme } from "@/hooks/useAppTheme";
import {
  MOTIVI,
  NOTA_MASSIMA,
  NOTA_MINIMA,
  inviaSegnalazione,
  notaValida,
  type Motivo,
  type TipoSegnalato,
} from "@/lib/segnalazioni";
import { cn } from "@/lib/utils";

/**
 * «COSA NON VA?» — la scheda della segnalazione (30 novembre).
 *
 * Sei motivi, una nota (obbligatoria per «Altro»), «Invia segnalazione». Alla
 * fine un toast, non un timbro: segnalare non è un momento da festeggiare.
 * `z-[80]`: si apre anche sopra la scheda dell'annuncio e sopra la chat.
 */
/** Il suggerimento nella nota, per ogni cosa che si segnala. */
const SUGGERIMENTO: Record<TipoSegnalato, string> = {
  annuncio: "Per esempio cosa ti hanno chiesto",
  profilo: "Per esempio cosa è successo",
  messaggio: "Per esempio cosa era successo prima",
  recensione: "Per esempio perché non è vera",
};

export function SchedaSegnala({
  aperta,
  onChiudi,
  tipo,
  oggettoId,
  descrizione,
}: {
  aperta: boolean;
  onChiudi: () => void;
  tipo: TipoSegnalato;
  oggettoId: string;
  /** Che cosa si sta segnalando, detto per esteso: «l'annuncio «Cameriere»». */
  descrizione: string;
}) {
  const { user } = useAuth();
  const { theme, isEmployer } = useAppTheme();
  const inchiostro = isEmployer ? "text-employer-800" : "text-primary-strong";
  const [motivo, setMotivo] = useState<Motivo | null>(null);
  const [nota, setNota] = useState("");
  const [invio, setInvio] = useState(false);

  // Ogni apertura riparte da capo.
  useEffect(() => {
    if (aperta) {
      setMotivo(null);
      setNota("");
      setInvio(false);
    }
  }, [aperta]);

  const altro = motivo === "altro";
  const pronta = notaValida(motivo, nota) && !invio;

  const invia = async () => {
    if (!user || !motivo || !pronta) return;
    setInvio(true);
    try {
      const esito = await inviaSegnalazione(user.id, tipo, oggettoId, motivo, nota);
      if (esito === "inviata") {
        toast.success("Segnalazione inviata: la guardiamo noi", { duration: 2300 });
        onChiudi();
      } else if (esito === "gia") {
        toast("L'avevi già segnalato: lo stiamo guardando", { duration: 2300 });
        onChiudi();
      } else {
        toast.error("Non sono riuscito a inviarla, riprova", { duration: 2300 });
      }
    } finally {
      setInvio(false);
    }
  };

  return (
    <Drawer open={aperta} onOpenChange={(o) => !o && onChiudi()} repositionInputs={false}>
      <DrawerContent className="z-[80]" overlayClassName="z-[80]">
        <div className="max-h-[82dvh] overflow-y-auto px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <DrawerHeader className="p-0 pb-1 text-left">
            <DrawerTitle className="titolo-sezione text-2xl font-normal leading-[1.9375rem] tracking-[-0.05em]">
              Cosa non va?
            </DrawerTitle>
            <DrawerDescription className="text-sm text-ink-soft">Stai segnalando {descrizione}.</DrawerDescription>
          </DrawerHeader>

          <div role="radiogroup" aria-label="Il motivo" className="mt-2">
            {MOTIVI[tipo].map((m, i) => {
              const scelto = motivo === m.chiave;
              return (
                <button
                  key={m.chiave}
                  type="button"
                  role="radio"
                  aria-checked={scelto}
                  onClick={() => setMotivo(m.chiave)}
                  className={cn(
                    // Niente `active:opacity-60`: Chrome tiene la riga premuta ~150 ms
                    // e abbassava anche il pallino appena scelto. La risposta
                    // al tocco è la scelta stessa, che compare subito.
                    "flex min-h-[56px] w-full items-center gap-3 py-2.5 text-left",
                    i > 0 && "linea-divisoria-sottile"
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-[15px] font-semibold", scelto ? inchiostro : "text-foreground")}>
                      {m.testo}
                    </span>
                    <span className="block text-[13px] leading-snug text-ink-soft">{m.riga}</span>
                  </span>
                  <SceltaTonda scelta={scelto} seme={`motivo-${m.chiave}`} employer={isEmployer} />
                </button>
              );
            })}
          </div>

          {motivo && (
            <div className="mt-3 space-y-1.5">
              <label htmlFor="nota-segnalazione" className="text-sm font-medium text-foreground">
                {altro ? "Raccontaci cosa è successo" : "Vuoi aggiungere qualcosa? (facoltativo)"}
              </label>
              <Textarea
                id="nota-segnalazione"
                value={nota}
                maxLength={NOTA_MASSIMA}
                onChange={(e) => setNota(e.target.value)}
                placeholder={altro ? "Almeno due parole" : SUGGERIMENTO[tipo]}
                className="min-h-[88px]"
              />
              {altro && nota.trim().length < NOTA_MINIMA && (
                <p className="text-[13px] text-ink-soft">Ancora qualche parola, così capiamo.</p>
              )}
            </div>
          )}

          <Button size="lg" className={cn("mt-5 w-full", theme.btnFilled)} disabled={!pronta} onClick={invia}>
            {invio ? <Ventose className="h-5" etichetta="Invio in corso" /> : "Invia segnalazione"}
          </Button>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
