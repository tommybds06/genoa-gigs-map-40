import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Marker, useMap } from "react-map-gl";
import { useScheda } from "@/hooks/useScheda";
import { GIRO_RIPOSO, OMBRA_MARE, PELO, TAGLIO, acquaPolpo, type FasePolpo, type Tratto } from "@/lib/acquaPolpo";
import { movimentoRidotto } from "@/lib/aScatti";
import { gerarchiaScura } from "@/lib/gerarchia";
import { POLPO, altezzaPolpo, polpoInVista, polpoVicino } from "@/lib/polpo";
import { cn } from "@/lib/utils";

/**
 * IL POLPO DEL GOLFO (24 dicembre) — il tentacolo del logo che esce dal mare.
 * Una sorpresa: sta al largo, dove si arriva solo scorrendo la mappa. Esce una
 * volta per apertura dell'app, resta lì finché non lo si tocca, e toccato si
 * srotola e torna giù. Disegni dallo schizzo di Tommaso
 * (`brand/animazioni/polpo`); dove sta e quanto è grande: `lib/polpo`.
 *
 * - È attaccato a un punto della mappa e cresce con lo zoom. ⚠️ Si cambiano
 *   larghezza e altezza del disegno, non `scale`: i marker di Mapbox hanno
 *   `will-change: transform`, e ingrandito così verrebbe sfocato.
 * - A scatti, 16 pose al secondo come il tentacolo del logo. Mentre sta fuori
 *   si muove solo l'acqua, e solo se lo si sta guardando.
 * - Prende i tocchi solo il tentacolo (con un'area da almeno 44 px): dal mare
 *   attorno la mappa si trascina come sempre.
 * - Nessun ruolo di bottone, come il logo: non è un comando.
 */
type Dati = typeof import("@/components/icons/polpo");
type Posa = Dati["ENTRATA"][number];
const AL_SECONDO = 16;
const PASSO = 12 / AL_SECONDO;
/** Il punto deve restare in vista un momento: chi ci passa sopra di corsa non lo consuma. */
const ATTESA = 400;
/** Il pezzo di tavola disegnato, attorno a dove esce. */
const LARGO = 800;
const SU = 740;
const GIU = 130;

/** ⚠️ Del modulo, non del componente: «una volta per apertura» vale anche se
    la mappa si rimonta. Si azzera ricaricando l'app. */
let andato = false;
let uscito = false;

const disegnaTratti = (l: Tratto[]) =>
  l.map((t) => `<path d="${t.d}" fill="${t.colore === "ombra" ? OMBRA_MARE : "hsl(var(--paper-sheet))"}" fill-rule="evenodd" opacity="${(t.opaco ?? 1).toFixed(2)}"/>`).join("");

/** Le ventose di una posa, ognuna girata al suo posto. */
function disegnaVentose({ VENTOSE }: Dati, posa: NonNullable<Posa>) {
  return posa.ventose
    .map((m, i) => {
      if (!m) return "";
      const [x, y, giro, scala] = m;
      const c = Math.cos(giro) * scala;
      const s = Math.sin(giro) * scala;
      const v = VENTOSE[i];
      let d = "M";
      for (let k = 0; k < v.length; k += 2) d += `${k === 2 ? "C" : k ? " " : ""}${(x + v[k] * c - v[k + 1] * s).toFixed(1)} ${(y + v[k] * s + v[k + 1] * c).toFixed(1)}`;
      return `${d}Z`;
    })
    .join("");
}

