/**
 * IL POLPO DEL GOLFO: dove sta e quanto è grande (24 dicembre, scelte di
 * Tommaso). Un punto vero del mare, un po' al largo: aprendo la mappa non si
 * vede, ci si arriva scorrendo. È grande 50 px allo zoom del suo screenshot
 * (12) e da lì segue la mappa: raddoppia a ogni livello, come una cosa che sta
 * lì davvero e a cui ci si avvicina.
 */
export const POLPO = { lat: 44.362, lng: 8.9385 };

const ALTO_A_12 = 50;
/** Oltre, la mappa è tutta mare: inutile disegnare un tentacolo di 5 schermi. */
const ZOOM_MASSIMO = 17;

/** Quanti pixel è alto, dal pelo dell'acqua in su. */
export const altezzaPolpo = (zoom: number) => ALTO_A_12 * 2 ** (Math.min(zoom, ZOOM_MASSIMO) - 12);

/** Sotto questa altezza non esce: a mappa così lontana non si vedrebbe. */
const MINIMO = 20;

export interface Vista {
  zoom: number;
  /** Il punto del polpo in pixel, dall'angolo in alto a sinistra della mappa. */
  x: number;
  y: number;
  larga: number;
  alta: number;
}

/** Si vede abbastanza da farlo uscire: tutto intero, o metà mappa se è enorme. */
export function polpoInVista({ zoom, x, y, larga, alta }: Vista) {
  const alto = altezzaPolpo(zoom);
  if (alto < MINIMO) return false;
  const largo = Math.min(alto * 0.45, larga * 0.25);
  return x > largo && x < larga - largo && y > Math.min(alto, alta / 2) && y < alta - 16;
}

/** Manca poco: è il momento di scaricare i disegni, così all'arrivo ci sono. */
export function polpoVicino({ zoom, x, y, larga, alta }: Vista) {
  return altezzaPolpo(zoom) >= MINIMO && x > -larga * 0.4 && x < larga * 1.4 && y > -alta * 0.4 && y < alta * 1.4;
}
