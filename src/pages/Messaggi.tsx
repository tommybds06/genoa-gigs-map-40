import { CopiaIcon, FreccettaIcon, RispondiIcon, SegnalaIcon, SpuntaIcon } from "@/components/icons/uiIcons";
import { SchedaSegnala } from "@/components/segnala/SchedaSegnala";
import { FinestraEliminaMessaggio } from "@/components/chat/FinestraEliminaMessaggio";
import { UscitaMessaggio } from "@/components/chat/UscitaMessaggio";
import { useMessaggiUscenti } from "@/hooks/useMessaggiUscenti";
import { FotoATuttoSchermo } from "@/components/chat/FotoATuttoSchermo";
import { FinestraBlocca, type PersonaDaBloccare } from "@/components/blocchi/FinestraBlocca";
import { erroreBloccato, rileggiStatoBlocco, sbloccaEDillo, useMieiBlocchi, useStatoBlocco } from "@/hooks/useBlocchi";
import { useChiamateAttive } from "@/hooks/useChiamateAttive";
import { avviaChiamata, riduci, statoChiamata } from "@/lib/chiamate/chiamata";
import { Fragment, useCallback, useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useMemoriaScorrimento } from "@/hooks/useMemoriaScorrimento";
import { Header } from "@/components/layout/Header";
import { impostaChatAperta, segnaLetteDellaChat } from "@/lib/notifiche/notifiche";
import { InvioIcon, ImmaginiIcon, MessaggiIcon, DocumentoIcon, XIcon } from "@/components/icons/uiIcons";
import { useAppTheme } from "@/hooks/useAppTheme";
import { cn } from "@/lib/utils";
import { Tessera, TesseraIcona, TesseraIndietro } from "@/components/ui/Tessera";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { nomeCanale } from "@/lib/tempoReale";
import { MAX_BYTE_FOTO, ridimensionaFoto } from '@/lib/foto';
import { useSearchParams, useNavigate, useLocation } from "react-router-dom";
import { useScheda } from "@/hooks/useScheda";
import { precaricaProfiloPubblico } from "@/hooks/useProfiloPubblico";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { AvatarPreview } from "@/components/profile/AvatarPreview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from 'sonner';
import { timbra } from "@/lib/timbro";
import { MessageBubble } from "@/components/chat/MessageBubble";
import { SchedaAllega, type TipoScelta } from "@/components/chat/SchedaAllega";
import { BarraRegistrazione, TastoMicrofono, registrazioneDisponibile, useVocale, type Registrazione } from "@/components/chat/Vocale";
import { MAX_BYTE_DOCUMENTO, SEGNAPOSTO_VOCALE, percorsoVocale, ePdf, eSegnaposto, etichettaMessaggio, nomeAllegato, percorsoDocumento, segnapostoAllegato, tipoAllegato } from "@/lib/allegati";
import { useChats, scegliPerChat, Chat } from "@/hooks/useChats";
import { chatInLista } from "@/lib/chatLista";
import { usePressioneLunga } from "@/hooks/usePressioneLunga";
import { MenuContestuale, type AncoraMenu } from "@/components/ui/MenuContestuale";
import { CercaInChat } from "@/components/chat/CercaInChat";
import { CercaNelleChat } from "@/components/chat/CercaNelleChat";
import { Puntina1 } from "@/components/icons/puntine";
import { SearchIcon, BidoneIcon, AnnunciIcon, BloccaIcon } from "@/components/icons/uiIcons";
import { ChatListSkeleton } from "@/components/skeletons/ChatListSkeleton";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Bacheca } from "@/components/bacheca/Bacheca";
import { SchedaCartellino } from "@/components/bacheca/SchedaCartellino";
import { BachecaWorker } from "@/components/bacheca/BachecaWorker";
import { SchedaLavoro } from "@/components/bacheca/SchedaLavoro";
import { apriRecensione } from "@/lib/recensione";
import { getJobIconFromTags } from "@/lib/jobIcons";
import { useLavoriWorker } from "@/hooks/useLavoriWorker";
import { useCartellini, CHIAVE_CARTELLINI } from "@/hooks/useCartellini";
import { eScaduto, oggiISO } from "@/lib/bacheca";
import { FinestraConcludi } from "@/components/bacheca/FinestraConcludi";
import { FinestraHoFinito } from "@/components/bacheca/FinestraHoFinito";
import { fineDiChiLavora, finePlausibile } from "@/lib/fineLavoro";
import type { SupabaseClient } from "@supabase/supabase-js";
import { formatOrarioChat, anteprimaMessaggio, chiaveGiorno, etichettaGiorno } from "@/lib/dates";
import { MESSAGGIO_ASSUNZIONE, testoDiSistema, tipoDiSistema } from "@/lib/messaggiSistema";
import { JobDetailsSheet } from "@/components/map/JobDetailsSheet";
import type { Job } from "@/hooks/useJobs";
import { GenericoIcon } from "@/components/icons/roleIcons";
import { CalendarioIcon, OrologioIcon, InfoIcon, TelefonoIcon } from "@/components/icons/uiIcons";
import { CartaProposta } from "@/components/richiama/CartaProposta";
import { useProposte } from "@/hooks/useProposte";
import { useAttachmentUrl } from "@/hooks/useAttachmentUrl";
import { useMessaggi, inserisciMessaggio, aggiornaMessaggio, togliMessaggio, type Messaggio, precaricaMessaggi, chiaveMessaggi } from "@/hooks/useMessaggi";
import { CartaCard } from "@/components/ui/CartaCard";
import { Ventose } from "@/components/ui/Ventose";

/** Il messaggio di una chat: vedi `hooks/useMessaggi.ts`. */
type Message = Messaggio;

