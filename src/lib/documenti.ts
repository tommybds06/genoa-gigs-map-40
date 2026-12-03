/**
 * TERMINI E INFORMATIVA: CHI DEVE ACCETTARE COSA (3 dicembre 2026).
 *
 * Funzioni pure, con i test (`documenti.test.ts`). Le versioni e le date
 * stanno in `src/legale/versioni.ts`; il registro di chi ha accettato cosa
 * nella tabella `accettazioni` (migration 20261203120000), che l'app legge
 * e scrive solo tramite `registra_accettazioni`: la data la mette il server.
 *
 * Le regole:
 * - TERMINI: si accettano con la casella, in registrazione. Chi è iscritto e
 *   non ha accettato la versione IN VIGORE si ferma davanti a una schermata
 *   finché non la accetta (il «blocco»): succede una volta a chi c'era già
 *   prima dei Termini, e a ogni versione nuova quando entra in vigore.
 *   L'art. 14 dei Termini dice che chi continua a usare il Servizio dopo
 *   l'entrata in vigore li accetta: la casella è più forte di così, e per
 *   le clausole delle Attività (artt. 1341–1342 c.c.) serve comunque.
 * - CLAUSOLE: solo per le Attività, una seconda casella per ogni versione.
 * - VERSIONE ANNUNCIATA (in vigore fra qualche giorno, almeno 30 per l'art.
 *   14): un avviso che si chiude con «Ho capito», una volta per versione.
 * - INFORMATIVA: non si accetta (lo dice lei stessa). Si registra che è
 *   stata MOSTRATA: in registrazione accanto alla casella, poi con un avviso
 *   quando cambia.
 */

export type DocumentoLegale = "termini" | "privacy";
export type VoceDocumento = "termini" | "clausole" | "privacy";
export type Azione = "accettato" | "visto";

export interface VoceRegistro {
  documento: VoceDocumento;
  versione: string;
  azione: Azione;
  il: string;
}

export interface Versione {
  versione: string;
  /** «AAAA-MM-GG», ora di Genova: dal mattino di quel giorno. */
  inVigoreDal: string;
}

export type Versioni = Record<DocumentoLegale, Versione[]>;

/** La versione in vigore OGGI: l'ultima già partita. */
export function versioneInVigore(versioni: Versione[], oggi: string): Versione | null {
  const partite = versioni.filter((v) => v.inVigoreDal <= oggi);
  partite.sort((a, b) => a.inVigoreDal.localeCompare(b.inVigoreDal));
  return partite.at(-1) ?? null;
}

/** La prossima versione annunciata (in vigore da domani in poi), se c'è. */
export function versioneAnnunciata(versioni: Versione[], oggi: string): Versione | null {
  const future = versioni.filter((v) => v.inVigoreDal > oggi);
  future.sort((a, b) => a.inVigoreDal.localeCompare(b.inVigoreDal));
  return future[0] ?? null;
}

const c = (registro: VoceRegistro[], documento: VoceDocumento, versione: string, azione?: Azione) =>
  registro.some((r) => r.documento === documento && r.versione === versione && (!azione || r.azione === azione));

export interface Blocco {
  /** Nessun Termine mai accettato: chi c'era prima dei Termini. */
  prima: boolean;
  versione: string;
  /** Manca l'accettazione dei Termini di questa versione. */
  termini: boolean;
  /** Manca l'approvazione delle clausole (solo Attività). */
  clausole: boolean;
  /** La versione dell'informativa da segnare come mostrata, se manca. */
  privacy: string | null;
}

export type Avviso =
  | { tipo: "termini"; versione: string; dal: string }
  | { tipo: "privacy"; versione: string; aggiornata: boolean };

