import { useEffect } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { nomeCanale } from "@/lib/tempoReale";
import {
  EVENTO_IN_ARRIVO,
  arriva,
  chiamatePossibili,
  chiudiChiamata,
  statoChiamata,
  suRiga,
  tornaInVista,
  useChiamata,
} from "@/lib/chiamate/chiamata";
import type { RigaChiamata } from "@/lib/chiamate/testi";
import { SchermataChiamata } from "./SchermataChiamata";

/** La notifica «ti sta chiamando» non serve più: via dal telefono. */
async function togliNotifica(id: string) {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    ((await reg?.getNotifications({ tag: `chiamata:${id}` })) ?? []).forEach((n) => n.close());
  } catch {
    /* resta lì, nessun danno */
  }
}

/** Una chiamata che squilla per me: chi è (la stessa foto della chat, cioè la
 *  prima della galleria), e di che lavoro si parla. */
async function mostra(riga: RigaChiamata) {
  const [{ data: chi }, { data: chat }] = await Promise.all([
    supabase.from("profiles").select("full_name, avatar_url, photos").eq("id", riga.chiamante).maybeSingle(),
    supabase.from("chat_overview").select("job_title").eq("id", riga.chat_id).maybeSingle(),
  ]);
  arriva(
    riga,
    { id: riga.chiamante, nome: chi?.full_name || "Qualcuno", avatar: chi?.photos?.[0] ?? chi?.avatar_url ?? null },
    (chat as { job_title?: string | null } | null)?.job_title ?? null
  );
}

/**
 * LE CHIAMATE, montate una volta in App (dentro il router): ascoltano se ne
 * arriva una e disegnano la schermata. Il motore è `lib/chiamate/chiamata`.
 *
 * Una chiamata arriva in tre modi: dal vivo (app aperta), tornando in primo
 * piano o aprendo l'app dalla notifica (si chiede al database se sta
 * ancora squillando).
 */
export function GestoreChiamate() {
  const { user } = useAuth();
  const uid = user?.id;
  const { id, fase } = useChiamata();

  useEffect(() => {
    if (!uid || !chiamatePossibili()) return;

    const guarda = async () => {
      if (statoChiamata().fase !== "libera") return;
      const { data, error } = await (supabase as unknown as SupabaseClient).rpc("chiamata_in_arrivo");
      // Prima della migration la funzione non c'è: nessuna chiamata.
      const riga = !error && ((data as RigaChiamata[] | null)?.[0] ?? null);
      if (riga) void mostra(riga);
    };
    void guarda();

    const suCambio = (p: { eventType: string; new: unknown }) => {
      if (p.eventType === "DELETE") return;
      const riga = p.new as RigaChiamata;
      if (p.eventType === "INSERT" && riga.chiamato === uid) void mostra(riga);
      else void suRiga(riga);
    };
    const canale = supabase
      .channel(nomeCanale(`chiamate-${uid}`))
      .on("postgres_changes", { event: "*", schema: "public", table: "chiamate", filter: `chiamato=eq.${uid}` }, suCambio)
      .on("postgres_changes", { event: "*", schema: "public", table: "chiamate", filter: `chiamante=eq.${uid}` }, suCambio)
      .subscribe();

    const torna = () => {
      if (document.visibilityState !== "visible") return;
      tornaInVista();
      void guarda();
    };
    document.addEventListener("visibilitychange", torna);
    window.addEventListener(EVENTO_IN_ARRIVO, guarda);
    return () => {
      supabase.removeChannel(canale);
      document.removeEventListener("visibilitychange", torna);
      window.removeEventListener(EVENTO_IN_ARRIVO, guarda);
      // Uscendo dall'account la chiamata si chiude.
      void chiudiChiamata();
    };
  }, [uid]);

  // Ho risposto, rifiutato, o è finita: la notifica sul telefono non è più vera.
  useEffect(() => {
    if (id && fase !== "arriva" && fase !== "chiamo") void togliNotifica(id);
  }, [id, fase]);

  return <SchermataChiamata />;
}
