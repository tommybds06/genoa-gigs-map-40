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

CREATE EXTENSION IF NOT EXISTS pg_cron;

SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'politask-pulizia';

SELECT cron.schedule('politask-pulizia', '30 3 * * *', $$SELECT public.pulizia_dati();$$);