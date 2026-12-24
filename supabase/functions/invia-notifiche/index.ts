// INVIO DELLE NOTIFICHE: push ed email (5 novembre 2026).
//
// Chi riceve cosa lo decide il database (migration
// 20261105140000_notifiche.sql): la tabella `notifiche` è la posta in uscita.
// Questa funzione la svuota. La chiama il database stesso — subito, con
// pg_net, quando nasce una notifica push, e ogni minuto con pg_cron — con
// l'intestazione `x-politask-chiave` (il segreto INVIO_NOTIFICHE_SEGRETO).
// Non la chiama l'app.
//
// PUSH — per ogni notifica con 'push' nei canali, `mostra_dal` passato e
// `push_inviata_il` vuoto, a ogni dispositivo dell'utente (`iscrizioni_push`):
//   - 'web': Web Push con le chiavi VAPID;
//   - 'despia' (app nativa, quando ci sarà): `inviaDespia`, da scrivere con la
//     loro API. Il resto non cambia.
//   Un dispositivo che risponde 404/410 non esiste più: si cancella.
//
// EMAIL — dal 4 dicembre le spedisce LOVABLE (le «App emails», dal nostro
// dominio: noreply@politask.app), col modello «notifica» in
// `_shared/transactional-email-templates/` (la stessa carta delle email di
// accesso). Prima c'era Resend, ma l'account non è mai stato aperto: dal 5
// novembre nessuna email è partita. Per le notifiche con `email_dopo` passato
// ed `email_inviata_il` vuoto: tutte solo se ANCORA NON LETTE (2 ore dopo per
// scelte, candidature e «ho finito»; dal 23 dicembre 30 minuti dopo per la
// risposta a una candidatura e per i messaggi, senza il loro testo), l'esito
// della verifica sempre.
//   - ⚠️ Una notifica con `email_dopo` più vecchio di un giorno non si manda
//     più (si toglie `email_dopo`): senza, al primo giro partirebbero tutte
//     insieme le email accumulate dal 5 novembre.
//   - Chi ha toccato «Disiscriviti» in fondo a un'email (il piede lo mette
//     Lovable, non si toglie) non riceve più email dell'app: Lovable
//     risponde `recipient_suppressed` e la notifica si dà per fatta. Le email
//     di accesso arrivano lo stesso.
//   - Stessa notifica, stessa chiave di invio (`notifica-<id>`): se l'email
//     parte ma il segno non si salva, al giro dopo Lovable non la rimanda.
//   - Senza LOVABLE_API_KEY non parte niente e non si segna niente.
//
// ESITO (11 novembre) — in `notifiche.push_esito` resta cosa è successo,
// dispositivo per dispositivo: «google: 201», «apple: 403 BadJwtToken»,
// «nessun dispositivo», «configurazione: …». Prima un errore finiva solo nei
// log della funzione e la notifica risultava inviata: «non arrivano», e
// nessun modo di sapere perché. L'app lo legge per la notifica di prova
// (Impostazioni). ⚠️ L'esito si scrive in un update a parte: se la colonna
// non c'è ancora (funzione pubblicata prima della migration), fallisce solo
// lui, e `push_inviata_il` si segna lo stesso — se no la stessa notifica
// ripartirebbe ogni minuto.
//
// Segreti: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT,
// INVIO_NOTIFICHE_SEGRETO, URL_APP (dove portano i link delle email, di
// serie https://politask.app). SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY e
// LOVABLE_API_KEY ci sono già. ⚠️ Importa un modello .tsx: per questo c'è
// `deno.json` accanto (le impostazioni di JSX).

import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

// Il client di questa funzione è creato con generics espliciti: il tipo
// delle funzioni che lo ricevono deve essere altrettanto permissivo.
type Client = SupabaseClient<any, any, any>;
import webpush from "npm:web-push@3.6.7";
import { sendTemplateEmail } from "../_shared/transactional-email-templates/send-email.ts";

interface Notifica {
  id: string;
  utente_id: string;
  tipo: string;
  titolo: string;
  testo: string;
  chiave: string | null;
  conteggio?: number;
}

interface Iscrizione {
  id: string;
  piattaforma: "web" | "despia";
  endpoint: string;
  p256dh: string | null;
  auth: string | null;
}

const env = (k: string) => Deno.env.get(k) ?? "";

interface Esito {
  sparita: boolean;
  /** Una riga per `push_esito`: chi ha risposto e come. */
  nota: string;
}

/** Il servizio push dall'indirizzo: Google (Android, Chrome), Apple, Mozilla. */
function servizio(endpoint: string) {
  const host = (() => {
    try {
      return new URL(endpoint).host;
    } catch {
      return "?";
    }
  })();
  if (host.endsWith("googleapis.com")) return "google";
  if (host.endsWith("push.apple.com")) return "apple";
  if (host.includes("mozilla")) return "mozilla";
  return host;
}

