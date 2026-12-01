import { useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useUser } from '@/contexts/UserContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

import { toast } from 'sonner';
import { ROLE_TAGS, TYPE_TAGS } from '@/constants/tags';
import { getJobIcon } from '@/lib/jobIcons';
import { PennaIcon, DocumentoIcon, OrologioIcon, CalendarioIcon, EuroIcon } from "@/components/icons/uiIcons";
import { GenericoIcon } from '@/components/icons/roleIcons';
import { isWithinGenovaBounds, GEOFENCING_ERROR_MESSAGE } from '@/constants/geofencing';
import { TesseraIndietro } from "@/components/ui/Tessera";
import { campiQuantita, durataDaTag, testoPaga, UNITA_PER_DURATA, type CampoQuantita, type TipoPaga } from "@/lib/prezzi";
import { leggiBozza, salvaBozza, type BozzaAnnuncio } from "@/lib/bozzaAnnuncio";
import { cn } from "@/lib/utils";
import { Pista } from "@/components/ui/Pista";
import { LineaDurata } from "@/components/jobs/LineaDurata";
import { Ventose } from "@/components/ui/Ventose";

/** «9,5» o «9.5» → 9,5; vuoto o non valido → null. */
const numero = (testo: string): number | null => {
  const n = Number(testo.replace(",", ".").trim());
  return testo.trim() && Number.isFinite(n) ? n : null;
};
const testoNumero = (n: number | null | undefined) => (n == null ? "" : String(n).replace(".", ","));

/** Le quantità che può chiedere il form (lib/prezzi.ts, `campiQuantita`),
 *  con l'etichetta, se sono intere e il massimo. */
const CAMPI_ORE: Record<CampoQuantita, { etichetta: string; intero: boolean; massimo?: number }> = {
  oreTotali: { etichetta: "Ore in tutto", intero: false },
  oreGiorno: { etichetta: "Ore al giorno", intero: false },
  giorni: { etichetta: "Giorni", intero: true },
  oreSettimana: { etichetta: "Ore a settimana", intero: false },
  giorniSettimana: { etichetta: "Giorni a settimana", intero: true, massimo: 7 },
  settimane: { etichetta: "Settimane", intero: true },
};
type CampoOre = CampoQuantita;

/** Le unità di paga: il testo nella pista, quello dentro il campo e un esempio.
 *  Nella pista la parola sola («Settimana», non «A settimana»): con cinque
 *  opzioni le forme lunghe non ci stanno su una riga a 390 px, e «€ /
 *  settimana» nel campo sotto dice già il resto. */
const UNITA: Record<TipoPaga, { bottone: string; campo: string; esempio: string }> = {
  oraria: { bottone: "Ora", campo: "€ / ora", esempio: "es. 10" },
  giornaliera: { bottone: "Giorno", campo: "€ / giorno", esempio: "es. 70" },
  settimanale: { bottone: "Settimana", campo: "€ / settimana", esempio: "es. 300" },
  mensile: { bottone: "Mese", campo: "€ / mese", esempio: "es. 900" },
  forfait: { bottone: "Forfait", campo: "€", esempio: "es. 80" },
};

/** Sotto «Durata», la riga che dice cosa vuol dire la durata scelta. */
const DESCRIZIONE_DURATA: Record<string, string> = {
  "": "Tocca o trascina sulla linea",
  "Una tantum": "Una volta sola: un evento, una serata",
  Giorni: "Qualche giorno",
  Settimane: "Qualche settimana",
  Mesi: "Qualche mese",
  Continuativo: "Nessuna data di fine prevista",
};

/**
 * LA MODIFICA DI UN ANNUNCIO (29 novembre) — lo stesso modulo della
 * pubblicazione, già compilato (`/create-job?modifica=<id>`). Prima era una
 * finestra a parte con la paga come testo libero: «8€/h» poteva stare
 * accanto a un importo vero di 11, e si cambiava tutto anche dopo le
 * candidature (Tommaso: «metti 11 euro all'ora e lo cambi a 8 dopo aver
 * ricevuto delle candidature»).
 * - SENZA candidature si cambia tutto, coi campi veri della paga.
 * - CON candidature titolo, durata, ruolo, unità e quantità restano come li
 *   hanno visti; la paga si può solo ALZARE; descrizione e orario si
 *   cambiano, e chi si è candidato viene avvisato. Lo impone il database
 *   (migration 20261129120000): qui lo si mostra e lo si spiega.
 */
