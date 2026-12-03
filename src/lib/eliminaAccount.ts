import { supabase } from "@/integrations/supabase/client";

/**
 * ELIMINARE L'ACCOUNT (21 novembre). Lo fa l'edge function `elimina-account`:
 * svuota l'account e lascia un profilo anonimo («Account eliminato»), così
 * chat e recensioni restano alle altre persone. Usata da Impostazioni e dalla
 * schermata dei Termini da accettare (art. 14: chi non accetta le modifiche
 * può chiudere l'account). Dopo, chi la chiama esce con `signOut`.
 */
export async function eliminaAccount(): Promise<void> {
  const { data, error } = await supabase.functions.invoke("elimina-account");
  if (error || !data?.ok) throw error ?? new Error(data?.errore ?? "risposta inattesa");
}