/** L'app nativa (Despia): da scrivere quando ci sarà. Stessa forma del web. */
async function inviaDespia(_iscrizione: Iscrizione, _n: Notifica): Promise<Esito> {
  console.log("[invia-notifiche] push Despia non ancora collegato");
  return { sparita: false, nota: "despia: non collegato" };
}

async function inviaWeb(i: Iscrizione, n: Notifica): Promise<Esito> {
  const chi = servizio(i.endpoint);
  try {
    const r = await webpush.sendNotification(
      { endpoint: i.endpoint, keys: { p256dh: i.p256dh ?? "", auth: i.auth ?? "" } },
      JSON.stringify({
        titolo: n.titolo,
        testo: n.testo,
        notifica: n.id,
        // Stessa chiave = la notifica raggruppata SOSTITUISCE quella di prima
        // sul telefono («3 nuovi messaggi» al posto di «2»).
        tag: n.chiave ?? n.id,
        // La prova da Impostazioni: il telefono la mostra anche con l'app aperta.
        prova: n.tipo === "prova",
        // Sta squillando: la notifica resta su finché non la si tocca.
        squilla: n.tipo === "chiamata",
      }),
      // «Ti sta chiamando» fra un'ora non è più vero: o arriva subito (urgenza
      // alta: sveglia un telefono addormentato) o non arriva.
      n.tipo === "chiamata" ? { TTL: 45, urgency: "high" } : { TTL: 60 * 60 * 24 }
    );
    return { sparita: false, nota: `${chi}: ${r.statusCode}` };
  } catch (e) {
    const err = e as { statusCode?: number; body?: string; message?: string };
    const stato = err.statusCode;
    const dettaglio = String(err.body || err.message || "").replace(/\s+/g, " ").slice(0, 160);
    if (stato === 404 || stato === 410) return { sparita: true, nota: `${chi}: ${stato} iscrizione scaduta, tolta` };
    console.error("[invia-notifiche] push fallito", chi, stato, dettaglio);
    return { sparita: false, nota: `${chi}: errore ${stato ?? ""} ${dettaglio}`.trim() };
  }
}

/** Scrive l'esito; se la colonna non c'è ancora, pazienza (vedi in cima). */
async function segnaEsito(a: Client, ids: string[], esito: string) {
  if (!ids.length) return;
  const { error } = await a.from("notifiche").update({ push_esito: esito.slice(0, 500) }).in("id", ids);
  if (error) console.warn("[invia-notifiche] esito non salvato", error.message);
}

/** La riga sotto il testo, per tipo: cosa si trova aprendo l'app. */
const INVITI_EMAIL: Record<string, string> = {
  scelto: "Nell'app trovi i dettagli e la chat.",
  candidatura: "Nell'app trovi il profilo di chi si è candidato.",
  // Dal 23 dicembre (migration 20261223120000).
  risposta: "La trovi nell'app, in Lista › Candidature.",
  messaggio: "Apri la chat per leggere e rispondere.",
  fine_da_confermare: "Rispondi dall'app: puoi confermare o dire che continua.",
  // Dal 24 dicembre (migration 20261224120000).
  proposta: "Rispondi in chat: bastano un sì o un no.",
  proposta_risposta: "La trovi in chat e nella bacheca.",
};

/**
 * Titolo e testo dell'email. Per i MESSAGGI il testo non c'è: quello che due
 * persone si scrivono in chat resta in chat, non in una casella di posta.
 */
function perEmail(n: Notifica): { titolo: string; testo: string } {
  if (n.tipo !== "messaggio") return { titolo: n.titolo, testo: n.testo };
  const quanti = n.conteggio ?? 1;
  return {
    titolo: `${n.titolo} ti ha scritto`,
    testo: quanti > 1 ? `Hai ${quanti} messaggi da leggere.` : "Hai un messaggio da leggere.",
  };
}

/**
 * Manda l'email di una notifica. `true` = fatta (anche se non c'era niente
 * da mandare, o la persona si è disiscritta): la notifica non torna in coda.
 * `false` = da riprovare al prossimo giro.
 */
