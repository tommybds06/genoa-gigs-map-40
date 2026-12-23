import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { dopoUscita } from "@/components/ui/Cartello";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAnnunciScadutiDaVedere } from "@/hooks/useJobs";
import { GIORNI_ANNUNCIO } from "@/lib/scadenzaAnnunci";
import { useAuth } from "@/hooks/useAuth";
import { useDocumentiInPrimoPiano } from "@/hooks/useDocumenti";
import { useUser } from "@/contexts/UserContext";
import { useAppTheme } from "@/hooks/useAppTheme";
import { CHIAVE_CARTELLINI, useCartellini } from "@/hooks/useCartellini";
import { cn } from "@/lib/utils";
import {
  Cartellino,
  confermaAncoraAttivo,
  estendiDa,
  formatData,
  salvaAccordi,
  stacca,
  concludiLavoro,
  testoChiusuraAutomatica,
  prossimoPromemoria,
  type TipoPromemoria,
} from "@/lib/bacheca";
import { Ventose } from "@/components/ui/Ventose";
import { FinestraConcludi } from "@/components/bacheca/FinestraConcludi";
import { EVENTO_CONFERMA_FINE, rileggiLavori, useFiniDaConfermare } from "@/hooks/useFineLavori";

/** Rimandati con «Più tardi»: non si ripropongono fino al prossimo avvio. */
const rimandati = new Set<string>();

interface FinestraPromemoriaProps {
  tipo: TipoPromemoria;
  c: Cartellino;
  /** Esegue un'azione; `chiave` serve a mostrare la rotellina sul bottone giusto. */
  fai: (chiave: string, fn: () => Promise<void>, messaggio: string) => void;
  inCorso: string | null;
  rimanda: () => void;
}

/** La finestra vera e propria: separata dal contenitore per poterla vedere con dati finti. */
export function FinestraPromemoria({ tipo, c, fai, inCorso, rimanda }: FinestraPromemoriaProps) {
  const { theme } = useAppTheme();
  const prova = c.stato === "prova";
  const occupato = !!inCorso;
  const rotella = (k: string) => inCorso === k && <Ventose className="" />;

  const concludi = () =>
    prova
      ? fai("concludi", () => stacca(c.id), "Prova chiusa, tolto dalla bacheca")
      : fai("concludi", () => concludiLavoro(c.applicationId), "Lavoro concluso");

  if (tipo === "trimestrale") {
    return (
      <>
        <DialogHeader>
          <DialogTitle className="titolo-sezione font-normal">Il lavoro con {c.nome} è ancora attivo?</DialogTitle>
          {/* Niente descrizione (Tommaso): la domanda basta. La descrizione
              resta per gli screen reader, che altrimenti non sanno di che lavoro si parla. */}
          <DialogDescription className="sr-only">{c.mestiere}, senza data di fine.</DialogDescription>
        </DialogHeader>
        <div className="mt-2 space-y-2">
          <Button
            size="lg"
            className={cn("w-full", theme.btnFilled, theme.btnFilledHover)}
            disabled={occupato}
            onClick={() => fai("attivo", () => confermaAncoraAttivo(c.id), "Perfetto, te lo richiediamo fra tre mesi")}
          >
            {rotella("attivo")}
            Sì, è ancora attivo
          </Button>
          <Button variant="outline" className="w-full" disabled={occupato} onClick={concludi}>
            {rotella("concludi")}
            Concludi il lavoro
          </Button>
          <Button variant="ghost" className="w-full" disabled={occupato} onClick={rimanda}>
            Più tardi
          </Button>
        </div>
      </>
    );
  }

  // SCADENZA
  return (
    <>
      <DialogHeader>
        <DialogTitle className="titolo-sezione font-normal">
          {prova ? `La prova di ${c.nome} è finita` : `Il lavoro con ${c.nome} è finito`}
        </DialogTitle>
        <DialogDescription>
          {c.mestiere}, fissato fino al {formatData(c.dataFine)}. Vuoi estenderlo o concluderlo?
        </DialogDescription>
      </DialogHeader>

      {/* Il conto alla rovescia solo per gli assunti: sono loro a chiudersi da soli. */}
      {!prova && c.dataFine && (
        <p className="rounded-xl bg-warning-soft px-3 py-2 text-[13px] font-medium text-warning-soft-foreground">
          {testoChiusuraAutomatica(c.dataFine)}.
        </p>
      )}

      <div className="mt-2 space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            disabled={occupato}
            onClick={() => fai("settimana", () => salvaAccordi(c.id, { dataFine: estendiDa(c.dataFine, 7) }), "Esteso di una settimana")}
          >
            {rotella("settimana")}
            +1 settimana
          </Button>
          <Button
            variant="outline"
            disabled={occupato}
            onClick={() => fai("mese", () => salvaAccordi(c.id, { dataFine: estendiDa(c.dataFine, 0, 1) }), "Esteso di un mese")}
          >
            {rotella("mese")}
            +1 mese
          </Button>
        </div>
        <Button
          size="lg"
          className={cn("w-full", theme.btnFilled, theme.btnFilledHover)}
          disabled={occupato}
          onClick={concludi}
        >
          {rotella("concludi")}
          {prova ? "Chiudi la prova" : "Concludi il lavoro"}
        </Button>
        <Button variant="ghost" className="w-full" disabled={occupato} onClick={rimanda}>
          Più tardi
        </Button>
      </div>
    </>
  );
}

