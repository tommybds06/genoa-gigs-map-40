import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CartaCard } from "@/components/ui/CartaCard";
import { TesseraIcona, TesseraIndietro } from "@/components/ui/Tessera";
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
import { FreccettaIcon, SegnalaIcon, StellaIcon, StellaVuotaIcon } from "@/components/icons/uiIcons";
import { useAppTheme } from "@/hooks/useAppTheme";
import {
  CHIAVE_MODERAZIONE,
  useSegnalazioniAperte,
  useSonoModeratore,
  type GruppoSegnalazioni,
} from "@/hooks/useModerazione";
import { decidiSegnalazione, testoMotivo, type EsitoSegnalazione, type TipoSegnalato } from "@/lib/segnalazioni";
import { formatTempoTrascorso } from "@/lib/dates";
import { MISURA_FOTO, urlFoto } from "@/lib/foto";
import { cn } from "@/lib/utils";

/**
 * LA MODERAZIONE (30 novembre) — `/moderazione`, solo per i moderatori.
 *
 * Le segnalazioni aperte, una card per ogni cosa segnalata (annuncio,
 * profilo, messaggio, recensione) con la COPIA fatta dal database, i motivi
 * e le note. Due decisioni: «Va bene così» (resta, o ricompare) e «Togli»
 * (per un profilo: «Avvisa»). Le fa `decidi_segnalazione`, che avvisa anche
 * chi ha segnalato e, se si toglie, chi è stato segnalato.
 */

const NOME_TIPO: Record<TipoSegnalato, string> = {
  annuncio: "Annuncio",
  profilo: "Profilo",
  messaggio: "Messaggio",
  recensione: "Recensione",
};

/** Il bottone che toglie, detto per tipo. Un profilo non si toglie: si avvisa. */
const TOGLI: Record<TipoSegnalato, { bottone: string; domanda: string; effetto: string }> = {
  annuncio: {
    bottone: "Togli l'annuncio",
    domanda: "Togliere l'annuncio?",
    effetto: "Si chiude e sparisce dalla mappa. Chi l'ha pubblicato riceve un avviso col motivo.",
  },
  recensione: {
    bottone: "Togli la recensione",
    domanda: "Togliere la recensione?",
    effetto: "Sparisce dal profilo dell'attività. Chi l'ha scritta riceve un avviso col motivo.",
  },
  messaggio: {
    bottone: "Togli il messaggio",
    domanda: "Togliere il messaggio?",
    effetto: "In chat al suo posto resta «Messaggio tolto dopo una segnalazione». Chi l'ha scritto riceve un avviso.",
  },
  profilo: {
    bottone: "Avvisa",
    domanda: "Avvisare la persona?",
    effetto: "Riceve una notifica col motivo e l'invito a sistemare il profilo. Non si cancella niente.",
  },
};

const testo = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);

