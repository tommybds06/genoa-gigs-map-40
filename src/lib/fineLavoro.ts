/**
 * LA FINE DI UN LAVORO (23 dicembre) — i conti, senza rete e senza interfaccia
 * (test in `fineLavoro.test.ts`). Le regole vere le applica il database
 * (`segnala_fine`, `rimanda_fine`, `chiudi_lavori_scaduti`, migration
 * 20261223120000): qui si decide solo cosa mostrare.
 */

/** Il silenzio di chi offre: dopo 7 giorni un lavoro ASSUNTO si chiude da solo.
 *  Va cambiato INSIEME alle funzioni del database. */
export const GIORNI_SILENZIO = 7;
/** Chi è stato solo accettato può dire «ho finito» da due giorni dopo. */
const GIORNI_DA_ACCETTATO = 2;
const GIORNO = 86_400_000;

/** «23 dic», con l'anno solo se non è quello in corso. */
export function giornoBreve(d: Date, adesso = new Date()): string {
  const anno = d.getFullYear() === adesso.getFullYear() ? {} : ({ year: "numeric" } as const);
  return d.toLocaleDateString("it-IT", { day: "numeric", month: "short", ...anno });
}

/** Il giorno della chiusura automatica: la fa il giro della notte dopo i 7 giorni. */
export function quandoSiChiude(segnalataIl: string): Date {
  return new Date(new Date(segnalataIl).getTime() + (GIORNI_SILENZIO + 1) * GIORNO);
}

export interface FineCandidatura {
  status: string | null | undefined;
  fineSegnalataIl: string | null | undefined;
  fineRimandataIl: string | null | undefined;
}

/** Cosa può fare chi ha lavorato, e cosa deve sapere. */
export function fineDiChiLavora(
  c: FineCandidatura & { dataInizio?: string | null },
  attivita: string,
  adesso = new Date()
): { puo: boolean; nota: string | null } {
  if (c.status !== "accepted" && c.status !== "hired") return { puo: false, nota: null };
  if (c.fineSegnalataIl) {
    return {
      puo: false,
      nota:
        c.status === "hired"
          ? `Hai segnato il lavoro come finito. Se ${attivita} non risponde, si chiude da solo il ${giornoBreve(quandoSiChiude(c.fineSegnalataIl), adesso)}.`
          : `Hai segnato il lavoro come finito. Ora serve la conferma di ${attivita}.`,
    };
  }
  if (c.fineRimandataIl) {
    const dal = new Date(new Date(c.fineRimandataIl).getTime() + GIORNI_SILENZIO * GIORNO);
    if (dal > adesso) {
      return {
        puo: false,
        nota:
          c.status === "hired"
            ? `Per ${attivita} il lavoro continua. Se per te è finito, dal ${giornoBreve(dal, adesso)} puoi segnarlo di nuovo e si chiude.`
            : `${attivita} non ha confermato il lavoro. Se hai lavorato lì, scrivi in chat per chiarire.`,
      };
    }
  }
  // Le date degli accordi sono giorni («2026-12-20»): si confrontano come tali.
  if (c.dataInizio && c.dataInizio > giornoISO(adesso)) return { puo: false, nota: null };
  return { puo: true, nota: null };
}

/**
 * «Ho finito» anche nella striscia della chat? Solo quando la fine è
 * plausibile: in un lavoro di mesi un bottone così in vista ogni giorno
 * sembrerebbe un invito ad andarsene. Dalla scheda del lavoro c'è sempre.
 */
export function finePlausibile(
  c: { status: string | null | undefined; aggiornataIl: string | null; dataFine: string | null; tags: string[] },
  adesso = new Date()
): boolean {
  if (c.dataFine) return c.dataFine <= giornoISO(adesso);
  if (c.status === "accepted") {
    return !!c.aggiornataIl && adesso.getTime() - new Date(c.aggiornataIl).getTime() > GIORNI_DA_ACCETTATO * GIORNO;
  }
  return c.tags.includes("Una tantum") || c.tags.includes("Giorni");
}

function giornoISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const daISO = (iso: string) => {
  const [a, m, g] = iso.split("-").map(Number);
  return new Date(a, m - 1, g);
};

/**
 * Il periodo nello storico: «20 dic», «19–20 dic», «3 nov – 20 dic · 6
 * settimane». La durata in parole solo dalle due settimane in su: sotto, le
 * date la dicono già. `null` se le date non si sanno.
 */
export function periodoLavoro(dal: string | null | undefined, al: string | null | undefined, adesso = new Date()): string | null {
  if (!al) return dal ? giornoBreve(daISO(dal), adesso) : null;
  const fine = daISO(al);
  if (!dal || dal === al) return giornoBreve(fine, adesso);
  const inizio = daISO(dal);
  const stessoMese = inizio.getMonth() === fine.getMonth() && inizio.getFullYear() === fine.getFullYear();
  const date = stessoMese
    ? `${inizio.getDate()}–${giornoBreve(fine, adesso)}`
    : `${giornoBreve(inizio, inizio.getFullYear() === fine.getFullYear() ? inizio : adesso)} – ${giornoBreve(fine, adesso)}`;
  const giorni = Math.round((fine.getTime() - inizio.getTime()) / GIORNO) + 1;
  if (giorni < 14) return date;
  if (giorni < 60) return `${date} · ${Math.round(giorni / 7)} settimane`;
  return `${date} · ${Math.round(giorni / 30.4)} mesi`;
}
