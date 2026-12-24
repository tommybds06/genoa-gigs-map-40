/**
 * RICHIAMA E PROSSIMI GIORNI (24 dicembre) — i conti, senza rete e senza
 * interfaccia (test in `richiama.test.ts`). Le regole vere le applica il
 * database (migration 20261224120000): qui si decide solo cosa mostrare.
 */
import { giornoBreve, periodoLavoro } from "./fineLavoro.ts";

/* ---- Date «2026-12-27», mai passando da `new Date("…")`: vedi lib/bacheca. ---- */
const daISO = (iso: string) => {
  const [a, m, g] = iso.split("-").map(Number);
  return new Date(a, m - 1, g);
};
const aISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** 1 = lunedì … 7 = domenica. */
const giornoSettimana = (d: Date) => ((d.getDay() + 6) % 7) + 1;
const spostaDi = (iso: string, giorni: number) => {
  const d = daISO(iso);
  d.setDate(d.getDate() + giorni);
  return aISO(d);
};

/** «sabato 27 dicembre», «giovedì 1° gennaio». */
export function giornoLungo(iso: string): string {
  const d = daISO(iso);
  const testo = d.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });
  return d.getDate() === 1 ? testo.replace(" 1 ", " 1° ") : testo;
}

/** «Sabato 27 dicembre», «Dal 3 al 10 gennaio», «Da sabato 3 gennaio». */
export function quandoProposta(inizio: string, fine: string | null): string {
  const maiuscola = (t: string) => t[0].toUpperCase() + t.slice(1);
  if (fine === inizio) return maiuscola(giornoLungo(inizio));
  if (!fine) return `Da ${giornoLungo(inizio)}`;
  const [a, b] = [daISO(inizio), daISO(fine)];
  const g = (d: Date) => (d.getDate() === 1 ? "1°" : String(d.getDate()));
  const dal = (d: Date, m: string) => (/^(8|11)$/.test(g(d)) ? `${m}ll'${g(d)}` : `${m}l ${g(d)}`);
  const mese = (d: Date) => d.toLocaleDateString("it-IT", { month: "long" });
  return a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()
    ? `${dal(a, "Da")} ${dal(b, "a")} ${mese(b)}`
    : `${dal(a, "Da")} ${mese(a)} ${dal(b, "a")} ${mese(b)}`;
}

/** Il prossimo giorno uguale: l'ultima volta era un sabato → il sabato che
 *  viene (mai oggi). Serve a precompilare la proposta. */
export function prossimoGiornoUguale(iso: string, oggi: string): string {
  const voluto = giornoSettimana(daISO(iso));
  for (let i = 1; i <= 7; i++) {
    const c = spostaDi(oggi, i);
    if (giornoSettimana(daISO(c)) === voluto) return c;
  }
  return spostaDi(oggi, 1);
}

/* ------------------------------------------------------------------ */
/* CHI SI PUÒ RICHIAMARE                                                */
/* ------------------------------------------------------------------ */

export interface LavoroFatto {
  cartellinoId: string;
  workerId: string;
  nome: string;
  foto: string | null;
  mestiere: string;
  tags: string[];
  dal: string | null;
  al: string | null;
  chatId: string | null;
}

export interface TenutaDaParte {
  workerId: string;
  nome: string;
  foto: string | null;
  titolo: string;
  tags: string[];
  /** ISO, il momento in cui è stata messa da parte. */
  il: string;
}

export interface PersonaDaRichiamare {
  workerId: string;
  nome: string;
  foto: string | null;
  /** Dal più recente. */
  lavori: LavoroFatto[];
  daParte: TenutaDaParte | null;
}

/**
 * Una riga per PERSONA, non per lavoro: chi ha lavorato qui e chi è da
 * parte, dal più recente. Niente voti, niente «consigliati»: solo l'ordine
 * del tempo (è anche il limite che non vogliamo superare, vedi
 * `brand/legale/domanda-da-parte-e-richiama.md`).
 */
export function personeDaRichiamare(fatti: LavoroFatto[], daParte: TenutaDaParte[]): PersonaDaRichiamare[] {
  const per = new Map<string, PersonaDaRichiamare>();
  const persona = (x: { workerId: string; nome: string; foto: string | null }) => {
    const p = per.get(x.workerId) ?? { workerId: x.workerId, nome: x.nome, foto: x.foto, lavori: [], daParte: null };
    per.set(x.workerId, p);
    return p;
  };
  for (const l of fatti) persona(l).lavori.push(l);
  for (const d of daParte) persona(d).daParte = d;
  const giornoLavoro = (l: LavoroFatto) => l.al ?? l.dal ?? "";
  const quando = (p: PersonaDaRichiamare) => {
    const lavoro = p.lavori[0] ? giornoLavoro(p.lavori[0]) : "";
    const messa = p.daParte ? aISO(new Date(p.daParte.il)) : "";
    return lavoro > messa ? lavoro : messa;
  };
  for (const p of per.values()) p.lavori.sort((a, b) => giornoLavoro(b).localeCompare(giornoLavoro(a)));
  return [...per.values()].sort((a, b) => quando(b).localeCompare(quando(a)) || a.nome.localeCompare(b.nome));
}