interface AnnuncioDaModificare {
  id: string;
  candidature: number;
  /** Il testo della paga com'è (per gli annunci di prima della paga strutturata). */
  prezzo: string | null;
  /** Annuncio con la paga strutturata (dal 5 novembre). */
  pagaStrutturata: boolean;
  valori: BozzaAnnuncio;
}

type RigaAnnuncio = {
  id: string;
  title: string;
  description: string | null;
  schedule: string | null;
  price: string | null;
  tags: string[] | null;
  paga_tipo: string | null;
  paga_importo: number | null;
  paga_lorda: boolean | null;
  ore_totali: number | null;
  ore_giorno: number | null;
  giorni: number | null;
  ore_settimana: number | null;
  giorni_settimana: number | null;
  settimane: number | null;
  applications: { count: number }[] | null;
};

function daModificare(r: RigaAnnuncio): AnnuncioDaModificare {
  const tags = r.tags ?? [];
  const tagDurata = tags.find((t) => (TYPE_TAGS as readonly string[]).includes(t)) ?? '';
  const ruolo = tags.find((t) => t !== tagDurata) ?? '';
  return {
    id: r.id,
    candidature: r.applications?.[0]?.count ?? 0,
    prezzo: r.price,
    pagaStrutturata: r.paga_importo != null && !!r.paga_tipo,
    valori: {
      title: r.title,
      description: r.description ?? '',
      schedule: r.schedule ?? '',
      tagDurata,
      durata: durataDaTag(tagDurata)!,
      ruolo,
      ruoloPersonalizzato: !!ruolo && !(ROLE_TAGS as readonly string[]).includes(ruolo),
      pagaTipo: (r.paga_tipo as TipoPaga) ?? 'oraria',
      pagaImporto: r.paga_importo ?? (NaN as number),
      pagaLorda: r.paga_lorda ?? (null as unknown as boolean),
      oreTotali: r.ore_totali,
      oreGiorno: r.ore_giorno,
      giorni: r.giorni,
      oreSettimana: r.ore_settimana,
      giorniSettimana: r.giorni_settimana,
      settimane: r.settimane,
    },
  };
}

/** Una parte del modulo che, con candidature arrivate, non si tocca più. */
function Bloccabile({ bloccato, children }: { bloccato: boolean; children: ReactNode }) {
  return (
    <fieldset disabled={bloccato} className={cn('m-0 min-w-0 border-0 p-0', bloccato && 'pointer-events-none opacity-55')}>
      {children}
    </fieldset>
  );
}

const CreateJob = () => {
  const [params] = useSearchParams();
  const idModifica = params.get('modifica');
  const navigate = useNavigate();
  const { data: riga, isLoading, isError } = useQuery({
    queryKey: ['jobs', 'da-modificare', idModifica],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('jobs')
        .select('*, applications(count)')
        .eq('id', idModifica!)
        .maybeSingle();
      if (error) throw error;
      return data as unknown as RigaAnnuncio | null;
    },
    enabled: !!idModifica,
    staleTime: 0,
  });

  if (idModifica && isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Ventose className="w-8 h-8 text-employer" />
      </div>
    );
  }
  if (idModifica && (isError || !riga)) {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-background px-6 pt-[env(safe-area-inset-top,0px)] text-center">
        <p className="titolo-vuoto">Annuncio non trovato</p>
        <Button variant="outline" onClick={() => navigate(-1)}>Torna indietro</Button>
      </div>
    );
  }
  return <ModuloAnnuncio key={idModifica ?? 'nuovo'} annuncio={riga ? daModificare(riga) : null} />;
};

