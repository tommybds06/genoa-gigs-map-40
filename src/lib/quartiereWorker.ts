import { supabase } from "@/integrations/supabase/client";

/**
 * IL QUARTIERE DI UN WORKER È RISERVATO (1° dicembre, migration
 * `20261201130000_quartiere_worker_riservato.sql`).
 *
 * Sta in `profili_riservati.quartiere`, che legge solo il proprietario: in
 * `profiles` lo leggeva qualunque iscritto chiamando le API (le regole RLS
 * sono per riga). L'app continua a SCRIVERLO in `profiles.neighborhood`: un
 * trigger lo sposta nei riservati e lascia NULL. Quando l'app lo RILEGGE per
 * il proprio profilo (ordine della Lista, Modifica profilo, il percorso
 * dopo l'accesso) passa di qui.
 *
 * Se il quartiere c'è già nel profilo (employer, o database senza la
 * migration) o la lettura non riesce (la colonna non c'è ancora), il profilo
 * torna com'era: per questo il codice può arrivare PRIMA della migration.
 */
export async function conQuartiereRiservato<T extends { role?: string | null; neighborhood?: string | null }>(
  id: string,
  profilo: T | null
): Promise<T | null> {
  if (!profilo || profilo.neighborhood || profilo.role !== "worker") return profilo;
  const { data, error } = await supabase.from("profili_riservati").select("*").eq("id", id).maybeSingle();
  if (error || !data) return profilo;
  const quartiere = (data as { quartiere?: string | null }).quartiere ?? null;
  return quartiere ? { ...profilo, neighborhood: quartiere } : profilo;
}
