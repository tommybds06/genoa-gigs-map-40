import { chiaveLettera, type StatoBusta } from "@/lib/statoCandidatura";

/**
 * QUALI LETTERE SONO GIÀ STATE APERTE — per la PROVA (29 novembre).
 *
 * ⚠️ Provvisorio: sta in `localStorage`, quindi vale solo su questo telefono
 * (aperta qui, sul computer arriva ancora chiusa). Se la lettera piace, va
 * nel database: una colonna `applications.esito_visto_il` che il worker può
 * scrivere (`proteggi_candidatura` oggi gli lascia solo `is_reviewed`).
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

export function segnaAperta(id: string, stato: StatoBusta) {
  const aperte = new Set(lettereAperte());
  aperte.add(chiaveLettera(id, stato));
  inMemoria = aperte;
  try {
    // Le ultime 200 bastano: le lettere si chiudono comunque dopo 14 giorni.
    localStorage.setItem(CHIAVE, JSON.stringify([...aperte].slice(-200)));
  } catch {
    /* navigazione privata: resta aperta per questa sessione */
  }
}