/**
 * L'AVVISO DI ANNUNCIO SCADUTO (Tommaso, 23 ottobre). Fino al 13 dicembre
 * c'era anche «Estendi a 7 giorni · presto», spento: tolto con l'allungamento
 * a pagamento, ora che ogni annuncio dura 7 giorni.
 */
export function FinestraAnnuncioScaduto({
  titolo,
  occupato,
  onCapito,
}: {
  titolo: string;
  occupato: boolean;
  onCapito: () => void;
}) {
  const { theme } = useAppTheme();
  return (
    <>
      <DialogHeader>
        {/* `px-6`: il titolo è centrato e la X del Dialog sta in alto a destra;
            con un titolo lungo ci finiva sopra. */}
        <DialogTitle className="titolo-sezione px-6 font-normal">«{titolo}» è scaduto</DialogTitle>
        <DialogDescription>
          Dopo {GIORNI_ANNUNCIO} giorni l'annuncio è uscito dalla mappa e non riceve più candidature. Quelle già
          arrivate restano in Annunci.
        </DialogDescription>
      </DialogHeader>
      <div className="mt-2 space-y-2">
        <Button
          size="lg"
          className={cn("w-full", theme.btnFilled, theme.btnFilledHover)}
          disabled={occupato}
          onClick={onCapito}
        >
          {occupato && <Ventose className="" />}
          Ho capito
        </Button>
      </div>
    </>
  );
}

/**
 * LE DOMANDE DELL'APP ALL'EMPLOYER, all'avvio — montato in App.tsx accanto a
 * ReviewPrompt. Non ci sono push (arrivano con Despia, Fase 10): questa è la
 * versione dentro l'app. Vedi `prossimoPromemoria` per cosa chiede e quando.
 */
