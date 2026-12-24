/**
 * I TIMBRI D'INCHIOSTRO AL POSTO DEI TOAST (29 novembre, prova).
 *
 * Per i momenti che contano — candidatura inviata, assunzione, e dal
 * 30 novembre annuncio pubblicato, recensione inviata, attività verificata —
 * invece del nastro del toast uno schizzo d'inchiostro si stampa al centro
 * dello schermo e se ne va (`ui/Timbratore`, montato una volta in App). Gli
 * altri avvisi restano toast: un timbro per ogni cosa non sarebbe più un
 * momento.
 */
export type TipoTimbro =
  | "candidatura" // il worker si candida
  | "assunzione" // l'attività assume
  | "proposta" // chi lavora dice di sì a una proposta (24 dicembre)
  | "annuncio" // l'attività pubblica un annuncio (30 novembre)
  | "recensione" // il worker recensisce l'attività (30 novembre)
  | "verifica"; // la partita IVA risulta valida (30 novembre)

export const EVENTO_TIMBRO = "politask:timbro";

export interface Timbro {
  tipo: TipoTimbro;
  /** La riga sotto lo schizzo (e per gli screen reader). */
  testo: string;
}

export function timbra(tipo: TipoTimbro, testo: string) {
  window.dispatchEvent(new CustomEvent<Timbro>(EVENTO_TIMBRO, { detail: { tipo, testo } }));
}