export function PolpoDelGolfo({ employer }: { employer: boolean }) {
  const { current: mappa } = useMap();
  const { visibile } = useScheda();
  const [dati, setDati] = useState<Dati | null>(null);
  const [fuori, setFuori] = useState(uscito && !andato);

  // Chi guarda la mappa adesso, letto dagli ascoltatori senza rifarli.
  const guardata = useRef(visibile);
  guardata.current = visibile;

  const vista = useCallback(() => {
    if (!mappa) return null;
    const { x, y } = mappa.project([POLPO.lng, POLPO.lat]);
    const { clientWidth: larga, clientHeight: alta } = mappa.getContainer();
    return { zoom: mappa.getZoom(), x, y, larga, alta };
  }, [mappa]);

  // Aspetta che la mappa arrivi lì.
  useEffect(() => {
    if (!mappa || andato || (fuori && dati)) return;
    let vivo = true;
    let chiesti = false;
    let timer = 0;
    const carica = () => {
      if (chiesti) return;
      chiesti = true;
      // Senza rete non esce, e si riprova al prossimo movimento.
      import("@/components/icons/polpo").then((d) => vivo && setDati(d), () => { chiesti = false; });
    };
    const guarda = () => {
      const v = vista();
      if (!v || !guardata.current) return;
      if (fuori || polpoVicino(v)) carica();
      if (fuori) return;
      if (!polpoInVista(v)) {
        window.clearTimeout(timer);
        timer = 0;
      } else if (!timer) {
        timer = window.setTimeout(() => {
          timer = 0;
          const ora = vista();
          if (!ora || !guardata.current || !polpoInVista(ora)) return;
          uscito = true;
          setFuori(true);
        }, ATTESA);
      }
    };
    mappa.on("move", guarda);
    guarda();
    return () => {
      vivo = false;
      window.clearTimeout(timer);
      mappa.off("move", guarda);
    };
  }, [mappa, vista, fuori, dati, visibile]);

  const fine = useCallback(() => setFuori(false), []);

  if (!fuori || !dati) return null;
  return <Tentacolo dati={dati} employer={employer} visibile={visibile} vista={vista} onFine={fine} />;
}

/** Se è già uscito e la mappa si rimonta, lo si ritrova fuori: non rifà l'entrata. */
let entrato = false;

