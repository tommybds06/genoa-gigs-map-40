/**
 * LA LISTA DELLE CHAT: fissate, nascoste, e la ricerca dentro una chat
 * (13 novembre 2026). Funzioni pure, senza import: le esegue anche `npm test`.
 *
 * - **Fissata** → in cima. Fra le fissate, e fra le altre, resta l'ordine di
 *   prima (l'ultima attività).
 * - **Nascosta** («Nascondi», decisione di Tommaso: per me soltanto) → fuori
 *   dalla lista FINCHÉ non arriva un messaggio più recente di quando è stata
 *   nascosta. Non si cancella niente: la chat è la traccia degli accordi.
 */
export interface StatoChat {
  fissata_il?: string | null;
  nascosta_il?: string | null;
  last_message?: { created_at: string } | null;
}

const tempo = (iso: string | null | undefined) => (iso ? new Date(iso).getTime() : NaN);

export function eNascosta(c: StatoChat): boolean {
  const da = tempo(c.nascosta_il);
  if (Number.isNaN(da)) return false;
  const ultimo = tempo(c.last_message?.created_at);
  return Number.isNaN(ultimo) || ultimo <= da;
}

/** Le chat da mostrare: senza le nascoste, le fissate in cima. Ordine stabile. */
export function chatInLista<T extends StatoChat>(chats: T[]): T[] {
  const visibili = chats.filter((c) => !eNascosta(c));
  return [...visibili.filter((c) => !!c.fissata_il), ...visibili.filter((c) => !c.fissata_il)];
}

/* ------------------------------------------------------------------ */
/* Cercare dentro una chat                                             */
/* ------------------------------------------------------------------ */

/**
 * Minuscole e senza accenti, UN carattere per carattere: così la posizione
 * trovata nel testo «pulito» è la stessa nel testo vero, e si può mettere in
 * evidenza il pezzo giusto. L'apostrofo curvo (’, quello della tastiera
 * dell'iPhone) vale come quello dritto (7 dicembre): «sant'ilario» trova
 * «Sant’Ilario». ⚠️ La stessa regola sta nel database, in
 * `testo_per_cercare` (migration `20261207160000_cerca_messaggi.sql`).
 */
export function senzaAccenti(testo: string): string {
  let fuori = "";
  for (const ch of testo) {
    if (ch === "\u2019" || ch === "\u2018") {
      fuori += "'";
      continue;
    }
    const base = ch.normalize("NFD")[0] ?? ch;
    // Un carattere fuori dal piano base (un'emoji) occupa due posti: restano due.
    fuori += ch.length === 1 ? base.toLowerCase().slice(0, 1) || ch : ch;
  }
  return fuori;
}

export interface Trovato<T> {
  messaggio: T;
  /** Il testo in cui si è cercato, e dove sta la corrispondenza. */
  testo: string;
  inizio: number;
  fine: number;
}

/**
 * I messaggi che contengono `cerca`, dal più recente. Sotto i 2 caratteri
 * niente: una lettera sola troverebbe tutto.
 */
export function cercaMessaggi<T extends { created_at: string }>(
  messaggi: T[],
  cerca: string,
  testoDi: (m: T) => string
): Trovato<T>[] {
  const ago = senzaAccenti(cerca.trim());
  if (ago.length < 2) return [];
  const trovati: Trovato<T>[] = [];
  for (const m of messaggi) {
    const testo = testoDi(m);
    if (!testo) continue;
    const i = senzaAccenti(testo).indexOf(ago);
    if (i !== -1) trovati.push({ messaggio: m, testo, inizio: i, fine: i + ago.length });
  }
  return trovati.sort((a, b) => (a.messaggio.created_at < b.messaggio.created_at ? 1 : -1));
}

/* ------------------------------------------------------------------ */
/* Cercare fra TUTTE le chat (7 dicembre)                              */
/* ------------------------------------------------------------------ */

/** Dove sta `cerca` in `testo`, senza badare ad accenti e maiuscole. */
export function trovaIn(testo: string | null | undefined, cerca: string): { inizio: number; fine: number } | null {
  const ago = senzaAccenti(cerca.trim());
  if (!testo || ago.length < 2) return null;
  const i = senzaAccenti(testo).indexOf(ago);
  return i === -1 ? null : { inizio: i, fine: i + ago.length };
}

export interface ChatTrovata<T> {
  chat: T;
  /** Dove si è trovato: nel nome della persona o nel titolo dell'annuncio. */
  campo: "nome" | "annuncio";
  testo: string;
  inizio: number;
  fine: number;
}

/**
 * Le chat il cui NOME (della persona) o il cui ANNUNCIO contiene il testo,
 * nell'ordine della lista. Il nome vince: «Marco» in «Marco Rossi» e in
 * «Cameriere da Marco» è prima di tutto la persona.
 */
export function cercaChat<T>(
  chats: T[],
  cerca: string,
  campi: (c: T) => { nome?: string | null; annuncio?: string | null }
): ChatTrovata<T>[] {
  const fuori: ChatTrovata<T>[] = [];
  for (const chat of chats) {
    const { nome, annuncio } = campi(chat);
    const n = trovaIn(nome, cerca);
    if (n) {
      fuori.push({ chat, campo: "nome", testo: nome!, ...n });
      continue;
    }
    const a = trovaIn(annuncio, cerca);
    if (a) fuori.push({ chat, campo: "annuncio", testo: annuncio!, ...a });
  }
  return fuori;
}

/**
 * Il testo per un filtro `ilike` di PostgREST, coi caratteri speciali di
 * LIKE (`%`, `_` e la barra rovesciata) resi letterali. Solo per il
 * ripiego, quando nel database manca `cerca_messaggi`.
 */
export const perLike = (testo: string) => testo.trim().replace(/[\\%_]/g, (c) => `\\${c}`);

/**
 * Il pezzo di testo da mostrare attorno alla corrispondenza: se sta in fondo
 * a un messaggio lungo, in una riga troncata non si vedrebbe.
 */
export function ritaglio(t: { testo: string; inizio: number; fine: number }, prima = 24) {
  const da = t.inizio > prima ? t.inizio - prima : 0;
  return {
    prima: (da > 0 ? "…" : "") + t.testo.slice(da, t.inizio),
    trovato: t.testo.slice(t.inizio, t.fine),
    dopo: t.testo.slice(t.fine),
  };
}
