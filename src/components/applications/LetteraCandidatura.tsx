import { useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CartaCard } from "@/components/ui/CartaCard";
import { TesseraIcona } from "@/components/ui/Tessera";
import { Schizzo } from "@/components/ui/Schizzo";
import { centroSchizzo, proporzioneSchizzo, schizzoDa } from "@/components/icons/inchiostro";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { SegnoVerificato } from "@/components/ui/SegnoVerificato";
import { Button } from "@/components/ui/button";
import { FreccettaIcon, MessaggiIcon } from "@/components/icons/uiIcons";
import { Application, useChatForApplication } from "@/hooks/useApplications";
import { useAppTheme } from "@/hooks/useAppTheme";
import { getJobIconFromTags } from "@/lib/jobIcons";
import { MISURA_FOTO, urlFoto } from "@/lib/foto";
import { FOTOGRAMMA, movimentoRidotto } from "@/lib/aScatti";
import { SEZIONE, type StatoBusta } from "@/lib/statoCandidatura";
import { NotaDaParte } from "@/components/richiama/NotaDaParte";
import { cn } from "@/lib/utils";

/**
 * LE CANDIDATURE DEL WORKER (29 novembre, prova) — sostituisce la busta
 * postale («una cartolina da viaggio», bocciata).
 *
 * Due forme:
 * - `CartaCandidatura`, la card di ogni giorno: il mestiere, il lavoro, chi
 *   l'ha pubblicato, paga e zona, e lo STATO scritto in Shinjo accanto a uno
 *   schizzo d'inchiostro nel suo colore.
 * - `LetteraRisposta`: quando l'attività RISPONDE, la risposta arriva come
 *   una lettera piegata, sigillata con lo schizzo nell'inchiostro del polpo.
 *   L'esito si legge solo aprendola: la falda si alza e si ribalta a scatti
 *   (12 fps), il sigillo si spezza (metà resta sotto), dentro c'è la carta
 *   intestata dell'attività (tocco → il suo profilo) e la risposta.
 */

const STATO: Record<StatoBusta, { testo: string; colore: string }> = {
  scelto: { testo: "Ti ha scelto", colore: "text-success" },
  assunto: { testo: "Assunto", colore: "text-success" },
  in_attesa: { testo: "In attesa", colore: "text-warning-soft-foreground" },
  scaduto: { testo: "Scaduto", colore: "text-ink-soft" },
  chiuso: { testo: "Chiuso", colore: "text-ink-soft" },
  non_scelto: { testo: "Non scelto", colore: "text-danger" },
  senza_risposta: { testo: "Senza risposta", colore: "text-ink-soft" },
  concluso: { testo: "Concluso", colore: "text-ink-soft" },
};

/** I dati comuni alle due forme. */
function datiDi(application: Application) {
  const job = application.job;
  return {
    job,
    Icona: getJobIconFromTags(job?.tags || []),
    nome: job?.profiles?.full_name || application.employer_name || "Attività",
    foto: job?.profiles?.photos?.[0] ?? job?.profiles?.avatar_url ?? null,
    verificata: !!job?.profiles?.piva_verificata,
    titolo: job?.title || application.job_title || "Lavoro",
    dettagli: [job?.price, job?.neighborhood].filter(Boolean).join(" · "),
  };
}

function AvatarAttivita({ seme, foto, nome, className }: { seme: string; foto: string | null; nome: string; className: string }) {
  return (
    <Avatar seme={seme} className={cn("shrink-0", className)}>
      <AvatarImage src={urlFoto(foto, MISURA_FOTO.avatar, true)} alt="" className="object-cover" />
      <AvatarFallback className="bg-employer-50 text-[11px] font-semibold text-employer-800">
        {nome[0]?.toUpperCase()}
      </AvatarFallback>
    </Avatar>
  );
}

/* ------------------------------------------------------------------ */