function ModuloAnnuncio({ annuncio }: { annuncio: AnnuncioDaModificare | null }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { profile, loading: profileLoading } = useUser();
  const [salvando, setSalvando] = useState(false);

  // Tornando dalla pagina delle opzioni si ritrova quello che c'era
  // (lib/bozzaAnnuncio.ts). In modifica, i valori dell'annuncio.
  const [bozza] = useState(() => annuncio?.valori ?? leggiBozza());
  /** Ci sono già candidature: le parti che hanno visto restano ferme. */
  const bloccato = !!annuncio && annuncio.candidature > 0;
  /** Annuncio di prima della paga strutturata, con candidature: paga ferma. */
  const pagaFerma = bloccato && !annuncio!.pagaStrutturata;

  // Form fields (neighborhood removed - inherited from profile)
  const [title, setTitle] = useState(bozza?.title ?? '');
  const [description, setDescription] = useState(bozza?.description ?? '');
  const [schedule, setSchedule] = useState(bozza?.schedule ?? '');

  /* LA PAGA, strutturata (5 novembre): serve al calcolo dei prezzi delle
     opzioni (lib/prezzi.ts). Il testo che vedono card e scheda («10€/h
     netti») lo scrive l'app da qui (`testoPaga`). */
  const [pagaTipo, setPagaTipo] = useState<TipoPaga>(bozza?.pagaTipo ?? 'oraria');
  const [pagaImporto, setPagaImporto] = useState(
    bozza && Number.isFinite(bozza.pagaImporto) ? testoNumero(bozza.pagaImporto) : ''
  );
  const [pagaLorda, setPagaLorda] = useState<boolean | null>(bozza?.pagaLorda ?? null);
  const [ore, setOre] = useState<Record<CampoOre, string>>({
    oreTotali: testoNumero(bozza?.oreTotali),
    oreGiorno: testoNumero(bozza?.oreGiorno),
    giorni: testoNumero(bozza?.giorni),
    oreSettimana: testoNumero(bozza?.oreSettimana),
    giorniSettimana: testoNumero(bozza?.giorniSettimana),
    settimane: testoNumero(bozza?.settimane),
  });

  // Single selection tags
  const [selectedTypeTag, setSelectedTypeTag] = useState<string>(bozza?.tagDurata ?? '');
  const [selectedRoleTag, setSelectedRoleTag] = useState<string>(bozza && !bozza.ruoloPersonalizzato ? bozza.ruolo : '');
  const [customRoleTag, setCustomRoleTag] = useState<string>(bozza?.ruoloPersonalizzato ? bozza.ruolo : '');
  const [isCustomRole, setIsCustomRole] = useState(bozza?.ruoloPersonalizzato ?? false);
  
  const [errors, setErrors] = useState<{ 
    title?: string; 
    description?: string; 
    typeTag?: string;
    roleTag?: string;
    paga?: string;
    ore?: string;
  }>({});

  const durata = durataDaTag(selectedTypeTag);
  // Le unità di paga che hanno senso per questa durata (prima di sceglierla:
  // quelle di un lavoro di una volta).
  const unita = durata ? UNITA_PER_DURATA[durata] : UNITA_PER_DURATA.occasionale;
  // Le quantità che servono al valore: dipendono da durata e unità (col
  // forfait e il mensile nessuna). lib/prezzi.ts, `campiQuantita`.
  const campiOre: CampoOre[] = campiQuantita(durata, pagaTipo);

  /** Cambiando durata, un'unità che lì non c'è torna «all'ora». */
  const scegliDurata = (tag: string) => {
    setSelectedTypeTag(tag);
    const d = durataDaTag(tag);
    if (d && !UNITA_PER_DURATA[d].includes(pagaTipo)) setPagaTipo('oraria');
  };

  const handleRoleSelect = (role: string) => {
    if (role === 'custom') {
      setIsCustomRole(true);
      setSelectedRoleTag('');
    } else {
      setIsCustomRole(false);
      setSelectedRoleTag(role);
      setCustomRoleTag('');
    }
  };

  const validateForm = (): boolean => {
    const newErrors: typeof errors = {};
    
    if (!title.trim()) {
      newErrors.title = 'Il titolo è obbligatorio';
    }
    
    if (!description.trim()) {
      newErrors.description = 'La descrizione è obbligatoria';
    }
    
    if (!selectedTypeTag) {
      newErrors.typeTag = 'Seleziona una modalità';
    }
    
    // Role is required - either predefined or custom
    const finalRole = isCustomRole ? customRoleTag.trim() : selectedRoleTag;
    if (!finalRole) {
      newErrors.roleTag = 'Seleziona o inserisci un ruolo';
    }

    const importo = numero(pagaImporto);
    if (pagaFerma) {
      // Annuncio vecchio con candidature: la paga non si tocca.
    } else if (importo === null || importo <= 0) {
      newErrors.paga = 'Scrivi quanto paghi';
    } else if (pagaLorda === null) {
      newErrors.paga = 'Indica se è netto o lordo';
    } else if (bloccato && importo < annuncio!.valori.pagaImporto) {
      newErrors.paga = `Ci sono già candidature: la paga si può solo alzare (ora è ${annuncio!.prezzo ?? ''})`;
    }

    for (const campo of bloccato ? [] : campiOre) {
      const n = numero(ore[campo]);
      const { intero, massimo } = CAMPI_ORE[campo];
      if (n === null || n <= 0 || (intero && !Number.isInteger(n)) || (massimo !== undefined && n > massimo)) {
        newErrors.ore = `Indica ${CAMPI_ORE[campo].etichetta.toLowerCase()}`;
        break;
      }
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const prosegui = () => {
    if (!validateForm()) {
      toast.error('Compila i campi obbligatori', { duration: 1500 });
      return;
    }

    if (!user || !profile) {
      toast.error('Devi essere autenticato', { duration: 1500 });
      return;
    }

    // Check if employer has set their location — prima delle opzioni, non
    // dopo: scoprirlo all'ultimo tocco sarebbe peggio.
    if (!profile.lat || !profile.lng) {
      toast.error(
        profile.tipo_employer === 'privato'
          ? 'Scegli la tua zona nella configurazione del profilo'
          : 'Imposta la posizione della tua attività nel Profilo',
        { duration: 2300 }
      );
      return;
    }

    // Geofencing check
    if (!isWithinGenovaBounds(profile.lat, profile.lng)) {
      toast.error(GEOFENCING_ERROR_MESSAGE, { duration: 3000 });
      return;
    }

    const usate = new Set(campiOre);
    const oreDi = (campo: CampoOre) => (usate.has(campo) ? numero(ore[campo]) : null);
    salvaBozza({
      title: title.trim(),
      description: description.trim(),
      schedule: schedule.trim(),
      tagDurata: selectedTypeTag,
      durata: durata!,
      ruolo: isCustomRole ? customRoleTag.trim() : selectedRoleTag,
      ruoloPersonalizzato: isCustomRole,
      pagaTipo,
      pagaImporto: numero(pagaImporto)!,
      pagaLorda: pagaLorda!,
      oreTotali: oreDi('oreTotali'),
      oreGiorno: oreDi('oreGiorno'),
      giorni: oreDi('giorni'),
      oreSettimana: oreDi('oreSettimana'),
      giorniSettimana: oreDi('giorniSettimana'),
      settimane: oreDi('settimane'),
    });
    navigate('/create-job/opzioni');
  };

  /** In modifica: salva sull'annuncio, senza la pagina delle opzioni. */
  const salva = async () => {
    if (!annuncio) return;
    if (!validateForm()) {
      toast.error('Controlla i campi segnati', { duration: 1500 });
      return;
    }
    const importo = numero(pagaImporto)!;
    const usate = new Set(campiOre);
    const oreDi = (campo: CampoOre) => (usate.has(campo) ? numero(ore[campo]) : null);
    const ruolo = isCustomRole ? customRoleTag.trim() : selectedRoleTag;
    // Con candidature si mandano solo le parti che si possono cambiare: il
    // database terrebbe ferme le altre comunque, e riscrive lui il testo
    // della paga.
    const dati = bloccato
      ? {
          description: description.trim(),
          schedule: schedule.trim() || null,
          ...(pagaFerma ? {} : { paga_importo: importo, price: testoPaga(pagaTipo, importo, pagaLorda!) }),
        }
      : {
          title: title.trim(),
          description: description.trim(),
          schedule: schedule.trim() || null,
          price: testoPaga(pagaTipo, importo, pagaLorda!),
          category: ruolo.toLowerCase(),
          tags: [selectedTypeTag, ruolo],
          paga_tipo: pagaTipo,
          paga_importo: importo,
          paga_lorda: pagaLorda!,
          ore_totali: oreDi('oreTotali'),
          ore_giorno: oreDi('oreGiorno'),
          giorni: oreDi('giorni'),
          ore_settimana: oreDi('oreSettimana'),
          giorni_settimana: oreDi('giorniSettimana'),
          settimane: oreDi('settimane'),
        };
    setSalvando(true);
    try {
      const { error } = await supabase.from('jobs').update(dati).eq('id', annuncio.id);
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ['jobs'] });
      toast.success('Annuncio aggiornato', { duration: 1500 });
      navigate(-1);
    } catch (e) {
      console.error('[Politask] modifica annuncio', e);
      const messaggio = String((e as { message?: string })?.message ?? '');
      toast.error(
        messaggio.includes('paga_solo_in_su')
          ? 'Ci sono già candidature: la paga si può solo alzare'
          : 'Non sono riuscito a salvare le modifiche',
        { duration: 2300 }
      );
      setSalvando(false);
    }
  };

  // Show loading state while profile is being fetched
  if (profileLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Ventose className="w-8 h-8 text-employer" />
      </div>
    );
  }

  return (
    <div 
      className="fixed inset-0 bg-background overflow-y-auto pt-[env(safe-area-inset-top,0px)]"
      style={{ touchAction: 'pan-y', WebkitOverflowScrolling: 'touch' }}
    >
      {/* Header — era un blocco blu pieno che si interrompeva di netto sulla
          carta: l'unica schermata dell'app fatta cosi'. Ora e' carta come le
          altre, e il colore del ruolo resta sulla freccia e sul bordo. */}
      <div className="linea-sotto-sottile bg-background px-4 pt-8 pb-4">
        <div className="flex min-h-14 items-center gap-3 mb-1">
          <TesseraIndietro onClick={() => navigate(-1)} />
          <h1 className="titolo-sezione">{annuncio ? 'Modifica annuncio' : 'Crea annuncio'}</h1>
        </div>
        <p className="text-muted-foreground text-sm">
          {!annuncio
            ? 'Pubblica un nuovo annuncio di lavoro'
            : bloccato
              ? `Ci sono già ${annuncio.candidature === 1 ? 'una candidatura' : `${annuncio.candidature} candidature`}: titolo, durata, paga e ruolo restano come li hanno visti. La paga si può solo alzare, e chi si è candidato viene avvisato di ogni modifica.`
              : 'Nessuno si è ancora candidato: puoi cambiare tutto.'}
        </p>
      </div>

      <div className="px-4 py-6 space-y-6 pb-[calc(8rem+max(env(safe-area-inset-bottom,0px),1rem)-1rem)]">
        {/* Title */}
        <Bloccabile bloccato={bloccato}>
        <div className="space-y-2">
          <Label htmlFor="title" className="text-lg font-semibold">
            Titolo <span className="text-destructive">*</span>
          </Label>
          <Input
            id="title"
            placeholder="es. Cameriere per evento"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={errors.title ? 'border-destructive' : ''}
          />
          {errors.title && <p className="text-sm text-destructive">{errors.title}</p>}
        </div>
        </Bloccabile>

        {/* Description */}
        <div className="space-y-2">
          <Label htmlFor="description" className="text-base font-medium flex items-center gap-2">
            <DocumentoIcon className="h-4 w-4 text-employer-800" />
            Descrizione <span className="text-destructive">*</span>
          </Label>
          <Textarea
            id="description"
            placeholder="Descrivi il lavoro, requisiti e aspettative..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={`min-h-[120px] ${errors.description ? 'border-destructive' : ''}`}
          />
          {errors.description && <p className="text-sm text-destructive">{errors.description}</p>}
        </div>

        {/* Schedule */}
        <div className="space-y-2">
          <Label htmlFor="schedule" className="text-base font-medium flex items-center gap-2">
            <OrologioIcon className="h-4 w-4 text-employer-800" />
            Orario
          </Label>
          <Input
            id="schedule"
            placeholder="es. Lun-Ven 18:00-22:00"
            value={schedule}
            onChange={(e) => setSchedule(e.target.value)}
          />
        </div>

        {/* Durata — PRIMA della paga (7 novembre): le unità di paga dipendono
            da lei (al mese su un lavoro di una sera no). */}
        <Bloccabile bloccato={bloccato}>
        <div className="space-y-3">
          <Label className="text-base font-medium flex items-center gap-2">
            <CalendarioIcon className="h-4 w-4 text-employer-800" />
            Durata <span className="text-destructive">*</span>
          </Label>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {DESCRIZIONE_DURATA[selectedTypeTag] ?? ''}
          </p>
          <LineaDurata
            opzioni={[...TYPE_TAGS]}
            valore={selectedTypeTag}
            onScegli={scegliDurata}
            etichetta="Durata"
          />
          {errors.typeTag && <p className="text-sm text-destructive">{errors.typeTag}</p>}
        </div>
        </Bloccabile>

        {/* Paga: l'unità (secondo la durata), l'importo, netto o lordo, e
            le quantità che servono al valore. */}
        <div className="space-y-2">
          <Label htmlFor="paga" className="text-base font-medium flex items-center gap-2">
            <EuroIcon className="h-4 w-4 text-employer-800" />
            Paga <span className="text-destructive">*</span>
          </Label>
          {pagaFerma && (
            <p className="text-sm text-muted-foreground">
              {annuncio?.prezzo} · un annuncio di prima: con candidature la paga resta questa.
            </p>
          )}
          <Bloccabile bloccato={bloccato}>
          <Pista<TipoPaga>
            etichetta="Unità di paga"
            opzioni={unita.map((u) => ({ valore: u, testo: UNITA[u].bottone }))}
            valore={pagaTipo}
            onScegli={setPagaTipo}
          />
          </Bloccabile>
          {/* L'importo e, accanto, netti o lordi: una riga sola, si legge
              come «10 € all'ora · netti». */}
          <div className="flex gap-2">
            <div className={cn('relative min-w-0 flex-1', pagaFerma && 'pointer-events-none opacity-55')}>
              <Input
                id="paga"
                disabled={pagaFerma}
                inputMode="decimal"
                placeholder={UNITA[pagaTipo].esempio}
                value={pagaImporto}
                onChange={(e) => setPagaImporto(e.target.value)}
                className={cn('pr-28', errors.paga && 'border-destructive')}
              />
              <span className="pointer-events-none absolute right-4 top-1/2 z-10 -translate-y-1/2 text-sm text-muted-foreground">
                {UNITA[pagaTipo].campo}
              </span>
            </div>
            <Bloccabile bloccato={bloccato}>
            <Pista<boolean>
              etichetta="Netta o lorda"
              className="w-[136px] shrink-0"
              opzioni={[{ valore: false, testo: 'Netti' }, { valore: true, testo: 'Lordi' }]}
              valore={pagaLorda}
              onScegli={setPagaLorda}
            />
            </Bloccabile>
          </div>
          {errors.paga && <p className="text-sm text-destructive">{errors.paga}</p>}
          {/* Le quantità: solo quelle che servono a questa durata con questa
              unità (lib/prezzi.ts, `campiQuantita`). */}
          {campiOre.length > 0 && (
            <Bloccabile bloccato={bloccato}>
            <div className={cn('grid gap-2 pt-1', campiOre.length > 1 ? 'grid-cols-2' : 'grid-cols-1')}>
              {campiOre.map((campo) => (
                <div key={campo} className="space-y-1">
                  <Label htmlFor={campo} className="text-sm text-muted-foreground">
                    {CAMPI_ORE[campo].etichetta}
                  </Label>
                  <Input
                    id={campo}
                    inputMode={CAMPI_ORE[campo].intero ? 'numeric' : 'decimal'}
                    value={ore[campo]}
                    onChange={(e) => setOre((o) => ({ ...o, [campo]: e.target.value }))}
                    className={errors.ore && !numero(ore[campo]) ? 'border-destructive' : ''}
                  />
                </div>
              ))}
            </div>
            </Bloccabile>
          )}
          {errors.ore && <p className="text-sm text-destructive">{errors.ore}</p>}
        </div>

        {/* Role Tag (Ruoli) - Single Selection Required with Custom Option */}
        <Bloccabile bloccato={bloccato}>
        <div className="space-y-3">
          <Label className="text-base font-medium flex items-center gap-2">
            {/* era arancione: unica icona della schermata a non seguire il ruolo */}
            <GenericoIcon className="h-4 w-4 text-employer-800" />
            Ruolo <span className="text-destructive">*</span>
          </Label>
          <p className="text-sm text-muted-foreground">
            Seleziona il ruolo richiesto
          </p>
          <div className="grid grid-cols-3 gap-2">
            {ROLE_TAGS.map((tag) => {
              const Icon = getJobIcon(tag);
              const isSelected = !isCustomRole && selectedRoleTag === tag;
              
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleRoleSelect(tag)}
                  className={`flex flex-col items-center gap-1.5 p-3 sagoma-tag rounded-[28px] text-sm font-medium transition-all active:scale-95 border-2 ${
                    isSelected
                      ? 'bg-employer-700 text-employer-foreground border-transparent'
                      : 'bg-accent text-accent-foreground border-transparent hover:bg-accent/70'
                  }`}
                >
                  <Icon className={`w-5 h-5 ${isSelected ? 'text-employer-foreground' : 'text-accent-foreground'}`} />
                  <span className="text-xs text-center leading-tight">{tag}</span>
                </button>
              );
            })}
            
            {/* Custom Option */}
            <button
              type="button"
              onClick={() => handleRoleSelect('custom')}
              className={`flex flex-col items-center gap-1.5 p-3 sagoma-tag rounded-[28px] text-sm font-medium transition-all active:scale-95 border-2 ${
                isCustomRole
                  ? 'bg-employer-700 text-employer-foreground border-transparent'
                  : 'bg-accent text-accent-foreground border-transparent hover:bg-accent/70'
              }`}
            >
              <PennaIcon className={`w-5 h-5 ${isCustomRole ? 'text-employer-foreground' : 'text-accent-foreground'}`} />
              <span className="text-xs text-center leading-tight">Altro</span>
            </button>
          </div>
          
          {/* Custom Role Input */}
          {isCustomRole && (
            <div className="mt-3">
              <Input
                placeholder="Scrivi il ruolo personalizzato..."
                value={customRoleTag}
                onChange={(e) => setCustomRoleTag(e.target.value)}
              />
              <p className="text-xs text-muted-foreground mt-1">
                L'icona visualizzata sarà una valigetta generica
              </p>
            </div>
          )}
          
          {errors.roleTag && <p className="text-sm text-destructive">{errors.roleTag}</p>}
        </div>
        </Bloccabile>
      </div>

      {/* Fixed Footer — le opzioni e la pubblicazione sono nella pagina
          dopo (OpzioniAnnuncio). */}
      <div className="linea-a-cavallo-sottile fixed bottom-0 left-0 right-0 z-20 bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))]">
        <Button
          onClick={annuncio ? salva : prosegui}
          disabled={salvando}
          size="lg"
          className="w-full bg-employer-700 hover:bg-employer-800 text-employer-foreground font-semibold"
        >
          {salvando ? <Ventose className="h-4" etichetta="Salvataggio in corso" /> : annuncio ? 'Salva modifiche' : 'Prosegui'}
        </Button>
      </div>
    </div>
  );
}

export default CreateJob;