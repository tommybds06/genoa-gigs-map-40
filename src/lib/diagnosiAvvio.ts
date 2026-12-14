/**
 * IL REGISTRO DEGLI AVVII E DEI RITORNI (14 dicembre).
 *
 * Tommaso, dal Pixel: «se entro nell'app dopo un po' che non ci entravo, con
 * l'app non chiusa, schermo bianco». La prima correzione (lo splash che non
 * riparte, `eUnRitorno` in lib/splash.ts) era giusta sul banco ma non è
 * bastata sul telefono: senza vedere cosa succede LÌ si tira a indovinare.
 *
 * Questo registro scrive, SOLO SUL TELEFONO (localStorage, non parte niente
 * verso nessun server), gli ultimi avvii e ritorni con i loro tempi:
 * - pagina (la scrive `index.html`, PRIMA del codice: vedi lì): tipo di
 *   navigazione, scartata da Chrome, service worker, dalla copia salvata
 *   (`public/sw.js`), attesa della pagina; e se il codice non parte entro
 *   12 s, «codice non partito»; i file che non arrivano, gli errori;
 * - codice partito, primo disegno, accesso letto (`useAuth`), mappa pronta;
 * - ritorno dopo più di 10 s: quanto si è stati via, quanto ci ha messo il
 *   primo fotogramma e il fotogramma più lungo dei 3 s dopo;
 * - congelata / ripresa (Page Lifecycle di Chrome), mappa pronta.
 * Si legge in Impostazioni toccando 5 volte il logo (`FinestraDiagnosi`).
 * Solo tempi e tipi di evento: nessun dato della persona.
 */
const CHIAVE = "politask.diagnosi-avvio";
const MASSIMO = 60; // ⚠️ lo stesso numero in index.html

export interface VoceDiagnosi {
  il: number;
  evento: string;
  dati: Record<string, string | number | boolean | null>;
}

export function leggiDiagnosi(): VoceDiagnosi[] {
  try {
    const v = JSON.parse(localStorage.getItem(CHIAVE) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function annota(evento: string, dati: VoceDiagnosi["dati"] = {}) {
  try {
    const voci = leggiDiagnosi();
    voci.push({ il: Date.now(), evento, dati });
    localStorage.setItem(CHIAVE, JSON.stringify(voci.slice(-MASSIMO)));
  } catch {
    /* niente storage: niente registro */
  }
}

export function cancellaDiagnosi() {
  try {
    localStorage.removeItem(CHIAVE);
  } catch {
    /* niente */
  }
}

/** Il fotogramma più lungo nei prossimi `ms`, e quanto ci mette il primo. */
function misuraFotogrammi(ms: number): Promise<{ primo: number; piuLungo: number }> {
  return new Promise((fatto) => {
    const t0 = performance.now();
    let prima = t0;
    let primo = -1;
    let piuLungo = 0;
    const passo = (t: number) => {
      if (primo < 0) primo = t - t0;
      else piuLungo = Math.max(piuLungo, t - prima);
      prima = t;
      if (t - t0 < ms) requestAnimationFrame(passo);
      else fatto({ primo: Math.round(primo), piuLungo: Math.round(piuLungo) });
    };
    requestAnimationFrame(passo);
  });
}

/** Un elemento in poche parole: tag, id, prime classi. */
function descrivi(el: Element | null): string {
  if (!el) return "niente";
  const classi = [...el.classList].slice(0, 3).join(".");
  return `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${classi ? "." + classi : ""}`.slice(0, 70);
}

/**
 * COSA C'È NELLA PAGINA (14 dicembre). Tommaso al ritorno vede solo il fondo,
 * ma il registro dice che il codice gira e i fotogrammi arrivano. Questa
 * sonda dice cosa c'è DAVVERO nella pagina in quel momento: se c'è la testata
 * e la mappa e a schermo non si vedono, il difetto è nel disegno di Chrome
 * (la pagina non viene ridipinta), non in un nostro strato che copre tutto.
 */
function sonda(): VoceDiagnosi["dati"] {
  const c = document.querySelector<HTMLCanvasElement>("canvas.mapboxgl-canvas");
  let mappa = "assente";
  if (c) {
    const gl = (c.getContext("webgl2") ?? c.getContext("webgl")) as WebGLRenderingContext | null;
    mappa = gl ? (gl.isContextLost() ? "contesto perso" : "ok") : "?";
  }
  return {
    pagina: location.pathname,
    centro: descrivi(document.elementFromPoint(innerWidth / 2, innerHeight / 2)),
    alto: descrivi(document.elementFromPoint(40, 60)),
    radice: document.getElementById("root")?.childElementCount ?? -1,
    mappa,
  };
}

let mappaSegnata = false;
/** Chiamata da InteractiveMap la prima volta che la mappa ha disegnato tutto. */
export function segnaMappaPronta() {
  if (mappaSegnata) return;
  mappaSegnata = true;
  annota("mappa pronta", { ms: Math.round(performance.now()) });
}

let accessoSegnato = false;
/** Chiamata da useAuth quando la sessione salvata è stata letta: se si resta
 *  sulle ventose, il registro dice se l'accesso è arrivato. */
export function segnaAccessoLetto(conUtente: boolean) {
  if (accessoSegnato) return;
  accessoSegnato = true;
  annota("accesso letto", { ms: Math.round(performance.now()), conUtente });
}

let avviata = false;
export function avviaDiagnosi() {
  if (avviata || typeof window === "undefined") return;
  avviata = true;
  // Il segno che `index.html` aspetta: senza, dopo 12 s scrive «codice non
  // partito». ⚠️ Prima la riga «apertura» si scriveva al primo disegno o dopo
  // 15 s: un'apertura chiusa prima non lasciava nessuna traccia (01:56 del 14).
  (window as Window & { __politaskPartito?: boolean }).__politaskPartito = true;
  try {
    annota("codice partito", { ms: Math.round(performance.now()), inVista: document.visibilityState === "visible" });
    try {
      new PerformanceObserver((l) => {
        const fcp = l.getEntries().find((e) => e.name === "first-contentful-paint");
        if (fcp) annota("primo disegno", { ms: Math.round(fcp.startTime) });
      }).observe({ type: "paint", buffered: true });
    } catch {
      /* niente PerformanceObserver */
    }

    let nascostaIl = document.visibilityState === "hidden" ? Date.now() : null;
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        nascostaIl = Date.now();
        return;
      }
      const via = nascostaIl ? Date.now() - nascostaIl : null;
      nascostaIl = null;
      if (via === null || via < 10_000) return;
      void misuraFotogrammi(3000).then(({ primo, piuLungo }) => {
        let cosaCe: VoceDiagnosi["dati"] = {};
        try {
          cosaCe = sonda();
        } catch {
          /* la sonda non deve mai fermare niente */
        }
        annota("ritorno", { viaSecondi: Math.round(via / 1000), primoFotogramma: primo, fotogrammaPiuLungo: piuLungo, ...cosaCe });
      });
    });
    document.addEventListener("freeze", () => annota("congelata"));
    document.addEventListener("resume", () => annota("ripresa"));
  } catch {
    /* il registro non deve mai fermare l'app */
  }
}
