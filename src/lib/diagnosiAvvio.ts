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
 * - apertura: tipo di navigazione, pagina scartata da Chrome, service worker,
 *   quanto si è aspettata la pagina dal server, primo disegno, se la pagina
 *   è arrivata dalla copia salvata (rete lenta, `public/sw.js`);
 * - ritorno dopo più di 10 s: quanto si è stati via, quanto ci ha messo il
 *   primo fotogramma e il fotogramma più lungo dei 3 s dopo;
 * - congelata / ripresa (Page Lifecycle di Chrome), mappa pronta.
 * Si legge in Impostazioni toccando 5 volte il logo (`FinestraDiagnosi`).
 * Solo tempi e tipi di evento: nessun dato della persona.
 */
const CHIAVE = "politask.diagnosi-avvio";
const MASSIMO = 25;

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

let mappaSegnata = false;
/** Chiamata da InteractiveMap la prima volta che la mappa ha disegnato tutto. */
export function segnaMappaPronta() {
  if (mappaSegnata) return;
  mappaSegnata = true;
  annota("mappa pronta", { ms: Math.round(performance.now()) });
}

let avviata = false;
export function avviaDiagnosi() {
  if (avviata || typeof window === "undefined") return;
  avviata = true;
  try {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const copia = document.querySelector('meta[name="politask-copia"]')?.getAttribute("content") ?? null;
    const base: VoceDiagnosi["dati"] = {
      tipo: nav?.type ?? "?",
      scartata: Boolean((document as Document & { wasDiscarded?: boolean }).wasDiscarded),
      sw: Boolean(navigator.serviceWorker?.controller),
      copiaSalvata: copia,
      attesaPagina: nav ? Math.round(nav.responseStart - nav.startTime) : null,
      paginaArrivata: nav ? Math.round(nav.responseEnd - nav.startTime) : null,
      codiceAvviato: Math.round(performance.now()),
      inVista: document.visibilityState === "visible",
    };
    let scritta = false;
    const scrivi = (primoDisegno: number | null) => {
      if (scritta) return;
      scritta = true;
      annota("apertura", { ...base, primoDisegno });
    };
    try {
      new PerformanceObserver((l) => {
        const fcp = l.getEntries().find((e) => e.name === "first-contentful-paint");
        if (fcp) scrivi(Math.round(fcp.startTime));
      }).observe({ type: "paint", buffered: true });
    } catch {
      /* niente PerformanceObserver */
    }
    setTimeout(() => scrivi(null), 15000);

    let nascostaIl = document.visibilityState === "hidden" ? Date.now() : null;
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        nascostaIl = Date.now();
        return;
      }
      const via = nascostaIl ? Date.now() - nascostaIl : null;
      nascostaIl = null;
      if (via === null || via < 10_000) return;
      void misuraFotogrammi(3000).then(({ primo, piuLungo }) =>
        annota("ritorno", { viaSecondi: Math.round(via / 1000), primoFotogramma: primo, fotogrammaPiuLungo: piuLungo })
      );
    });
    document.addEventListener("freeze", () => annota("congelata"));
    document.addEventListener("resume", () => annota("ripresa"));
  } catch {
    /* il registro non deve mai fermare l'app */
  }
}