export function CartaCandidatura({ application, userId, stato }: { application: Application; userId: string; stato: StatoBusta }) {
  const navigate = useNavigate();
  const scelta = stato === "scelto" || stato === "assunto";
  const { data: chatId } = useChatForApplication(scelta ? application.job_id : undefined, userId);
  const { job, Icona, nome, foto, verificata, titolo, dettagli } = datiDi(application);
  const { testo, colore } = STATO[stato];
  const finita = SEZIONE[stato] === "chiuse";
  const scritto = stato === "non_scelto" ? application.risposta_testo : null;

  const apri = () => {
    if (scelta && chatId) navigate(`/messaggi?chat=${chatId}`);
    else if (job?.owner_id) navigate(`/profile/${job.owner_id}`);
  };
  const apribile = (scelta && !!chatId) || !!job?.owner_id;

  return (
    <CartaCard
      come="button"
      seme={application.id}
      onClick={apribile ? apri : undefined}
      className={cn("block w-full px-4 pb-3.5 pt-4 text-left", apribile && "touch-feedback", finita && "opacity-80")}
    >
      <span className="flex gap-3">
        <TesseraIcona icona={Icona} />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-[16px] font-semibold leading-snug text-foreground">{titolo}</span>
          <span className="mt-1 flex min-w-0 items-center gap-1.5">
            <AvatarAttivita seme={job?.owner_id ?? application.id} foto={foto} nome={nome} className="h-5 w-5" />
            <span className="truncate text-[14px] text-ink-soft">{nome}</span>
            {verificata && <SegnoVerificato employer className="h-4 w-4 shrink-0" />}
          </span>
        </span>
      </span>
      <span className="mt-3 flex items-center justify-between gap-3">
        <span className="min-w-0 truncate text-[14px] font-medium text-primary-strong">{dettagli}</span>
        <span className={cn("flex shrink-0 items-center gap-1.5", colore)}>
          <Schizzo seme={application.id} className="w-[22px]" />
          <span className="titolo-mini text-[18px] leading-none text-current">{testo}</span>
        </span>
      </span>
      {/* Chi non ha avuto risposta lo legge detto bene, con un grazie; chi ha
          ricevuto due righe dall'attività le ritrova (24 dicembre). */}
      {stato === "senza_risposta" && (
        <span className="mt-2 block text-[14px] leading-snug text-ink">L'attività non ha risposto. Grazie per la tua candidatura.</span>
      )}
      {scritto && <span className="mt-2 block text-[14px] leading-snug text-ink">«{scritto}»</span>}
    </CartaCard>
  );
}

/* ------------------------------------------------------------------ */

/** L'altezza della falda, che è anche quella della risposta sotto. */
const FALDA = 92;
/** Il sigillo: larghezza, e il suo centro dal bordo destro. */
const SIGILLO = 52;
const SIGILLO_DA_DESTRA = 46;
/** [gradi] della falda che si alza (verso chi guarda): la prima posa è
    lo STACCO (il sigillo si crepa, la falda si solleva appena), poi su fino
    a quasi di taglio. */
const POSE_ALZA = [4, 16, 40, 66, 86];
/** L'ombra della falda sulla carta sotto, posa per posa: cresce mentre la
    falda si alza (le fa ombra), poi cala quando è quasi dritta. */
const OMBRA_ALZA = [0.15, 0.55, 1, 0.75, 0.35];
/** Il sigillo che si crepa: la metà che resta scende e si storce appena.
    [y px, gradi] */
const CREPA: [number, number] = [1.6, 5];
/** La carta intestata scende dall'altra parte della piega e, posandosi,
    rimbalza una volta (−7°, verso chi guarda) prima di stare ferma. */
const POSE_SCENDE = [-78, -46, -16, 0, -7, 0];

/** Lo schizzo-sigillo tagliato sulla piega: la metà di sopra (sulla falda,
    va via con lei) o quella di sotto (resta sulla lettera finché si apre).
    Quella di sotto sta SOPRA la falda: l'inchiostro copre il bordo, se no
    il filo chiaro della falda gli passava in mezzo. */
function MezzoSigillo({
  seme,
  meta,
  refSchizzo,
}: {
  seme: string;
  meta: "sopra" | "sotto";
  /** Lo strato della metà: si sposta e si storce quando il sigillo si crepa. */
  refSchizzo?: React.Ref<HTMLSpanElement>;
}) {
  const { disegno } = schizzoDa(seme);
  const [fx, fy] = centroSchizzo(disegno);
  const alto = SIGILLO * proporzioneSchizzo(disegno);
  const posizione = {
    right: SIGILLO_DA_DESTRA - (1 - fx) * SIGILLO,
    top: meta === "sopra" ? FALDA - fy * alto : -fy * alto,
  };
  return (
    <span
      ref={refSchizzo}
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-x-0 overflow-hidden text-ink", meta === "sotto" && "z-20")}
      style={{
        ...(meta === "sopra" ? { top: 0, height: FALDA } : { top: FALDA, height: alto }),
        // Il perno della crepa: il centro del sigillo, sulla piega.
        transformOrigin: `calc(100% - ${SIGILLO_DA_DESTRA}px) ${meta === "sopra" ? "100%" : "0"}`,
      }}
    >
      <Schizzo seme={seme} className="absolute" style={{ ...posizione, width: SIGILLO }} />
    </span>
  );
}

