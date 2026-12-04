import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CartaCard } from "@/components/ui/CartaCard";
import { Ventose } from "@/components/ui/Ventose";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { dopoUscita } from "@/components/ui/Cartello";
import { CaselleDocumenti } from "@/components/legale/CaselleDocumenti";
import { SchedaDocumento, type DaLeggere } from "@/components/legale/SchedaDocumento";
import { chiudiAvviso, registraDocumenti, rileggiEta, useStatoDocumenti } from "@/hooks/useDocumenti";
import { CampoMaggiorenne } from "@/components/auth/CampoMaggiorenne";
import { controllaEta, MESSAGGIO_MINORENNE, salvaRiservati } from "@/lib/registrazione";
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
 * - I 18 ANNI: chi non ha mai dichiarato data di nascita e maggiore età
 *   (iscritto prima che le chiedessimo) li dà una volta, stessa schermata.
 * - GLI AVVISI: i Termini che cambieranno (con la data) e l'informativa
 *   aggiornata. Una finestra con «Leggi» e «Ho capito»; chiusa toccando
 *   fuori torna al prossimo avvio. «Ho capito» lo registra.
 *
 * Intanto recensioni e scadenze aspettano (`useDocumentiInPrimoPiano`).
 */
export function CancelloDocumenti() {
  const { blocco, eta, avviso, attivita } = useStatoDocumenti();
  if (blocco) return <SchermataTermini blocco={blocco} attivita={attivita} />;
  if (eta) return <SchermataEta attivita={attivita} />;
  if (avviso) return <FinestraAvviso key={`${avviso.tipo}:${avviso.versione}`} avviso={avviso} />;
  return null;
}

/**
 * La cornice delle schermate intere (Termini, 18 anni): il logo, la card
 * della schermata e sotto «Esci dall'account» / «Elimina l'account».
 * L'art. 14 promette a chi non accetta di poter chiudere l'account, e da
 * qui Impostazioni non si raggiunge.
 */
