/* IL SERVICE WORKER DI POLITASK (5 novembre 2026) — le notifiche, e dal
 * 14 dicembre la COPIA DELLA PAGINA per la rete lenta.
 *
 * - `push`: il server (edge function `invia-notifiche`) manda
 *   { titolo, testo, notifica, tag }. Stesso `tag` = la notifica raggruppata
 *   prende il posto di quella di prima («3 nuovi messaggi» al posto di «2»).
 * - `notificationclick`: se l'app è già aperta le si dice quale notifica è
 *   stata toccata (la porta lei alla schermata giusta), se no la si apre su
 *   `/?notifica=<id>`.
 * - `fetch`, SOLO la pagina (navigazioni): vedi «LA COPIA DELLA PAGINA».
 *
 * ⚠️ Se cambia, il browser lo riscarica da solo (lo confronta byte per byte):
 * non serve rinominarlo, a differenza degli asset.
 */

/* LA COPIA DELLA PAGINA (14 dicembre). Tommaso: «se entro nell'app dopo un
 * po' che non ci entravo, con l'app non chiusa, schermo bianco». Android
 * chiude la pagina mentre si usano altre app; al ritorno Chrome la ricarica,
 * e `index.html` (servito `no-cache`) va RICHIESTO AL SERVER ogni volta: col
 * telefono appena risvegliato la rete può metterci secondi, e fino ad allora
 * lo schermo è bianco. I file in /assets sono `immutable`, già nella memoria
 * del browser: manca solo la pagina.
 *
 * Fino al 13 dicembre qui non c'era nessuna cache, apposta: «un service
 * worker che mette in cache è il modo più sicuro di far vedere a qualcuno
 * una versione vecchia per giorni». Per questo la regola è PRIMA LA RETE:
 * se il server risponde entro 1,5 s si usa la sua pagina (sempre la versione
 * nuova) e se ne tiene una copia; solo se tarda di più, o non c'è rete, si
 * usa la copia, e intanto la risposta vera aggiorna la copia per la volta
 * dopo. Il caso peggiore è una sessione con la versione di prima.
 * Solo le navigazioni dello stesso sito, senza estensione (le pagine
 * dell'app, non `guida.html` né i file); i dati (Supabase) non passano mai
 * di qui. La copia porta `<meta name="politask-copia">`: il registro degli
 * avvii (`lib/diagnosiAvvio.ts`) sa quando è stata usata.
 */
const CACHE_PAGINA = "politask-pagina-v1";
const ATTESA_RETE_MS = 1500;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      // La richiesta della pagina parte mentre il service worker si sveglia.
      try {
        if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
      } catch {
        /* non supportato: si chiede dopo */
      }
      await self.clients.claim();
    })()
  )
);

self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.mode !== "navigate" || r.method !== "GET") return;
  const url = new URL(r.url);
  if (url.origin !== self.location.origin) return;
  if (/\.[a-z0-9]+$/i.test(url.pathname) || url.pathname.startsWith("/~")) return;
  e.respondWith(pagina(e));
});

async function salvaCopia(risposta) {
  const tipo = risposta.headers.get("content-type") || "";
  if (!risposta.ok || !tipo.includes("text/html")) return;
  const testo = await risposta.text();
  if (!testo.includes('id="root"')) return; // non è la pagina dell'app
  const segnata = testo.replace("<head>", `<head><meta name="politask-copia" content="${new Date().toISOString()}">`);
  const cache = await caches.open(CACHE_PAGINA);
  await cache.put("/", new Response(segnata, { headers: { "content-type": "text/html; charset=utf-8" } }));
}

/* La copia nomina i file del codice di quando è stata salvata
 * (`/assets/index-….js`, `.css`). Se nel frattempo il telefono li ha tolti
 * dalla sua memoria, con la rete lenta la copia aprirebbe un'app vuota:
 * di nuovo bianco. Quindi la si usa solo se TUTTI i suoi file sono ancora
 * nella memoria del browser (`only-if-cached`: risponde senza andare in rete
 * o fallisce subito). */
async function copiaUsabile(copia) {
  try {
    const html = await copia.clone().text();
    const file = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
    if (file.length === 0) return false;
    const prove = await Promise.all(
      file.map((f) =>
        fetch(f, { cache: "only-if-cached", mode: "same-origin" }).then(
          (r) => r.ok,
          () => false
        )
      )
    );
    return prove.every(Boolean);
  } catch {
    return false;
  }
}

async function pagina(e) {
  const dallaRete = (async () => {
    const pre = await e.preloadResponse;
    const risposta = pre || (await fetch(e.request));
    e.waitUntil(salvaCopia(risposta.clone()).catch(() => {}));
    return risposta;
  })();
  let copia;
  try {
    copia = await (await caches.open(CACHE_PAGINA)).match("/");
  } catch {
    copia = undefined;
  }
  // La prima volta, o con la copia non più usabile: solo la rete, come prima.
  if (!copia || !(await copiaUsabile(copia))) return dallaRete;
  const tardi = new Promise((fatto) => setTimeout(() => fatto(null), ATTESA_RETE_MS));
  const vinta = await Promise.race([dallaRete.catch(() => null), tardi]);
  if (vinta) return vinta;
  e.waitUntil(dallaRete.catch(() => {})); // aggiorna la copia per la prossima volta
  return copia;
}

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { titolo: "Politask", testo: e.data ? e.data.text() : "" }; }
  e.waitUntil(mostra(d));
});

