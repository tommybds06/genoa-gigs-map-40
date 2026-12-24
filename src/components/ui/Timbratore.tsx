import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnnunciIcon, InvioIcon, StellaIcon, VerificatoIcon } from "@/components/icons/uiIcons";
import { GenericoIcon } from "@/components/icons/roleIcons";
import { centroSchizzo, proporzioneSchizzo, schizzoDa } from "@/components/icons/inchiostro";
import { FOTOGRAMMA, movimentoRidotto } from "@/lib/aScatti";
import { EVENTO_TIMBRO, type Timbro, type TipoTimbro } from "@/lib/timbro";
import { cn } from "@/lib/utils";

/**
 * IL TIMBRO D'INCHIOSTRO (29–30 novembre, prova) — al posto del toast per
 * candidatura inviata, assunzione e pochi altri momenti (`lib/timbro.ts`;
 * il cuore è stato tolto il 1° dicembre).
 *
 * Uno schizzo di Tommaso, grande, nell'inchiostro del ruolo di chi agisce,
 * con l'icona del momento nel suo centro e sotto una riga in Shinjo.
 *
 * Tommaso (30 novembre): «compare l'inchiostro e va; fallo come se fosse
 * proprio uno schizzo quando arriva, e se ne va mentre scivola giù». Tutto a
 * scatti, 12 pose al secondo:
 * - ARRIVA: una goccia cade (due pose, si allunga cadendo), tocca la carta e
 *   si schiaccia, la macchia si allarga oltre la sua misura e le gocce
 *   volano fuori più lontane del loro posto, poi tutto rientra e si posa;
 *   l'icona compare per ultima, con uno scatto.
 * - RESTA un secondo.
 * - SE NE VA COLANDO: la macchia scivola giù sempre più veloce e si allunga,
 *   due colature le escono da sotto, e sbiadisce.
 *   ⚠️ Le colature erano bastoncini dritti allungati (`scaleY`): «si crea
 *   una linea dritta brutta» (Tommaso, 30 novembre). Ora sono GOCCE CHE
 *   COLANO — un gambo storto che si assottiglia e una goccia in fondo
 *   (`COLATURA`) — e non si allungano: escono da sotto la macchia, goccia
 *   per prima, scorrendo dentro una finestra che parte da DENTRO la macchia
 *   (così il taglio dritto della finestra resta coperto dall'inchiostro).
 * Le gocce si muovono sulla RETTA dal centro della macchia: il loro posto
 * nel disegno è già quello di uno schizzo vero, basta spostarle avanti e
 * indietro lungo quella retta.
 */

const LARGHEZZA = 176;
const TENUTA = 1100;

const ICONA: Record<TipoTimbro, typeof InvioIcon> = {
  candidatura: InvioIcon,
  assunzione: GenericoIcon,
  proposta: GenericoIcon,
  annuncio: AnnunciIcon,
  recensione: StellaIcon,
  verifica: VerificatoIcon,
};

/** L'inchiostro di chi agisce: candidatura, recensione e il sì a una proposta li fa il worker,
    il resto l'attività. */
const INCHIOSTRO: Record<TipoTimbro, string> = {
  candidatura: "text-primary-strong",
  recensione: "text-primary-strong",
  proposta: "text-primary-strong",
  assunzione: "text-employer-800",
  annuncio: "text-employer-800",
  verifica: "text-employer-800",
};

/* ARRIVO — sei pose, una per fotogramma; dopo, lo stato naturale. */
/** La goccia che cade: [y px, allungamento]; dopo la seconda posa è a terra. */
const GOCCIA: [number, number][] = [[-120, 1.25], [-52, 1.55]];
/** La macchia: [scala x, scala y] — schiacciata all'impatto, si allarga
    oltre, rientra, si posa. */