function Contenuto({ g }: { g: GruppoSegnalazioni }) {
  const c = g.copia;
  if (g.tipo === "annuncio") {
    return (
      <>
        <p className="font-semibold text-foreground">{testo(c.titolo) ?? "Annuncio"}</p>
        <p className="text-[13px] text-ink-soft">{[testo(c.paga), testo(c.quartiere), testo(c.orario)].filter(Boolean).join(" · ")}</p>
        {testo(c.descrizione) && <p className="mt-1.5 whitespace-pre-line text-[14px]">{testo(c.descrizione)}</p>}
      </>
    );
  }
  if (g.tipo === "profilo") {
    const foto = Array.isArray(c.foto) ? (c.foto as string[]) : [];
    return (
      <>
        <p className="font-semibold text-foreground">{testo(c.nome) ?? "Profilo"}</p>
        {[testo(c.presentazione), testo(c.cerca), testo(c.esperienze)].filter(Boolean).map((t, i) => (
          <p key={i} className="mt-1.5 whitespace-pre-line text-[14px]">{t}</p>
        ))}
        {foto.length > 0 && (
          <div className="mt-2 flex gap-1.5 overflow-x-auto">
            {foto.slice(0, 6).map((f) => (
              <img key={f} src={urlFoto(f, MISURA_FOTO.avatar, true)} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" />
            ))}
          </div>
        )}
      </>
    );
  }
  if (g.tipo === "messaggio") {
    return (
      <>
        <p className="whitespace-pre-line text-[15px]">{testo(c.testo) ?? "(solo un allegato)"}</p>
        {testo(c.allegato) && <p className="mt-1 text-[13px] text-ink-soft">Con un allegato</p>}
        {testo(c.inviato_il) && <p className="mt-1 text-[12px] text-ink-soft">Scritto {formatTempoTrascorso(String(c.inviato_il))}</p>}
      </>
    );
  }
  const voto = Number(c.voto) || 0;
  return (
    <>
      <div className="flex items-center gap-1" aria-label={`${voto} su 5`}>
        {[1, 2, 3, 4, 5].map((s) => {
          const Stella = s <= voto ? StellaIcon : StellaVuotaIcon;
          return <Stella key={s} className="h-3.5 w-3.5 text-employer-800" />;
        })}
        <span className="ml-1 text-[13px] text-ink-soft">per {testo(c.attivita) ?? "un'attività"}</span>
      </div>
      {testo(c.testo) && <p className="mt-1.5 whitespace-pre-line text-[14px]">{testo(c.testo)}</p>}
    </>
  );
}