const conArticolo = (giorno: string) => (/^(8|11) /.test(giorno) ? `l'${giorno}` : `il ${giorno}`);

/** La riga sotto il nome: perché quella persona è lì. */
export function rigaPersona(p: PersonaDaRichiamare, adesso = new Date()): string {
  const [ultimo] = p.lavori;
  if (ultimo) {
    const fine = ultimo.al ?? ultimo.dal;
    if (p.lavori.length > 1) {
      return `Ha lavorato ${p.lavori.length} volte${fine ? `, l'ultima ${conArticolo(giornoBreve(daISO(fine), adesso))}` : ""}`;
    }
    // Senza «· 3 settimane» in coda: la riga deve stare accanto a «Richiama».
    const periodo = periodoLavoro(ultimo.dal, ultimo.al, adesso)?.split(" · ")[0];
    if (!periodo) return "Ha lavorato qui";
    return /–/.test(periodo) ? `Ha lavorato qui, ${periodo}` : `Ha lavorato qui ${conArticolo(periodo)}`;
  }
  return p.daParte ? `Da parte · ${p.daParte.titolo}` : "";
}

/* ------------------------------------------------------------------ */
/* I PROSSIMI GIORNI                                                    */
/* ------------------------------------------------------------------ */

export interface FonteTurno {
  id: string;
  /** Chi: la persona per l'attività, l'attività per chi lavora. */
  nome: string;
  dataInizio: string | null;
  dataFine: string | null;
  /** Come nel cartellino: [1..7] giorni fissi, [] variabili, null non fissati. */
  giorni: number[] | null;
  orari: string | null;
  /** Una proposta senza risposta: il turno non è ancora deciso. */
  inAttesa: boolean;
}

export interface Giornata {
  giorno: string;
  /** «Oggi», «Dom», «Sab 27». */
  etichetta: string;
  turni: FonteTurno[];
}

const inizioOrario = (o: string | null) => {
  const m = o?.match(/(\d{1,2})(?:[:.](\d{2}))?/);
  return m ? Number(m[1]) * 60 + Number(m[2] ?? 0) : 24 * 60;
};

/**
 * Chi c'è, giorno per giorno, da oggi per una settimana. Chi non ha un
 * giorno solo né giorni fissi non si può mettere in calendario: torna in
 * `senzaGiorni`, così la bacheca lo dice invece di farlo sparire.
 */
export function prossimiGiorni(fonti: FonteTurno[], oggi: string, quanti = 7): { giornate: Giornata[]; senzaGiorni: FonteTurno[] } {
  const senzaGiorni: FonteTurno[] = [];
  const datate = fonti.filter((f) => {
    if (f.dataFine && f.dataFine < oggi) return false;
    const unGiorno = !!f.dataInizio && f.dataInizio === f.dataFine;
    if (unGiorno || (f.giorni && f.giorni.length > 0)) return true;
    // Una proposta di più giorni: si vede almeno il giorno in cui comincia.
    if (f.inAttesa && f.dataInizio) return true;
    if (!f.inAttesa) senzaGiorni.push(f);
    return false;
  });
  const giornate: Giornata[] = [];
  for (let i = 0; i < quanti; i++) {
    const giorno = spostaDi(oggi, i);
    const d = daISO(giorno);
    const turni = datate
      .filter((f) => {
        if (f.giorni && f.giorni.length > 0) {
          return f.giorni.includes(giornoSettimana(d)) && (!f.dataInizio || f.dataInizio <= giorno) && (!f.dataFine || f.dataFine >= giorno);
        }
        return f.dataInizio === giorno;
      })
      .sort((a, b) => inizioOrario(a.orari) - inizioOrario(b.orari) || a.nome.localeCompare(b.nome));
    if (turni.length === 0) continue;
    const breve = d.toLocaleDateString("it-IT", { weekday: "short" }).replace(".", "");
    giornate.push({
      giorno,
      etichetta: i === 0 ? "Oggi" : i === 1 ? "Domani" : `${breve[0].toUpperCase()}${breve.slice(1)} ${d.getDate()}`,
      turni,
    });
  }
  return { giornate, senzaGiorni };
}
