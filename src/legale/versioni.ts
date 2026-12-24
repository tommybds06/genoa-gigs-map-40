/**
 * LE VERSIONI DI TERMINI E INFORMATIVA (3 dicembre 2026).
 *
 * I testi sono JSON generati da `node brand/legale/esporta-app.mjs` a partire
 * da `brand/legale/termini.html` e `privacy.html` (la stessa sorgente dei
 * PDF): non si scrivono a mano. Si caricano solo quando servono (un pezzo a
 * parte nella build).
 *
 * PER PUBBLICARE UNA VERSIONE NUOVA:
 * 1. cambiare il numero di versione e la data nel file HTML, poi
 *    `node brand/legale/esporta-app.mjs` (si rifiuta di riscrivere una
 *    versione già esportata con un testo diverso);
 * 2. aggiungere qui la riga, SENZA togliere quella vecchia: chi apre
 *    Impostazioni prima della data legge ancora quella in vigore;
 * 3. Termini: `inVigoreDal` almeno 30 giorni dopo la pubblicazione (art. 14).
 *    Fino a quella data gli iscritti vedono un avviso; da quella data, chi
 *    non l'ha accettata si ferma finché non lo fa. L'informativa non si
 *    accetta: dal giorno in cui è in vigore compare un avviso.
 * 4. `novita`: due o tre righe su cosa cambia, mostrate nell'avviso e al
 *    blocco. Facoltative, ma chi deve accettare di nuovo le merita.
 *    Informativa: si vedono solo a chi aveva già visto una versione prima.
 */
import { versioneAnnunciata, versioneInVigore, type DocumentoLegale, type Versione, type Versioni } from "@/lib/documenti";

export interface ArticoloLegale {
  id: string;
  numero: string | null;
  nome: string;
  html: string;
}

export interface TestoLegale {
  documento: DocumentoLegale;
  titolo: string;
  /** «Versione 0.9, provvisoria — ultimo aggiornamento: 1° dicembre 2026» */
  riga: string;
  versione: string;
  intro: string;
  articoli: ArticoloLegale[];
  /** Solo Termini: le clausole da approvare a parte (Attività). */
  clausole?: string[];
}

export interface VersioneLegale extends Versione {
  novita?: string[];
  carica: () => Promise<TestoLegale>;
}

const json = (m: { default: unknown }) => m.default as TestoLegale;

export const VERSIONI_LEGALI: Record<DocumentoLegale, VersioneLegale[]> = {
  termini: [
    {
      versione: "0.9",
      inVigoreDal: "2026-12-01",
      carica: () => import("./termini-0.9.json").then(json),
    },
    // La 0.9.1 (7 giorni, solo il potenziamento: `termini-0.9.1.json`) NON
    // si pubblica (Tommaso, 13 dicembre): fino al lancio l'app la usano in
    // pochi e un'accettazione in più pesa. Le due modifiche entrano nei
    // Termini 1.0 della S.r.l.; intanto l'app dà più di quanto promette la
    // 0.9 (7 giorni invece di 48 ore) e toglie una funzione (art. 14.3).
  ],
  privacy: [
    {
      versione: "0.9",
      inVigoreDal: "2026-12-03",
      carica: () => import("./privacy-0.9.json").then(json),
    },
    {
      versione: "0.9.1",
      inVigoreDal: "2026-12-04",
      novita: [
        "Le email le spedisce Lovable, tramite Mailgun nell'Unione europea, al posto di Resend.",
        "Arrivano da noreply@politask.app. In fondo c'è un link per non riceverne più, tranne quelle per l'accesso e la password.",
      ],
      carica: () => import("./privacy-0.9.1.json").then(json),
    },
    {
      versione: "0.9.2",
      inVigoreDal: "2026-12-05",
      novita: [
        "Si può bloccare un account: conserviamo chi hai bloccato e da quando, fino allo sblocco o all'eliminazione di uno dei due account.",
        "Chi è bloccato non riceve avvisi: in chat legge solo che non può più scrivere.",
      ],
      carica: () => import("./privacy-0.9.2.json").then(json),
    },
    {
      versione: "0.9.3",
      inVigoreDal: "2026-12-23",
      novita: [
        "Se dopo 30 minuti non hai letto la risposta a una candidatura o un messaggio, ti avvisiamo per email. Il testo dei messaggi non c'è: resta in chat.",
        "Nello storico di chi ha lavorato si vede il periodo in cui il lavoro si è svolto.",
      ],
      carica: () => import("./privacy-0.9.3.json").then(json),
    },
    {
      versione: "0.9.4",
      inVigoreDal: "2026-12-24",
      novita: [
        "Chi ha pubblicato un annuncio può tenerti da parte per un lavoro futuro, o proportene uno. Te lo diciamo, e puoi dire di no.",
        "Chi è in chat può chiamarsi dall'app. La voce non viene registrata, e nessuno vede il numero dell'altro.",
        "Se nessuno risponde a una candidatura, tre giorni dopo la scadenza dell'annuncio la chiudiamo noi.",
      ],
      carica: () => import("./privacy-0.9.4.json").then(json),
    },
  ],
};

/** Solo numeri e date, per la logica pura (`lib/documenti.ts`). */
export const VERSIONI: Versioni = {
  termini: VERSIONI_LEGALI.termini.map(({ versione, inVigoreDal }) => ({ versione, inVigoreDal })),
  privacy: VERSIONI_LEGALI.privacy.map(({ versione, inVigoreDal }) => ({ versione, inVigoreDal })),
};

export const TITOLI: Record<DocumentoLegale, string> = {
  termini: "Termini d'uso",
  privacy: "Informativa privacy",
};

/** Oggi a Genova, «AAAA-MM-GG» (ora locale del telefono, mai UTC). */
export function oggiLocale(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function versioneLegale(documento: DocumentoLegale, versione: string): VersioneLegale | null {
  return VERSIONI_LEGALI[documento].find((v) => v.versione === versione) ?? null;
}

export function inVigoreOggi(documento: DocumentoLegale): VersioneLegale | null {
  const v = versioneInVigore(VERSIONI[documento], oggiLocale());
  return v ? versioneLegale(documento, v.versione) : null;
}

export function annunciataOggi(documento: DocumentoLegale): VersioneLegale | null {
  const v = versioneAnnunciata(VERSIONI[documento], oggiLocale());
  return v ? versioneLegale(documento, v.versione) : null;
}

// Le date in italiano stanno in lib/documenti.ts, con i test.
export { dataLunga, dallaData } from "@/lib/documenti";
