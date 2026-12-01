/**
 * IL RIORDINO DELLE FOTO (1° dicembre) — i conti, senza DOM, con i test
 * (`riordino.test.ts`). Il gesto sta in `components/profile/PhotoGalleryManager`.
 */

export interface Punto {
  x: number;
  y: number;
}

/** L'ordine nuovo: l'elemento al posto `da` spostato al posto `a`. */
export function sposta<T>(lista: readonly T[], da: number, a: number): T[] {
  const nuova = [...lista];
  const [preso] = nuova.splice(da, 1);
  nuova.splice(a, 0, preso);
  return nuova;
}

/**
 * Dove va ogni elemento quando `da` finisce in `a`: per ogni posto di prima,
 * il posto di dopo. Gli altri scorrono di uno per fargli spazio.
 */
export function postiDopo(n: number, da: number, a: number): number[] {
  return Array.from({ length: n }, (_, i) => {
    if (i === da) return a;
    if (da < a && i > da && i <= a) return i - 1;
    if (a < da && i >= a && i < da) return i + 1;
    return i;
  });
}

/** Il posto il cui centro è più vicino al punto (il centro della foto presa). */
export function postoPiuVicino(centri: readonly Punto[], p: Punto): number {
  let migliore = 0;
  let distanza = Infinity;
  centri.forEach((c, i) => {
    const d = (c.x - p.x) ** 2 + (c.y - p.y) ** 2;
    if (d < distanza) {
      distanza = d;
      migliore = i;
    }
  });
  return migliore;
}