export function statoDocumenti(
  versioni: Versioni,
  registro: VoceRegistro[],
  attivita: boolean,
  oggi: string
): { blocco: Blocco | null; avviso: Avviso | null } {
  const termini = versioneInVigore(versioni.termini, oggi);
  const privacy = versioneInVigore(versioni.privacy, oggi);
  const privacyMancante = privacy && !c(registro, "privacy", privacy.versione, "visto") ? privacy.versione : null;

  if (termini) {
    const mancaTermini = !c(registro, "termini", termini.versione, "accettato");
    const mancaClausole = attivita && !c(registro, "clausole", termini.versione, "accettato");
    if (mancaTermini || mancaClausole) {
      return {
        blocco: {
          prima: !registro.some((r) => r.documento === "termini" && r.azione === "accettato"),
          versione: termini.versione,
          termini: mancaTermini,
          clausole: mancaClausole,
          privacy: privacyMancante,
        },
        avviso: null,
      };
    }
  }

  // Una cosa alla volta: prima i Termini che cambiano (hanno una data), poi
  // l'informativa.
  const prossima = versioneAnnunciata(versioni.termini, oggi);
  if (prossima && !c(registro, "termini", prossima.versione)) {
    return { blocco: null, avviso: { tipo: "termini", versione: prossima.versione, dal: prossima.inVigoreDal } };
  }
  if (privacyMancante) {
    return {
      blocco: null,
      avviso: { tipo: "privacy", versione: privacyMancante, aggiornata: registro.some((r) => r.documento === "privacy") },
    };
  }
  return { blocco: null, avviso: null };
}

/** Le voci da registrare quando si accetta (registrazione o blocco). */
export function vociAccettazione(
  versioni: Versioni,
  oggi: string,
  cosa: { termini: boolean; clausole: boolean; privacy: boolean }
): Omit<VoceRegistro, "il">[] {
  const t = versioneInVigore(versioni.termini, oggi);
  const p = versioneInVigore(versioni.privacy, oggi);
  const voci: Omit<VoceRegistro, "il">[] = [];
  if (t && cosa.termini) voci.push({ documento: "termini", versione: t.versione, azione: "accettato" });
  if (t && cosa.clausole) voci.push({ documento: "clausole", versione: t.versione, azione: "accettato" });
  if (p && cosa.privacy) voci.push({ documento: "privacy", versione: p.versione, azione: "visto" });
  return voci;
}

/** L'ultima volta che si è fatto qualcosa su un documento (per Impostazioni). */
export function ultima(registro: VoceRegistro[], documento: VoceDocumento, azione: Azione): VoceRegistro | null {
  const voci = registro.filter((r) => r.documento === documento && r.azione === azione);
  voci.sort((a, b) => a.il.localeCompare(b.il));
  return voci.at(-1) ?? null;
}

/** Chi deve approvare le clausole: le Attività (professionisti). */
export function eAttivita(profilo: { role?: string | null; tipo_employer?: string | null } | null | undefined): boolean {
  return profilo?.role === "employer" && profilo?.tipo_employer === "attivita";
}

/**
 * «1° dicembre 2026» da «2026-12-01» (una data) o da un momento
 * («2026-12-03T23:30:00Z», le accettazioni): il momento si legge nell'ora
 * del telefono, se no un'accettazione dopo mezzanotte a Genova cadrebbe nel
 * giorno prima (in UTC). Il primo del mese col «°», come si scrive.
 */
export function dataLunga(iso: string): string {
  let d: Date;
  if (iso.length > 10) d = new Date(iso);
  else {
    const [a, m, g] = iso.split("-").map(Number);
    d = new Date(a, m - 1, g);
  }
  const mese = d.toLocaleDateString("it-IT", { month: "long" });
  return `${d.getDate() === 1 ? "1°" : d.getDate()} ${mese} ${d.getFullYear()}`;
}

/** Con la preposizione davanti: «dal 3», «dall'8», «dall'11», «dal 1°». */
export function dallaData(iso: string, preposizione: "dal" | "il" | "Dal"): string {
  const data = dataLunga(iso);
  if (!/^(8|11)\s/.test(data)) return `${preposizione} ${data}`;
  return `${{ dal: "dall'", il: "l'", Dal: "Dall'" }[preposizione]}${data}`;
}