async function inviaEmail(a: Client, n: Notifica): Promise<boolean> {
  const { data } = await a.auth.admin.getUserById(n.utente_id);
  const indirizzo = data?.user?.email;
  if (!indirizzo) return true; // niente email: la si dà per fatta
  // Gli account finti della presentazione (supabase/demo/) hanno indirizzi
  // che non esistono: un'email lì torna indietro e rovina la reputazione del
  // dominio presso Gmail e gli altri.
  if (indirizzo.endsWith(".invalid")) return true;
  try {
    const r = await sendTemplateEmail("notifica", indirizzo, {
      templateData: {
        ...perEmail(n),
        invito: INVITI_EMAIL[n.tipo],
        link: `${env("URL_APP") || "https://politask.app"}/?notifica=${n.id}`,
      },
      idempotencyKey: `notifica-${n.id}`,
    });
    if (!r.sent) console.log("[invia-notifiche] email non mandata: disiscritto", n.id);
    return true;
  } catch (e) {
    const err = e as { code?: string; status?: number; message?: string };
    console.error("[invia-notifiche] email fallita", n.id, err.status ?? "", err.code ?? "", err.message ?? "");
    return false;
  }
}

Deno.serve(async (req) => {
  if (!env("INVIO_NOTIFICHE_SEGRETO") || req.headers.get("x-politask-chiave") !== env("INVIO_NOTIFICHE_SEGRETO")) {
    return new Response("non autorizzato", { status: 401 });
  }
  const a = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
  const adesso = new Date().toISOString();
  const ieri = new Date(Date.now() - 24 * 3600_000).toISOString();
  let push = 0;
  let email = 0;

  // ---- PUSH ----
  const { data: daMandare } = await a
    .from("notifiche")
    .select("id, utente_id, tipo, titolo, testo, chiave")
    .contains("canali", ["push"])
    .is("push_inviata_il", null)
    .lte("mostra_dal", adesso)
    .gte("aggiornata_il", ieri) // una notifica di ieri non si manda più
    .limit(200);
  const inCoda = (daMandare ?? []) as Notifica[];

  // Le chiavi: se mancano o sono sbagliate non parte niente, e lo si scrive
  // sulle notifiche in coda (restano in coda: si manderanno a chiavi giuste).
  let configurazione = "";
  if (!env("VAPID_PRIVATE_KEY") || !env("VAPID_PUBLIC_KEY")) {
    configurazione = "configurazione: mancano le chiavi VAPID nei segreti della funzione";
  } else {
    try {
      webpush.setVapidDetails(env("VAPID_SUBJECT"), env("VAPID_PUBLIC_KEY"), env("VAPID_PRIVATE_KEY"));
    } catch (e) {
      configurazione = `configurazione: ${(e as Error).message}`.slice(0, 300);
    }
  }
  if (configurazione) {
    console.error("[invia-notifiche]", configurazione);
    await segnaEsito(a, inCoda.map((n) => n.id), configurazione);
  } else {
    for (const n of inCoda) {
      const { data: dispositivi } = await a
        .from("iscrizioni_push")
        .select("id, piattaforma, endpoint, p256dh, auth")
        .eq("utente_id", n.utente_id);
      const note: string[] = [];
      for (const i of (dispositivi ?? []) as Iscrizione[]) {
        const esito = i.piattaforma === "despia" ? await inviaDespia(i, n) : await inviaWeb(i, n);
        note.push(esito.nota);
        if (esito.sparita) await a.from("iscrizioni_push").delete().eq("id", i.id);
        else push++;
      }
      await a.from("notifiche").update({ push_inviata_il: adesso }).eq("id", n.id);
      await segnaEsito(a, [n.id], note.length ? note.join(" · ") : "nessun dispositivo iscritto per questo account");
    }
  }

  // ---- EMAIL ----
  // Le email rimaste indietro di più di un giorno non partono più (vedi in cima).
  await a.from("notifiche").update({ email_dopo: null }).lt("email_dopo", ieri).is("email_inviata_il", null);
  if (!env("LOVABLE_API_KEY")) {
    console.error("[invia-notifiche] manca LOVABLE_API_KEY: nessuna email");
    return new Response(JSON.stringify({ push, email }), { headers: { "Content-Type": "application/json" } });
  }
  const { data: email_ } = await a
    .from("notifiche")
    .select("id, utente_id, tipo, titolo, testo, chiave, conteggio, letta_il")
    .lte("email_dopo", adesso)
    .is("email_inviata_il", null)
    .limit(50);
  for (const n of (email_ ?? []) as (Notifica & { letta_il: string | null })[]) {
    // Scelte e candidature: se l'ha già letta nell'app, l'email non serve.
    if (n.letta_il && n.tipo !== "verifica_piva") {
      await a.from("notifiche").update({ email_inviata_il: adesso, email_dopo: null }).eq("id", n.id);
      continue;
    }
    if (await inviaEmail(a, n)) {
      await a.from("notifiche").update({ email_inviata_il: adesso }).eq("id", n.id);
      email++;
    }
  }

  return new Response(JSON.stringify({ push, email }), { headers: { "Content-Type": "application/json" } });
});
