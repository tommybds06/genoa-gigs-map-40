import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CartaCard } from "@/components/ui/CartaCard";
import { Ventose } from "@/components/ui/Ventose";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CaselleDocumenti } from "@/components/legale/CaselleDocumenti";
import { SchedaDocumento, type DaLeggere } from "@/components/legale/SchedaDocumento";
import { chiudiAvviso, registraDocumenti, useStatoDocumenti } from "@/hooks/useDocumenti";
import { useAuth } from "@/hooks/useAuth";
import { useAppTheme } from "@/hooks/useAppTheme";
import { eliminaAccount } from "@/lib/eliminaAccount";
import { srcLogo } from "@/lib/gerarchia";
import type { Avviso, Blocco, VoceRegistro } from "@/lib/documenti";
import { dallaData, versioneLegale } from "@/legale/versioni";
import { cn } from "@/lib/utils";

/**
 * TERMINI E INFORMATIVA, DOPO LA REGISTRAZIONE (3 dicembre 2026).
 * Montato una volta in App, dentro il router. Due casi (lib/documenti.ts):
 *
 * - IL BLOCCO: chi è iscritto e non ha accettato i Termini in vigore (chi
 *   c'era prima dei Termini, o una versione nuova appena entrata in vigore,
 *   o un'Attività senza le clausole) vede una schermata intera finché non
 *   accetta. Si può uscire, o eliminare l'account: l'art. 14 promette a chi
 *   non accetta di poter chiudere l'account, e qui Impostazioni non si
 *   raggiunge. `z-[85]`: sopra la chat (z-50/60), le schede aperte dalla
 *   chat (z-[70]) e Segnala (z-[80]); la scheda col testo è a z-[90].
 * - GLI AVVISI: i Termini che cambieranno (con la data) e l'informativa
 *   aggiornata. Una finestra con «Leggi» e «Ho capito»; chiusa toccando
 *   fuori torna al prossimo avvio. «Ho capito» lo registra.
 *
 * Intanto recensioni e scadenze aspettano (`useDocumentiInPrimoPiano`).
 */
export function CancelloDocumenti() {
  const { blocco, avviso, attivita } = useStatoDocumenti();
  if (blocco) return <SchermataTermini blocco={blocco} attivita={attivita} />;
  if (avviso) return <FinestraAvviso key={`${avviso.tipo}:${avviso.versione}`} avviso={avviso} />;
  return null;
}