const Messaggi = () => {
  const { theme, isEmployer } = useAppTheme();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { attiva, visibile } = useScheda();
  const queryClient = useQueryClient();
  
  // Use React Query for cached chat list
  const { data: chats = [], isLoading: loading, refetch: refetchChats } = useChats(user?.id);
  
  const [selectedChat, setSelectedChat] = useState<Chat | null>(null);
  /* I messaggi della chat aperta, dalla cache (useMessaggi): riaprendo una
     chat ci sono al primo fotogramma, niente più lista vuota e poi il salto. */
  const { data: messages = [], isFetched: messaggiCaricati } = useMessaggi(selectedChat?.id);
  // I messaggi da disegnare: quelli veri più quelli che stanno uscendo.
  const righe = useMessaggiUscenti(messages, selectedChat?.id);
  /* LA FOTO A TUTTO SCHERMO (7 dicembre): dalla bolla o da «Cerca in chat»,
     e da lì si scorre fra tutte le foto di questa chat. Solo quelle partite
     e non tolte dalla moderazione. */
  const [fotoAperta, setFotoAperta] = useState<string | null>(null);
  const fotoChat = useMemo(
    () => messages.filter((m) => !m.stato && !m.nascosto_il && tipoAllegato(m.attachment_url) === 'foto'),
    [messages]
  );
  const chiudiFoto = useCallback(() => setFotoAperta(null), []);
  // Chiusa la chat (o cambiata), il visore non deve riaprirsi alla prossima.
  useEffect(() => setFotoAperta(null), [selectedChat?.id]);
  const [newMessage, setNewMessage] = useState('');
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [pendingAttachment, setPendingAttachment] = useState<string | null>(null);
  const pendingAttachmentUrl = useAttachmentUrl(pendingAttachment);
  const [applicationStatus, setApplicationStatus] = useState<string | null>(null);
  /* La candidatura della chat aperta, per «Ho finito» e «Concludi». */
  const [candidaturaChat, setCandidaturaChat] = useState<{
    id: string;
    updated_at: string | null;
    fine_segnalata_il: string | null;
    fine_rimandata_il: string | null;
  } | null>(null);
  /* Rilegge lo stato della striscia. Serve chiudendo una scheda aperta da lì:
     dentro si può assumere, concludere o dire «ho finito», e la striscia
     restava com'era finché non arrivava il tempo reale (23 dicembre). */
  const rileggiStriscia = useRef<() => void>(() => {});
  const [mostraHoFinito, setMostraHoFinito] = useState(false);
  const [showHireDialog, setShowHireDialog] = useState(false);
  const [showCompleteDialog, setShowCompleteDialog] = useState(false);
  // Dopo «Assumi»: il cartellino da compilare (vedi handleHireWorker).
  const [compilaPer, setCompilaPer] = useState<{ jobId: string; workerId: string } | null>(null);
  // La scheda «Allega» e il menu di un messaggio (pressione lunga): 12 novembre.
  const [allegaAperta, setAllegaAperta] = useState(false);
  /* I menu della pressione lunga (messaggio, chat in lista): accanto alla
     cosa premuta, non più una scheda dal basso (`ui/MenuContestuale`, 15
     novembre). L'àncora è il rettangolo della cosa premuta. */
  const [menuMessaggio, setMenuMessaggio] = useState<{ msg: Message; ancora: AncoraMenu } | null>(null);
  /** Il messaggio che si sta segnalando (30 novembre). */
  const [segnalaMessaggio, setSegnalaMessaggio] = useState<Message | null>(null);
  /** Il proprio messaggio da eliminare per tutti e due (7 dicembre): il cartello di conferma. */
  const [daEliminare, setDaEliminare] = useState<Message | null>(null);
  const [menuChat, setMenuChat] = useState<{ chat: Chat; ancora: AncoraMenu } | null>(null);
  const [cercaAperta, setCercaAperta] = useState(false);
  /* «CERCA NELLE CHAT» (7 dicembre): la lente in testata. Toccando un
     messaggio trovato si apre la sua chat su quel messaggio: `daMostrare`
     aspetta che la chat e i suoi messaggi ci siano. */
  const [cercaTutteAperta, setCercaTutteAperta] = useState(false);
  const [daMostrare, setDaMostrare] = useState<{ chatId: string; id: string } | null>(null);
  const premiChat = usePressioneLunga<Chat>((chat, el) =>
    setMenuChat({ chat, ancora: { rett: el.getBoundingClientRect(), lato: 'sx', raggio: 14 } })
  );
  const apriMenuMessaggio = (msg: Message, bolla: DOMRect) =>
    setMenuMessaggio({ msg, ancora: { rett: bolla, lato: msg.sender_id === user?.id ? 'dx' : 'sx', raggio: 18 } });
  /* La lista che si vede: senza le chat nascoste, le fissate in cima
     (`lib/chatLista.ts`). `chats` resta intera: una chat nascosta si apre
     ancora dalla bacheca o da una notifica. */
  const inLista = useMemo(() => chatInLista(chats), [chats]);

  /* Ogni scelta con un `catch` che si VEDE (§2, lezione 13). */
  const fissaChat = async (chat: Chat, fissa: boolean) => {
    if (!user) return;
    try {
      await scegliPerChat(queryClient, user.id, chat.id, { fissata: fissa });
    } catch (e) {
      console.error('[Politask] fissa chat', e);
      toast.error('Non sono riuscito a fissarla', { duration: 2300 });
    }
  };
  /* «ELIMINA» — che NASCONDE (15 novembre). Tommaso vuole la parola
     «Elimina»; la funzione resta quella decisa il 12: sparisce dalla mia
     lista e torna se arriva un messaggio, coi messaggi di prima. È quello che
     fa anche WhatsApp con «Elimina chat»: la chat torna se l'altro scrive. Lo
     dice il toast, con «Annulla». */
  const eliminaChat = async (chat: Chat, elimina = true) => {
    if (!user) return;
    try {
      await scegliPerChat(queryClient, user.id, chat.id, { nascosta: elimina });
      queryClient.invalidateQueries({ queryKey: ['chats'] });
      if (elimina) {
        toast('Chat eliminata', {
          description: 'Torna se arriva un messaggio nuovo.',
          duration: 3000,
          action: { label: 'Annulla', onClick: () => eliminaChat(chat, false) },
        });
      }
    } catch (e) {
      console.error('[Politask] elimina chat', e);
      toast.error('Non sono riuscito a eliminarla', { duration: 2300 });
    }
  };

  /* Da «Cerca in chat»: la scheda si chiude e la chat scorre al messaggio,
     che lampeggia nella tinta tenue del ruolo. Dopo un attimo: la scheda che
     scende tiene il fuoco e lo scorrimento finché non ha finito.
     ⚠️ Prima si chiude la TASTIERA (blur), e si scorre SOLO l'area dei
     messaggi (`scrollTo` sul suo contenitore). `scrollIntoView` scorre anche
     tutti i contenitori sopra e la parte visibile della pagina: con la
     tastiera che si chiude nello stesso momento, è il modo più sicuro di
     spostare lo schermo dove non c'è niente. E la chat smette di restare
     incollata in fondo, se no la prima foto che si carica la riporterebbe giù. */
  const mostraMessaggio = (id: string, { ritardo, liscio }: { ritardo: number; liscio: boolean }) => {
    window.setTimeout(() => {
      const area = messagesContainerRef.current;
      const riga = area?.querySelector<HTMLElement>(`[data-messaggio="${id}"]`);
      if (!area || !riga) return;
      const fermo = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const a = area.getBoundingClientRect();
      const r = riga.getBoundingClientRect();
      incollato.current = false;
      area.scrollTo({
        top: area.scrollTop + r.top - a.top - Math.max(0, (a.height - r.height) / 2),
        behavior: liscio && !fermo ? 'smooth' : 'auto',
      });
      riga.animate(
        [{ backgroundColor: 'hsl(var(--accent))' }, { backgroundColor: 'hsl(var(--accent))', offset: 0.6 }, { backgroundColor: 'transparent' }],
        { duration: 1800, delay: fermo ? 0 : 250 }
      );
    }, ritardo);
  };
  const vaiAlMessaggio = (id: string) => {
    (document.activeElement as HTMLElement | null)?.blur();
    setCercaAperta(false);
    mostraMessaggio(id, { ritardo: 320, liscio: true });
  };

  /* Da «Cerca nelle chat». Una chat: si apre. Un messaggio: si apre la sua
     chat e, appena i messaggi ci sono, si va lì SENZA scorrere (si arriva da
     fuori: partire dal fondo e risalire tutta la conversazione sarebbe solo
     strada) e il messaggio lampeggia come da «Cerca in chat». */
  const apriDaRicerca = (chat: Chat, idMessaggio?: string) => {
    (document.activeElement as HTMLElement | null)?.blur();
    setCercaTutteAperta(false);
    setSelectedChat(chat);
    setDaMostrare(idMessaggio ? { chatId: chat.id, id: idMessaggio } : null);
  };

  /* Bacheca: per tutti e due i ruoli — l'employer ci appende chi lavora con
     lui, il worker ci vede i lavori in cui è stato preso. La scheda attiva sta
     nell'URL (`?vista=`) e non in uno state: aprendo un profilo dal cartellino
     si esce dalla pagina, e al ritorno si deve ritrovare la bacheca. */
  const vista = searchParams.get('vista') === 'bacheca' ? 'bacheca' : 'chat';
  // Chat e Bacheca ricordano ognuna la sua posizione (5 dicembre).
  const rifScorrimento = useMemoriaScorrimento(vista);
  const cambiaVista = (v: string) =>
    setSearchParams(v === 'bacheca' ? { vista: 'bacheca' } : {}, { replace: true });
  const { data: cartellini = [] } = useCartellini(isEmployer ? user?.id : undefined);
  const cartellinoDaCompilare = compilaPer
    ? cartellini.find((c) => c.jobId === compilaPer.jobId && c.workerId === compilaPer.workerId) ?? null
    : null;
  const { data: lavori = [] } = useLavoriWorker(!isEmployer ? user?.id : undefined);

  /* LA STRISCIA IN TESTA ALLA CHAT porta dove serve (15 novembre, Tommaso):
     se c'è un cartellino (in prova, assunto, concluso) alla SUA scheda della
     bacheca — orari, paga, giorni —; se no all'annuncio. Per tutti e due i
     ruoli: l'employer il cartellino, il worker la scheda del lavoro. */
  // ⚠️ Del lavoro CORRENTE della chat: con una chat per coppia (15 novembre)
  // la stessa chat ha anche i cartellini dei lavori di prima.
  const cartellinoChat = isEmployer && selectedChat
    ? cartellini.find((c) => c.chatId === selectedChat.id && c.jobId === selectedChat.job_id) ?? null
    : null;
  const lavoroChat = !isEmployer && selectedChat
    ? lavori.find((l) => l.chatId === selectedChat.id && l.jobId === selectedChat.job_id) ?? null
    : null;
  /* LE PROPOSTE (24 dicembre): la card in chat, e il lavoro di cui parla una
     chat nata da «Richiama» con chi era da parte, che un annuncio non ce l'ha. */
  const { data: proposte = [] } = useProposte(user?.id);
  const propostaChat = selectedChat && !selectedChat.job_id ? proposte.find((p) => p.chatId === selectedChat.id) ?? null : null;
  const [schedaBachecaAperta, setSchedaBachecaAperta] = useState(false);
  const chiudiSchedaBacheca = () => {
    setSchedaBachecaAperta(false);
    rileggiStriscia.current();
  };
  /* L'icona del MESTIERE (dai tag dell'annuncio), non quella generica del
     negozio. I tag li hanno già cartellino e lavoro, e dal 7 dicembre la
     vista della lista (`job_tags`); se no si leggono dall'annuncio (una
     volta, in cache). Un annuncio che chi guarda non può leggere: resta la
     valigetta generica. */
  const { data: tagAnnuncio } = useQuery({
    queryKey: ['tag-annuncio', selectedChat?.job_id],
    queryFn: async () => {
      const { data, error } = await supabase.from('jobs').select('tags').eq('id', selectedChat!.job_id).maybeSingle();
      // Un errore di rete non è «nessun tag»: con `staleTime: Infinity` la
      // valigetta generica sarebbe rimasta per tutta la sessione.
      if (error) throw error;
      return (data?.tags as string[] | null) ?? [];
    },
    enabled: !!selectedChat?.job_id && !cartellinoChat && !lavoroChat && !selectedChat?.job?.tags,
    staleTime: Infinity,
  });
  const IconaLavoro = getJobIconFromTags(propostaChat?.tags ?? cartellinoChat?.tags ?? lavoroChat?.tags ?? selectedChat?.job?.tags ?? tagAnnuncio ?? []);
  /* Il pallino: qualcosa da decidere (employer: una data di fine passata) o
     da fare (worker: un lavoro da recensire). */
  const daFare = isEmployer
    ? cartellini.filter(eScaduto).length
    : lavori.filter((l) => l.stato === 'da-recensire').length +
      proposte.filter((p) => p.stato === 'attesa' && p.dataInizio >= oggiISO()).length;

  const apriChatDaBacheca = async (chatId: string) => {
    // Una chat appena nata (la prima proposta a chi era da parte) non è
    // ancora in memoria: si rilegge la lista prima di dire che non c'è.
    const chat = chats.find((c) => c.id === chatId) ?? (await refetchChats()).data?.find((c) => c.id === chatId);
    if (chat) setSelectedChat(chat);
    else toast.error('Chat non trovata');
  };

  // Una proposta accettata cambia il lavoro di cui parla la chat: la striscia
  // segue, anche se la chat era già aperta.
  useEffect(() => {
    if (!selectedChat) return;
    const fresca = chats.find((c) => c.id === selectedChat.id);
    if (fresca && fresca.job_id !== selectedChat.job_id) setSelectedChat(fresca);
  }, [chats, selectedChat]);

  // Handle URL param for direct chat open.
  // `location.key`: la pagina resta montata (layout/Schede.tsx), e tornare
  // sullo stesso «?chat=» di prima deve riaprirla anche se il testo
  // dell'indirizzo non è cambiato.
  useEffect(() => {
    const chatIdParam = searchParams.get('chat');
    if (chatIdParam && chats.length > 0) {
      const targetChat = chats.find(c => c.id === chatIdParam);
      if (targetChat) {
        setSelectedChat(targetChat);
      }
    }
  }, [searchParams, chats, location.key]);

  /* LA CHAT RESTA SOTTO IL PROFILO (15 novembre). Tommaso: «molti scatti
     quando si clicca sul profilo e si torna indietro». La chat stava a
     z-[60], SOPRA le pagine di dettaglio: aprendo un profilo andava chiusa,
     e al ritorno si riapriva da zero — rientrava scorrendo da destra MENTRE
     il profilo usciva verso destra, e ripartiva lo scorrimento dei messaggi.
     Ora sta a z-50, come i dettagli ma prima di loro nel documento: il
     profilo le scorre SOPRA e al ritorno la scopre ferma com'era, come in
     una pila di schermate vera. Si chiude solo quando Messaggi non è più
     SULLO SCHERMO (un'altra scheda della barra), PRIMA del disegno.
     «?chat=» nell'indirizzo resta, per il gesto «indietro» di Android. */
  useLayoutEffect(() => {
    if (visibile) return;
    setSelectedChat(null);
    setReplyingTo(null);
    setPendingAttachment(null);
    setAllegaAperta(false);
    setMenuMessaggio(null);
    setCercaAperta(false);
    setCercaTutteAperta(false);
    setSchedaBachecaAperta(false);
  }, [visibile]);

  /* La chat aperta per le notifiche (§28): le sue si segnano lette aprendola,
     e quelle che arrivano mentre la si guarda non fanno il toast. */
  useEffect(() => {
    const id = selectedChat?.id;
    if (!id || !user?.id) return;
    impostaChatAperta(id);
    segnaLetteDellaChat(id, user.id).then(() => queryClient.invalidateQueries({ queryKey: ['notifiche'] }));
    return () => impostaChatAperta(null);
  }, [selectedChat?.id, user?.id, queryClient]);

  // Messaggi nuovi in tempo reale → la lista delle chat si rilegge.
  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel(nomeCanale(`global-messages-${user.id}`))
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
        },
        (payload) => {
          // La lista va aggiornata SEMPRE, a ogni messaggio: cambiano ordine,
          // anteprima e contatore. Prima questa riga stava dentro l'if qui
          // sotto, quindi non scattava per i messaggi scritti da me ne' per
          // quelli ricevuti mentre ero dentro quella chat — e la lista si
          // riordinava solo al refresh della pagina.
          queryClient.invalidateQueries({ queryKey: ['chats'] });

          /* E nei messaggi della SUA chat, anche se è chiusa (5 dicembre):
             riaprendola c'è al primo fotogramma (il timbro dell'assunzione
             che la lista annunciava). Solo se quella chat è già in memoria:
             se no la si legge intera all'apertura. Segnata «vecchia» senza
             rileggerla: la rilegge chi la apre. Per la chat aperta lo fa
             anche il suo canale qui sotto: stesso id, nessun doppione. */
          const m = payload.new as Messaggio;
          if (m?.chat_id && queryClient.getQueryData(chiaveMessaggi(m.chat_id))) {
            inserisciMessaggio(queryClient, m.chat_id, { ...m, stato: undefined });
            queryClient.invalidateQueries({ queryKey: chiaveMessaggi(m.chat_id), refetchType: 'none' });
          }

          // L'avviso di un messaggio nuovo non sta più qui: è una notifica
          // (GestoreNotifiche, §28), con raggruppamento e tocco che porta alla chat.
        }
      )
      /* UN MESSAGGIO ELIMINATO da chi l'aveva scritto (7 dicembre), qui o
         sull'altro telefono: sparisce dalla chat, dall'anteprima della lista
         e dal centro notifiche. ⚠️ Supabase manda le cancellazioni SENZA
         filtro e con il solo id (non sa più di che chat era, e le regole di
         lettura non si possono controllare su una riga che non c'è): le
         riceve chiunque sia collegato, e la chat si trova per id. Per questo
         il canale della chat aperta, filtrato, non basta. */
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'messages' },
        (payload) => {
          const id = (payload.old as { id?: string } | null)?.id;
          if (!id) return;
          togliMessaggio(queryClient, id);
          queryClient.invalidateQueries({ queryKey: ['chats'] });
          queryClient.invalidateQueries({ queryKey: ['notifiche'] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, queryClient]);

  // Chat aperta: stato della candidatura + messaggi in tempo reale, scritti
  // direttamente nella cache di useMessaggi.
  useEffect(() => {
    const chatId = selectedChat?.id;
    const workerId = selectedChat?.worker_id;
    const jobId = selectedChat?.job_id;
    const userId = user?.id;

    // Cambiando chat non resta quella di prima: «Concludi» lavora sul suo id.
    setCandidaturaChat(null);
    if (!chatId || !userId) {
      setApplicationStatus(null);
      return;
    }

    let isMounted = true;

    const fetchApplicationStatus = async () => {
      if (!jobId || !workerId) {
        // Chat senza lavoro: non resta «Concludi» della chat di prima.
        setApplicationStatus(null);
        return;
      }
      // ⚠️ maybeSingle e non single: con zero righe single() dà 406 (§12).
      // Tipo generico finché le colonne `fine_…_il` non sono nei tipi.
      const { data: applicationData } = await (supabase as unknown as SupabaseClient)
        .from('applications')
        .select('id, status, updated_at, fine_segnalata_il, fine_rimandata_il')
        .eq('job_id', jobId)
        .eq('applicant_id', workerId)
        .maybeSingle();
      if (!isMounted) return;
      setApplicationStatus(applicationData?.status || null);
      setCandidaturaChat(applicationData ?? null);
    };
    fetchApplicationStatus();
    rileggiStriscia.current = fetchApplicationStatus;

    const channel = supabase
      .channel(nomeCanale(`messages-${chatId}`))
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'messages', filter: `chat_id=eq.${chatId}` },
        (payload) => {
          if (!isMounted) return;
          if (payload.eventType === 'INSERT') {
            // Se è un mio messaggio già comparso (stesso id), lo conferma.
            inserisciMessaggio(queryClient, chatId, { ...(payload.new as Messaggio), stato: undefined });
          } else if (payload.eventType === 'UPDATE') {
            aggiornaMessaggio(queryClient, chatId, payload.new.id as string, payload.new as Partial<Messaggio>);
          } else if (payload.eventType === 'DELETE' && payload.old?.id) {
            togliMessaggio(queryClient, payload.old.id as string);
          }
        }
      );
    /* LO STATO DELLA STRISCIA DAL VIVO (5 dicembre): assunto, concluso.
       Prima si leggeva solo aprendo la chat, e chi era dentro quando
       l'attività assumeva vedeva arrivare il timbro con la striscia ferma.
       Le regole di lettura valgono anche qui: solo le proprie candidature,
       o quelle ai propri annunci. */
    if (jobId) {
      channel.on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'applications', filter: `job_id=eq.${jobId}` },
        (payload) => {
          if (isMounted && payload.new?.applicant_id === workerId) fetchApplicationStatus();
        }
      );
    }
    channel.subscribe();

    // Col telefono in tasca il tempo reale si perde senza dirlo: tornando in
    // primo piano si rilegge (i messaggi li rilegge AggiornaDalVivo).
    const torna = () => document.visibilityState === 'visible' && fetchApplicationStatus();
    document.addEventListener('visibilitychange', torna);

    return () => {
      isMounted = false;
      supabase.removeChannel(channel);
      document.removeEventListener('visibilitychange', torna);
    };
  }, [selectedChat?.id, selectedChat?.job_id, selectedChat?.worker_id, user?.id, queryClient]);

  // Letti: i messaggi ricevuti nella chat aperta, una volta sola ciascuno —
  // all'apertura e quando ne arrivano di nuovi.
  const giaSegnatiLetti = useRef(new Set<string>());
  useEffect(() => {
    if (!selectedChat?.id || !user?.id) return;
    const ids = messages
      .filter((m) => !m.is_read && m.sender_id !== user.id && !giaSegnatiLetti.current.has(m.id))
      .map((m) => m.id);
    if (ids.length === 0) return;
    ids.forEach((id) => giaSegnatiLetti.current.add(id));
    supabase
      .from('messages')
      .update({ is_read: true })
      .in('id', ids)
      .then(({ error }) => {
        if (!error) queryClient.invalidateQueries({ queryKey: ['chats'] });
      });
  }, [messages, selectedChat?.id, user?.id, queryClient]);

  /* LO SCORRIMENTO: la chat si apre IN FONDO e ci resta (15 novembre).
     Tommaso: «entri in una chat, fa un piccolo scatto e ti porta da qualche
     parte a metà». Due difetti:
     - si andava in fondo in un `requestAnimationFrame`, cioè DOPO il primo
       disegno: un fotogramma in alto, poi il salto;
     - e soprattutto le FOTO: l'indirizzo firmato arriva dopo, l'immagine si
       carica dopo ancora, e ogni foto che compare allunga la conversazione
       SOPRA il punto in cui si era: il fondo scappava giù e si restava a metà.
     Ora la chat è «incollata» al fondo finché chi legge non sale da solo
     (oltre 80 px dal fondo): un ResizeObserver sul contenuto e sull'area la
     rimette in fondo a ogni cambio di misura — foto caricate, tastiera,
     messaggi nuovi — prima del disegno. All'apertura si va in fondo in un
     layout effect, prima del primo disegno. */
  const prevMessagesCountRef = useRef(0);
  const statoUltimo = messages[messages.length - 1]?.stato;
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const contenutoChatRef = useRef<HTMLDivElement>(null);
  const incollato = useRef(true);
  const ciSonoMessaggi = messages.length > 0;
  const inFondo = () => {
    const area = messagesContainerRef.current;
    if (area) area.scrollTop = area.scrollHeight;
  };

  // Aprendo una chat: incollata, e in fondo prima del primo disegno.
  useLayoutEffect(() => {
    incollato.current = true;
    prevMessagesCountRef.current = 0;
    inFondo();
  }, [selectedChat?.id, messaggiCaricati]);

  // Da «Cerca nelle chat»: appena ci sono i messaggi della chat, a quello
  // trovato. Chiusa la chat prima (o aperta un'altra), non serve più.
  useEffect(() => {
    if (!daMostrare) return;
    if (selectedChat?.id !== daMostrare.chatId) {
      setDaMostrare(null);
      return;
    }
    if (!messages.some((m) => m.id === daMostrare.id)) return;
    setDaMostrare(null);
    mostraMessaggio(daMostrare.id, { ritardo: 0, liscio: false });
  }, [daMostrare, selectedChat?.id, messages]);

  // Chi sale da solo si stacca; chi torna in fondo si riattacca.
  useEffect(() => {
    const area = messagesContainerRef.current;
    if (!area) return;
    const allo = () => {
      incollato.current = area.scrollHeight - area.scrollTop - area.clientHeight < 80;
    };
    area.addEventListener('scroll', allo, { passive: true });
    return () => area.removeEventListener('scroll', allo);
  }, [selectedChat?.id, visibile]);

  // Ogni cambio di misura (foto che arrivano, tastiera): se incollata, in fondo.
  useEffect(() => {
    const area = messagesContainerRef.current;
    const contenuto = contenutoChatRef.current;
    if (!area) return;
    const osservatore = new ResizeObserver(() => {
      if (incollato.current) inFondo();
    });
    osservatore.observe(area);
    if (contenuto) osservatore.observe(contenuto);
    return () => osservatore.disconnect();
  }, [selectedChat?.id, visibile, ciSonoMessaggi]);

  // Un messaggio nuovo: se è MIO si va sempre in fondo (anche da più su).
  useEffect(() => {
    if (messages.length === 0) {
      prevMessagesCountRef.current = 0;
      return;
    }
    const area = messagesContainerRef.current;
    const nuovi = messages.length > prevMessagesCountRef.current && prevMessagesCountRef.current > 0;
    const ultimoMio = messages[messages.length - 1]?.sender_id === user?.id;
    if (area && ((nuovi && ultimoMio) || statoUltimo === 'errore')) {
      // Anche quando l'ultimo messaggio NON PARTE: sotto la bolla compare
      // «Non inviato · Tocca per riprovare», e senza questo restava sotto il bordo.
      incollato.current = true;
      area.scrollTo({ top: area.scrollHeight, behavior: 'smooth' });
    }
    prevMessagesCountRef.current = messages.length;
  }, [messages, statoUltimo, user?.id]);

  /* UN ALLEGATO scelto dalla scheda «Allega»: una foto (scattata o dalla
     galleria) o un documento PDF. Si carica subito e resta «in attesa» sopra
     il campo finché non si preme Invia, così ci si può scrivere accanto. */
  const caricaAllegato = async (originale: File, tipo: TipoScelta) => {
    if (!user || !selectedChat) return;
    const documento = tipo === 'documento';
    if (documento ? !ePdf(originale) : !originale.type.startsWith('image/')) {
      toast.error(documento ? 'Si possono mandare solo PDF' : 'Solo immagini sono permesse', { duration: 1900 });
      return;
    }

    setUploadingImage(true);
    try {
      let file = originale;
      let filePath: string;
      if (documento) {
        if (file.size > MAX_BYTE_DOCUMENTO) {
          toast.error('Documento troppo grande (max 10 MB)', { duration: 1900 });
          return;
        }
        filePath = percorsoDocumento(selectedChat.id, user.id, file.name);
      } else {
        // Ridimensionata prima di partire (lib/foto.ts): una foto della
        // fotocamera passa da ~4 MB a ~250 KB.
        file = await ridimensionaFoto(originale);
        if (file.size > MAX_BYTE_FOTO) {
          toast.error('Immagine troppo grande (max 5MB)', { duration: 1500 });
          return;
        }
        filePath = `${selectedChat.id}/${user.id}/${Date.now()}.${file.name.split('.').pop()}`;
      }

      const { error: uploadError } = await supabase.storage
        .from('chat-attachments')
        .upload(filePath, file, documento ? { contentType: 'application/pdf' } : undefined);

      if (uploadError) throw uploadError;

      setPendingAttachment(filePath);
    } catch (error) {
      console.error('Error uploading attachment:', error);
      toast.error('Errore nel caricamento', { duration: 1500 });
    } finally {
      setUploadingImage(false);
    }
  };

  /* INVIO ISTANTANEO (Tommaso, 22 ottobre: «poco responsiva»). Prima il
     messaggio compariva solo dopo DUE viaggi di rete — il salvataggio e il
     ritorno col tempo reale — col testo fermo nel campo e la rotellina sul
     bottone. Ora compare subito, il campo si svuota subito, e l'orologio
     sulla bolla dice «in invio» finché il database non conferma. L'id lo
     generiamo noi: quando il messaggio torna col tempo reale ha lo stesso
     id, e prende il posto di quello istantaneo invece di raddoppiarlo. */
  const inviaAlDatabase = async (m: Messaggio) => {
    const { error } = await supabase.from('messages').insert({
      id: m.id,
      chat_id: m.chat_id,
      sender_id: m.sender_id,
      content: m.content,
      reply_to_id: m.reply_to_id,
      attachment_url: m.attachment_url,
    });
    // 23505 = c'è già: il primo tentativo era arrivato, si era perso solo la risposta.
    if (error && error.code !== '23505') {
      console.error('Error sending message:', error);
      aggiornaMessaggio(queryClient, m.chat_id, m.id, { stato: 'errore' });
      // Un blocco nato mentre la chat era aperta: si rilegge, e al posto del
      // campo compare la riga giusta (non si riprova all'infinito).
      if (erroreBloccato(error)) rileggiStatoBlocco(queryClient);
      return;
    }
    aggiornaMessaggio(queryClient, m.chat_id, m.id, { stato: undefined });
  };

  const handleSendMessage = () => {
    if ((!newMessage.trim() && !pendingAttachment) || !selectedChat || !user) return;
    const m: Messaggio = {
      id: crypto.randomUUID(),
      chat_id: selectedChat.id,
      sender_id: user.id,
      // Solo l'allegato: il testo è il suo segnaposto («📷 Foto», «📄 nome.pdf»).
      content: newMessage.trim() || (pendingAttachment ? segnapostoAllegato(pendingAttachment) : ''),
      created_at: new Date().toISOString(),
      is_read: false,
      reply_to_id: replyingTo?.id || null,
      attachment_url: pendingAttachment,
      reply_to: replyingTo,
      stato: 'invio',
    };
    inserisciMessaggio(queryClient, m.chat_id, m);
    setNewMessage('');
    setReplyingTo(null);
    setPendingAttachment(null);
    void inviaAlDatabase(m);
  };

  const riprovaMessaggio = (m: Messaggio) => {
    aggiornaMessaggio(queryClient, m.chat_id, m.id, { stato: 'invio' });
    void (vocaliDaCaricare.current.has(m.id) ? caricaVocaleEInvia(m) : inviaAlDatabase(m));
  };

  /* I VOCALI (15 novembre, `components/chat/Vocale.tsx`). La bolla compare
     SUBITO, con la rotellina, mentre il file sale; poi il messaggio va nel
     database. Il file resta in memoria finché non è salito: se il
     caricamento fallisce, «Tocca per riprovare» lo ricarica. */
  const vocaliDaCaricare = useRef(new Map<string, File>());
  const caricaVocaleEInvia = async (m: Messaggio) => {
    const file = vocaliDaCaricare.current.get(m.id);
    if (file && m.attachment_url) {
      const { error } = await supabase.storage
        .from('chat-attachments')
        .upload(m.attachment_url, file, { contentType: file.type, upsert: true });
      if (error) {
        console.error('[Politask] caricamento vocale', error);
        aggiornaMessaggio(queryClient, m.chat_id, m.id, { stato: 'errore' });
        return;
      }
      vocaliDaCaricare.current.delete(m.id);
    }
    await inviaAlDatabase(m);
  };
  const inviaVocale = (reg: Registrazione) => {
    if (!selectedChat || !user) return;
    const m: Messaggio = {
      id: crypto.randomUUID(),
      chat_id: selectedChat.id,
      sender_id: user.id,
      content: SEGNAPOSTO_VOCALE,
      created_at: new Date().toISOString(),
      is_read: false,
      reply_to_id: replyingTo?.id || null,
      attachment_url: percorsoVocale(selectedChat.id, user.id, reg.secondi, reg.picchi, reg.estensione),
      reply_to: replyingTo,
      stato: 'invio',
    };
    vocaliDaCaricare.current.set(m.id, reg.file);
    inserisciMessaggio(queryClient, m.chat_id, m);
    setReplyingTo(null);
    void caricaVocaleEInvia(m);
  };
  const vocaleRec = useVocale({ attivo: !!selectedChat && visibile, onPronto: inviaVocale });
  const registrando = vocaleRec.stato !== 'fermo';

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleReply = (msg: Message) => {
    setReplyingTo(msg);
  };
  const chiudiMenuMessaggio = useCallback(() => setMenuMessaggio(null), []);
  const chiudiMenuChat = useCallback(() => setMenuChat(null), []);
  /* Blocca dalla lista (tenendo premuta una chat), come in WhatsApp. Per
     sapere se dire «Sblocca» bastano i blocchi fatti da me. */
  const { data: mieiBlocchi = [] } = useMieiBlocchi();
  const bloccatiDaMe = useMemo(() => new Set(mieiBlocchi.map((b) => b.id)), [mieiBlocchi]);
  const [daBloccare, setDaBloccare] = useState<PersonaDaBloccare | null>(null);
  const bloccaDallaLista = (chat: Chat) => {
    const altro = chat.other_user;
    if (!altro?.id || !user) return;
    const nome = altro.full_name || 'Utente';
    if (bloccatiDaMe.has(altro.id)) {
      void sbloccaEDillo(queryClient, user.id, { id: altro.id, nome });
    } else {
      setDaBloccare({ id: altro.id, nome, ruolo: altro.id === chat.employer_id ? 'employer' : 'worker' });
    }
  };
  /* ELIMINA (7 dicembre): un messaggio partito chiede conferma, perché
     sparisce anche all'altro; uno «Non inviato» l'altro non l'ha mai visto,
     e se ne va subito, solo da qui. */
  const chiediEliminaMessaggio = (msg: Message) => {
    if (msg.stato === 'errore') {
      vocaliDaCaricare.current.delete(msg.id);
      togliMessaggio(queryClient, msg.id);
      return;
    }
    setDaEliminare(msg);
  };
  const copiaMessaggio = async (msg: Message) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      toast.success('Copiato', { duration: 1500 });
    } catch {
      toast.error('Non sono riuscito a copiare', { duration: 1900 });
    }
  };

  // Handle hiring worker (accepted -> hired) - use refs to avoid re-render loops
  const pendingHireRef = useRef(false);
  
  const handleHireWorker = async () => {
    if (!selectedChat || !user || pendingHireRef.current) return;
    pendingHireRef.current = true;

    // Capture values BEFORE any state changes
    const chatId = selectedChat.id;
    const jobId = selectedChat.job_id;
    const workerId = selectedChat.worker_id;
    const userId = user.id;

    // 1. Close dialog FIRST and wait for animation to complete
    setShowHireDialog(false);
    await new Promise(resolve => setTimeout(resolve, 150));
    setApplicationStatus('hired');

    try {
      /* ⚠️ ASPETTATO, non più «fire and forget»: subito dopo si apre il
         cartellino da compilare, e il cartellino lo crea il database (trigger
         `appendi_assunto`) proprio su questo cambio di stato. */
      const { error } = await supabase
        .from('applications')
        .update({ status: 'hired' })
        .eq('job_id', jobId)
        .eq('applicant_id', workerId);
      if (error) throw error;

      await supabase.from('messages').insert({
        chat_id: chatId,
        sender_id: userId,
        // Testo NEUTRO: in chat si riscrive per chi legge (lib/messaggiSistema.ts).
        content: MESSAGGIO_ASSUNZIONE,
        // Va marcato in SCRITTURA. La migration ha riempito le righe esistenti
        // confrontando il testo, ma quello e' un backfill una tantum: senza
        // questa riga ogni nuova assunzione tornerebbe indistinguibile da un
        // messaggio scritto da una persona.
        is_system: true,
      });

      /* Il flusso (Tommaso, 21 ottobre): dopo l'assunzione l'app fa compilare
         il cartellino — durata, paga, giorni. Prima qui si chiedeva solo se
         togliere l'annuncio dalla mappa: ora quella domanda sta nel modulo. */
      await queryClient.invalidateQueries({ queryKey: [CHIAVE_CARTELLINI] });
      setCompilaPer({ jobId, workerId });
      timbra('assunzione', 'Assunzione fatta');
    } catch (e) {
      console.error('Error hiring:', e);
      setApplicationStatus('accepted');
      if (erroreBloccato(e)) {
        rileggiStatoBlocco(queryClient);
        toast.error('Non puoi più assumere in questa conversazione');
      } else {
        toast.error('Errore nell\'assunzione');
      }
    } finally {
      queryClient.invalidateQueries({ queryKey: ['chats'] });
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      pendingHireRef.current = false;
    }
  };

  /* «HO FINITO» (23 dicembre): cosa può fare chi lavora, e se la fine è
     plausibile abbastanza da stare nella striscia (lib/fineLavoro.ts). */
  const nomeAltro = selectedChat?.other_user?.full_name || 'questa attività';
  const fineChat = fineDiChiLavora(
    {
      status: applicationStatus,
      fineSegnalataIl: candidaturaChat?.fine_segnalata_il,
      fineRimandataIl: candidaturaChat?.fine_rimandata_il,
      dataInizio: lavoroChat?.dataInizio,
    },
    nomeAltro
  );
  const hoFinitoInVista =
    !isEmployer && !!candidaturaChat && fineChat.puo &&
    finePlausibile({
      status: applicationStatus,
      aggiornataIl: candidaturaChat.updated_at,
      dataFine: lavoroChat?.dataFine ?? null,
      tags: lavoroChat?.tags ?? selectedChat?.job?.tags ?? tagAnnuncio ?? [],
    });
  const fineSegnalata = !!candidaturaChat?.fine_segnalata_il && applicationStatus !== 'completed';

  /* ---- LA CHAT ENTRA DA DESTRA ----
     Prima `if (selectedChat) return …` sostituiva lo schermo di colpo. Ora la
     chat è un pannello SOPRA la lista (che resta montata sotto): entra
     scorrendo da destra e al ritorno esce dallo stesso lato, come in ogni app
     di messaggi. È un'animazione che accompagna un gesto (§12). Animazione
     nativa e non framer: dentro le pagine `AnimatePresence initial={false}`
     spegne gli ingressi (§12). */
  const pannelloChat = useRef<HTMLDivElement>(null);
  const chiusuraInCorso = useRef(false);
  const movimentoRidotto = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  useLayoutEffect(() => {
    const el = pannelloChat.current;
    if (!el || !selectedChat?.id || movimentoRidotto()) return;
    el.animate([{ transform: 'translateX(100%)' }, { transform: 'none' }], {
      duration: 280,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    });
  }, [selectedChat?.id]);

  // Il profilo dell'altra persona si legge mentre si chatta: aprirlo dalla
  // testata è immediato (hooks/useProfiloPubblico.ts).
  const altroId = selectedChat?.other_user?.id;
  useEffect(() => {
    if (!altroId) return;
    const t = window.setTimeout(() => precaricaProfiloPubblico(queryClient, altroId), 600);
    return () => window.clearTimeout(t);
  }, [altroId, queryClient]);

  // Un account ELIMINATO resta come profilo anonimo (migration
  // 20261121120000): la chat si legge ancora, ma non gli si scrive più — il
  // database rifiuterebbe il messaggio. Al posto del campo, una riga.
  const { data: altroEliminato = false } = useQuery({
    queryKey: ['account-eliminato', altroId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('eliminato_il')
        .eq('id', altroId!)
        .maybeSingle();
      if (error) return false; // database senza la colonna: come prima
      return !!data?.eliminato_il;
    },
    enabled: !!altroId,
    staleTime: 5 * 60_000,
  });

  /* BLOCCA (4 dicembre): 'io' = l'ho bloccata io, 'altro' = mi ha bloccato.
     In tutti e due i casi il database rifiuta i messaggi e «Assumi»: al
     posto del campo, una riga. A chi è bloccato non si dice chi ha bloccato
     chi, solo che lì non si scrive più. */
  const chiamateAttive = useChiamateAttive();
  const { data: statoBlocco = null } = useStatoBlocco(altroId, { dalVivo: visibile });
  const [sbloccando, setSbloccando] = useState(false);

  /* Il profilo dell'altra persona, aperto dalla chat: prima si segna la chat
     nell'indirizzo di Messaggi, così «indietro» la ritrova aperta. */
  const apriProfiloDallaChat = () => {
    if (!selectedChat) return;
    navigate(`/messaggi?chat=${selectedChat.id}${vista === 'bacheca' ? '&vista=bacheca' : ''}`, { replace: true });
    navigate(`/profile/${selectedChat.other_user?.id}`);
  };

  /** La cornetta nella testata. ⚠️ Dentro il tocco: suono e microfono lo chiedono. */
  const chiamaAltro = () => {
    const altro = selectedChat?.other_user;
    if (!selectedChat || !altro) return;
    // Già in chiamata: la cornetta ci riporta lì.
    if (statoChiamata().fase !== 'libera') return riduci(false);
    void avviaChiamata({
      chatId: selectedChat.id,
      altro: { id: altro.id, nome: altro.full_name || 'questa persona', avatar: altro.avatar_url ?? null },
      lavoro: selectedChat.job?.title ?? null,
    });
  };

  const chiudiChat = () => {
    const fine = () => {
      chiusuraInCorso.current = false;
      setSelectedChat(null);
      setReplyingTo(null);
      setPendingAttachment(null);
      setApplicationStatus(null);
      /* ⚠️ La linguetta da cui si era aperta la chat resta (18 dicembre).
         Dalla Bacheca → lavoro → «Scrivi a…» → Indietro si tornava sulle
         Chat: l'indirizzo perdeva `?vista=bacheca`. Anche passando dal
         profilo (sopra, `?chat=` tiene la vista). */
      navigate(vista === 'bacheca' ? '/messaggi?vista=bacheca' : '/messaggi', { replace: true });
    };
    const el = pannelloChat.current;
    if (!el || movimentoRidotto()) return fine();
    if (chiusuraInCorso.current) return;
    chiusuraInCorso.current = true;
    const uscita = el.animate([{ transform: 'none' }, { transform: 'translateX(100%)' }], {
      duration: 200,
      easing: 'cubic-bezier(0.4, 0, 1, 1)',
      fill: 'forwards',
    });
    uscita.onfinish = fine;
  };

  // L'annuncio di cui si parla, riaperto dal titolo in testa alla chat.
  const [annuncioChat, setAnnuncioChat] = useState<Job | null>(null);
  const apriAnnuncio = async () => {
    if (!selectedChat?.job_id) return;
    const { data, error } = await supabase
      .from('jobs')
      .select('*, profiles(full_name, avatar_url, address_text, photos, tipo_employer, piva_verificata, identita_verificata)')
      .eq('id', selectedChat.job_id)
      .maybeSingle();
    if (error || !data) {
      toast.error('Annuncio non più disponibile', { duration: 1500 });
      return;
    }
    setAnnuncioChat({ ...data, tags: data.tags || [] } as unknown as Job);
  };

  // Chat detail view
  const vistaChat = selectedChat && visibile ? (
      // Sopra la barra in basso (z-[49]) e SOTTO le pagine di dettaglio
      // (z-50, ma dopo nel documento): vedi «la chat resta sotto il profilo».
      <div
        ref={pannelloChat}
        // Dentro la chat il trascinamento orizzontale non cambia scheda
        // (layout/Schede.tsx).
        data-senza-swipe-tab
        data-chat-aperta={selectedChat.id}
        className="fixed inset-0 z-50 flex flex-col bg-background pt-[env(safe-area-inset-top,0px)]"
        style={{ height: '100dvh' }}
      >
        {/* LA TESTATA (15 novembre). Tommaso: «la lente piccolina e grigia,
            il tasto indietro gigante, la foto profilo più piccola: bisogna
            trovare una quadra», e prepararsi al vocale in basso.
            Un modulo solo, 48 px, sopra e sotto: freccia (tessera), foto
            (era 40), e in basso allega, campo e invio. La lente è un'icona
            di testata come la campanella delle altre pagine: 28 px nel
            colore del ruolo, bersaglio da 44.
            Il titolo dell'annuncio e l'azione (Assumi / Concludi / lo stato)
            scendono in una STRISCIA sotto, come in Vinted, Subito, Airbnb:
            nelle chat di un marketplace la cosa di cui si parla sta sotto
            la persona, con la sua azione. Prima stavano tutti in una riga, e
            al titolo restavano ~120 px («cameriere per sab…»). */}
        <header className="shrink-0 bg-background px-4 pb-2 pt-8">
          <div className="flex min-h-14 items-center gap-3">
            <TesseraIndietro onClick={chiudiChat} />
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-3 text-left transition-opacity active:opacity-70"
              onClick={apriProfiloDallaChat}
              aria-label={`Profilo di ${selectedChat.other_user?.full_name || 'utente'}`}
            >
              <Avatar seme={selectedChat.other_user?.id} className="h-12 w-12 shrink-0">
                <AvatarImage src={selectedChat.other_user?.avatar_url || undefined} />
                <AvatarFallback className={`${theme.accentBg} ${theme.primaryText}`}>
                  {(selectedChat.other_user?.full_name || 'U')[0].toUpperCase()}
                </AvatarFallback>
              </Avatar>
              {/* Su due righe se serve: con la cornetta restano ~145 px. */}
              <span className="nome-chat line-clamp-2 min-w-0 flex-1 text-lg leading-tight">
                {selectedChat.other_user?.full_name || 'Utente'}
              </span>
            </button>
            {/* CHIAMARE (24 dicembre): solo con le chiamate configurate, e non
                fra persone bloccate. Chi non le vuole le spegne, e chi non ha
                ancora risposto non si può chiamare: lo decide il database. */}
            {chiamateAttive && !statoBlocco && !altroEliminato && selectedChat.other_user && (
              <button
                type="button"
                onClick={chiamaAltro}
                aria-label={`Chiama ${selectedChat.other_user.full_name || 'questa persona'}`}
                className="-mr-3 flex h-11 w-11 shrink-0 items-center justify-center transition-transform active:scale-90"
              >
                <TelefonoIcon className={cn('h-7 w-7', isEmployer ? 'text-employer' : 'text-primary')} />
              </button>
            )}
            {/* «Cerca in chat»: messaggi, foto e documenti. */}
            <button
              type="button"
              onClick={() => setCercaAperta(true)}
              aria-label="Cerca in chat"
              className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center transition-transform active:scale-90"
            >
              <SearchIcon className={cn('h-7 w-7', isEmployer ? 'text-employer' : 'text-primary')} />
            </button>
          </div>
        </header>

        {/* LA STRISCIA DEL LAVORO: di che lavoro si parla, con l'icona del
            mestiere. Toccandola: la scheda della bacheca se c'è un
            cartellino, se no l'annuncio. A destra l'azione o lo stato. */}
        <div className="flex shrink-0 items-center gap-3 px-4 pb-2.5 pt-1">
          <button
            type="button"
            onClick={() => (cartellinoChat || lavoroChat ? setSchedaBachecaAperta(true) : apriAnnuncio())}
            disabled={!selectedChat.job?.title && !cartellinoChat && !lavoroChat}
            className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 text-left transition-opacity active:opacity-60"
          >
            <IconaLavoro className="h-6 w-6 shrink-0 text-ink" />
            {/* Un annuncio eliminato lascia la chat senza lavoro: lo si dice,
                e niente freccetta, che non porterebbe da nessuna parte. */}
            <span className={cn('line-clamp-2 min-w-0 text-[14px] leading-snug', selectedChat.job_id || propostaChat ? 'text-ink' : 'text-ink-soft')}>
              {selectedChat.job_id
                ? selectedChat.job?.title || 'Annuncio'
                : propostaChat
                  ? `Proposta: ${propostaChat.titolo}`
                  : 'Annuncio eliminato'}
            </span>
            {selectedChat.job_id && <FreccettaIcon className="h-4 w-4 shrink-0 text-ink-soft" />}
          </button>

          {/* Assumi: l'employer, a candidatura accettata (in colloquio).
              `theme.btnFilled`: fondo e testo del ruolo insieme (§5). */}
          {/* Misura intera (44 px) dal 23 dicembre: chi ha fatto la prima
              assunzione vera non l'aveva visto. */}
          {isEmployer && applicationStatus === 'accepted' && !statoBlocco && !fineSegnalata && (
            <Button className={cn('shrink-0', theme.btnFilled)} onClick={() => setShowHireDialog(true)}>
              <SpuntaIcon className="mr-1 h-4 w-4" />
              <span>Assumi</span>
            </Button>
          )}

          {/* Concludi: gemello di «Assumi», pieno TENUE nel verde di
              «Assunto» (chiude un lavoro, non è l'azione principale). */}
          {isEmployer && fineSegnalata && (
            <Button size="sm" className={cn('shrink-0', theme.btnFilled)} onClick={() => setShowCompleteDialog(true)}>
              È finito?
            </Button>
          )}
          {isEmployer && applicationStatus === 'hired' && !fineSegnalata && (
            <Button
              size="sm"
              className="shrink-0 bg-success-soft text-success-soft-foreground hover:bg-success-soft/80"
              onClick={() => setShowCompleteDialog(true)}
            >
              <SpuntaIcon className="mr-1 h-4 w-4" />
              <span>Concludi</span>
            </Button>
          )}

          {hoFinitoInVista ? (
            <Button size="sm" className={cn('shrink-0', theme.btnFilled)} onClick={() => setMostraHoFinito(true)}>
              Ho finito
            </Button>
          ) : !isEmployer && fineSegnalata ? (
            <span className="w-[88px] shrink-0 text-right text-[12px] leading-tight text-ink-soft">Aspetta la conferma</span>
          ) : (
            !isEmployer && applicationStatus === 'hired' && <StatusBadge stato="hired" />
          )}
          {applicationStatus === 'completed' && <StatusBadge stato="completed" />}
        </div>
        {/* La linea disegnata, A CAVALLO del bordo dell'area dei messaggi
            (`.linea-a-cavallo` in index.css): le bolle passano sotto il tratto. */}
        <div aria-hidden="true" className="linea-a-cavallo z-20 h-0 shrink-0" />

        {/* Messages area - stile WhatsApp: i messaggi partono dall'alto; lo scroll
            va in fondo (messaggio più recente) all'apertura e sui nuovi messaggi via JS */}
        <main
          ref={messagesContainerRef}
          className="flex-1 overflow-y-auto overscroll-contain px-4 flex flex-col"
          style={{
            WebkitOverflowScrolling: 'touch'
          }}
        >
          {messaggiCaricati && messages.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <p className="text-muted-foreground text-sm">
                Inizia la conversazione...
              </p>
            </div>
          ) : (
            /* La conversazione parte dall'ALTO (Tommaso, 30 novembre: «i
               messaggi quando la chat è vuota vengono scritti in basso invece
               che in alto»). Da ottobre stava in fondo (`mt-auto`), come
               WhatsApp e Telegram; dall'alto è come iMessage. Quando i
               messaggi riempiono lo schermo non cambia niente: si resta
               incollati al fondo (`incollato`). */
            <div ref={contenutoChatRef} className="pb-3 pt-1">
              {righe.map(({ m: msg, uscente }, i) => {
                /* Con un messaggio che sta USCENDO (`UscitaMessaggio`):
                   - la forma delle bolle (gruppi) la decidono solo i messaggi
                     che restano: chi resta prende subito la forma finale;
                   - il separatore del giorno invece resta dov'era: se il
                     giorno ha altri messaggi, sta fuori dal messaggio che
                     esce (e non salta sotto di lui); se era l'unico, se ne
                     va con lui. */
                const vero = (j: number, passo: number) => {
                  for (let k = j + passo; k >= 0 && k < righe.length; k += passo) if (!righe[k].uscente) return righe[k].m;
                  return undefined;
                };
                const prec = righe[i - 1]?.m;
                const nuovoGiorno = !prec || chiaveGiorno(prec.created_at) !== chiaveGiorno(msg.created_at);
                /* Stesso gruppo = stessa persona, stesso giorno, a meno di
                   5 minuti: le bolle si stringono e solo l'ultima ha l'angolo
                   dal lato di chi parla. */
                const stessoGruppo = (a?: Message, b?: Message) =>
                  !!a && !!b && !a.is_system && !b.is_system &&
                  a.sender_id === b.sender_id &&
                  chiaveGiorno(a.created_at) === chiaveGiorno(b.created_at) &&
                  Math.abs(new Date(b.created_at).getTime() - new Date(a.created_at).getTime()) < 5 * 60_000;
                const precGruppo = uscente ? prec : vero(i, -1);
                const succGruppo = uscente ? righe[i + 1]?.m : vero(i, 1);
                const succ = righe[i + 1]?.m;
                const separatoreResta = uscente && !!succ && chiaveGiorno(succ.created_at) === chiaveGiorno(msg.created_at);

                const separatore = nuovoGiorno && (
                  <div role="separator" className="flex items-center gap-3 pb-1 pt-4">
                    <span aria-hidden="true" className="linea-divisoria-sopra h-0 flex-1" />
                    <span className="text-xs font-medium text-ink-soft first-letter:uppercase">
                      {etichettaGiorno(msg.created_at)}
                    </span>
                    <span aria-hidden="true" className="linea-divisoria-sopra h-0 flex-1" />
                  </div>
                );

                if (msg.is_system) {
                  /* I messaggi dell'app come TIMBRO, non come bolla: non li ha
                     scritti nessuno dei due. L'assunzione nel verde di
                     «Assunto», con la valigetta: è il momento da ritrovare
                     scorrendo. Il testo è scritto per chi legge. */
                  const proposta = msg.proposta_id ? proposte.find((p) => p.id === msg.proposta_id) : undefined;
                  const tipo = tipoDiSistema(msg.content);
                  /* La risposta a una proposta sta già scritta sulla sua card:
                     se è proprio la riga dopo, il timbro la ripeterebbe. Con
                     dei messaggi in mezzo resta, dice quando è arrivata. */
                  if (!nuovoGiorno && prec?.proposta_id && /^Proposta (accettata|rifiutata):/.test(msg.content)) return null;
                  const Icona =
                    tipo === 'assunzione' ? GenericoIcon : tipo === 'chiusura' ? OrologioIcon : tipo === 'lavoro' ? AnnunciIcon : tipo === 'proposta' ? CalendarioIcon : tipo === 'chiamata' ? TelefonoIcon : InfoIcon;
                  /* La proposta è una card, dal lato di chi l'ha mandata: è
                     dell'attività, e ci si risponde da qui. */
                  const timbro = proposta ? (
                      <div className={cn('flex py-2', proposta.employerId === user?.id ? 'justify-end' : 'justify-start')}>
                        <div className="w-[88%]">
                          <CartaProposta proposta={proposta} mia={proposta.employerId === user?.id} dove="chat" />
                        </div>
                      </div>
                  ) : (
                      <div className="flex justify-center py-2">
                        <span
                          className={cn(
                            'sagoma-chip inline-flex max-w-[88%] items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium',
                            tipo === 'assunzione'
                              ? 'bg-success-soft text-success-soft-foreground'
                              : 'bg-paper-sunken text-ink-soft'
                          )}
                        >
                          <Icona className="h-4 w-4 shrink-0" />
                          <span>{testoDiSistema(msg.content, { isEmployer, nomeAltro: selectedChat.other_user?.full_name, mio: msg.sender_id === user?.id })}</span>
                        </span>
                      </div>
                  );
                  return (
                    <Fragment key={msg.id}>
                      {uscente ? (
                        <>
                          {separatoreResta && separatore}
                          <UscitaMessaggio mio={false}>
                            {!separatoreResta && separatore}
                            {timbro}
                          </UscitaMessaggio>
                        </>
                      ) : (
                        <>
                          {separatore}
                          {timbro}
                        </>
                      )}
                    </Fragment>
                  );
                }

                const mio = msg.sender_id === user?.id;
                const bolla = (
                  <MessageBubble
                    message={msg}
                    isOwn={mio}
                    isEmployer={isEmployer}
                    onReply={handleReply}
                    onMenu={apriMenuMessaggio}
                    continuaGruppo={!nuovoGiorno && stessoGruppo(precGruppo, msg)}
                    chiudeGruppo={!stessoGruppo(msg, succGruppo)}
                    onRiprova={riprovaMessaggio}
                    onApriFoto={(m) => setFotoAperta(m.id)}
                  />
                );
                return (
                  <Fragment key={msg.id}>
                    {uscente ? (
                      <>
                        {separatoreResta && separatore}
                        <UscitaMessaggio mio={mio}>
                          {!separatoreResta && separatore}
                          {bolla}
                        </UscitaMessaggio>
                      </>
                    ) : (
                      <>
                        {separatore}
                        {bolla}
                      </>
                    )}
                  </Fragment>
                );
              })}
            </div>
          )}
        </main>

        {/* A chi si sta rispondendo: una riga sopra il campo, col filo del
            ruolo a sinistra come la citazione dentro la bolla. */}
        {replyingTo && (
          <div className="linea-a-cavallo flex shrink-0 items-center gap-3 px-4 py-2">
            <div className={cn('min-w-0 flex-1 border-l-2 pl-2.5', isEmployer ? 'border-employer-800' : 'border-primary-strong')}>
              <p className={cn('text-xs font-medium', theme.primaryText)}>
                {replyingTo.sender_id === user?.id ? 'Rispondi a te stesso' : `Rispondi a ${selectedChat.other_user?.full_name || 'Utente'}`}
              </p>
              <p className="truncate text-sm text-ink-soft">{etichettaMessaggio(replyingTo)}</p>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setReplyingTo(null)} className="h-9 w-9 shrink-0" aria-label="Annulla la risposta">
              <XIcon className="h-4 w-4" />
            </Button>
          </div>
        )}

        {/* L'allegato in attesa: la foto in piccolo, o il nome del documento. */}
        {pendingAttachment && (
          <div className="linea-a-cavallo flex shrink-0 items-center gap-3 px-4 py-2">
            {tipoAllegato(pendingAttachment) === 'documento' ? (
              <>
                <DocumentoIcon className={cn('h-8 w-8 shrink-0', theme.primaryText)} />
                <p className="min-w-0 flex-1 truncate text-sm text-ink">{nomeAllegato(pendingAttachment)}</p>
              </>
            ) : (
              <>
                {pendingAttachmentUrl && <img src={pendingAttachmentUrl} alt="Allegato" className="h-12 w-12 rounded-lg object-cover" />}
                <p className="flex-1 text-sm text-ink-soft">Foto pronta da inviare</p>
              </>
            )}
            <Button variant="ghost" size="icon" onClick={() => setPendingAttachment(null)} className="h-9 w-9 shrink-0" aria-label="Togli l'allegato">
              <XIcon className="h-4 w-4" />
            </Button>
          </div>
        )}

        {/* Message input - shrink-0 stays at bottom, never compressed */}
        {altroEliminato ? (
          <p
            className="linea-a-cavallo shrink-0 bg-background px-4 pt-3 text-center text-sm text-ink-soft"
            style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 16px)' }}
          >
            Questo account è stato eliminato: non puoi più scrivergli.
          </p>
        ) : statoBlocco ? (
          <div
            className="linea-a-cavallo flex shrink-0 flex-col items-center gap-1 bg-background px-4 pt-3 text-center text-sm text-ink-soft"
            style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 16px)' }}
          >
            {statoBlocco === 'io' ? (
              <>
                {/* Il nome in fondo: «Marco T.» finisce già col punto. */}
                <p>Non potete più scrivervi: hai bloccato {selectedChat.other_user?.full_name || 'questa persona'}</p>
                <button
                  type="button"
                  disabled={sbloccando || !user || !altroId}
                  onClick={async () => {
                    if (!user || !altroId) return;
                    setSbloccando(true);
                    await sbloccaEDillo(queryClient, user.id, { id: altroId, nome: selectedChat.other_user?.full_name || 'Utente' });
                    setSbloccando(false);
                  }}
                  className={cn("min-h-[44px] px-3 font-medium active:opacity-60 disabled:opacity-60", theme.primaryText)}
                >
                  Sblocca
                </button>
              </>
            ) : (
              <p className="py-3">Non puoi più scrivere in questa conversazione.</p>
            )}
          </div>
        ) : (
          <div
            className="linea-a-cavallo shrink-0 bg-background px-4 pt-3"
            style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 16px)' }}
          >
            <div className="flex items-center gap-2">
              {registrando ? (
                /* Mentre si registra, al posto di allega + campo: il tempo e
                   «‹ Scorri per annullare», o (bloccato) cestino e onda. */
                <BarraRegistrazione
                  stato={vocaleRec.stato}
                  secondi={vocaleRec.secondi}
                  livelli={vocaleRec.livelli}
                  spinta={vocaleRec.spinta}
                  onAnnulla={vocaleRec.annulla}
                />
              ) : (
                <>
                  {/* Allegato e invio sono due tessere gemelle ai lati del campo.
                      L'allegato apre la scheda «Allega»: scatta, galleria, documento. */}
                  <Tessera
                    icona={uploadingImage ? Ventose : ImmaginiIcon}
                    classeIcona={uploadingImage ? "animate-spin" : undefined}
                    etichetta="Allega"
                    onClick={() => setAllegaAperta(true)}
                    disabled={uploadingImage}
                  />

                  <Input
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder="Scrivi un messaggio..."
                    className="flex-1 rounded-full h-12 text-base"
                  />
                </>
              )}
              {/* A destra, una tessera sola che cambia (15 novembre):
                  - c'è del testo o un allegato → INVIO;
                  - campo vuoto → il MICROFONO (tieni premuto: `Vocale.tsx`),
                    come in WhatsApp e Telegram. Prima a campo vuoto c'era
                    l'invio SPENTO: un bottone che non faceva niente;
                  - vocale bloccato → INVIO del vocale.
                  L'invio è una TESSERA (ui/Tessera): la coppia fondo+icona la
                  decide lei, niente `bg-` scritti a mano (§5). */}
              {vocaleRec.stato === 'bloccato' ? (
                <Tessera icona={InvioIcon} etichetta="Invia il vocale" onClick={vocaleRec.invia} />
              ) : !newMessage.trim() && !pendingAttachment && registrazioneDisponibile() ? (
                <TastoMicrofono stato={vocaleRec.stato} spinta={vocaleRec.spinta} gestori={vocaleRec.gestori} />
              ) : (
                <Tessera
                  icona={InvioIcon}
                  etichetta="Invia"
                  onClick={handleSendMessage}
                  disabled={!newMessage.trim() && !pendingAttachment}
                  spenta={!newMessage.trim() && !pendingAttachment}
                />
              )}
            </div>
          </div>
        )}
        
        <CercaInChat
          aperta={cercaAperta}
          messaggi={messages}
          mioId={user?.id}
          nomeAltro={selectedChat.other_user?.full_name || 'Utente'}
          isEmployer={isEmployer}
          onChiudi={() => setCercaAperta(false)}
          onVai={vaiAlMessaggio}
          onApriFoto={setFotoAperta}
        />
        <FotoATuttoSchermo
          foto={fotoChat}
          apertaSu={fotoAperta}
          mioId={user?.id}
          nomeAltro={selectedChat.other_user?.full_name || 'Utente'}
          onChiudi={chiudiFoto}
          onMostraInChat={(id) => {
            setFotoAperta(null);
            vaiAlMessaggio(id);
          }}
        />
        <SchedaAllega aperta={allegaAperta} onChiudi={() => setAllegaAperta(false)} onFile={caricaAllegato} />
        <MenuContestuale
          ancora={menuMessaggio?.ancora ?? null}
          onChiudi={chiudiMenuMessaggio}
          voci={[
            // Non a un messaggio «Non inviato»: per l'altro non esiste.
            ...(menuMessaggio?.msg.stato
              ? []
              : [{
                  chiave: 'rispondi',
                  testo: 'Rispondi',
                  icona: <RispondiIcon className="h-5 w-5" />,
                  onScegli: () => menuMessaggio && handleReply(menuMessaggio.msg),
                }]),
            // Copia solo se c'è del testo scritto (non il segnaposto di una foto).
            ...(menuMessaggio?.msg.content && !eSegnaposto(menuMessaggio.msg.content)
              ? [{ chiave: 'copia', testo: 'Copia', icona: <CopiaIcon className="h-5 w-5" />, onScegli: () => copiaMessaggio(menuMessaggio.msg) }]
              : []),
            // Segnala: solo i messaggi dell'altro, scritti da una persona.
            ...(menuMessaggio && menuMessaggio.msg.sender_id !== user?.id && !menuMessaggio.msg.is_system && !menuMessaggio.msg.nascosto_il
              ? [{ chiave: 'segnala', testo: 'Segnala', icona: <SegnalaIcon className="h-5 w-5" />, onScegli: () => setSegnalaMessaggio(menuMessaggio.msg) }]
              : []),
            // Elimina: solo i propri, mai un timbro. Per tutti e due (7 dicembre).
            ...(menuMessaggio && menuMessaggio.msg.sender_id === user?.id && !menuMessaggio.msg.is_system
              ? [{ chiave: 'elimina', testo: 'Elimina', icona: <BidoneIcon className="h-5 w-5" />, onScegli: () => chiediEliminaMessaggio(menuMessaggio.msg) }]
              : []),
          ]}
        />
        <FinestraEliminaMessaggio
          messaggio={daEliminare}
          nomeAltro={selectedChat.other_user?.full_name || 'questa persona'}
          onChiudi={() => setDaEliminare(null)}
        />
        <SchedaSegnala
          aperta={!!segnalaMessaggio}
          onChiudi={() => setSegnalaMessaggio(null)}
          tipo="messaggio"
          oggettoId={segnalaMessaggio?.id ?? ''}
          descrizione={`un messaggio di ${selectedChat.other_user?.full_name || 'questa persona'}`}
        />

        {/* Dialog: Hire confirmation */}
        <Dialog open={showHireDialog} onOpenChange={setShowHireDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Assumere {selectedChat.other_user?.full_name || 'questa persona'}?</DialogTitle>
              <DialogDescription>
                Per «{selectedChat.job?.title || 'questo lavoro'}». Dopo puoi segnare giorni e paga, e togliere l'annuncio dalla mappa.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowHireDialog(false)}>
                Annulla
              </Button>
              <Button
                onClick={handleHireWorker}
                className={cn(theme.btnFilled, theme.btnFilledHover)}
              >
                Assumi
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        
        {/* Concludi, o la risposta a chi ha detto «ho finito». */}
        <FinestraConcludi
          lavoro={
            showCompleteDialog && candidaturaChat
              ? {
                  applicationId: candidaturaChat.id,
                  nome: selectedChat.other_user?.full_name || 'questa persona',
                  mestiere: selectedChat.job?.title || 'Lavoro',
                  status: applicationStatus === 'accepted' ? 'accepted' : 'hired',
                  dataInizio: cartellinoChat?.dataInizio ?? null,
                  dataFine: cartellinoChat?.dataFine ?? null,
                  fineSegnalataIl: candidaturaChat.fine_segnalata_il,
                }
              : null
          }
          onChiudi={() => setShowCompleteDialog(false)}
          onFatto={(esito) => {
            if (esito === 'concluso') setApplicationStatus('completed');
            else setCandidaturaChat((c) => (c ? { ...c, fine_segnalata_il: null } : c));
          }}
        />
        <FinestraHoFinito
          lavoro={
            mostraHoFinito && candidaturaChat
              ? {
                  applicationId: candidaturaChat.id,
                  attivita: nomeAltro,
                  status: applicationStatus === 'hired' ? 'hired' : 'accepted',
                  rimandata: !!candidaturaChat.fine_rimandata_il,
                }
              : null
          }
          onChiudi={() => setMostraHoFinito(false)}
          onFatto={(esito) => {
            // Subito, senza aspettare il tempo reale: la striscia cambia.
            if (esito === 'concluso') setApplicationStatus('completed');
            setCandidaturaChat((c) => (c ? { ...c, fine_segnalata_il: new Date().toISOString() } : c));
          }}
        />

        <JobDetailsSheet
          job={annuncioChat}
          isOpen={!!annuncioChat}
          onClose={() => setAnnuncioChat(null)}
          showMiniMap
          sopraChat
        />

        {/* Dalla striscia: la scheda della bacheca di QUESTO lavoro. */}
        {isEmployer ? (
          <SchedaCartellino
            cartellino={schedaBachecaAperta ? cartellinoChat : null}
            sopraChat
            onClose={chiudiSchedaBacheca}
            onApriChat={() => setSchedaBachecaAperta(false)}
          />
        ) : (
          <SchedaLavoro
            lavoro={schedaBachecaAperta ? lavoroChat : null}
            sopraChat
            onClose={chiudiSchedaBacheca}
            onApriChat={() => setSchedaBachecaAperta(false)}
            onRecensisci={(l) => {
              setSchedaBachecaAperta(false);
              apriRecensione({
                applicationId: l.applicationId,
                jobId: l.jobId,
                employerId: l.employerId,
                employerName: l.attivita,
                jobTitle: l.ruolo,
              });
            }}
          />
        )}

        {/* Dopo l'assunzione: «Compila il cartellino», sopra la chat.
            Sempre montata: chiudendo scende (hooks/useUltimoAperto). */}
        <SchedaCartellino
          cartellino={cartellinoDaCompilare ?? null}
          compila
          sopraChat
          onClose={() => setCompilaPer(null)}
          onApriChat={() => setCompilaPer(null)}
        />
      </div>
  ) : null;

  // Chats list view
  const listaChat = (
    <>
           {loading ? (
             <ChatListSkeleton count={5} />
           ) : inLista.length === 0 ? (
             <div className="flex flex-col items-center justify-center py-12">
               <CartaCard seme="messaggi-vuoti" className="p-8 text-center max-w-sm animate-scale-in">
                 <TesseraIcona icona={MessaggiIcon} misura="lg" className="mx-auto mb-4" />
                 <h2 className="titolo-vuoto mb-2">Nessun messaggio</h2>
                 <p className="text-muted-foreground text-sm">
                   Quando contatterai un employer o riceverai messaggi, appariranno qui.
                 </p>
              </CartaCard>
            </div>
           ) : (
             /* RIGHE PIATTE, non card (Tommaso, 22 ottobre). Le card sono per
                gli OGGETTI da scegliere (annunci, cartellini); le chat sono
                conversazioni da ritrovare scorrendo in fretta: la cornice
                ripetuta pesava più del contenuto, e ne stavano 5 per schermo.
                Divise dalla linea disegnata, come la scheda annuncio. */
             <div>
               {inLista.map((chat) => {
                 const isCompleted = chat.application_status === 'completed';
                 const isHired = chat.application_status === 'hired';
                 const nonLetti = chat.unread_count ?? 0;
                 const ultimo = chat.last_message;
                 const anteprima = ultimo
                   ? anteprimaMessaggio(
                       ultimo.content,
                       ultimo.has_attachment,
                       ultimo.sender_id === user?.id,
                       { isEmployer, nomeAltro: chat.other_user?.full_name, mio: ultimo.sender_id === user?.id },
                       ultimo.is_system
                     )
                   : '';
                 const apri = () => setSelectedChat(chat);
                 const premi = premiChat(chat);

                 return (
                   /* Niente linee fra le chat (Tommaso, 23 ottobre: «come WhatsApp»):
                      le righe si separano con lo spazio, avatar e nome fanno già
                      da inizio riga. Era la linea disegnata sottile. */
                   <div key={chat.id}>
                     <div
                       role="button"
                       tabIndex={0}
                       onClick={apri}
                       /* Tenendo premuto: Fissa in alto / Elimina (`MenuContestuale`).
                          `select-none`: se no la pressione lunga seleziona il nome. */
                       {...premi}
                       onPointerDown={(e) => {
                         precaricaMessaggi(queryClient, chat.id);
                         premi.onPointerDown(e);
                       }}
                       onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && apri()}
                       className="-mx-2 flex cursor-pointer select-none items-center gap-3 rounded-xl px-2 py-3 transition-colors [-webkit-touch-callout:none] active:bg-accent/50"
                     >
                       <AvatarPreview
                         imageUrl={chat.other_user?.avatar_url}
                         userName={chat.other_user?.full_name}
                         userId={chat.other_user?.id || ""}
                         onMessageClick={apri}
                         chatId={chat.id}
                       />
                       <div className="min-w-0 flex-1">
                         <div className="flex items-center gap-2">
                           <h3 className="nome-chat truncate text-[15px]">
                             {chat.other_user?.full_name || 'Utente'}
                           </h3>
                           {isHired && <StatusBadge stato="hired" />}
                           {isCompleted && <StatusBadge stato="completed" />}
                           {/* Fissata: la puntina della bacheca, piccola, prima dell'ora. */}
                           {chat.fissata_il && (
                             <Puntina1
                               role="img"
                               aria-hidden={false}
                               aria-label="Fissata in alto"
                               className={cn('ml-auto h-4 w-auto shrink-0', isEmployer ? 'text-employer-700' : 'text-primary')}
                             />
                           )}
                           {ultimo && (
                             <span
                               className={cn(
                                 'shrink-0 text-xs',
                                 !chat.fissata_il && 'ml-auto',
                                 // Non letti: l'ora nell'INCHIOSTRO del ruolo, mai il pastello.
                                 nonLetti > 0
                                   ? cn('font-semibold', isEmployer ? 'text-employer-800' : 'text-primary-strong')
                                   : 'text-muted-foreground'
                               )}
                             >
                               {formatOrarioChat(ultimo.created_at)}
                             </span>
                           )}
                         </div>

                         {/* Di che lavoro si parla. Era grigio come l'ultimo
                             messaggio sotto, e le due righe si confondevano
                             (Atlante, 25): ora nell'inchiostro del ruolo, come
                             un'etichetta; il messaggio resta testo. */}
                         {chat.job?.title && (
                           <p className={cn('mt-0.5 truncate text-[13px] font-medium', isEmployer ? 'text-employer-800' : 'text-primary-strong')}>
                             {chat.job.title}
                           </p>
                         )}

                         <div className="mt-0.5 flex items-center gap-2">
                           <p
                             className={cn(
                               'min-w-0 flex-1 truncate text-sm',
                               anteprima
                                 ? nonLetti > 0
                                   ? 'font-medium text-foreground'
                                   : 'text-muted-foreground'
                                 : 'italic text-muted-foreground'
                             )}
                           >
                             {anteprima || 'Nessun messaggio'}
                           </p>
                           {/* nonLetti > 0 e non `nonLetti &&`: con 0 React stampava lo zero.
                               ⚠️ Prima `text-white` sull'arancio pastello: 2,07:1 (§5). */}
                           {nonLetti > 0 && (
                             <span
                               className={cn(
                                 'flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-bold',
                                 isEmployer ? 'bg-employer-700 text-employer-foreground' : 'bg-primary text-primary-foreground'
                               )}
                             >
                               {nonLetti > 9 ? '9+' : nonLetti}
                             </span>
                           )}
                         </div>
                       </div>
                     </div>
                   </div>
                 );
               })}
             </div>
           )}
    </>
  );

  return (
    <>
     <div className="h-full">
       <div className="flex flex-col h-full bg-background">
         {/* La testata di tutte le schede (layout/Header): il contenuto
             parte subito sotto, come in Lista. */}
         {/* La lente (7 dicembre): cerca in TUTTE le chat. Come la lente
             nella testata di una chat e la campanella: 28 px nel colore del
             ruolo, bersaglio da 44. In tutte e due le linguette: la testata
             non cambia passando da Chat a Bacheca. */}
         <Header
           azioni={
             <button
               type="button"
               onClick={() => setCercaTutteAperta(true)}
               aria-label="Cerca nelle chat"
               title="Cerca nelle chat"
               className={cn(
                 'shrink-0 rounded-full p-2 transition-transform active:scale-95',
                 isEmployer ? 'hover:bg-employer-50' : 'hover:bg-accent'
               )}
             >
               <SearchIcon className={cn('h-7 w-7', isEmployer ? 'text-employer' : 'text-primary')} />
             </button>
           }
         />

         <main ref={rifScorrimento} className="flex-1 px-4 pb-4 overflow-y-auto">
           <Tabs value={vista} onValueChange={cambiaVista} className="w-full">
               {/* Stesse schede di Lista («Esplora | Candidature»): chi le ha
                   usate là sa già come funzionano. */}
               {/* Le linguette restano IN ALTO mentre la lista scorre (5 dicembre):
                   dentro l'area che scorre sparivano, e per cambiare linguetta si
                   doveva prima risalire — la posizione di ognuna non sarebbe servita
                   (`useMemoriaScorrimento`). Il fondo copre ciò che ci passa sotto. */}
               <div className="sticky top-0 z-20 -mx-4 bg-background px-4 pb-4">
                 <TabsList className="w-full h-12 p-1 bg-muted sagoma-quartiere rounded-[19px]">
                   <TabsTrigger
                     value="chat"
                     className="linguetta flex-1 h-full rounded-[15px] font-[Shinjo,Outfit,sans-serif] [font-synthesis:none] tracking-[-0.04em] text-[15px] text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm transition-all duration-200"
                   >
                     Chat
                   </TabsTrigger>
                   <TabsTrigger
                     value="bacheca"
                     className="linguetta flex-1 h-full rounded-[15px] font-[Shinjo,Outfit,sans-serif] [font-synthesis:none] tracking-[-0.04em] text-[15px] text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm transition-all duration-200"
                   >
                     Bacheca
                     {daFare > 0 && (
                       <span className="ml-1.5 h-2 w-2 rounded-full bg-danger" aria-label={`${daFare} da ${isEmployer ? 'decidere' : 'fare'}`} />
                     )}
                   </TabsTrigger>
                 </TabsList>
               </div>
               <TabsContent value="chat" className="mt-0 focus-visible:outline-none">
                 {listaChat}
               </TabsContent>
               <TabsContent value="bacheca" className="mt-0 focus-visible:outline-none">
                 {isEmployer ? (
                   <Bacheca onApriChat={apriChatDaBacheca} />
                 ) : (
                   <BachecaWorker onApriChat={apriChatDaBacheca} />
                 )}
               </TabsContent>
             </Tabs>
         </main>
       </div>
     </div>
     {vistaChat}
     {/* Tenendo premuta una chat: Fissa in alto / Blocca / Elimina, accanto alla riga.
         Le due icone uguali per colore e misura: inchiostro, 20 px. */}
     <MenuContestuale
       ancora={menuChat?.ancora ?? null}
       onChiudi={chiudiMenuChat}
       voci={
         menuChat
           ? [
               {
                 chiave: 'fissa',
                 testo: menuChat.chat.fissata_il ? "Togli dall'alto" : 'Fissa in alto',
                 icona: <Puntina1 className="h-5 w-auto text-ink" />,
                 onScegli: () => fissaChat(menuChat.chat, !menuChat.chat.fissata_il),
               },
               {
                 chiave: 'blocca',
                 testo: bloccatiDaMe.has(menuChat.chat.other_user?.id ?? '') ? 'Sblocca' : 'Blocca',
                 icona: <BloccaIcon className="h-5 w-5 text-ink" />,
                 onScegli: () => bloccaDallaLista(menuChat.chat),
               },
               {
                 chiave: 'elimina',
                 testo: 'Elimina',
                 icona: <BidoneIcon className="h-5 w-5 text-ink" />,
                 onScegli: () => eliminaChat(menuChat.chat),
               },
             ]
           : []
       }
     />
     <FinestraBlocca persona={daBloccare} onChiudi={() => setDaBloccare(null)} />
     <CercaNelleChat
       aperta={cercaTutteAperta}
       chats={inLista}
       mioId={user?.id}
       isEmployer={isEmployer}
       onChiudi={() => setCercaTutteAperta(false)}
       onApriChat={(chat) => apriDaRicerca(chat)}
       onApriMessaggio={apriDaRicerca}
     />
    </>
  );
};

export default Messaggi;
