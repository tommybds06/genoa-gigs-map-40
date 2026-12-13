import { useMemo, useState } from 'react';
import { SpuntaIcon } from "@/components/icons/uiIcons";
import { quartiereVicino } from "@/lib/quartiere";
import { timbra } from "@/lib/timbro";
import { Navigate, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { etaDaDichiarare } from '@/hooks/useDocumenti';
import { useUser } from '@/contexts/UserContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { TesseraIcona, TesseraIndietro } from '@/components/ui/Tessera';
import { InvioIcon } from '@/components/icons/uiIcons';
import { getJobIcon } from '@/lib/jobIcons';
import { calcolaPrezzi, campiQuantita, testoPaga, testoPrezzo, valoreAnnuncio, type CampoQuantita, type Opzione } from '@/lib/prezzi';
import { PREZZI } from '@/config/prezzi';
import { cancellaBozza, leggiBozza, type BozzaAnnuncio } from '@/lib/bozzaAnnuncio';
import { chiediPermessoDopo } from '@/lib/notifiche/permesso';
import { GIORNI_ANNUNCIO } from '@/lib/scadenzaAnnunci';
import { cn } from '@/lib/utils';
import { CartaCard } from "@/components/ui/CartaCard";
import { Ventose } from "@/components/ui/Ventose";

/** Nome e descrizione dell'opzione (il testo è di Tommaso). Dal 13 dicembre
 *  è una sola: allungamento e pacchetto tolti con i 7 giorni per tutti. */
const OPZIONI: { id: 'potenziamento'; nome: string; conNome: string; descrizione: string }[] = [
  {
    id: 'potenziamento',
    nome: 'Potenziamento',
    conNome: 'con il potenziamento',
    descrizione: 'In cima alle ricerche dei ragazzi interessati, evidenziato, e segnalato a chi cerca questo tipo di lavoro vicino a te.',
  },
];

/** Come si legge ogni quantità nel riepilogo. */
const TESTO_QUANTITA: Record<CampoQuantita, string> = {
  oreTotali: 'ore',
  oreGiorno: 'ore',
  giorni: 'giorni',
  oreSettimana: 'ore a settimana',
  giorniSettimana: 'giorni a settimana',
  settimane: 'settimane',
};

/** La riga sotto il titolo nel riepilogo: «Cameriere · Una tantum · 5 ore»,
 *  «Cameriere · Settimane · 2 giorni a settimana × 3 settimane». */
function righeRiepilogo(b: BozzaAnnuncio): string {
  const n = (x: number | null) => String(x ?? '').replace('.', ',');
  const pezzi = campiQuantita(b.durata, b.pagaTipo).map((c) => `${n(b[c])} ${TESTO_QUANTITA[c]}`);
  return [b.ruolo, b.tagDurata, pezzi.join(' × ')].filter(Boolean).join(' · ');
}

/**
 * LE OPZIONI PRIMA DI PUBBLICARE (5 novembre) — tra il form (CreateJob) e la
 * pubblicazione.
 *
 * - In alto il riepilogo dell'annuncio, per sapere di cosa si sta parlando.
 * - La card del potenziamento col prezzo CALCOLATO dal valore dell'annuncio
 *   (lib/prezzi.ts, numeri in config/prezzi.ts); toccandola di nuovo si
 *   toglie. Fino al 13 dicembre c'erano anche allungamento e pacchetto.
 * - «Pubblica gratis» è un bottone vero, grande quanto l'altro: chi non
 *   vuole niente non deve cercare l'uscita.
 *
 * FASE DI PROVA (`pagamentiAttivi = false`): niente pagamento, l'opzione si
 * applica gratis. Si salvano la scelta e il prezzo MOSTRATO, per capire
 * dopo il test chi l'avrebbe comprato. Il potenziamento lo applicano le
 * liste (lib/potenziamento.ts) e la notifica a chi cerca vicino (database,
 * `notifiche_lavoro_vicino`). La scadenza, 7 giorni per tutti, la decide il
 * database (`proteggi_scadenza_annuncio`).
 */
const OpzioniAnnuncio = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { profile } = useUser();
  const [bozza] = useState(leggiBozza);
  const [scelta, setScelta] = useState<Opzione>('nessuna');
  const [pubblicando, setPubblicando] = useState(false);

  const valore = useMemo(
    () =>
      bozza &&
      valoreAnnuncio({
        durata: bozza.durata,
        tipoPaga: bozza.pagaTipo,
        importo: bozza.pagaImporto,
        oreTotali: bozza.oreTotali,
        oreGiorno: bozza.oreGiorno,
        giorni: bozza.giorni,
        oreSettimana: bozza.oreSettimana,
        giorniSettimana: bozza.giorniSettimana,
        settimane: bozza.settimane,
      }),
    [bozza]
  );
  const prezzi = useMemo(() => (valore == null ? null : calcolaPrezzi(valore)), [valore]);

  // Arrivati qui senza bozza (indirizzo scritto a mano, app ricaricata): al form.
  if (!bozza || !prezzi) return <Navigate to="/create-job" replace />;

  const Icona = getJobIcon(bozza.ruoloPersonalizzato ? null : bozza.ruolo);
  const conScelta = OPZIONI.find((o) => o.id === scelta)?.conNome;

  const pubblica = async (opzione: Opzione) => {
    if (!user || !profile?.lat || !profile?.lng) {
      toast.error('Devi essere autenticato', { duration: 1500 });
      return;
    }
    setPubblicando(true);
    try {
      const { error } = await supabase.from('jobs').insert({
        owner_id: user.id,
        title: bozza.title,
        description: bozza.description,
        schedule: bozza.schedule || null,
        price: testoPaga(bozza.pagaTipo, bozza.pagaImporto, bozza.pagaLorda),
        category: bozza.ruolo.toLowerCase(),
        tags: [bozza.tagDurata, bozza.ruolo],
        lat: profile.lat,
        lng: profile.lng,
        // Dal pin, non dall'etichetta del profilo (lo rifà anche il database).
        neighborhood: quartiereVicino(profile.lat, profile.lng),
        status: 'open',
        paga_tipo: bozza.pagaTipo,
        paga_importo: bozza.pagaImporto,
        paga_lorda: bozza.pagaLorda,
        ore_totali: bozza.oreTotali,
        ore_giorno: bozza.oreGiorno,
        giorni: bozza.giorni,
        ore_settimana: bozza.oreSettimana,
        giorni_settimana: bozza.giorniSettimana,
        settimane: bozza.settimane,
        // La scelta e il prezzo VISTI qui. La scadenza (7 giorni) la decide
        // il database.
        opzione,
        prezzo_potenziamento: prezzi.potenziamento,
      });
      if (error) throw error;

      cancellaBozza();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['jobs'] }),
        queryClient.invalidateQueries({ queryKey: ['my-jobs'] }),
      ]);
      timbra('annuncio', 'Annuncio pubblicato');
      navigate('/annunci', { replace: true });
      // Dopo il primo annuncio: «ti avvisiamo quando qualcuno si candida».
      chiediPermessoDopo('annuncio');
    } catch (error) {
      console.error('[Politask] pubblicazione annuncio', error);
      if (etaDaDichiarare(error, queryClient)) toast.info('Prima conferma la tua data di nascita', { duration: 1900 });
      else toast.error('Errore nella pubblicazione', { duration: 1500 });
      setPubblicando(false);
    }
  };

  return (
    <div className="fixed inset-0 overflow-y-auto bg-background pt-[env(safe-area-inset-top,0px)]" style={{ touchAction: 'pan-y' }}>
      <div className="linea-sotto-sottile bg-background px-4 pb-4 pt-8">
        <div className="mb-1 flex min-h-14 items-center gap-3">
          <TesseraIndietro onClick={() => navigate(-1)} />
          <h1 className="titolo-sezione">Prima di pubblicare</h1>
        </div>
        <p className="text-sm text-muted-foreground">Vuoi dare una spinta al tuo annuncio?</p>
      </div>

      {/* Lo spazio in fondo segue il piè di pagina fisso: un bottone o due
          (Atlante, 23-2: con un bottone solo restavano ~90 px vuoti). */}
      <div className={cn('space-y-6 px-4 py-6', scelta === 'nessuna' ? 'pb-40' : 'pb-56')}>
        {/* Il riepilogo: la riga della Lista, con la paga a destra. */}
        <CartaCard seme="riepilogo-annuncio" className="flex items-center gap-3 p-3.5">
          <TesseraIcona icona={Icona} />
          <div className="min-w-0 flex-1">
            <p className="titolo-mini line-clamp-2 leading-tight">{bozza.title}</p>
            <p className="mt-0.5 text-[13px] leading-snug text-ink-soft">{righeRiepilogo(bozza)}</p>
          </div>
          <p className="max-w-[38%] shrink-0 text-right text-sm font-semibold text-employer-800">
            {testoPaga(bozza.pagaTipo, bozza.pagaImporto, bozza.pagaLorda)}
          </p>
        </CartaCard>

        <div role="radiogroup" aria-label="Opzioni dell'annuncio" className="card-tilt space-y-3">
          {OPZIONI.map((o, i) => {
            const attiva = scelta === o.id;
            return (
              <CartaCard
                come="button"
                seme={o.id}
                key={o.id}
                type="button"
                role="radio"
                aria-checked={attiva}
                onClick={() => setScelta(attiva ? 'nessuna' : o.id)}
                fondo={attiva ? 'fill-employer-50' : undefined}
                className={cn(
                  'flex w-full items-start gap-3 p-4 text-left touch-feedback-subtle',
                  i % 2 ? 'tilt-r' : 'tilt-l'
                )}
              >
                <div className="min-w-0 flex-1">
                  <p className="titolo-mini">{o.nome}</p>
                  <p className="mt-1 text-sm leading-snug text-ink-soft">{o.descrizione}</p>
                  {!PREZZI.pagamentiAttivi && (
                    <p className="mt-2 text-xs font-medium text-success">Gratis durante la fase di prova</p>
                  )}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2">
                  <span className="font-[Shinjo,Outfit,sans-serif] text-[22px] leading-none tracking-[-0.02em] text-employer-800 [font-synthesis:none]">
                    {testoPrezzo(prezzi.potenziamento)}
                  </span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex h-6 w-6 items-center justify-center rounded-full border-2 transition-colors',
                      attiva ? 'border-employer-800 bg-employer-800 text-paper-sheet' : 'border-paper-edge'
                    )}
                  >
                    {attiva && <SpuntaIcon className="h-3.5 w-3.5" />}
                  </span>
                </div>
              </CartaCard>
            );
          })}
        </div>
      </div>

      {/* In fondo: con un'opzione scelta due bottoni della stessa misura,
          così «Pubblica gratis» non diventa un link nascosto. */}
      <div className="linea-a-cavallo-sottile fixed bottom-0 left-0 right-0 z-20 space-y-2 bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {scelta !== 'nessuna' && (
          <Button
            onClick={() => pubblica(scelta)}
            disabled={pubblicando}
            size="lg"
            className="w-full bg-employer-700 font-semibold text-employer-foreground hover:bg-employer-800"
          >
            {pubblicando ? <Ventose className="h-5 w-5" /> : `Pubblica ${conScelta}`}
          </Button>
        )}
        <Button
          onClick={() => pubblica('nessuna')}
          disabled={pubblicando}
          size="lg"
          variant={scelta === 'nessuna' ? 'default' : 'outline'}
          className={cn(
            'w-full font-semibold',
            scelta === 'nessuna' && 'bg-employer-700 text-employer-foreground hover:bg-employer-800'
          )}
        >
          {pubblicando && scelta === 'nessuna' ? (
            <Ventose className="h-5 w-5" />
          ) : (
            <>
              <InvioIcon className="mr-2 h-5 w-5" />
              Pubblica gratis
            </>
          )}
        </Button>
        <p className="text-center text-[13px] text-muted-foreground">
          Resta visibile sulla mappa per {GIORNI_ANNUNCIO} giorni.
        </p>
      </div>
    </div>
  );
};

export default OpzioniAnnuncio;
