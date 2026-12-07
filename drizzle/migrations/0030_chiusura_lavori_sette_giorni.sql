-- =====================================================================
-- LA CHIUSURA AUTOMATICA DOPO UNA SETTIMANA, NON CINQUE GIORNI
-- (Tommaso, 7 dicembre)
-- =====================================================================
--
-- Un lavoro ASSUNTO con la data di fine passata si chiudeva da solo dopo 5
-- giorni pieni di silenzio dell'attività: fine il 10 → la domanda «è
-- finito?» dall'11 → chiusura la notte del 16. Ora 7 giorni pieni: fine il
-- 10 → domanda dall'11 → chiusura la notte del 18.
--
-- La funzione è IDENTICA a quella eseguita da Lovable (drizzle 0002,
-- `chiudi_lavori_scaduti`), cambia solo `+ 5` → `+ 7`. Nell'app lo stesso
-- numero è `GIORNI_PER_DECIDERE` in `src/lib/bacheca.ts` (il testo «Se non
-- scegli, si chiude da solo il …»): vanno cambiati INSIEME.
--
-- Non cambiano: i lavori SENZA data di fine (la domanda ogni 3 mesi, mai
-- chiusi da soli) e quelli «in prova» (non si chiudono mai da soli).
--
-- Ordine indifferente rispetto al codice e al cron
-- (`20261021120100_cron_chiusura_lavori.sql`, che la chiama per nome).
-- Rieseguibile.
-- =====================================================================

CREATE OR REPLACE FUNCTION public.chiudi_lavori_scaduti()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r RECORD;
  id_chat UUID;
  chiusi INTEGER := 0;
BEGIN
  FOR r IN
    SELECT c.application_id, c.job_id, c.worker_id, c.employer_id, c.data_fine
      FROM public.cartellini c
      JOIN public.applications a ON a.id = c.application_id
     WHERE a.status = 'hired'
       AND c.data_fine IS NOT NULL
       AND c.data_fine + 7 < CURRENT_DATE
  LOOP
    UPDATE public.applications
       SET status = 'completed'
     WHERE id = r.application_id
       AND status = 'hired';

    SELECT ch.id INTO id_chat
      FROM public.chats ch
     WHERE ch.job_id = r.job_id
       AND ch.worker_id = r.worker_id
       AND ch.employer_id = r.employer_id
     LIMIT 1;

    IF id_chat IS NOT NULL THEN
      INSERT INTO public.messages (chat_id, sender_id, content, is_system)
      VALUES (
        id_chat,
        r.employer_id,
        'Il lavoro si è chiuso automaticamente: era previsto fino al ' || to_char(r.data_fine, 'DD/MM') || '.',
        true
      );
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.applications
       WHERE job_id = r.job_id
         AND status IN ('accepted', 'hired')
    ) THEN
      UPDATE public.jobs SET status = 'closed' WHERE id = r.job_id AND status <> 'closed';
    END IF;

    chiusi := chiusi + 1;
  END LOOP;

  RETURN chiusi;
END;
$$;

-- Solo il server la chiama (pg_cron gira come proprietario del database).
REVOKE EXECUTE ON FUNCTION public.chiudi_lavori_scaduti() FROM anon, authenticated, PUBLIC;


-- =====================================================================
-- LA CHIUSURA AUTOMATICA, OGNI GIORNO — pg_cron
-- =====================================================================
--
-- Esegue `public.chiudi_lavori_scaduti()` (migration precedente) una volta
-- al giorno, sul server: funziona anche se l'employer non apre più l'app.
--
-- 03:15 UTC = le 4:15 o le 5:15 in Italia: a quell'ora la data UTC
-- (CURRENT_DATE nel database) è la stessa di Genova, quindi «il 16» è il 16
-- anche per chi usa l'app.
--
-- ⚠️ File a parte apposta: se il database di Lovable non avesse pg_cron,
-- fallisce SOLO questo, e la migration con le colonne resta applicata.
-- Rieseguibile: se il job c'è già, lo toglie e lo rimette.
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pg_cron;

SELECT cron.unschedule(jobid)
  FROM cron.job
 WHERE jobname = 'politask-chiudi-lavori-scaduti';

SELECT cron.schedule(
  'politask-chiudi-lavori-scaduti',
  '15 3 * * *',
  $$SELECT public.chiudi_lavori_scaduti();$$
);