const MACCHIA: [number, number][] = [[0.3, 0.3], [0.3, 0.3], [0.58, 0.36], [1.14, 0.92], [0.96, 1.05], [1, 1]];
/** Le gocce: [quanto lontano lungo la retta dal centro, scala]. */
const GOCCE: [number, number][] = [[0.3, 0.5], [0.3, 0.5], [0.35, 0.6], [1.38, 1], [1.08, 1], [1, 1]];
/** Da quale posa compaiono. */
const DA_MACCHIA = 2;
const DA_ICONA = 4;

/* USCITA — sei pose: scivola sempre più veloce, si allunga, sbiadisce. */
const SCIVOLA: [number, number, number][] = [
  // [y px, allungamento, opacità]
  [3, 1.02, 1],
  [10, 1.05, 1],
  [23, 1.09, 1],
  [42, 1.13, 0.85],
  [68, 1.17, 0.6],
  [102, 1.21, 0.3],
];
/** Una colatura: il gambo storto che si assottiglia, la goccia in fondo
    (tavola 10 × 80). */
const COLATURA =
  "M1.8 0 C1.8 14 2.8 26 2.4 40 C2 52 2.9 60 2.6 67 C1 69 0.3 72 0.5 75 C0.8 78.5 3 80 5 80 C7.4 80 9.5 78.2 9.5 75 C9.5 72 8.4 69.6 6.9 67.2 C6.6 60 7.6 52 7.2 40 C6.8 26 8.2 14 8.2 0 Z";
/** Le due colature: dove escono (px dal centro), quanto sono larghe e lunghe. */
const COLATE = [
  { x: -15, w: 11, h: 88 },
  { x: 13, w: 8, h: 64 },
];
/** Quanto sono uscite, posa per posa (0 = ancora sotto la macchia):
    [sinistra, destra]. La destra parte una posa dopo. */
const USCITE: [number, number][] = [[0.14, 0], [0.34, 0.16], [0.56, 0.36], [0.76, 0.58], [0.92, 0.8], [1, 0.95]];

/** Keyframe a scatti: ogni posa ferma un fotogramma. */
const aScatti = (pose: Keyframe[]) => pose.map((k) => ({ ...k, easing: "steps(1, end)" }));

