import { supabase } from "@/integrations/supabase/client";
import { chiaveLettera, type StatoBusta } from "@/lib/statoCandidatura";

/**
 * QUALI LETTERE SONO GIÀ STATE APERTE.
 *
 * Dal 30 novembre la memoria vera è il DATABASE: `applications.esito_visto`
 * (migration 20261130130000_lettere_viste.sql), lo stato di cui il worker ha
 * aperto la lettera — così aperta sul telefono è aperta anche sul computer.
 * Il telefono (`localStorage`) resta come memoria immediata e di riserva: se
 * la scrittura non arriva (rete, o la colonna non c'è ancora), la lettera
 * non si richiude sotto le dita.
 */
const CHIAVE = "politask.lettere-aperte";

let inMemoria: Set<string> | null = null;

export function lettereAperte(): ReadonlySet<string> {
  if (inMemoria) return inMemoria;
  try {
    inMemoria = new Set(JSON.parse(localStorage.getItem(CHIAVE) || "[]") as string[]);
  } catch {
    inMemoria = new Set();
  }
  return inMemoria;
}

export function segnaAperta(id: string, stato: StatoBusta, status: string) {
  const aperte = new Set(lettereAperte());
  aperte.add(chiaveLettera(id, stato));
  inMemoria = aperte;
  try {
    // Le ultime 200 bastano: le lettere si chiudono comunque dopo 14 giorni.
    localStorage.setItem(CHIAVE, JSON.stringify([...aperte].slice(-200)));
  } catch {
    /* navigazione privata: resta aperta per questa sessione */
  }
  // Nel database: il valore lo riscrive comunque il database con lo stato
  // di adesso (`proteggi_candidatura`). Un errore non disturba chi legge.
  void supabase
    .from("applications")
    .update({ esito_visto: status })
    .eq("id", id)
    .then(({ error }) => {
      if (error) console.warn("[Politask] lettera aperta non salvata nel database", error.message);
    });
}