function SchermataIntera({ seme, domanda, children }: { seme: string; domanda: string; children: ReactNode }) {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const { isEmployer } = useAppTheme();
  const [elimina, setElimina] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [uscendo, setUscendo] = useState(false);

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
      aria-labelledby="titolo-cancello"
      className="fixed inset-0 z-[85] overflow-y-auto bg-background px-4 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] pt-[calc(2rem+env(safe-area-inset-top,0px))]"
    >
      <div className="mx-auto w-full max-w-md">
        <img src={srcLogo(isEmployer)} alt="Politask" className="mx-auto mb-6 h-16 w-auto" />

        {!elimina ? (
          <CartaCard seme={seme} className="p-6">
            {children}
          </CartaCard>
        ) : (
          <CartaCard seme={`${seme}-elimina`} className="p-6">
            <h1 id="titolo-cancello" className="titolo-sezione">Eliminare l'account?</h1>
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
              Torna indietro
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
              {domanda} <span className="font-medium text-destructive">Elimina l'account</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function SchermataTermini({ blocco, attivita }: { blocco: Blocco; attivita: boolean }) {
  const queryClient = useQueryClient();
  const { theme, isEmployer } = useAppTheme();
  const [termini, setTermini] = useState(false);
  const [clausole, setClausole] = useState(false);
  const [errori, setErrori] = useState<{ termini?: string; clausole?: string }>({});
  const [salvando, setSalvando] = useState(false);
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

  return (
    <SchermataIntera seme="termini-da-accettare" domanda="Non sei d'accordo?">
      <h1 id="titolo-cancello" className="titolo-sezione">{testi.titolo}</h1>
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
    </SchermataIntera>
  );
}

/**
 * I 18 ANNI, A CHI NON LI HA MAI DICHIARATI (4 dicembre). Chi si è iscritto
 * prima che li chiedessimo; e chi si è iscritto dopo ma il salvataggio dei
 * dati riservati non è riuscito. Una volta sola: data + conferma, come in
 * registrazione (`CampoMaggiorenne`, `controllaEta`).
 */
function SchermataEta({ attivita }: { attivita: boolean }) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const [nascita, setNascita] = useState("");
  const [confermato, setConfermato] = useState(false);
  const [errori, setErrori] = useState<{ nascita?: string; conferma?: string }>({});
  const [salvando, setSalvando] = useState(false);

  const continua = async () => {
    const e = controllaEta(nascita, confermato);
    setErrori(e);
    if (Object.keys(e).length || !user) return;
    setSalvando(true);
    try {
      await salvaRiservati(user.id, { data_nascita: nascita, maggiorenne_confermato_il: new Date().toISOString() });
      // Riletta la dichiarazione, la schermata se ne va da sola.
      await rileggiEta(queryClient);
    } catch (err) {
      const minorenne = String((err as { message?: string })?.message).includes("minorenne");
      if (minorenne) setErrori({ nascita: MESSAGGIO_MINORENNE });
      else {
        console.error("[Politask] data di nascita non salvata", err);
        toast.error("Non sono riuscito a salvare", { description: "Controlla la connessione e riprova." });
      }
      setSalvando(false);
    }
  };

  return (
    <SchermataIntera seme="eta-da-dichiarare" domanda="Preferisci non darla?">
      <h1 id="titolo-cancello" className="titolo-sezione">Manca la tua data di nascita</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Politask è per chi ha almeno 18 anni. All'iscrizione non la chiedevamo ancora: serve una volta sola, e non
        la vede nessuno.
      </p>
      <div className="mt-5">
        <CampoMaggiorenne
          nascita={nascita}
          onNascita={setNascita}
          confermato={confermato}
          onConferma={setConfermato}
          errori={errori}
          nota={attivita ? "Di chi gestisce l'account: serve solo a confermare che è maggiorenne." : undefined}
        />
      </div>
      <Button size="lg" onClick={continua} disabled={salvando} className={cn("mt-6 w-full font-semibold", theme.btnFilled)}>
        {salvando ? <Ventose className="h-5" etichetta="Salvataggio in corso" /> : "Continua"}
      </Button>
    </SchermataIntera>
  );
}

function FinestraAvviso({ avviso }: { avviso: Avviso }) {
  const queryClient = useQueryClient();
  const { theme } = useAppTheme();
  const [leggi, setLeggi] = useState<DaLeggere | null>(null);
  // Chiusa con `open={false}` e smontata a cartello uscito (ui/Cartello):
  // `chiudiAvviso` la toglie dall'albero, e smontata di colpo non usciva.
  const [uscendo, setUscendo] = useState(false);
  const esci = () => {
    setUscendo(true);
    dopoUscita(() => chiudiAvviso(avviso));
  };
  // Le novità dell'informativa solo a chi ne aveva già vista una versione:
  // a chi la vede per la prima volta, «cosa cambia» non direbbe niente.
  const novita =
    avviso.tipo === "termini" || avviso.aggiornata ? versioneLegale(avviso.tipo, avviso.versione)?.novita : undefined;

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

  // Prima esce il cartello, POI si registra: registrare cambia lo stato dei
  // documenti, e l'avviso sparirebbe dall'albero a metà uscita.
  const capito = () => {
    setUscendo(true);
    dopoUscita(async () => {
      try {
        await registraDocumenti([{ documento: avviso.tipo, versione: avviso.versione, azione: "visto" }], queryClient);
      } catch (err) {
        // Non torna in questa sessione comunque; al prossimo avvio sì.
        console.error("[Politask] avviso dei documenti non registrato", err);
      }
      chiudiAvviso(avviso);
    });
  };

  return (
    <>
      <Dialog open={!leggi && !uscendo} onOpenChange={(o) => !o && !uscendo && esci()}>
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
            <Button size="lg" className={cn("w-full", theme.btnFilled, theme.btnFilledHover)} disabled={uscendo} onClick={capito}>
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