export function Timbratore() {
  const [timbro, setTimbro] = useState<(Timbro & { seme: string }) | null>(null);
  const refGruppo = useRef<HTMLDivElement>(null);
  const refGoccia = useRef<HTMLSpanElement>(null);
  const refMacchia = useRef<SVGPathElement>(null);
  const refGocce = useRef<(SVGPathElement | null)[]>([]);
  const refIcona = useRef<HTMLSpanElement>(null);
  const refScritta = useRef<HTMLParagraphElement>(null);
  const refAlone = useRef<HTMLSpanElement>(null);
  const refColature = useRef<(SVGSVGElement | null)[]>([]);

  useEffect(() => {
    let n = 0;
    const arriva = (e: Event) => {
      const { tipo, testo } = (e as CustomEvent<Timbro>).detail;
      n += 1;
      setTimbro({ tipo, testo, seme: `${tipo}-${n}-${Date.now()}` });
    };
    window.addEventListener(EVENTO_TIMBRO, arriva);
    return () => window.removeEventListener(EVENTO_TIMBRO, arriva);
  }, []);

  // Prima del disegno: la prima posa c'è già al primo fotogramma.
  useLayoutEffect(() => {
    const gruppo = refGruppo.current;
    if (!timbro || !gruppo) return;
    const ridotto = movimentoRidotto();
    const animazioni: Animation[] = [];
    const anima = (el: Element | null | undefined, pose: Keyframe[], opzioni: KeyframeAnimationOptions) => {
      if (el) animazioni.push(el.animate(aScatti(pose), opzioni));
    };
    const arrivo = FOTOGRAMMA * MACCHIA.length;
    const visibile = (da: number, i: number) => (i < da ? 0 : 1);

    if (!ridotto) {
      const tempi = { duration: arrivo };
      anima(
        refGoccia.current,
        [
          ...MACCHIA.map((_, i) => {
            const g = GOCCIA[i];
            return g ? { opacity: 1, transform: `translateY(${g[0]}px) scaleY(${g[1]})` } : { opacity: 0, transform: "none" };
          }),
          { opacity: 0, transform: "none" },
        ],
        tempi
      );
      anima(
        refMacchia.current,
        [
          ...MACCHIA.map(([x, y], i) => ({ opacity: visibile(DA_MACCHIA, i), transform: `scale(${x}, ${y})` })),
          { opacity: 1, transform: "none" },
        ],
        tempi
      );
      // Le gocce: avanti e indietro sulla retta dal centro della macchia.
      const [cx, cy] = schizzoDa(timbro.seme).disegno.centro;
      refGocce.current.forEach((goccia) => {
        if (!goccia) return;
        const b = goccia.getBBox();
        const dx = b.x + b.width / 2 - cx;
        const dy = b.y + b.height / 2 - cy;
        anima(
          goccia,
          [
            ...GOCCE.map(([k, s], i) => ({
              opacity: visibile(DA_MACCHIA, i),
              transform: `translate(${((k - 1) * dx).toFixed(1)}px, ${((k - 1) * dy).toFixed(1)}px) scale(${s})`,
            })),
            { opacity: 1, transform: "none" },
          ],
          tempi
        );
      });
      anima(
        refIcona.current,
        [
          ...MACCHIA.map((_, i) => ({ opacity: visibile(DA_ICONA, i), transform: `scale(${i === DA_ICONA ? 1.3 : 1})` })),
          { opacity: 1, transform: "none" },
        ],
        tempi
      );
      anima(refScritta.current, [...MACCHIA.map((_, i) => ({ opacity: visibile(DA_ICONA, i) })), { opacity: 1 }], tempi);
      anima(
        refAlone.current,
        [...MACCHIA.map((_, i) => ({ opacity: i < DA_MACCHIA ? 0 : i === DA_MACCHIA ? 0.6 : 1 })), { opacity: 1 }],
        tempi
      );
    }

    // L'uscita: scivola giù colando (o, con «riduci movimento», sbiadisce).
    const via: KeyframeAnimationOptions = {
      delay: (ridotto ? 0 : arrivo) + TENUTA,
      duration: FOTOGRAMMA * (ridotto ? 3 : SCIVOLA.length),
      fill: "forwards",
    };
    const ultima = SCIVOLA[SCIVOLA.length - 1];
    const scivola = gruppo.animate(
      aScatti(
        ridotto
          ? [{ opacity: 0.6 }, { opacity: 0.3 }, { opacity: 0 }, { opacity: 0 }]
          : [
              ...SCIVOLA.map(([y, s, o]) => ({ transform: `translateY(${y}px) scaleY(${s})`, opacity: o })),
              { transform: `translateY(${ultima[0]}px) scaleY(${ultima[1]})`, opacity: 0 },
            ]
      ),
      via
    );
    animazioni.push(scivola);
    if (!ridotto) {
      refColature.current.forEach((c, lato) => {
        const h = COLATE[lato].h;
        const giu = (k: number) => ({ transform: `translateY(${(-h * (1 - k)).toFixed(1)}px)` });
        anima(c, [...USCITE.map((p) => giu(p[lato])), giu(USCITE[USCITE.length - 1][lato])], via);
      });
      anima(refScritta.current, [{ opacity: 0.5 }, ...SCIVOLA.map(() => ({ opacity: 0 }))], via);
    }
    anima(refAlone.current, [...SCIVOLA.map((_, i) => ({ opacity: 1 - (i + 1) / (SCIVOLA.length + 1) })), { opacity: 0 }], via);
    scivola.onfinish = () => setTimbro(null);
    return () => animazioni.forEach((a) => a.cancel());
  }, [timbro]);

  const sr = (
    <div role="status" aria-live="polite" className="sr-only">
      {timbro?.testo ?? ""}
    </div>
  );
  if (!timbro) return sr;

  const { disegno, gradi } = schizzoDa(timbro.seme);
  const [fx, fy] = centroSchizzo(disegno);
  const altezza = LARGHEZZA * proporzioneSchizzo(disegno);
  const [cx, cy] = disegno.centro;
  const Icona = ICONA[timbro.tipo];

  return (
    <>
      {sr}
      <div aria-hidden="true" className={cn("pointer-events-none fixed inset-0 z-[90]", INCHIOSTRO[timbro.tipo])}>
        {/* Il punto del timbro: il centro della macchia sta qui. */}
        <div className="absolute left-1/2 top-[42%] h-0 w-0">
          {/* Un alone di carta dietro: sotto può esserci di tutto (una lista,
              un modulo, la mappa) e il timbro deve staccarsi senza oscurare
              lo schermo come una finestra. */}
          <span
            ref={refAlone}
            className="absolute rounded-full"
            style={{
              width: 340,
              height: 340,
              left: -170,
              top: -140,
              background:
                "radial-gradient(closest-side, hsl(var(--paper) / 0.94), hsl(var(--paper) / 0.86) 62%, hsl(var(--paper) / 0) 100%)",
            }}
          />

          {/* Ciò che scivola via: macchia, colature, icona. Si allunga dall'alto. */}
          <div
            ref={refGruppo}
            className="absolute"
            style={{ width: LARGHEZZA, height: altezza, left: -fx * LARGHEZZA, top: -fy * altezza, transformOrigin: `${fx * 100}% 0%` }}
          >
            {/* Le colature: dritte (la gravità non gira con la macchia), ognuna
                in una finestra che parte da dentro la macchia, sotto di lei. */}
            {COLATE.map((c, i) => (
              <span
                key={i}
                className="absolute overflow-hidden"
                style={{ left: fx * LARGHEZZA + c.x - c.w / 2, top: fy * altezza + LARGHEZZA * 0.1, width: c.w, height: c.h }}
              >
                <svg
                  ref={(el) => {
                    refColature.current[i] = el;
                  }}
                  viewBox="0 0 10 80"
                  preserveAspectRatio="none"
                  className="block"
                  style={{ width: c.w, height: c.h, transform: `translateY(${-c.h}px)` }}
                  fill="currentColor"
                >
                  <path d={COLATURA} />
                </svg>
              </span>
            ))}
            <svg
              viewBox={disegno.viewBox}
              className="absolute inset-0 h-full w-full overflow-visible"
              style={{ rotate: `${gradi}deg`, transformOrigin: `${fx * 100}% ${fy * 100}%` }}
              fill="currentColor"
            >
              <path ref={refMacchia} d={disegno.tracciati[0]} style={{ transformBox: "view-box", transformOrigin: `${cx}px ${cy}px` }} />
              {disegno.tracciati.slice(1).map((d, i) => (
                <path
                  key={i}
                  ref={(el) => {
                    refGocce.current[i] = el;
                  }}
                  d={d}
                  style={{ transformBox: "fill-box", transformOrigin: "center" }}
                />
              ))}
            </svg>
            <span
              ref={refIcona}
              className="absolute flex h-12 w-12 items-center justify-center text-paper-sheet"
              style={{ left: fx * LARGHEZZA - 24, top: fy * altezza - 24 }}
            >
              <Icona className="h-12 w-12" />
            </span>
          </div>

          {/* La goccia che cade: dritta, sul centro. Ferma è invisibile. */}
          <span
            ref={refGoccia}
            className="absolute rounded-full bg-current"
            style={{ width: 13, height: 17, left: -6.5, top: -8.5, opacity: 0 }}
          />

          {/* La riga sotto, nell'inchiostro del timbro. Le gocce arrivano
              fino a 0,55 della larghezza dal centro: la scritta parte dopo. */}
          <p
            ref={refScritta}
            className="titolo-mini absolute w-[260px] text-center text-[22px] leading-tight text-current"
            style={{ left: -130, top: LARGHEZZA * 0.6 }}
          >
            {timbro.testo}
          </p>
        </div>
      </div>
    </>
  );
}