function Tentacolo({ dati, employer, visibile, vista, onFine }: { dati: Dati; employer: boolean; visibile: boolean; vista: () => Parameters<typeof polpoInVista>[0] | null; onFine: () => void }) {
  const { current: mappa } = useMap();
  const refSvg = useRef<SVGSVGElement>(null);
  const refTutto = useRef<SVGGElement>(null);
  const refSotto = useRef<SVGGElement>(null);
  const refCorpo = useRef<SVGPathElement>(null);
  const refVentose = useRef<SVGPathElement>(null);
  const refSopra = useRef<SVGGElement>(null);
  const refTocco = useRef<SVGCircleElement>(null);
  const [fase, setFase] = useState<FasePolpo>(entrato || movimentoRidotto() ? "riposo" : "entrata");
  // Toccato mentre sta ancora uscendo: finisce di uscire, poi se ne va.
  const toccato = useRef(false);

  const { CENTRO, ALTO, ENTRATA, USCITA } = dati;

  // La misura segue lo zoom.
  useLayoutEffect(() => {
    if (!mappa) return;
    const misura = () => {
      const svg = refSvg.current;
      const tocco = refTocco.current;
      if (!svg || !tocco) return;
      const k = altezzaPolpo(mappa.getZoom()) / ALTO;
      svg.style.width = `${LARGO * k}px`;
      svg.style.height = `${(SU + GIU) * k}px`;
      svg.style.left = `${(-LARGO / 2) * k}px`;
      svg.style.top = `${-SU * k}px`;
      tocco.setAttribute("r", String(Math.max(ALTO * 0.42, 24 / k)));
    };
    misura();
    mappa.on("zoom", misura);
    return () => {
      mappa.off("zoom", misura);
    };
  }, [mappa, ALTO]);

  useLayoutEffect(() => {
    const [g, sottoG, corpo, ventose, sopraG] = [refTutto.current, refSotto.current, refCorpo.current, refVentose.current, refSopra.current];
    if (!g || !sottoG || !corpo || !ventose || !sopraG) return;
    let acqua = "";
    let prima: Posa | undefined;
    // Il tentacolo si riscrive solo se cambia posa: un tocco comincia e finisce
    // sullo stesso elemento anche mentre l'acqua si muove.
    const disegna = (posa: Posa, t: number) => {
      const { sotto, sopra } = acquaPolpo(fase, t, CENTRO);
      const nuova = `${disegnaTratti(sotto)}|${disegnaTratti(sopra)}`;
      if (nuova !== acqua) [sottoG.innerHTML, sopraG.innerHTML] = nuova.split("|");
      acqua = nuova;
      if (posa === prima) return;
      prima = posa;
      corpo.setAttribute("d", posa?.corpo ?? "");
      ventose.setAttribute("d", posa ? disegnaVentose(dati, posa) : "");
    };

    if (fase === "riposo") {
      entrato = true;
      const logo = ENTRATA[ENTRATA.length - 1];
      disegna(logo, 0);
      if (toccato.current) return setFase("uscita");
      if (movimentoRidotto() || !visibile) return;
      // Metà ritmo: è solo acqua. Fuori dalla vista non disegna.
      let n = 0;
      const id = window.setInterval(() => {
        const v = vista();
        if (document.hidden || !v || !polpoVicino(v)) return;
        n += 1;
        disegna(logo, (n * PASSO * 2) % GIRO_RIPOSO);
      }, 2000 / AL_SECONDO);
      return () => window.clearInterval(id);
    }

    const pose = fase === "entrata" ? ENTRATA : USCITA;
    if (fase === "uscita") {
      andato = true;
      if (movimentoRidotto()) {
        const via = g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: "forwards" });
        via.onfinish = onFine;
        return () => via.cancel();
      }
    }
    let inizio: number | null = null;
    let fatto = -1;
    let id = 0;
    const giro = (ora: number) => {
      inizio ??= ora;
      const n = Math.floor(((ora - inizio) / 1000) * AL_SECONDO);
      if (n >= pose.length) return fase === "entrata" ? setFase("riposo") : onFine();
      if (n !== fatto) disegna(pose[n], n * PASSO);
      fatto = n;
      id = requestAnimationFrame(giro);
    };
    // Toccato, risponde subito: la prima posa dell'uscita è già srotolata.
    if (fase === "uscita") inizio = performance.now() - 1000 / AL_SECONDO;
    id = requestAnimationFrame(giro);
    return () => cancelAnimationFrame(id);
  }, [fase, visibile, dati, vista, onFine, CENTRO, ENTRATA, USCITA]);

  const tocca = () => {
    toccato.current = true;
    if (fase === "riposo") setFase("uscita");
  };

  const colore = gerarchiaScura()
    ? employer ? "text-employer-800" : "text-primary-strong"
    : employer ? "text-employer" : "text-primary";

  const siTocca = fase === "uscita" ? undefined : "pointer-events-auto cursor-pointer";

  return (
    <Marker
      longitude={POLPO.lng}
      latitude={POLPO.lat}
      anchor="center"
      style={{ pointerEvents: "none" }}
      onClick={(e) => {
        e.originalEvent.stopPropagation();
        tocca();
      }}
    >
      <div aria-hidden="true" data-polpo={fase} className="relative h-0 w-0">
        <svg
          ref={refSvg}
          viewBox={`${CENTRO - LARGO / 2} ${PELO - SU} ${LARGO} ${SU + GIU}`}
          className={cn("pointer-events-none absolute max-w-none overflow-visible motion-reduce:animate-in motion-reduce:fade-in", colore)}
        >
          <clipPath id="pelo-del-golfo">
            <path d={TAGLIO} />
          </clipPath>
          <circle ref={refTocco} cx={CENTRO - 20} cy={PELO - ALTO / 2} fill="transparent" className={siTocca} />
          <g ref={refTutto}>
            <g ref={refSotto} />
            <g clipPath="url(#pelo-del-golfo)">
              <path ref={refCorpo} fill="currentColor" className={siTocca} />
              <path ref={refVentose} fill="hsl(var(--paper-sheet))" />
            </g>
            <g ref={refSopra} />
          </g>
        </svg>
      </div>
    </Marker>
  );
}