/** Il perché, detto com'è: «hanno scelto un'altra persona» solo se è vero (24
    dicembre: prima lo leggeva anche chi si era candidato a un annuncio chiuso
    senza scegliere nessuno). Il grazie è nostro solo se l'attività non ha
    scritto il suo, che sta sotto (`FondoLettera`). */
function perche(a: Application): string {
  const motivo =
    a.esito_motivo === "altra_persona"
      ? "Hanno scelto un'altra persona."
      : a.esito_motivo === "chiuso"
        ? "Hanno chiuso l'annuncio senza scegliere nessuno."
        : "Per questo lavoro non è andata.";
  return a.risposta_testo ? motivo : `${motivo} Grazie per la tua candidatura.`;
}

/** La risposta, con lo schizzo nel colore dell'esito: come lo stato delle
    card, scritto accanto all'inchiostro. */
function Risposta({ stato, seme, application }: { stato: StatoBusta; seme: string; application: Application }) {
  const scelto = stato === "scelto";
  return (
    <>
      <span className={cn("flex items-center gap-2", scelto ? "text-success" : "text-ink")}>
        <Schizzo seme={`${seme}-esito`} className="w-7" />
        <span className="titolo-mini text-[24px] leading-tight text-current">
          {scelto ? "Ti hanno scelto!" : "Questa volta no"}
        </span>
      </span>
      <span className="mt-1 block text-[14px] leading-snug text-foreground">
        {scelto
          ? "Ora potete scrivervi in chat e mettervi d'accordo su giorni e orari."
          : perche(application)}
      </span>
    </>
  );
}

/** Sotto la risposta, a lettera aperta: le righe scritte dall'attività e, se
    ti tiene da parte, la nota per saperlo e per dire di no. */
function FondoLettera({ application, stato, nome }: { application: Application; stato: StatoBusta; nome: string }) {
  if (stato !== "non_scelto") return null;
  return (
    <>
      {application.risposta_testo && (
        <span className="linea-divisoria-sottile mx-4 block pb-4 pt-3.5">
          <span className="block text-[13px] text-ink-soft">{nome} ha scritto</span>
          <span className="mt-1 block whitespace-pre-line text-[15px] leading-snug text-ink">«{application.risposta_testo}»</span>
        </span>
      )}
      <NotaDaParte applicationId={application.id} className="mx-4 pb-4" />
    </>
  );
}

/** La riga in fondo alla lettera: per quale lavoro. `sigillo`: a destra
    c'è il sigillo, il testo si ferma prima. */
function PerIlLavoro({
  Icona,
  titolo,
  dettagli,
  sigillo = false,
}: {
  Icona: ReturnType<typeof getJobIconFromTags>;
  titolo: string;
  dettagli: string;
  sigillo?: boolean;
}) {
  return (
    <span className={cn("flex items-center gap-2.5 px-4 pb-4 pt-3.5", sigillo && "pr-24")}>
      <Icona className="h-5 w-5 shrink-0 text-primary-strong" />
      <span className="min-w-0">
        <span className="block truncate text-[14px] font-semibold text-foreground">{titolo}</span>
        {dettagli && <span className="block truncate text-[13px] text-ink-soft">{dettagli}</span>}
      </span>
    </span>
  );
}

/** La carta intestata: chi ha risposto. Tocco → il suo profilo. */
function Intestazione({ application }: { application: Application }) {
  const { job, nome, foto, verificata } = datiDi(application);
  return (
    <>
      <AvatarAttivita seme={job?.owner_id ?? application.id} foto={foto} nome={nome} className="h-11 w-11" />
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="titolo-mini truncate text-[20px]">{nome}</span>
          {verificata && <SegnoVerificato employer className="h-[18px] w-[18px] shrink-0" />}
        </span>
        <span className="block text-[13px] text-ink-soft">Vedi il profilo</span>
      </span>
      <FreccettaIcon className="h-5 w-5 shrink-0 text-ink-soft" aria-hidden="true" />
    </>
  );
}

