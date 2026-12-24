import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { timbra } from "@/lib/timbro";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CampoData } from "@/components/ui/CampoData";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tessera } from "@/components/ui/Tessera";
import { MessaggiIcon, ProfiloIcon, SalvaIcon } from "@/components/icons/uiIcons";
import { useAuth } from "@/hooks/useAuth";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useUltimoAperto } from "@/hooks/useUltimoAperto";
import { CHIAVE_CANDIDATI, CHIAVE_CARTELLINI } from "@/hooks/useCartellini";
import { cn } from "@/lib/utils";
import {
  Cartellino,
  GIORNI,
  modoGiorni,
  oggiISO,
  type ModoGiorni,
  UNITA,
  UnitaPaga,
  assumi,
  avvisoScadenza,
  estendiDa,
  formatData,
  leggiPagaDaTesto,
  salvaAccordi,
  stacca,
  chiudiAnnuncio,
} from "@/lib/bacheca";
import { Iniziali } from "./CartellinoCard";
import { Ventose } from "@/components/ui/Ventose";
import { erroreBloccato } from "@/hooks/useBlocchi";
import { FinestraConcludi } from "./FinestraConcludi";

interface SchedaCartellinoProps {
  cartellino: Cartellino | null;
  onClose: () => void;
  onApriChat: (chatId: string) => void;
  /**
   * Modalità COMPILA: subito dopo l'assunzione (dalla chat o da un cartellino
   * in prova) l'app fa compilare il cartellino — durata, paga, giorni — e in
   * fondo chiede se togliere l'annuncio dalla mappa. È lo stesso modulo della
   * scheda, con un titolo, un invito e un solo bottone finale.
   */
  compila?: boolean;
  /** Aperta sopra la chat (z-[60]): drawer e overlay salgono a z-[70]. */
  sopraChat?: boolean;
}

type Conferma = "assumi" | "stacca" | null;

interface Modulo {
  importo: string;
  unita: UnitaPaga | null;
  /** fissi / variabili / un giorno solo — vedi `modoGiorni` in lib/bacheca. */
  modo: ModoGiorni;
  giorni: number[];
  orari: string;
  dataInizio: string;
  dataFine: string;
}

function moduloDa(c: Cartellino): Modulo {
  // Paga vuota → si precompila dal testo dell'annuncio ("9€/h" → 9, ora).
  // Non e' salvata finche' non si salva qualcosa: «Salva» compare solo per un
  // cambio fatto a mano (24 dicembre), e chi lavora intanto legge la stessa
  // cifra «dall'annuncio».
  const dallAnnuncio =
    c.pagaImporto === null ? leggiPagaDaTesto(c.pagaAnnuncio) : { importo: null, unita: null };
  const importo = c.pagaImporto ?? dallAnnuncio.importo;
  return {
    importo: importo === null ? "" : String(importo).replace(".", ","),
    unita: c.pagaUnita ?? dallAnnuncio.unita,
    modo: modoGiorni(c.giorni, c.dataInizio, c.dataFine),
    giorni: c.giorni ?? [],
    orari: c.orari ?? "",
    dataInizio: c.dataInizio ?? "",
    dataFine: c.dataFine ?? "",
  };
}

function uguali(a: Modulo, b: Modulo) {
  return (
    a.importo.trim() === b.importo.trim() &&
    a.unita === b.unita &&
    a.modo === b.modo &&
    [...a.giorni].sort().join() === [...b.giorni].sort().join() &&
    a.orari.trim() === b.orari.trim() &&
    a.dataInizio === b.dataInizio &&
    a.dataFine === b.dataFine
  );
}

/** Chip selezionabile, nello stesso linguaggio dei tag (sagoma-chip). */
function Chip({
  attiva,
  onClick,
  children,
  disabled,
  className,
}: {
  attiva: boolean;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  const { theme } = useAppTheme();
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={attiva}
      className={cn(
        "sagoma-chip rounded-full text-sm font-medium transition active:scale-95 disabled:opacity-50",
        attiva ? theme.btnFilled : "bg-paper-sunken text-ink",
        className
      )}
    >
      {children}
    </button>
  );
}

