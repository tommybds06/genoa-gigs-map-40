import { CENTRO_QUARTIERE } from "../constants/quartieri.ts";

/**
 * IL QUARTIERE DI UN PUNTO (30 novembre) — il più vicino fra i centri dei
 * quartieri (`constants/quartieri.ts`, da OpenStreetMap).
 *
 * Perché: il quartiere di un annuncio veniva dal PROFILO (scelto a mano in
 * registrazione) e la posizione dal PIN (scelto dopo, in configurazione).
 * Nessuno controllava che combaciassero: un'attività «Oregina» col pin ad
 * Albaro compariva a chi filtrava per Oregina (screenshot di Tommaso). Ora
 * il pin, che è il dato preciso, decide anche il quartiere.
 *
 * ⚠️ Il più vicino fra i CENTRI non è il confine vero: vicino al bordo fra
 * due quartieri può scegliere quello accanto. Per un filtro va bene; i
 * confini veri (i poligoni di OpenStreetMap) sarebbero un passo in più.
 * ⚠️ Lo stesso conto lo fa il database (`quartiere_vicino`, migration
 * 20261130120000), sulla tabella `quartieri`: stessi numeri, stesso risultato.
 */
export function quartiereVicino(lat: number, lng: number): string {
  const k = Math.cos((lat * Math.PI) / 180);
  let migliore = "";
  let minima = Infinity;
  for (const [nome, c] of Object.entries(CENTRO_QUARTIERE)) {
    const d = (c.lat - lat) ** 2 + ((c.lng - lng) * k) ** 2;
    if (d < minima) {
      minima = d;
      migliore = nome;
    }
  }
  return migliore;
}

/** Il quartiere di un annuncio: dalla posizione se c'è, se no l'etichetta
    salvata. Così il filtro e le etichette sono giusti anche sugli annunci
    pubblicati prima della correzione nel database. */
export function quartiereDi(job: { lat?: number | null; lng?: number | null; neighborhood?: string | null }): string | null {
  if (job.lat != null && job.lng != null && job.lat !== 0 && job.lng !== 0) return quartiereVicino(job.lat, job.lng);
  return job.neighborhood ?? null;
}