function CartaSegnalazione({
  g,
  inCorso,
  onDecidi,
}: {
  g: GruppoSegnalazioni;
  inCorso: boolean;
  onDecidi: (g: GruppoSegnalazioni, esito: EsitoSegnalazione) => void;
}) {
  const navigate = useNavigate();
  const { theme } = useAppTheme();
  const [conferma, setConferma] = useState(false);
  const nascosto = (g.tipo === "annuncio" || g.tipo === "recensione") && g.persone >= 3;
  const note = g.segnalazioni.filter((s) => s.nota);
  const togli = TOGLI[g.tipo];

  return (
    <CartaCard seme={g.chiave} className="p-4">
      <div className="flex items-center gap-2">
        <span className="rounded-full bg-paper-sunken px-2.5 py-0.5 text-[13px] font-semibold text-ink">{NOME_TIPO[g.tipo]}</span>
        <span className="text-[13px] text-ink-soft">
          {g.persone === 1 ? "1 segnalazione" : `${g.persone} segnalazioni`} · {formatTempoTrascorso(g.ultima)}
        </span>
      </div>
      {nascosto && (
        <p className="mt-2 rounded-lg bg-warning-soft px-2.5 py-1 text-[13px] font-medium text-warning-soft-foreground">
          Nascosto in attesa: l'hanno segnalato almeno tre persone
        </p>
      )}

      {g.segnalatoId && (
        <button
          type="button"
          onClick={() => navigate(`/profile/${g.segnalatoId}`)}
          className="mt-2 flex min-h-[36px] items-center gap-1 text-[14px] text-foreground active:opacity-60"
        >
          <span className="text-ink-soft">Di</span>
          <span className="font-semibold">{g.segnalato}</span>
          <FreccettaIcon className="h-4 w-4 text-ink-soft" />
        </button>
      )}

      <div className="mt-1.5 rounded-xl bg-paper-sunken px-3 py-2.5">
        <Contenuto g={g} />
      </div>

      <div className="mt-3 space-y-1">
        {g.motivi.map((m) => (
          <p key={m.motivo} className="text-[14px]">
            <span className="font-semibold">{testoMotivo(m.motivo, g.tipo)}</span>
            {m.quante > 1 && <span className="text-ink-soft"> · {m.quante} persone</span>}
          </p>
        ))}
      </div>
      {note.length > 0 && (
        <div className="mt-2 space-y-1.5">
          {note.map((s) => (
            <p key={s.id} className="text-[14px] text-foreground">
              «{s.nota}» <span className="text-[12px] text-ink-soft">— {s.autore?.full_name || "anonimo"}</span>
            </p>
          ))}
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="outline" disabled={inCorso} onClick={() => onDecidi(g, "va_bene")}>
          Va bene così
        </Button>
        <Button className={theme.btnFilled} disabled={inCorso} onClick={() => setConferma(true)}>
          {inCorso ? <Ventose className="h-4" etichetta="Decisione in corso" /> : togli.bottone}
        </Button>
      </div>

      <AlertDialog open={conferma} onOpenChange={setConferma}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{togli.domanda}</AlertDialogTitle>
            <AlertDialogDescription>{togli.effetto}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              className={theme.btnFilled}
              onClick={() => {
                setConferma(false);
                onDecidi(g, "tolta");
              }}
            >
              {togli.bottone}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </CartaCard>
  );
}

const Moderazione = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: moderatore, isLoading: controllo } = useSonoModeratore();
  const { data: gruppi = [], isLoading, error } = useSegnalazioniAperte(moderatore === true);
  const [inCorso, setInCorso] = useState<string | null>(null);

  const decidi = async (g: GruppoSegnalazioni, esito: EsitoSegnalazione) => {
    setInCorso(g.chiave);
    try {
      await decidiSegnalazione(g.tipo, g.oggettoId, esito);
      const fatto = esito === "va_bene" ? "Resta com'è" : g.tipo === "profilo" ? "Avvisato" : "Tolto";
      toast.success(`${fatto}: chi l'ha segnalato riceve l'esito`, { duration: 2300 });
      await queryClient.invalidateQueries({ queryKey: [CHIAVE_MODERAZIONE] });
      if (g.tipo === "annuncio") queryClient.invalidateQueries({ queryKey: ["jobs"] });
      if (g.tipo === "recensione") queryClient.invalidateQueries({ queryKey: ["recensioni"] });
    } catch (e) {
      console.error("[Politask] decisione non salvata", e);
      toast.error("Non sono riuscito a salvare la decisione, riprova", { duration: 2300 });
    } finally {
      setInCorso(null);
    }
  };

  return (
    <div className="flex h-full flex-col bg-background">
      <header className="linea-sotto-sottile sticky top-0 z-40 bg-background px-4 pb-3 pt-8">
        <div className="flex min-h-14 items-center gap-3">
          <TesseraIndietro onClick={() => navigate(-1)} />
          <h1 className="titolo-sezione text-[24px] leading-tight">Moderazione</h1>
        </div>
      </header>

      <main className="flex-1 space-y-4 overflow-y-auto px-4 py-4 pb-10">
        {controllo || (moderatore && isLoading) ? (
          <div className="flex justify-center py-16">
            <Ventose className="h-6 text-ink-soft" />
          </div>
        ) : !moderatore ? (
          <p className="py-16 text-center text-[15px] text-ink-soft">Questa pagina è per i moderatori.</p>
        ) : error ? (
          <p className="py-16 text-center text-[15px] text-ink-soft">Non riesco a leggere le segnalazioni. Riprova fra poco.</p>
        ) : gruppi.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-center">
            <TesseraIcona icona={SegnalaIcon} misura="lg" className="mb-4" />
            <h2 className="titolo-vuoto mb-1">Niente da guardare</h2>
            <p className="max-w-xs text-sm text-ink-soft">Quando qualcuno segnala un annuncio, un profilo, un messaggio o una recensione, lo trovi qui.</p>
          </div>
        ) : (
          <>
            <p className={cn("px-1 text-[14px] text-ink-soft")}>
              {gruppi.length === 1 ? "Una cosa da guardare" : `${gruppi.length} cose da guardare`}, le più segnalate in cima.
            </p>
            {gruppi.map((g) => (
              <CartaSegnalazione key={g.chiave} g={g} inCorso={inCorso === g.chiave} onDecidi={decidi} />
            ))}
          </>
        )}
      </main>
    </div>
  );
};

export default Moderazione;