/**
 * SCHEDA DEL CARTELLINO — si apre toccando un cartellino.
 *
 * In alto chi e' e cosa fa, poi gli ACCORDI (paga, giorni, date) e in fondo
 * le azioni. Gli accordi sono promemoria nell'app, non un contratto: niente
 * campi obbligatori, niente validazioni oltre il buon senso.
 *
 * ⚠️ I dati arrivano dalla query `cartellini` e non da una copia locale: dopo
 * un salvataggio la scheda mostra quello che c'e' davvero nel database.
 */
export function SchedaCartellino({ cartellino, onClose, onApriChat, compila = false, sopraChat = false }: SchedaCartellinoProps) {
  const { user } = useAuth();
  // Resta montata con l'ultimo cartellino, così chiudendo scende invece di
  // sparire (hooks/useUltimoAperto).
  const [c, aperta] = useUltimoAperto(cartellino);
  const { theme } = useAppTheme();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [modulo, setModulo] = useState<Modulo | null>(null);
  // Com'era all'apertura (o all'ultimo salvataggio): «Salva» c'è solo se è cambiato.
  const [partenza, setPartenza] = useState<Modulo | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [conferma, setConferma] = useState<Conferma>(null);
  const [concludi, setConcludi] = useState(false);
  const [confermaVista] = useUltimoAperto(conferma);
  const [agendo, setAgendo] = useState(false);
  // Diventa vero anche dopo «Assumi» da un cartellino in prova: si passa a compilare.
  const [modoCompila, setModoCompila] = useState(compila);
  // null = non si sa ancora / annuncio già chiuso: l'interruttore non compare.
  const [annuncioAperto, setAnnuncioAperto] = useState<boolean | null>(null);
  const [togliDallaMappa, setTogliDallaMappa] = useState(true);

  // In modalità compila serve sapere se l'annuncio è ancora sulla mappa.
  useEffect(() => {
    if (!modoCompila || !c?.jobId) return;
    let annullato = false;
    supabase
      .from("jobs")
      .select("status")
      .eq("id", c.jobId)
      .maybeSingle()
      .then(({ data }) => !annullato && setAnnuncioAperto(data?.status === "open"));
    return () => {
      annullato = true;
    };
  }, [modoCompila, c?.jobId]);

  // Il modulo si ricarica a ogni APERTURA (o se cambia cartellino), non a
  // ogni refetch: se no un aggiornamento in background cancellerebbe quello
  // che stai scrivendo. Con la scheda chiusa resta com'era: si vede mentre
  // scende. Prima lo azzerava lo smontaggio; ora la scheda resta montata,
  // quindi si riparte da capo qui (modifiche non salvate comprese).
  useEffect(() => {
    if (!aperta) return;
    setModulo(c ? moduloDa(c) : null);
    setPartenza(c ? moduloDa(c) : null);
    setModoCompila(compila);
    setConferma(null);
    setConcludi(false);
    setTogliDallaMappa(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c?.id, aperta]);

  const sporco = useMemo(() => !!modulo && !!partenza && !uguali(modulo, partenza), [modulo, partenza]);
  const solaLettura = c?.stato === "concluso";

  const aggiorna = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: [CHIAVE_CARTELLINI] }),
      queryClient.invalidateQueries({ queryKey: [CHIAVE_CANDIDATI] }),
      queryClient.invalidateQueries({ queryKey: ["chats"] }),
      queryClient.invalidateQueries({ queryKey: ["jobs"] }),
    ]);

  if (!c || !modulo) return null;

  const imposta = <K extends keyof Modulo>(k: K, v: Modulo[K]) =>
    setModulo((m) => (m ? { ...m, [k]: v } : m));

  const importoNumero = modulo.importo.trim() === "" ? null : Number(modulo.importo.replace(",", "."));
  const importoValido = importoNumero === null || (Number.isFinite(importoNumero) && importoNumero >= 0);
  const dateValide = !modulo.dataFine || !modulo.dataInizio || modulo.dataFine >= modulo.dataInizio;

  const salva = async () => {
    if (!importoValido || !dateValide) return;
    setSalvando(true);
    try {
      const uno = modulo.modo === "uno";
      await salvaAccordi(c.id, {
        pagaImporto: importoNumero,
        pagaUnita: importoNumero === null ? null : modulo.unita,
        // fissi → i giorni (nessuno = NULL) · variabili → [] · un giorno solo → NULL
        giorni:
          modulo.modo === "variabili" ? [] : modulo.modo === "fissi" && modulo.giorni.length > 0 ? modulo.giorni : null,
        orari: modulo.orari,
        dataInizio: modulo.dataInizio || null,
        // Un giorno solo = inizio e fine coincidono.
        dataFine: uno ? modulo.dataInizio || null : modulo.dataFine || null,
      });
      if (modoCompila && annuncioAperto && togliDallaMappa) {
        // Anche gli altri ricevono la risposta, come con «Ho trovato». Se non
        // riesce lo si dice: chi aspetta resterebbe senza saperlo.
        await chiudiAnnuncio(c.jobId).catch((e) => {
          console.error("Chiusura annuncio:", e);
          toast.error("L'annuncio è ancora sulla mappa", { description: "Puoi toglierlo da Annunci, con «Ho trovato»." });
        });
      }
      await aggiorna();
      if (modoCompila) {
        toast.success("Cartellino in bacheca", { duration: 1500 });
        onClose();
      } else {
        setPartenza(modulo);
        toast.success("Salvato", { duration: 1100 });
      }
    } catch (e) {
      console.error("Salvataggio accordi:", e);
      toast.error("Non sono riuscito a salvare");
    } finally {
      setSalvando(false);
    }
  };

  const esegui = async () => {
    if (!conferma || !user) return;
    setAgendo(true);
    try {
      if (conferma === "assumi") {
        await assumi(c, user.id);
        timbra("assunzione", "Assunzione fatta");
        // Come dalla chat: dopo l'assunzione si compila il cartellino.
        setModoCompila(true);
      } else if (conferma === "stacca") {
        await stacca(c.id);
        toast.success("Tolto dalla bacheca", { duration: 1500 });
        onClose();
      }
      await aggiorna();
    } catch (e) {
      console.error("Azione sul cartellino:", e);
      // Un blocco fra le due persone ferma «Assumi» (migration 20261204140000).
      if (erroreBloccato(e)) toast.error("Non puoi più assumere questa persona");
      else toast.error("Qualcosa è andato storto, riprova");
    } finally {
      setAgendo(false);
      setConferma(null);
    }
  };

  const avviso = !solaLettura ? avvisoScadenza(c.dataFine) : null;
  const etichettaStato =
    c.stato === "prova" ? "In prova" : c.stato === "assunto" ? "Assunto" : "Concluso";
  const classeStato =
    c.stato === "prova"
      ? "bg-warning-soft text-warning-soft-foreground"
      : c.stato === "assunto"
        ? "bg-success text-success-foreground"
        : "bg-neutral-soft text-neutral-soft-foreground";

  const testiConferma: Record<Exclude<Conferma, null>, { titolo: string; testo: string; azione: string }> = {
    assumi: {
      titolo: `Assumere ${c.nome}?`,
      testo: "In chat arriverà il messaggio di assunzione, come dal bottone «Assumi».",
      azione: "Assumi",
    },
    stacca: {
      titolo: "Togliere dalla bacheca?",
      testo: "Si stacca solo il cartellino: la candidatura e la chat restano come sono.",
      azione: "Togli",
    },
  };

  return (
    <>
      <Drawer open={aperta} onOpenChange={(o) => !o && onClose()}>
        <DrawerContent
          className={cn("max-h-[92vh]", sopraChat && "z-[70]")}
          overlayClassName={sopraChat ? "z-[70]" : undefined}
        >
          <div className="min-h-0 overflow-y-auto px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            {/* ---- CHI ---- */}
            <DrawerHeader className="flex items-center gap-3 p-0 pt-1 text-left">
              <Avatar seme={c.workerId} className="h-14 w-14">
                <AvatarImage src={c.foto || undefined} alt="" />
                <AvatarFallback className="bg-transparent p-0">
                  <Iniziali nome={c.nome} className="text-lg" />
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                {/* ⚠️ Misure ripetute come utility: DrawerTitle porta di suo
                    `text-lg leading-none font-semibold` e batterebbe la classe. */}
                <DrawerTitle className="titolo-sezione truncate text-2xl font-normal leading-[1.9375rem] tracking-[-0.05em]">
                  {c.nome}
                </DrawerTitle>
                <DrawerDescription className="truncate text-[13px] text-muted-foreground">
                  {c.mestiere}
                </DrawerDescription>
                <span className={cn("sagoma-badge mt-1 inline-block px-2 py-0.5 text-[11px] font-medium", classeStato)}>
                  {etichettaStato}
                </span>
              </div>
              {/* Le TESSERE, come nella scheda del worker: erano due bottoni a
                  contorno «Chat» e «Profilo» a tutta larghezza. Le due schede
                  gemelle ora hanno la stessa testa. */}
              <div className="flex shrink-0 gap-2">
                <Tessera
                  icona={MessaggiIcon}
                  etichetta={`Scrivi a ${c.nome}`}
                  disabled={!c.chatId}
                  onClick={() => c.chatId && onApriChat(c.chatId)}
                />
                <Tessera
                  icona={ProfiloIcon}
                  etichetta={`Profilo di ${c.nome}`}
                  onClick={() => navigate(`/profile/${c.workerId}`)}
                />
              </div>
            </DrawerHeader>

            {/* «ASSUMI» SUBITO, pieno e largo (24 dicembre). Era un bottone a
                contorno in fondo alla scheda, sotto a tutti i campi: il primo
                locale che ha assunto davvero non l'ha trovato. */}
            {!modoCompila && c.stato === "prova" && (
              <Button size="lg" className={cn("mt-4 w-full", theme.btnFilled, theme.btnFilledHover)} onClick={() => setConferma("assumi")}>
                Assumi
              </Button>
            )}

            {modoCompila && (
              <div className="mt-4 rounded-xl bg-accent px-3.5 py-3">
                <p className="titolo-mini">Compila il cartellino</p>
                <p className="mt-0.5 text-[13px] text-muted-foreground">
                  Segna gli accordi presi in chat: finiranno nella bacheca, e li vedrete tutti e due.
                </p>
              </div>
            )}

            {avviso && (
              <p className={cn("mt-4 text-[15px] font-medium", avviso.urgente ? "text-danger" : "text-warning")}>
                {avviso.testo}
              </p>
            )}

            {/* ---- PAGA ---- */}
            <section className="linea-divisoria-sopra mt-4 pt-4">
              <h3 className="titolo-mini mb-2">Paga</h3>
              <div className="flex items-center gap-2">
                <div className="w-28 shrink-0">
                  <Input
                    inputMode="decimal"
                    placeholder="0"
                    value={modulo.importo}
                    disabled={solaLettura}
                    onChange={(e) => imposta("importo", e.target.value)}
                    aria-label="Importo in euro"
                    aria-invalid={!importoValido}
                  />
                </div>
                <span className="text-[15px] text-muted-foreground">€</span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {UNITA.map((u) => (
                  <Chip
                    key={u.valore}
                    attiva={modulo.unita === u.valore}
                    disabled={solaLettura}
                    onClick={() => imposta("unita", modulo.unita === u.valore ? null : u.valore)}
                    className="px-3.5 py-2"
                  >
                    {u.etichetta}
                  </Chip>
                ))}
              </div>
              {!importoValido && <p className="mt-1.5 text-[13px] text-danger">Scrivi un numero, tipo 9 o 9,50</p>}
              {c.pagaAnnuncio && (
                <p className="mt-2 text-[13px] text-muted-foreground">Sull'annuncio: {c.pagaAnnuncio}</p>
              )}
            </section>

            {/* ---- QUANDO ---- */}
            <section className="linea-divisoria-sopra mt-4 pt-4">
              <h3 className="titolo-mini mb-2">Giorni</h3>
              <div className="flex justify-between gap-1">
                {GIORNI.map((g) => (
                  <Chip
                    key={g.n}
                    attiva={modulo.modo === "fissi" && modulo.giorni.includes(g.n)}
                    disabled={solaLettura}
                    onClick={() =>
                      setModulo((m) =>
                        m
                          ? {
                              ...m,
                              // Toccare un giorno vuol dire giorni FISSI.
                              modo: "fissi",
                              dataFine: m.modo === "uno" ? "" : m.dataFine,
                              giorni: m.giorni.includes(g.n) ? m.giorni.filter((x) => x !== g.n) : [...m.giorni, g.n],
                            }
                          : m
                      )
                    }
                    className="h-10 w-10 shrink-0 p-0"
                  >
                    <span aria-hidden="true">{g.lettera}</span>
                    <span className="sr-only">{g.nome}</span>
                  </Chip>
                ))}
              </div>
              {/* Le due alternative ai giorni fissi (Tommaso, 21 ottobre).
                  «Un giorno solo» trasforma le date in un campo solo. */}
              <div className="mt-2.5 flex flex-wrap gap-2">
                <Chip
                  attiva={modulo.modo === "variabili"}
                  disabled={solaLettura}
                  onClick={() =>
                    setModulo((m) =>
                      m ? { ...m, modo: m.modo === "variabili" ? "fissi" : "variabili", giorni: [], dataFine: m.modo === "uno" ? "" : m.dataFine } : m
                    )
                  }
                  className="px-3.5 py-2"
                >
                  Variabili
                </Chip>
                <Chip
                  attiva={modulo.modo === "uno"}
                  disabled={solaLettura}
                  onClick={() =>
                    setModulo((m) =>
                      m
                        ? m.modo === "uno"
                          ? { ...m, modo: "fissi", dataFine: "" }
                          : { ...m, modo: "uno", giorni: [], dataInizio: m.dataInizio || oggiISO(), dataFine: m.dataInizio || oggiISO() }
                        : m
                    )
                  }
                  className="px-3.5 py-2"
                >
                  Un giorno solo
                </Chip>
              </div>
              <div className="mt-2.5">
                <Input
                  placeholder="Orari e turni, es. 18–23"
                  value={modulo.orari}
                  maxLength={200}
                  disabled={solaLettura}
                  onChange={(e) => imposta("orari", e.target.value)}
                  aria-label="Orari e turni"
                />
              </div>
              {modulo.modo === "variabili" && (
                <p className="mt-1.5 text-[13px] text-muted-foreground">Scrivi qui come vi accordate sui turni.</p>
              )}
            </section>

            {/* ---- DATE ---- */}
            <section className="linea-divisoria-sopra mt-4 pt-4">
              <h3 className="titolo-mini mb-2">{modulo.modo === "uno" ? "Il giorno" : "Date"}</h3>
              {modulo.modo === "uno" ? (
                <CampoData
                  value={modulo.dataInizio}
                  disabled={solaLettura}
                  onChange={(v) => setModulo((m) => (m ? { ...m, dataInizio: v, dataFine: v } : m))}
                  aria-label="Il giorno del lavoro"
                />
              ) : (
              <div className="grid grid-cols-2 gap-2">
                <label className="block font-sans tracking-normal">
                  <span className="mb-1 block text-[13px] text-muted-foreground">Dal</span>
                  <CampoData
                    value={modulo.dataInizio}
                    disabled={solaLettura}
                    onChange={(v) => imposta("dataInizio", v)}
                  />
                </label>
                <label className="block font-sans tracking-normal">
                  <span className="mb-1 block text-[13px] text-muted-foreground">Al</span>
                  <CampoData
                    value={modulo.dataFine}
                    min={modulo.dataInizio || undefined}
                    disabled={solaLettura}
                    onChange={(v) => imposta("dataFine", v)}
                    aria-invalid={!dateValide}
                  />
                </label>
              </div>
              )}
              {!dateValide && <p className="mt-1.5 text-[13px] text-danger">La fine viene prima dell'inizio</p>}
              {!solaLettura && modulo.modo !== "uno" && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <Chip attiva={false} onClick={() => imposta("dataFine", estendiDa(modulo.dataFine || null, 7))} className="px-3.5 py-2">
                    +1 settimana
                  </Chip>
                  <Chip attiva={false} onClick={() => imposta("dataFine", estendiDa(modulo.dataFine || null, 0, 1))} className="px-3.5 py-2">
                    +1 mese
                  </Chip>
                  {modulo.dataFine && (
                    <Chip attiva={false} onClick={() => imposta("dataFine", "")} className="px-3.5 py-2">
                      Nessuna data di fine
                    </Chip>
                  )}
                </div>
              )}
              {!modulo.dataFine && (
                <p className="mt-1.5 text-[13px] text-muted-foreground">
                  Nessuna data di fine: ogni tre mesi ti chiederemo se il lavoro è ancora attivo.
                </p>
              )}
              {modulo.dataFine && !solaLettura && (
                <p className="mt-1.5 text-[13px] text-muted-foreground">
                  {modulo.modo === "uno"
                    ? "Il giorno dopo ti chiederemo se concluderlo."
                    : "Anche indicativa: il giorno dopo ti chiederemo se estenderlo o concluderlo."}
                </p>
              )}
              {solaLettura && c.dataFine && (
                <p className="mt-1.5 text-[13px] text-muted-foreground">Concluso, era fissato fino al {formatData(c.dataFine)}.</p>
              )}
            </section>

            {/* ---- AZIONI ---- */}
            {!solaLettura && (
              <div className="mt-5 space-y-2">
                {/* Prima era una finestra a parte dopo l'assunzione («Rimuovere
                    l'annuncio dalla mappa?»): ora sta nel modulo, una finestra
                    in meno. Acceso di default: di solito chi assume ha trovato. */}
                {modoCompila && annuncioAperto && (
                  <label className="linea-divisoria-sopra flex cursor-pointer items-center gap-3 pb-2 pt-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] text-foreground">Togli l'annuncio dalla mappa</p>
                      <p className="text-[13px] text-muted-foreground">Chi non hai scelto riceve subito la risposta.</p>
                    </div>
                    <Switch checked={togliDallaMappa} onCheckedChange={setTogliDallaMappa} />
                  </label>
                )}

                {modoCompila ? (
                  <Button
                    size="lg"
                    className={cn("w-full", theme.btnFilled, theme.btnFilledHover)}
                    disabled={salvando || !importoValido || !dateValide}
                    onClick={salva}
                  >
                    {salvando ? <Ventose className="" /> : <SalvaIcon />}
                    Salva il cartellino
                  </Button>
                ) : c.stato === "prova" ? (
                  <Button variant="ghost" className="w-full text-danger" onClick={() => setConferma("stacca")}>
                    Togli dalla bacheca
                  </Button>
                ) : (
                  <Button variant="ghost" className="w-full text-danger" onClick={() => setConcludi(true)}>
                    Termina il lavoro
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* «SALVA» compare appena si cambia qualcosa, e resta in vista
              mentre si scorre: prima era un bottone «Salvato», spento, sempre lì. */}
          {!solaLettura && !modoCompila && sporco && (
            <div className="linea-divisoria-sopra shrink-0 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
              <Button
                size="lg"
                className={cn("w-full", theme.btnFilled, theme.btnFilledHover)}
                disabled={salvando || !importoValido || !dateValide}
                onClick={salva}
              >
                {salvando ? <Ventose className="" /> : <SalvaIcon />}
                Salva
              </Button>
            </div>
          )}
        </DrawerContent>
      </Drawer>

      <FinestraConcludi
        lavoro={
          concludi
            ? {
                applicationId: c.applicationId,
                nome: c.nome,
                mestiere: c.mestiere,
                status: c.stato === "prova" ? "accepted" : "hired",
                dataInizio: modulo.dataInizio || null,
                dataFine: (modulo.modo === "uno" ? modulo.dataInizio : modulo.dataFine) || null,
                fineSegnalataIl: null,
              }
            : null
        }
        onChiudi={() => setConcludi(false)}
        onFatto={onClose}
      />

      {/* La domanda resta scritta mentre il cartello esce (`confermaVista`):
          con `conferma` già a null il cartello saliva vuoto. */}
      <AlertDialog open={conferma !== null} onOpenChange={(o) => !o && !agendo && setConferma(null)}>
        <AlertDialogContent>
          {confermaVista && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>{testiConferma[confermaVista].titolo}</AlertDialogTitle>
                <AlertDialogDescription>{testiConferma[confermaVista].testo}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={agendo}>Annulla</AlertDialogCancel>
                <AlertDialogAction
                  disabled={agendo}
                  onClick={(e) => {
                    e.preventDefault();
                    esegui();
                  }}
                  className={confermaVista === "assumi" ? cn(theme.btnFilled, theme.btnFilledHover) : "bg-danger text-danger-foreground hover:bg-danger/90"}
                >
                  {agendo && <Ventose className="" />}
                  {testiConferma[confermaVista].azione}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
