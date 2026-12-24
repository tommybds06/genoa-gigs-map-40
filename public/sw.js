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
 * telefono appena risvegliato la rete può metterci secondi, o restare
 * APPESA (una connessione morta durante il sonno), e fino ad allora lo
 * schermo è bianco.
 *
 * Fino al 13 dicembre qui non c'era nessuna cache, apposta: «un service
 * worker che mette in cache è il modo più sicuro di far vedere a qualcuno
 * una versione vecchia per giorni». Per questo la regola della PAGINA è
 * PRIMA LA RETE: se il server risponde entro 1,5 s si usa la sua pagina
 * (sempre la versione nuova) e se ne tiene una copia; solo se tarda di più,
 * o non c'è rete, si usa la copia, e intanto la risposta vera aggiorna la
 * copia per la volta dopo. Il caso peggiore è una sessione con la versione
 * di prima. Solo le navigazioni dello stesso sito, senza estensione (le
 * pagine dell'app, non `guida.html` né i file); i dati (Supabase) non
 * passano mai di qui. La copia porta `<meta name="politask-copia">`: il
 * registro degli avvii (`lib/diagnosiAvvio.ts`) sa quando è stata usata.
 *
 * ⚠️ LA COPIA DA SOLA NON BASTAVA (14 dicembre, sera). Tommaso, dal Pixel:
 * dopo un'ora di altre app e il telefono bloccato, all'apertura icona di
 * Chrome, icona del tentacolo, poi solo il fondo, per sempre; nel registro
 * nessuna riga (il codice non è mai partito). La copia nomina il codice di
 * quel giorno (`/assets/index-….js`, 3 MB), e Chrome sul telefono tiene in
 * memoria pochi file e scarta per primi i più grossi: senza il codice la
 * copia non serve, e si aspettava la rete appesa. E logo, sagome, caratteri
 * arrivano da politask.app SENZA `cache-control` (solo l'ETag): per Chrome
 * vanno riconfermati col server ogni volta che non li ha in memoria. Dopo 19
 * minuti di pausa il logo è uscito rotto (l'icona in alto a sinistra).
 *
 * Quindi il service worker tiene UNA SUA COPIA di ciò che serve ad aprire
 * l'app (`CACHE_FILE`), fuori dalla memoria di Chrome:
 * - `/assets/…` (il codice, col nome che cambia a ogni versione): prima la
 *   copia, la rete solo se manca. Non può essere vecchio: lo sceglie la
 *   pagina, che arriva dalla rete;
 * - `/images/`, `/fonts/`, `/icons/` (nomi fissi, ma si RINOMINANO quando
 *   cambiano, CLAUDE.md §2 lezione 3): la copia subito, e intanto la si
 *   riconferma col server per la volta dopo.
 * Le copie della pagina sono due: `/` (l'ultima) e `/prima` (la versione
 * precedente). All'apertura con la rete lenta si usa la prima delle due i
 * cui file ci sono tutti. Quando arriva una versione nuova, i file del
 * codice che nessuna delle due copie nomina (né il loro codice principale,
 * che nomina i pezzi caricati dopo, come il Lottie) si cancellano.
 */
const CACHE_PAGINA = "politask-pagina-v1";
const CACHE_FILE = "politask-file-v1";
const ATTESA_RETE_MS = 1500;
const ATTESA_COMPLETA_MS = 8000;

const fileDi = (html) => [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
const principaleDi = (html) => (html.match(/\/assets\/index-[^"]+\.js/) || [""])[0];
const attesa = (ms) => new Promise((fatto) => setTimeout(fatto, ms));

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
      // La copia salvata dalla versione di prima di questo service worker:
      // i suoi file si prendono dalla memoria di Chrome, se ci sono ancora
      // (senza rete), così è usabile da subito.
      try {
        const copia = await (await caches.open(CACHE_PAGINA)).match("/");
        if (copia) await completaFile(await copia.text(), { soloMemoria: true });
      } catch {
        /* niente: si riempie all'uso */
      }
    })()
  )
);

self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET") return;
  const url = new URL(r.url);
  if (url.origin !== self.location.origin) return;
  if (r.mode === "navigate") {
    if (/\.[a-z0-9]+$/i.test(url.pathname) || url.pathname.startsWith("/~")) return;
    e.respondWith(pagina(e));
    return;
  }
  if (url.pathname.startsWith("/assets/")) e.respondWith(codice(e));
  else if (/^\/(images|fonts|icons)\//.test(url.pathname)) e.respondWith(statico(e));
});

/** Solo risposte intere dello stesso sito. */
const daTenere = (r) => r && r.status === 200 && r.type === "basic";

async function codice(e) {
  const cache = await caches.open(CACHE_FILE);
  const salvato = await cache.match(e.request);
  if (salvato) return salvato;
  const r = await fetch(e.request);
  if (daTenere(r)) e.waitUntil(cache.put(e.request, r.clone()).catch(() => {}));
  return r;
}

async function statico(e) {
  const cache = await caches.open(CACHE_FILE);
  const salvato = await cache.match(e.request);
  const rete = fetch(e.request).then(async (r) => {
    if (daTenere(r)) await cache.put(e.request, r.clone());
    return r;
  });
  if (salvato) {
    e.waitUntil(rete.catch(() => {}));
    return salvato;
  }
  return rete;
}

/** I file che `html` nomina e che mancano alla copia del service worker: si
 *  prendono dalla memoria di Chrome o, se `soloMemoria` è falso, dalla rete. */
async function completaFile(html, { soloMemoria = false } = {}) {
  const cache = await caches.open(CACHE_FILE);
  for (const f of fileDi(html)) {
    if (await cache.match(f)) continue;
    try {
      const r = await fetch(f, soloMemoria ? { cache: "only-if-cached", mode: "same-origin" } : {});
      if (daTenere(r)) await cache.put(f, r);
    } catch {
      /* rete assente: si riprova la volta dopo */
    }
  }
}

/** Via i file del codice che nessuna delle due copie usa più. */
async function pota() {
  const pagine = await caches.open(CACHE_PAGINA);
  const file = await caches.open(CACHE_FILE);
  const tieni = new Set();
  for (const k of ["/", "/prima"]) {
    const copia = await pagine.match(k);
    if (!copia) continue;
    const html = await copia.text();
    for (const f of fileDi(html)) tieni.add(f);
    const principale = await file.match(principaleDi(html));
    if (!principale) return; // senza il codice non si sa cosa serve: non si tocca niente
    for (const m of (await principale.text()).matchAll(/assets\/[A-Za-z0-9_.-]+\.[a-z0-9]+/g)) tieni.add("/" + m[0]);
  }
  for (const req of await file.keys()) {
    const p = new URL(req.url).pathname;
    if (p.startsWith("/assets/") && !tieni.has(p)) await file.delete(req);
  }
}

async function salvaCopia(risposta) {
  const tipo = risposta.headers.get("content-type") || "";
  if (!risposta.ok || !tipo.includes("text/html")) return;
  const testo = await risposta.text();
  if (!testo.includes('id="root"')) return; // non è la pagina dell'app
  const segnata = testo.replace("<head>", `<head><meta name="politask-copia" content="${new Date().toISOString()}">`);
  const cache = await caches.open(CACHE_PAGINA);
  const attuale = await cache.match("/");
  const versioneNuova = attuale ? principaleDi(await attuale.clone().text()) !== principaleDi(testo) : false;
  if (versioneNuova) await cache.put("/prima", attuale);
  await cache.put("/", new Response(segnata, { headers: { "content-type": "text/html; charset=utf-8" } }));
  // Di solito i file li ha già chiesti la pagina (e `codice` li ha tenuti):
  // si guarda dopo un po', e si prende solo quello che manca.
  await attesa(ATTESA_COMPLETA_MS);
  await completaFile(testo);
  if (versioneNuova) await pota();
}

/** Usabile = tutti i suoi file ci sono, nella copia del service worker o
 *  almeno nella memoria di Chrome. Se no aprirebbe un'app vuota. */
async function copiaUsabile(copia) {
  try {
    const file = fileDi(await copia.clone().text());
    if (file.length === 0) return false;
    const cache = await caches.open(CACHE_FILE);
    const prove = await Promise.all(
      file.map(async (f) => {
        if (await cache.match(f)) return true;
        return fetch(f, { cache: "only-if-cached", mode: "same-origin" }).then(
          (r) => r.ok,
          () => false
        );
      })
    );
    return prove.every(Boolean);
  } catch {
    return false;
  }
}

async function copiaBuona() {
  try {
    const cache = await caches.open(CACHE_PAGINA);
    for (const k of ["/", "/prima"]) {
      const copia = await cache.match(k);
      if (copia && (await copiaUsabile(copia))) return copia;
    }
  } catch {
    /* niente */
  }
  return undefined;
}

async function pagina(e) {
  const dallaRete = (async () => {
    const pre = await e.preloadResponse;
    const risposta = pre || (await fetch(e.request));
    e.waitUntil(salvaCopia(risposta.clone()).catch(() => {}));
    return risposta;
  })();
  const copia = await copiaBuona();
  // La prima volta, o senza una copia usabile: solo la rete, come prima.
  if (!copia) return dallaRete;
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
    // Una chiamata che squilla (24 dicembre): resta finché non la si tocca, e
    // vibra come una chiamata. Se nessuno risponde, «Chiamata persa» prende il
    // suo posto (stesso tag).
    ...(d.squilla && !silenziosa ? { requireInteraction: true, vibrate: [400, 200, 400, 900, 400, 200, 400] } : {}),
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
