-- =====================================================================
-- LA PULIZIA AUTOMATICA (1° dicembre 2026)
--
-- I tempi di conservazione dell'informativa privacy (sezione 11), decisi
-- da Tommaso. Fino a oggi nessun dato si cancellava da solo.
--
--   • notifiche: 12 mesi dalla creazione;
--   • segnalazioni già decise: 24 mesi dalla decisione (le aperte mai);
--   • candidature: 12 mesi dopo la fine dell'annuncio, tranne quelle
--     diventate un LAVORO (assunto, concluso, o col cartellino in bacheca):
--     sono lo storico del worker e restano finché c'è l'account;
--   • annunci: 24 mesi dopo la fine, tranne quelli con un lavoro svolto, un
--     cartellino o una recensione. ⚠️ Cancellare un annuncio cancella A
--     CASCATA candidature, cartellini e RECENSIONI (`reviews.job_id` è
--     ON DELETE CASCADE): i Termini promettono che recensioni e lavori
--     registrati restano. Le chat no: `chats.job_id` è SET NULL dal 15
--     novembre.
--   • «Fine dell'annuncio» = `scade_il`: un annuncio chiuso prima resta
--     comunque fuori dalla mappa da lì, al massimo 7 giorni di differenza.
--
-- I MESSAGGI non sono qui: si cancellano quando ANCHE la seconda persona
-- della chat elimina l'account, e lì vanno tolti anche gli allegati, che
-- il database non può cancellare (servono le API dello Storage). Lo fa la
-- funzione `elimina-account`, con `chat_da_cancellare` qui sotto.
--
-- Ogni notte alle 03:30 UTC (pg_cron, come la chiusura dei lavori).
-- `pulizia_dati()` risponde con quante righe ha tolto, per il registro.
--
-- Rieseguibile.
-- =====================================================================

CREATE OR REPLACE FUNCTION public.pulizia_dati()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  n_notifiche integer;
  n_segnalazioni integer;
  n_candidature integer;
  n_annunci integer;
BEGIN
  DELETE FROM notifiche WHERE creata_il < now() - interval '12 months';
  GET DIAGNOSTICS n_notifiche = ROW_COUNT;

  DELETE FROM segnalazioni
   WHERE stato <> 'aperta' AND decisa_il < now() - interval '24 months';
  GET DIAGNOSTICS n_segnalazioni = ROW_COUNT;

  DELETE FROM applications a
   USING jobs j
   WHERE a.job_id = j.id
     AND j.scade_il < now() - interval '12 months'
     AND a.status NOT IN ('hired', 'completed')
     AND NOT EXISTS (SELECT 1 FROM cartellini c WHERE c.application_id = a.id);
  GET DIAGNOSTICS n_candidature = ROW_COUNT;

  DELETE FROM jobs j
   WHERE j.scade_il < now() - interval '24 months'
     AND NOT EXISTS (SELECT 1 FROM applications a WHERE a.job_id = j.id AND a.status IN ('hired', 'completed'))
     AND NOT EXISTS (SELECT 1 FROM cartellini c WHERE c.job_id = j.id)
     AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.job_id = j.id);
  GET DIAGNOSTICS n_annunci = ROW_COUNT;

  RETURN jsonb_build_object('notifiche', n_notifiche, 'segnalazioni', n_segnalazioni,
                            'candidature', n_candidature, 'annunci', n_annunci);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.pulizia_dati() FROM anon, authenticated, PUBLIC;

-- Le chat di un utente in cui ANCHE l'altra persona ha eliminato l'account:
-- la principale e quelle agganciate (una chat per coppia, 15 novembre),
-- perché gli allegati stanno nelle cartelle col nome di ciascuna. Solo per
-- la funzione `elimina-account` (chiave di servizio).
CREATE OR REPLACE FUNCTION public.chat_da_cancellare(p_utente uuid)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.id FROM chats c
    JOIN profiles w ON w.id = c.worker_id
    JOIN profiles e ON e.id = c.employer_id
   WHERE p_utente IN (c.worker_id, c.employer_id)
     AND w.eliminato_il IS NOT NULL
     AND e.eliminato_il IS NOT NULL;
$$;

REVOKE EXECUTE ON FUNCTION public.chat_da_cancellare(uuid) FROM anon, authenticated, PUBLIC;
GRANT EXECUTE ON FUNCTION public.pulizia_dati() TO service_role;
GRANT EXECUTE ON FUNCTION public.chat_da_cancellare(uuid) TO service_role;

-- Ogni notte. ⚠️ Se pg_cron mancasse, fallisce solo questa parte: le
-- funzioni sopra restano.
CREATE EXTENSION IF NOT EXISTS pg_cron;

SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'politask-pulizia';

SELECT cron.schedule('politask-pulizia', '30 3 * * *', $$SELECT public.pulizia_dati();$$);
