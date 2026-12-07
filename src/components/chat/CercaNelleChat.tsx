import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Ventose } from "@/components/ui/Ventose";
import { SearchIcon, XIcon } from "@/components/icons/uiIcons";
import { useTastiera } from "@/hooks/useTastiera";
import { useCercaMessaggi } from "@/hooks/useCercaMessaggi";
import { useAppTheme } from "@/hooks/useAppTheme";
import { precaricaMessaggi, type Messaggio } from "@/hooks/useMessaggi";
import type { Chat } from "@/hooks/useChats";
import { testoDaCercare } from "@/lib/allegati";
import { cercaChat, cercaMessaggi, ritaglio, senzaAccenti } from "@/lib/chatLista";
import { formatOrarioChat } from "@/lib/dates";
import { cn } from "@/lib/utils";

/**
 * «CERCA NELLE CHAT» — la lente in Messaggi (7 dicembre). Tommaso: «non si
 * può cercare nella chat» (12 novembre); dentro una chat c'era dal 13
 * novembre, fra tutte no.
 *
 * Come WhatsApp e Telegram, una ricerca sola per due domande:
 * - **Chat** → le persone (o le attività) e gli annunci il cui nome
 *   contiene il testo: le chat sono già in memoria, risponde a ogni lettera;
 * - **Messaggi** → i messaggi di TUTTE le chat che lo contengono, dal più
 *   recente: li cerca il database (`useCercaMessaggi`), 250 ms dopo l'ultima
 *   lettera.
 * Senza badare ad accenti e maiuscole, come «Cerca in chat», e con le stesse
 * regole su cosa si cerca (`testoDaCercare`). Le chat eliminate dalla propria
 * lista non compaiono: «Elimina» è eliminata per chi l'ha fatto.
 *
 * Toccando una chat si apre; toccando un messaggio si apre la sua chat su
 * quel messaggio, che lampeggia (`onApriMessaggio`).
 *
 * - Qui la tastiera si apre SUBITO (al contrario di «Cerca in chat», che a
 *   campo vuoto mostra foto e documenti): senza testo non c'è niente da
 *   guardare. Su iPhone il sistema la apre solo dopo un tocco sul campo.
 * - `repositionInputs={false}` e lo spazio della tastiera sotto la lista,
 *   come «Cerca in chat» (§18: vaul che segue la tastiera spostava la scheda).
 */
