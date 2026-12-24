// LE CHIAVI DEL PONTE PER LE CHIAMATE (24 dicembre 2026).
//
// La voce passa da un ponte (TURN) di Cloudflare: così nessuno dei due
// telefoni vede l'indirizzo di rete dell'altro, e la chiamata funziona anche
// dietro le reti che bloccano i collegamenti diretti. Il ponte vuole delle
// chiavi che durano poco: le dà questa funzione, solo a chi è in una chiamata
// aperta (`chiamate`, migration 20261224130000).
//
// - { prova: true }   → { attive: boolean }: le chiamate sono configurate?
//   L'app mostra il telefono in chat solo se sì.
// - { chiamata: id }  → { iceServers: [...] }
//
// Segreti (li crea Tommaso su Cloudflare, Realtime › TURN Server):
//   CLOUDFLARE_TURN_ID       l'identificativo della chiave
//   CLOUDFLARE_TURN_SEGRETO  il segreto, mostrato una volta sola
// Finché mancano, `attive` è false e nell'app non cambia niente.
//
// Dalla risposta di Cloudflare si tolgono gli indirizzi STUN: servono a
// scoprire il proprio indirizzo pubblico, che qui non si usa mai.
// https://developers.cloudflare.com/realtime/turn/generate-credentials/

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const risposta = (corpo: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

/** Quanto valgono le chiavi: più della chiamata più lunga che ha senso. */
const DURATA_SECONDI = 4 * 60 * 60;

interface ServerIce {
  urls: string | string[];
  username?: string;
  credential?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const autorizzazione = req.headers.get("Authorization");
  if (!autorizzazione) return risposta({ errore: "non_autenticato" }, 401);
  const comeUtente = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: autorizzazione } },
  });
  const { data: { user } } = await comeUtente.auth.getUser();
  if (!user) return risposta({ errore: "non_autenticato" }, 401);

  const id = Deno.env.get("CLOUDFLARE_TURN_ID");
  const segreto = Deno.env.get("CLOUDFLARE_TURN_SEGRETO");
  const corpo = await req.json().catch(() => ({}));
  if (corpo?.prova) return risposta({ attive: Boolean(id && segreto) });
  if (!id || !segreto) return risposta({ errore: "non_configurate" }, 503);

  // Le regole della tabella fanno leggere solo le proprie chiamate.
  const { data: chiamata } = await comeUtente
    .from("chiamate")
    .select("id")
    .eq("id", String(corpo?.chiamata ?? ""))
    .in("stato", ["squilla", "in_corso"])
    .maybeSingle();
  if (!chiamata) return risposta({ errore: "chiamata_finita" }, 404);

  try {
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${id}/credentials/generate-ice-servers`, {
      method: "POST",
      headers: { Authorization: `Bearer ${segreto}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ttl: DURATA_SECONDI }),
    });
    if (!r.ok) {
      console.error("[chiavi-chiamata] Cloudflare", r.status, (await r.text()).slice(0, 200));
      return risposta({ errore: "ponte" }, 502);
    }
    const dati = await r.json();
    const lista: ServerIce[] = Array.isArray(dati?.iceServers) ? dati.iceServers : [dati?.iceServers];
    const iceServers = lista
      .filter((s) => s?.username && s?.credential)
      .map((s) => ({ ...s, urls: [s.urls].flat().filter((u) => u.startsWith("turn")) }))
      .filter((s) => s.urls.length > 0);
    if (!iceServers.length) return risposta({ errore: "ponte" }, 502);
    return risposta({ iceServers });
  } catch (e) {
    console.error("[chiavi-chiamata]", e);
    return risposta({ errore: "ponte" }, 502);
  }
});