function SchermataTermini({ blocco, attivita }: { blocco: Blocco; attivita: boolean }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { signOut } = useAuth();
  const { theme, isEmployer } = useAppTheme();
  const [termini, setTermini] = useState(false);
  const [clausole, setClausole] = useState(false);
  const [errori, setErrori] = useState<{ termini?: string; clausole?: string }>({});
  const [salvando, setSalvando] = useState(false);
  const [elimina, setElimina] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [uscendo, setUscendo] = useState(false);
  const novita = versioneLegale("termini", blocco.versione)?.novita;
  const dal = versioneLegale("termini", blocco.versione)?.inVigoreDal;

  const testi = blocco.prima
    ? {
        titolo: "I Termini d'uso di Politask",
        testo: "Le regole per usare Politask, per chi cerca lavoro e per chi lo offre. Prima di continuare, leggili e accettali.",
      }
    : blocco.termini
      ? {
          titolo: "Sono cambiati i Termini d'uso",
          testo: `${dal ? `${dallaData(dal, "Dal")} è in vigore` : "È in vigore"} una nuova versione dei Termini. Per continuare a usare Politask, leggila e accettala.`,
        }
      : {
          titolo: "Manca un'approvazione",
          testo: "Per le attività alcune clausole dei Termini d'uso vanno approvate a parte, come chiede il Codice civile.",
        };

  const continua = async () => {
    const e: typeof errori = {};
    if (blocco.termini && !termini) e.termini = "Per continuare accetta i Termini d'uso";
    if (blocco.clausole && !clausole) e.clausole = "Per le attività serve anche questa approvazione";
    setErrori(e);
    if (Object.keys(e).length) return;

    const voci: Omit<VoceRegistro, "il">[] = [];
    if (blocco.termini) voci.push({ documento: "termini", versione: blocco.versione, azione: "accettato" });
    if (blocco.clausole) voci.push({ documento: "clausole", versione: blocco.versione, azione: "accettato" });
    if (blocco.privacy) voci.push({ documento: "privacy", versione: blocco.privacy, azione: "visto" });
    setSalvando(true);
    try {
      // Registrato il nuovo stato, la schermata se ne va da sola.
      await registraDocumenti(voci, queryClient);
    } catch (err) {
      console.error("[Politask] accettazione dei Termini non salvata", err);
      toast.error("Non sono riuscito a salvare", { description: "Controlla la connessione e riprova." });
      setSalvando(false);
    }
  };

  const esci = async () => {
    setUscendo(true);
    await signOut();
    navigate("/auth");
  };

  const eliminaDavvero = async () => {
    setEliminando(true);
    try {
      await eliminaAccount();
      await signOut();
      navigate("/auth");
      toast.success("Account eliminato");
    } catch (err) {
      console.error("[Politask] eliminazione dell'account non riuscita", err);
      toast.error("Non sono riuscito a eliminare l'account", { description: "Riprova tra poco." });
      setEliminando(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titolo-termini"
      className="fixed inset-0 z-[85] overflow-y-auto bg-background px-4 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] pt-[calc(2rem+env(safe-area-inset-top,0px))]"
    >
      <div className="mx-auto w-full max-w-md">
        <img src={srcLogo(isEmployer)} alt="Politask" className="mx-auto mb-6 h-16 w-auto" />

        {!elimina ? (
          <CartaCard seme="termini-da-accettare" className="p-6">
            <h1 id="titolo-termini" className="titolo-sezione">{testi.titolo}</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{testi.testo}</p>
            {!blocco.prima && novita && novita.length > 0 && (
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-foreground">
                {novita.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            )}
            <div className="mt-5">
              <CaselleDocumenti
                attivita={attivita && blocco.clausole}
                mostraTermini={blocco.termini}
                mostraPrivacy={!!blocco.privacy}
                termini={termini}
                onTermini={setTermini}
                clausole={clausole}
                onClausole={setClausole}
                errori={errori}
                employer={isEmployer}
              />
            </div>
            <Button size="lg" onClick={continua} disabled={salvando} className={cn("mt-6 w-full font-semibold", theme.btnFilled)}>
              {salvando ? <Ventose className="h-5" etichetta="Salvataggio in corso" /> : "Continua"}
            </Button>
          </CartaCard>
        ) : (
          <CartaCard seme="termini-elimina" className="p-6">
            <h1 id="titolo-termini" className="titolo-sezione">Eliminare l'account?</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Profilo, foto e annunci vengono cancellati e non potrai più entrare. Le chat e le recensioni restano alle
              altre persone, con il nome «Account eliminato». Non si può annullare.
            </p>
            <Button
              size="lg"
              variant="destructive"
              onClick={eliminaDavvero}
              disabled={eliminando}
              className="mt-6 w-full font-semibold"
            >
              {eliminando ? <Ventose className="h-5" etichetta="Eliminazione in corso" /> : "Elimina account"}
            </Button>
            <Button size="lg" variant="ghost" onClick={() => setElimina(false)} disabled={eliminando} className="mt-2 w-full">
              Torna ai Termini
            </Button>
          </CartaCard>
        )}

        {!elimina && (
          <div className="mt-4 flex flex-col items-center">
            <button
              type="button"
              onClick={esci}
              disabled={uscendo}
              className="min-h-[44px] px-4 text-sm font-medium text-muted-foreground transition-opacity active:opacity-60"
            >
              {uscendo ? "Uscita in corso…" : "Esci dall'account"}
            </button>
            <button
              type="button"
              onClick={() => setElimina(true)}
              className="min-h-[44px] px-4 text-sm text-muted-foreground transition-opacity active:opacity-60"
            >
              Non sei d'accordo? <span className="font-medium text-destructive">Elimina l'account</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function FinestraAvviso({ avviso }: { avviso: Avviso }) {
  const queryClient = useQueryClient();
  const { theme } = useAppTheme();
  const [leggi, setLeggi] = useState<DaLeggere | null>(null);
  const [salvando, setSalvando] = useState(false);
  const novita = avviso.tipo === "termini" ? versioneLegale("termini", avviso.versione)?.novita : undefined;

  const testi =
    avviso.tipo === "termini"
      ? {
          titolo: `${dallaData(avviso.dal, "Dal")} cambiano i Termini d'uso`,
          testo:
            "Puoi leggere già ora la nuova versione. Da quella data, per continuare a usare Politask, ti chiederemo di accettarla. Se non sei d'accordo, puoi eliminare l'account da Impostazioni prima di allora.",
          leggi: "Leggi i nuovi Termini",
        }
      : {
          titolo: avviso.aggiornata ? "Abbiamo aggiornato l'informativa privacy" : "L'informativa privacy di Politask",
          testo: "Spiega quali dati tratta Politask, perché, per quanto tempo e come esercitare i tuoi diritti. Non devi accettare niente: è per sapere.",
          leggi: "Leggi l'informativa",
        };

  const capito = async () => {
    setSalvando(true);
    try {
      await registraDocumenti([{ documento: avviso.tipo, versione: avviso.versione, azione: "visto" }], queryClient);
    } catch (err) {
      // Non torna in questa sessione comunque; al prossimo avvio sì.
      console.error("[Politask] avviso dei documenti non registrato", err);
    }
    chiudiAvviso(avviso);
  };

  return (
    <>
      <Dialog open={!leggi} onOpenChange={(o) => !o && !salvando && chiudiAvviso(avviso)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="titolo-sezione px-6 font-normal">{testi.titolo}</DialogTitle>
            <DialogDescription>{testi.testo}</DialogDescription>
          </DialogHeader>
          {novita && novita.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-sm text-foreground">
              {novita.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          )}
          <div className="mt-2 space-y-2">
            <Button size="lg" variant="outline" className="w-full" onClick={() => setLeggi({ documento: avviso.tipo, versione: avviso.versione })}>
              {testi.leggi}
            </Button>
            <Button size="lg" className={cn("w-full", theme.btnFilled, theme.btnFilledHover)} disabled={salvando} onClick={capito}>
              {salvando && <Ventose className="" />}
              Ho capito
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {/* Leggendo, la finestra si nasconde; chiusa la scheda, torna. */}
      <SchedaDocumento leggi={leggi} onChiudi={() => setLeggi(null)} />
    </>
  );
}