export function CercaNelleChat({
  aperta,
  chats,
  mioId,
  isEmployer,
  onChiudi,
  onApriChat,
  onApriMessaggio,
}: {
  aperta: boolean;
  /** Le chat della lista (senza le eliminate). */
  chats: Chat[];
  mioId: string | undefined;
  isEmployer: boolean;
  onChiudi: () => void;
  onApriChat: (chat: Chat) => void;
  onApriMessaggio: (chat: Chat, idMessaggio: string) => void;
}) {
  const queryClient = useQueryClient();
  const { theme } = useAppTheme();
  const campo = useRef<HTMLInputElement>(null);
  const [cerca, setCerca] = useState("");
  // Al database si chiede 250 ms dopo l'ultima lettera, non a ogni tasto.
  const [cercato, setCercato] = useState("");
  useEffect(() => {
    if (!aperta) return;
    setCerca("");
    setCercato("");
  }, [aperta]);
  useEffect(() => {
    const t = window.setTimeout(() => setCercato(cerca), 250);
    return () => window.clearTimeout(t);
  }, [cerca]);

  const valido = senzaAccenti(cerca.trim()).length >= 2;
  const perId = useMemo(() => new Map(chats.map((c) => [c.id, c])), [chats]);
  const chatTrovate = useMemo(
    () => (valido ? cercaChat(chats, cerca, (c) => ({ nome: c.other_user?.full_name, annuncio: c.job?.title })) : []),
    [chats, cerca, valido]
  );
  const { data: righe = [], isFetching, isError } = useCercaMessaggi(cercato, mioId);
  // Il filtro vero lo rifà l'app, col testo di ADESSO: i risultati di una
  // lettera fa (in attesa dei nuovi) restano solo se corrispondono ancora.
  const messaggiTrovati = useMemo(
    () => (valido ? cercaMessaggi<Messaggio>(righe.filter((m) => perId.has(m.chat_id)), cerca, testoDaCercare) : []),
    [righe, perId, cerca, valido]
  );
  const inAttesa = valido && (isFetching || cercato.trim() !== cerca.trim());

  const tastiera = useTastiera(aperta);
  const fondoLista = { paddingBottom: `max(1rem, calc(env(safe-area-inset-bottom) + ${tastiera}px))` };
  const inchiostro = isEmployer ? "text-employer-800" : "text-primary-strong";

  /** Il pezzo trovato, in evidenza. */
  const evidenzia = (t: { testo: string; inizio: number; fine: number }, classe: string, intero = true): ReactNode => {
    const r = intero ? { prima: t.testo.slice(0, t.inizio), trovato: t.testo.slice(t.inizio, t.fine), dopo: t.testo.slice(t.fine) } : ritaglio(t);
    return (
      <>
        {r.prima}
        <span className={classe}>{r.trovato}</span>
        {r.dopo}
      </>
    );
  };

  const fotoDi = (chat: Chat, misura: string) => (
    <Avatar seme={chat.other_user?.id} className={cn(misura, "shrink-0")}>
      <AvatarImage src={chat.other_user?.avatar_url || undefined} className="object-cover" />
      <AvatarFallback className={cn(theme.accentBg, theme.primaryText)}>
        {(chat.other_user?.full_name || "U")[0].toUpperCase()}
      </AvatarFallback>
    </Avatar>
  );
  const riga = "-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors active:bg-accent/50";

  return (
    <Drawer open={aperta} onOpenChange={(o) => !o && onChiudi()} repositionInputs={false}>
      <DrawerContent
        className="h-[88dvh]"
        // Il fuoco va al campo, non alla scheda (vaul di suo mette lì il fuoco).
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          campo.current?.focus({ preventScroll: true });
        }}
      >
        <div className="flex min-h-0 flex-1 flex-col px-4">
          <DrawerHeader className="p-0 pb-3 text-left">
            <DrawerTitle className="titolo-sezione text-2xl font-normal leading-[1.9375rem] tracking-[-0.05em]">
              Cerca nelle chat
            </DrawerTitle>
            <DrawerDescription className="sr-only">
              Cerca fra i nomi, gli annunci e i messaggi di tutte le tue chat
            </DrawerDescription>
          </DrawerHeader>

          <div className="relative shrink-0">
            {/* z-10: il guscio del campo è `relative` e coprirebbe l'icona (§6). */}
            <SearchIcon className="pointer-events-none absolute left-4 top-1/2 z-10 h-5 w-5 -translate-y-1/2 text-ink-soft" />
            <Input
              ref={campo}
              value={cerca}
              onChange={(e) => setCerca(e.target.value)}
              placeholder="Nomi, annunci, messaggi"
              aria-label="Cerca nelle chat"
              enterKeyHint="search"
              autoComplete="off"
              className="pl-11 pr-11"
            />
            {cerca && (
              <button
                type="button"
                onClick={() => {
                  setCerca("");
                  campo.current?.focus();
                }}
                aria-label="Cancella"
                className="absolute right-0 top-0 z-10 flex h-full w-11 items-center justify-center text-ink-soft active:opacity-60"
              >
                <XIcon className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="mt-2 min-h-0 flex-1 overflow-y-auto overscroll-contain" style={fondoLista}>
            {!valido ? (
              <p className="px-4 py-10 text-center text-sm text-ink-soft">
                Cerca il nome di chi ti ha scritto, il titolo di un annuncio o le parole di un messaggio.
              </p>
            ) : (
              <>
                {chatTrovate.length > 0 && (
                  <section aria-label="Chat" className="pt-2">
                    <h3 className="titolo-mini mb-1">Chat</h3>
                    {chatTrovate.map((t) => (
                      <button
                        key={t.chat.id}
                        type="button"
                        onPointerDown={() => precaricaMessaggi(queryClient, t.chat.id)}
                        onClick={() => onApriChat(t.chat)}
                        className={riga}
                      >
                        {fotoDi(t.chat, "h-11 w-11")}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] font-semibold text-ink">
                            {t.campo === "nome" ? evidenzia(t, inchiostro) : t.chat.other_user?.full_name || "Utente"}
                          </span>
                          {t.chat.job?.title && (
                            <span className={cn("block truncate text-[13px] font-medium", inchiostro)}>
                              {t.campo === "annuncio" ? evidenzia(t, "font-bold underline underline-offset-2") : t.chat.job.title}
                            </span>
                          )}
                        </span>
                      </button>
                    ))}
                  </section>
                )}

                {(messaggiTrovati.length > 0 || inAttesa || isError) && (
                  <section aria-label="Messaggi" className="pt-3">
                    <h3 className="titolo-mini mb-1">Messaggi</h3>
                    {messaggiTrovati.map((t) => {
                      const chat = perId.get(t.messaggio.chat_id)!;
                      const mio = t.messaggio.sender_id === mioId;
                      return (
                        <button
                          key={t.messaggio.id}
                          type="button"
                          onPointerDown={() => precaricaMessaggi(queryClient, chat.id)}
                          onClick={() => onApriMessaggio(chat, t.messaggio.id)}
                          className={cn(riga, "items-start")}
                        >
                          {fotoDi(chat, "h-10 w-10")}
                          <span className="min-w-0 flex-1">
                            <span className="flex items-baseline gap-2">
                              <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink">
                                {chat.other_user?.full_name || "Utente"}
                              </span>
                              <span className="shrink-0 text-xs text-muted-foreground">
                                {formatOrarioChat(t.messaggio.created_at)}
                              </span>
                            </span>
                            <span className="line-clamp-2 text-sm leading-snug text-muted-foreground">
                              {mio && "Tu: "}
                              {evidenzia(t, cn("font-semibold", inchiostro), false)}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                    {inAttesa && messaggiTrovati.length === 0 && (
                      <div className="flex justify-center py-6">
                        <Ventose className="h-4 text-ink-soft" etichetta="Ricerca in corso" />
                      </div>
                    )}
                    {isError && !inAttesa && (
                      <p className="py-4 text-sm text-danger">Non sono riuscito a cercare nei messaggi. Riprova tra poco.</p>
                    )}
                  </section>
                )}

                {!inAttesa && !isError && chatTrovate.length === 0 && messaggiTrovati.length === 0 && (
                  <p className="px-4 py-10 text-center text-sm text-ink-soft">Nessun risultato per «{cerca.trim()}»</p>
                )}
              </>
            )}
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
