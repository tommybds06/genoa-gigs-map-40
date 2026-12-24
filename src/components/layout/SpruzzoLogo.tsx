import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { SCHIZZI } from "@/components/icons/inchiostro";
import { CENTRI_GOCCE, LETTERE, POSE, VENTOSE, VISTA_LOGO, type PosaTentacolo } from "@/components/icons/tentacolo";
import { movimentoRidotto } from "@/lib/aScatti";
import { gerarchiaScura } from "@/lib/gerarchia";
import { spruzzo, spruzzoSvg, type DatiSpruzzo, type Punto, type SchizzoSpruzzo } from "@/lib/spruzzo";
import { cn } from "@/lib/utils";

/**
 * IL TENTACOLO DEL LOGO CHE SPRUZZA (24 dicembre) — la sorpresa dei 5 tocchi
 * (`LogoTestata`). Si raccoglie, l'inchiostro gli sale dentro, si srotola,
 * spruzza, rincula e si riarriccia (1,5 s); la macchia resta sulla pagina e
 * cola via (3 s in tutto).
 *
 * - A scatti come ogni cosa di carta, ma a 16 pose al secondo e non 12:
 *   scelta di Tommaso («un po' stop motion, ma comunque fluida»), lo stesso
 *   ritmo del logo animato all'apertura.
 * - Il logo qui è lo stesso disegno del file, nello stesso posto: mentre si
 *   muove prende il posto dell'immagine ferma, poi glielo ridà. Lo scambio
 *   sposta il logo di un quarto di pixel dello schermo: misurato, non si vede.
 * - L'inchiostro è BRUNO (`--ink`) per tutti e due i ruoli: nel colore del
 *   tentacolo si confonderebbe col tentacolo. Sta in un portal sopra tutto e
 *   non prende tocchi: la pagina sotto si usa.
 * - Si disegna scrivendo gli attributi, senza passare da React.
 */
const AL_SECONDO = 16;
/** Un fotogramma, in dodicesimi di secondo (le unità delle pose chiave). */
const PASSO = 12 / AL_SECONDO;
/** In dodicesimi: quando esce l'inchiostro, quando finisce tutto; `VIA` si
    conta da quando esce. */
const ESCE = 8;
const VIA = 22;
const FINE = ESCE + VIA + 6.5;
/** L'ultimo fotogramma in cui il getto è attaccato alla punta. */
const STACCO = 13;

/** Il tentacolo in un tracciato solo, con le ventose che sono buchi veri. */
function tracciato({ corpo, ventose, schiaccia: [sx, sy] }: PosaTentacolo) {
  return (
    corpo +
    ventose
      .map(([x, y, giro, scala], i) => {
        const c = Math.cos(giro) * scala;
        const s = Math.sin(giro) * scala;
        const v = VENTOSE[i];
        let d = "M";
        for (let k = 0; k < v.length; k += 2) {
          d += `${k === 2 ? "C" : k ? " " : ""}${(x + (v[k] * c - v[k + 1] * s) * sx).toFixed(2)} ${(y + (v[k] * s + v[k + 1] * c) * sy).toFixed(2)}`;
        }
        return `${d}Z`;
      })
      .join("")
  );
}

/** Uno dei tre schizzi, a caso, girato a caso: ogni volta una macchia sua. */
function schizzoACaso() {
  const n = Math.floor(Math.random() * SCHIZZI.length);
  const { viewBox, centro, tracciati } = SCHIZZI[n];
  const disegno: SchizzoSpruzzo = { larga: Number(viewBox.split(" ")[2]), centro, tracciati, centri: CENTRI_GOCCE[n] };
  return { disegno, gradi: Math.floor(Math.random() * 360), seme: 1 + Math.floor(Math.random() * 999) };
}

export default function SpruzzoLogo({ employer, onPronto, onFine }: { employer: boolean; onPronto: () => void; onFine: () => void }) {
  const refLogo = useRef<SVGSVGElement>(null);
  const refTentacolo = useRef<SVGPathElement>(null);
  const refInchiostro = useRef<SVGGElement>(null);
  const rif = useRef({ onPronto, onFine });
  rif.current = { onPronto, onFine };

  useLayoutEffect(() => {
    const logo = refLogo.current;
    const tentacolo = refTentacolo.current;
    const inchiostro = refInchiostro.current;
    if (!logo || !tentacolo || !inchiostro) return;

    // Dalle unità del file del logo ai pixel dello schermo.
    const r = logo.getBoundingClientRect();
    const [vx, vy, , vh] = VISTA_LOGO.split(" ").map(Number);
    const k = r.height / vh;
    const punta = (n: number): Punto => {
      const [x, y] = POSE[Math.min(n, STACCO)].punta;
      return [r.left + (x - vx) * k, r.top + (y - vy) * k];
    };
    const [w, h] = [window.innerWidth, window.innerHeight];
    const scala = Math.min(1.1, w / 390);
    const fissi: Omit<DatiSpruzzo, "da"> = {
      ...schizzoACaso(),
      a: [w * 0.525, h * 0.42],
      misura: 270 * scala,
      spesso: 9 * scala,
      cresce: 2.4,
      via: VIA,
    };
    const macchia = (n: number, t: number) => {
      const da = punta(n);
      return spruzzoSvg(spruzzo(t - ESCE, { ...fissi, da, mezzo: [da[0] + 105 * scala, da[1] - 6 * scala] }));
    };

    // «Riduci movimento»: la macchia c'è, sta lì un secondo e sbiadisce.
    if (movimentoRidotto()) {
      inchiostro.innerHTML = macchia(STACCO, ESCE + 12);
      const via = inchiostro.animate([{ opacity: 1 }, { opacity: 0 }], { delay: 1000, duration: 400, fill: "forwards" });
      via.onfinish = () => rif.current.onFine();
      return () => via.cancel();
    }

    let inizio: number | null = null;
    let ultimo = -1;
    let id = 0;
    const disegna = (n: number) => {
      tentacolo.setAttribute("d", tracciato(POSE[n] ?? POSE[0]));
      const t = n * PASSO;
      if (t >= ESCE) inchiostro.innerHTML = macchia(n, t);
    };
    const giro = (ora: number) => {
      inizio ??= ora;
      const n = Math.floor(((ora - inizio) / 1000) * AL_SECONDO);
      if (n * PASSO >= FINE) return rif.current.onFine();
      if (n !== ultimo) {
        ultimo = n;
        disegna(n);
      }
      id = requestAnimationFrame(giro);
    };
    disegna(0);
    rif.current.onPronto();
    id = requestAnimationFrame(giro);
    return () => cancelAnimationFrame(id);
  }, []);

  const colore = gerarchiaScura()
    ? employer ? "text-employer-800" : "text-primary-strong"
    : employer ? "text-employer" : "text-primary";

  return (
    <>
      <svg
        ref={refLogo}
        aria-hidden="true"
        viewBox={VISTA_LOGO}
        className={cn("pointer-events-none absolute left-0 top-0 h-14 w-auto overflow-visible", colore)}
        fill="currentColor"
        style={movimentoRidotto() ? { visibility: "hidden" } : undefined}
      >
        {LETTERE.map((d, i) => (
          <path key={i} d={d} />
        ))}
        <path ref={refTentacolo} fillRule="evenodd" />
      </svg>
      {createPortal(
        <svg aria-hidden="true" className="pointer-events-none fixed inset-0 z-[90] h-full w-full text-ink" fill="currentColor">
          <g ref={refInchiostro} />
        </svg>,
        document.body
      )}
    </>
  );
}