export function PromemoriaScadenza() {
  const { user } = useAuth();
  const { isEmployer, hasLoaded } = useUser();
  const queryClient = useQueryClient();
  const { data: cartellini = [] } = useCartellini(hasLoaded && isEmployer ? user?.id : undefined);
  const { data: scaduti = [] } = useAnnunciScadutiDaVedere(hasLoaded && isEmployer ? user?.id : undefined);
  const { data: fini = [] } = useFiniDaConfermare(hasLoaded && isEmployer ? user?.id : undefined);
  const [, ridisegna] = useState(0);
  // Dalla notifica: la domanda torna anche se era stata rimandata.
  useEffect(() => {
    const riapri = (e: Event) => {
      rimandati.delete(`fine:${(e as CustomEvent<string>).detail}`);
      queryClient.invalidateQueries({ queryKey: ["applications", "fini-da-confermare"] });
      ridisegna((n) => n + 1);
    };
    window.addEventListener(EVENTO_CONFERMA_FINE, riapri);
    return () => window.removeEventListener(EVENTO_CONFERMA_FINE, riapri);
  }, [queryClient]);
  const [inCorso, setInCorso] = useState<string | null>(null);
  // La finestra è un cartello appeso (ui/Cartello): prima si chiude con
  // `open={false}` e lo si lascia uscire, POI cambia la domanda. Cambiandola
  // subito la finestra spariva di colpo, o ne entrava un'altra a metà uscita.
  const [uscendo, setUscendo] = useState(false);
  /** C'è una domanda «è finito?» in corso, o il suo cartello sta uscendo. */
  const ultimaFine = useRef(false);
  const esci = (poi: () => void | Promise<void>) => {
    setUscendo(true);
    dopoUscita(async () => {
      await poi();
      setUscendo(false);
    });
  };
  // Termini da accettare o un avviso dei documenti: prima quelli (3 dicembre).
  const documenti = useDocumentiInPrimoPiano();
  if (documenti) return null;

  // PRIMA DI TUTTO chi ha detto «ho finito» (23 dicembre): c'è una persona che
  // aspetta. Il componente resta sempre montato finché c'è una domanda in
  // corso, così il cartello può uscire (`uscendo`).
  const fine = uscendo ? null : fini.find((f) => !rimandati.has(`fine:${f.applicationId}`)) ?? null;
  if (fine || ultimaFine.current) {
    ultimaFine.current = true;
    return (
      <FinestraConcludi
        lavoro={fine}
        onChiudi={() => {
          if (fine) rimandati.add(`fine:${fine.applicationId}`);
          esci(() => {
            ultimaFine.current = false;
          });
        }}
      />
    );
  }

  // Poi gli annunci scaduti: sono la notizia più fresca (le scadenze dei
  // lavori aspettano giorni).
  const annuncio = scaduti.find((j) => !rimandati.has(`annuncio:${j.id}`));
  if (annuncio && user) {
    const segnaVisto = async () => {
      setInCorso("annuncio");
      const { error } = await supabase.from("jobs").update({ scadenza_vista: true }).eq("id", annuncio.id);
      if (error) console.error("Avviso scadenza:", error);
      esci(() => {
        setInCorso(null);
        // Anche se il salvataggio fallisce, in questa sessione non si ripropone.
        rimandati.add(`annuncio:${annuncio.id}`);
        queryClient.invalidateQueries({ queryKey: ["jobs", "scaduti-da-vedere"] });
        ridisegna((n) => n + 1);
      });
    };
    return (
      <Dialog
        open={!uscendo}
        onOpenChange={(o) => {
          if (o || inCorso || uscendo) return;
          esci(() => {
            rimandati.add(`annuncio:${annuncio.id}`);
            ridisegna((n) => n + 1);
          });
        }}
      >
        <DialogContent>
          <FinestraAnnuncioScaduto titolo={annuncio.title} occupato={!!inCorso} onCapito={segnaVisto} />
        </DialogContent>
      </Dialog>
    );
  }

  const prossimo = prossimoPromemoria(cartellini, rimandati);
  if (!prossimo || !user) return null;
  const { tipo, c } = prossimo;

  const fai = async (chiave: string, fn: () => Promise<void>, messaggio: string) => {
    setInCorso(chiave);
    try {
      await fn();
    } catch (e) {
      console.error("Promemoria:", e);
      toast.error("Qualcosa è andato storto, riprova");
      setInCorso(null);
      return;
    }
    // Fatto: esce il cartello, poi si rilegge (e arriva la domanda dopo).
    esci(async () => {
      await queryClient.invalidateQueries({ queryKey: [CHIAVE_CARTELLINI] });
      if (chiave === "concludi") rileggiLavori(queryClient);
      toast.success(messaggio, { duration: 1500 });
      setInCorso(null);
    });
  };

  const rimanda = () =>
    esci(() => {
      rimandati.add(`${tipo}:${c.id}`);
      ridisegna((n) => n + 1);
    });

  // Chiudere col tocco fuori = «Più tardi»: la domanda torna al prossimo avvio.
  return (
    <Dialog open={!uscendo} onOpenChange={(o) => !o && !inCorso && !uscendo && rimanda()}>
      <DialogContent>
        <FinestraPromemoria tipo={tipo} c={c} fai={fai} inCorso={inCorso} rimanda={rimanda} />
      </DialogContent>
    </Dialog>
  );
}