export function LetteraRisposta({
  application,
  userId,
  stato,
  giaAperta,
  onAperta,
}: {
  application: Application;
  userId: string;
  stato: StatoBusta;
  /** Aperta prima, in questa visita: si mostra aperta senza animazione. */
  giaAperta: boolean;
  onAperta: () => void;
}) {
  const navigate = useNavigate();
  const { theme } = useAppTheme();
  const { job, Icona, nome, foto, titolo, dettagli } = datiDi(application);
  /** chiusa → (si alza la falda) → aperta → (scende l'intestata) → distesa */
  const [fase, setFase] = useState<"chiusa" | "aperta" | "distesa">(giaAperta ? "distesa" : "chiusa");
  const { data: chatId } = useChatForApplication(fase !== "chiusa" && stato === "scelto" ? application.job_id : undefined, userId);
  const refFalda = useRef<HTMLElement>(null);
  const refOmbra = useRef<HTMLSpanElement>(null);
  const refSigilloSotto = useRef<HTMLSpanElement>(null);
  const refSigilloSopra = useRef<HTMLSpanElement>(null);
  const refPiega = useRef<HTMLDivElement>(null);
  const refIntestata = useRef<HTMLElement>(null);
  const inCorso = useRef(false);
  const seme = application.id;
  const alProfilo = () => job?.owner_id && navigate(`/profile/${job.owner_id}`);

  // 1. La falda si alza verso chi guarda, ruotando sulla piega in alto,
  //    fino a quasi di taglio; poi passa dall'altra parte.
  const apri = () => {
    if (inCorso.current) return;
    inCorso.current = true;
    onAperta();
    const falda = refFalda.current;
    if (!falda || movimentoRidotto()) return setFase("distesa");
    // Ogni posa un fotogramma intero: l'ultima si ripete in fondo, se no
    // (con `steps`) arriverebbe solo alla fine e durerebbe un istante.
    const tempi: KeyframeAnimationOptions = { duration: FOTOGRAMMA * POSE_ALZA.length, fill: "forwards" };
    const scatti = (k: Keyframe[]) => k.map((p) => ({ ...p, easing: "steps(1, end)" }));
    const a = falda.animate(
      scatti([...POSE_ALZA, POSE_ALZA[POSE_ALZA.length - 1]].map((g) => ({ transform: `rotateX(${g}deg)` }))),
      tempi
    );
    refOmbra.current?.animate(scatti([...OMBRA_ALZA, 0].map((o) => ({ opacity: o }))), tempi);
    // La crepa: dalla prima posa le due metà del sigillo si separano e
    // restano separate (quella di sopra se ne va con la falda).
    const [y, g] = CREPA;
    const crepa = (verso: number) =>
      scatti(POSE_ALZA.concat(0).map(() => ({ transform: `translateY(${verso * y}px) rotate(${verso * g}deg)` })));
    refSigilloSotto.current?.animate(crepa(1), tempi);
    refSigilloSopra.current?.animate(crepa(-1), tempi);
    a.onfinish = () => setFase("aperta");
  };

  // 2. Dall'altra parte della piega scende la carta intestata (la falda
  //    vista da dentro) e la lettera si allunga, a scatti anche lei. Finita
  //    la discesa, le due metà diventano un foglio solo con la piega.
  useLayoutEffect(() => {
    if (fase !== "aperta") return;
    const piega = refPiega.current;
    const intestata = refIntestata.current;
    if (!piega || !intestata) return setFase("distesa");
    // L'ultima posa (0°) è la carta ferma: le altre un fotogramma ciascuna.
    const durata = FOTOGRAMMA * (POSE_SCENDE.length - 1);
    const giu = intestata.animate(
      POSE_SCENDE.map((g) => ({ transform: `rotateX(${g}deg)`, easing: "steps(1, end)" })),
      { duration: durata }
    );
    piega.animate(
      POSE_SCENDE.map((g) => ({ height: `${(FALDA * Math.cos((g * Math.PI) / 180)).toFixed(1)}px`, easing: "steps(1, end)" })),
      { duration: durata }
    );
    giu.onfinish = () => setFase("distesa");
  }, [fase]);

  const bottoneChat =
    stato === "scelto" && chatId ? (
      <span className="block px-4 pb-4">
        <Button className={cn("w-full gap-2", theme.btnFilled)} onClick={() => navigate(`/messaggi?chat=${chatId}`)}>
          <MessaggiIcon className="h-5 w-5" />
          Scrivi a {nome}
        </Button>
      </span>
    ) : null;

  if (fase === "chiusa") {
    return (
      <CartaCard
        come="button"
        seme={seme}
        raggio={4}
        raggioBasso={20}
        onClick={apri}
        aria-label={`Apri la risposta di ${nome} per ${titolo}`}
        className="block w-full text-left touch-feedback"
        style={{ perspective: 700, perspectiveOrigin: "50% 0" }}
      >
        {/* Sotto la falda c'è già la risposta: alzandola si scopre. */}
        <span className="block overflow-hidden px-4 pt-4" style={{ height: FALDA }}>
          <Risposta stato={stato} seme={seme} application={application} />
        </span>
        <PerIlLavoro Icona={Icona} titolo={titolo} dettagli={dettagli} sigillo />
        {/* L'ombra della falda che si alza, sulla carta sotto (ferma: niente). */}
        <span
          ref={refOmbra}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-[5]"
          style={{ height: FALDA, opacity: 0, background: "linear-gradient(hsl(var(--ink) / 0.18), hsl(var(--ink) / 0) 75%)" }}
        />
        <MezzoSigillo seme={seme} meta="sotto" refSchizzo={refSigilloSotto} />

        {/* LA FALDA: carta sulla carta, piegata sulla riga in alto. */}
        <CartaCard
          ref={refFalda}
          seme={`${seme}-falda`}
          raggio={4}
          raggioBasso={14}
          className="absolute inset-x-0 top-0 z-10 block px-4 pr-24 pt-4"
          style={{ height: FALDA, transformOrigin: "50% 0" }}
        >
          <span className="titolo-mini block text-[20px] leading-tight">Una risposta per te</span>
          <span className="mt-1.5 flex min-w-0 items-center gap-1.5">
            <span className="text-[14px] text-ink-soft">da</span>
            <AvatarAttivita seme={job?.owner_id ?? seme} foto={foto} nome={nome} className="h-5 w-5" />
            <span className="truncate text-[14px] font-medium text-foreground">{nome}</span>
          </span>
          <MezzoSigillo seme={seme} meta="sopra" refSchizzo={refSigilloSopra} />
        </CartaCard>
      </CartaCard>
    );
  }

  if (fase === "aperta") {
    // Due pezzi solo per i quattro fotogrammi della discesa.
    return (
      <div>
        <div ref={refPiega} className="relative" style={{ height: FALDA, perspective: 700, perspectiveOrigin: "50% 100%" }}>
          <CartaCard
            ref={refIntestata}
            seme={`${seme}-falda`}
            raggio={14}
            raggioBasso={4}
            className="absolute inset-x-0 bottom-0 z-10 flex items-center gap-3 px-4"
            style={{ height: FALDA, transformOrigin: "50% 100%" }}
          >
            <Intestazione application={application} />
          </CartaCard>
        </div>
        <CartaCard seme={seme} raggio={4} raggioBasso={20} className="relative block">
          <span className="block px-4 pt-4" style={{ minHeight: FALDA }}>
            <Risposta stato={stato} seme={seme} application={application} />
          </span>
          <PerIlLavoro Icona={Icona} titolo={titolo} dettagli={dettagli} />
          <FondoLettera application={application} stato={stato} nome={nome} />
          {bottoneChat}
        </CartaCard>
      </div>
    );
  }

  // Distesa: un foglio solo, con la PIEGA dove era la falda.
  return (
    <CartaCard seme={seme} className="relative block">
      <button
        type="button"
        onClick={alProfilo}
        aria-label={`Il profilo di ${nome}`}
        className="flex w-full items-center gap-3 rounded-t-[20px] px-4 text-left active:bg-paper-sunken/50"
        style={{ height: FALDA }}
      >
        <Intestazione application={application} />
      </button>
      {/* La piega: un'ombra sottile e, sotto, la carta che prende luce. */}
      <span
        aria-hidden="true"
        className="block h-px bg-paper-line"
        style={{ boxShadow: "0 1px 0 hsl(var(--paper-sheet))" }}
      />
      <span className="block px-4 pt-4" style={{ minHeight: FALDA }}>
        <Risposta stato={stato} seme={seme} application={application} />
      </span>
      <PerIlLavoro Icona={Icona} titolo={titolo} dettagli={dettagli} />
      <FondoLettera application={application} stato={stato} nome={nome} />
      {bottoneChat}
    </CartaCard>
  );
}