// Con l'app IN VISTA l'avviso lo dà l'app stessa (toast col tempo reale).
// Ma OGNI push deve mostrare una notifica di sistema: se non la mostriamo
// noi, Chrome ne mette una sua — «Questo sito è stato aggiornato in
// background», col logo di Chrome, silenziosa e senza testo (Tommaso, 7
// novembre: «notifiche silenziose con il logo di Chrome»). Chrome la
// risparmia solo se il sito è la scheda attiva e visibile; sul telefono,
// con l'app aperta dalla schermata Home, non la riconosce come tale.
//
// Quindi:
// - Android: SEMPRE la nostra. Con l'app in vista SILENZIOSA, e l'app la
//   toglie appena dopo (GestoreNotifiche), quando c'è già il toast.
// - Safari (iPhone, Mac): SEMPRE, normale: toglie l'iscrizione a chi riceve
//   push senza mostrarli.
// - Chrome sul computer: con la scheda in vista niente (lì l'eccezione di
//   Chrome funziona), solo il toast.
// - La PROVA da Impostazioni (`prova`): sempre, normale, anche in vista: è
//   lì apposta per vedere la notifica vera.
//
// ⚠️ «IN VISTA» LO DICE LA PAGINA, NON `visibilityState` (11 novembre).
// Tommaso: «non arrivano proprio mai». Una delle cause possibili (NON
// verificata sul telefono): lo stato che il service worker legge da
// `clients.matchAll()` può non essere aggiornato per una pagina messa in
// background e congelata da Android. Se risulta ancora «visible», la
// notifica parte silenziosa e l'app la toglie: per chi guarda, non arriva.
// Comunque sia, la fonte giusta è la pagina stessa: si CHIEDE
// (`sei-in-vista`, risponde GestoreNotifiche). Una pagina congelata non può
// rispondere, e senza risposta in 400 ms vale «non in vista».
const ua = self.navigator.userAgent;
// Safari, anche su Mac (ha la stessa regola); Chrome e gli altri no.
const suSafari = /iPhone|iPad|iPod/.test(ua) || (/Safari/.test(ua) && !/Chrome|Chromium|Android|Edg/.test(ua));
const suAndroid = /Android/.test(ua);

/** Le finestre dell'app che rispondono «sono in vista», entro 400 ms. */
async function finestreInVista() {
  const finestre = (await self.clients.matchAll({ type: "window", includeUncontrolled: true })).filter(
    (f) => new URL(f.url).origin === self.location.origin
  );
  const risposte = await Promise.all(
    finestre.map(
      (f) =>
        new Promise((fatto) => {
          const canale = new MessageChannel();
          const scaduto = setTimeout(() => fatto(false), 400);
          canale.port1.onmessage = (e) => {
            clearTimeout(scaduto);
            fatto(Boolean(e.data && e.data.inVista));
          };
          try {
            f.postMessage({ tipo: "sei-in-vista" }, [canale.port2]);
          } catch {
            clearTimeout(scaduto);
            fatto(false);
          }
        })
    )
  );
  return finestre.filter((_, i) => risposte[i]);
}

async function mostra(d) {
  const inVista = await finestreInVista();
  const tag = d.tag || d.notifica || "politask";
  const prova = Boolean(d.prova);
  inVista.forEach((f) => f.postMessage({ tipo: "notifica-arrivata", notifica: d.notifica || null, tag }));
  if (inVista.length > 0 && !prova && !suSafari && !suAndroid) return;
  const silenziosa = inVista.length > 0 && !prova && !suSafari;
  return self.registration.showNotification(d.titolo || "Politask", {
    body: d.testo || "",
    tag,
    // Stesso tag = sostituisce quella di prima; «renotify» la fa suonare di nuovo.
    renotify: !silenziosa,
    silent: silenziosa,
    icon: "/icons/icona-192-v2.png",
    badge: "/icons/badge-96-v2.png",
    lang: "it",
    timestamp: Date.now(),
    data: { notifica: d.notifica || null, inVista: silenziosa },
  });
}

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const id = e.notification.data && e.notification.data.notifica;
  const url = id ? `/?notifica=${id}` : "/";
  e.waitUntil(
    (async () => {
      const finestre = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const f of finestre) {
        if (new URL(f.url).origin !== self.location.origin) continue;
        await f.focus();
        f.postMessage({ tipo: "notifica-toccata", notifica: id });
        return;
      }
      await self.clients.openWindow(url);
    })()
  );
});
