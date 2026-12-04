CREATE OR REPLACE FUNCTION public.candidatura_su_annuncio_attivo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.jobs j
     WHERE j.id = NEW.job_id
       AND j.status = 'open'
       AND j.scade_il > now()
       AND j.nascosto_il IS NULL
  ) THEN
    RAISE EXCEPTION 'annuncio_non_attivo' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.candidatura_su_annuncio_attivo() FROM anon, authenticated, PUBLIC;

CREATE OR REPLACE VIEW public.chat_overview WITH (security_invoker = true) AS
SELECT
  c.id,
  coalesce(c.lavoro_corrente, c.job_id) AS job_id,
  c.worker_id,
  c.employer_id,
  c.created_at,
  c.updated_at,
  COALESCE(j.title, a.job_title) AS job_title,
  w.full_name AS worker_full_name,
  w.avatar_url AS worker_avatar_url,
  w.photos AS worker_photos,
  e.full_name AS employer_full_name,
  e.avatar_url AS employer_avatar_url,
  e.photos AS employer_photos,
  CASE WHEN lm.nascosto_il IS NOT NULL THEN 'Messaggio tolto dopo una segnalazione'
       ELSE lm.content END AS last_message_content,
  lm.created_at AS last_message_created_at,
  lm.sender_id AS last_message_sender_id,
  (lm.attachment_url IS NOT NULL AND lm.nascosto_il IS NULL) AS last_message_has_attachment,
  COALESCE(unw.unread, 0) AS unread_for_worker,
  COALESCE(une.unread, 0) AS unread_for_employer,
  a.status AS application_status
FROM public.chats c
LEFT JOIN public.jobs j ON j.id = coalesce(c.lavoro_corrente, c.job_id)
LEFT JOIN public.profiles w ON w.id = c.worker_id
LEFT JOIN public.profiles e ON e.id = c.employer_id
LEFT JOIN LATERAL (
  SELECT m.content, m.created_at, m.sender_id, m.attachment_url, m.nascosto_il
  FROM public.messages m
  WHERE m.chat_id = c.id
  ORDER BY m.created_at DESC
  LIMIT 1
) lm ON true
LEFT JOIN LATERAL (
  SELECT count(*)::int AS unread
  FROM public.messages m
  WHERE m.chat_id = c.id
    AND m.is_read = false
    AND m.sender_id = c.employer_id
) unw ON true
LEFT JOIN LATERAL (
  SELECT count(*)::int AS unread
  FROM public.messages m
  WHERE m.chat_id = c.id
    AND m.is_read = false
    AND m.sender_id = c.worker_id
) une ON true
LEFT JOIN public.applications a
  ON a.job_id = coalesce(c.lavoro_corrente, c.job_id) AND a.applicant_id = c.worker_id
WHERE c.unita_in IS NULL;

GRANT SELECT ON public.chat_overview TO authenticated;
GRANT SELECT ON public.chat_overview TO service_role;

CREATE OR REPLACE FUNCTION public.richiede_maggiorenne()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.profili_riservati r
     WHERE r.id = auth.uid()
       AND r.data_nascita IS NOT NULL
       AND r.maggiorenne_confermato_il IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'eta_non_dichiarata' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.richiede_maggiorenne() FROM anon, authenticated, PUBLIC;

DROP TRIGGER IF EXISTS richiede_maggiorenne ON public.applications;
CREATE TRIGGER richiede_maggiorenne
  BEFORE INSERT ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.richiede_maggiorenne();

DROP TRIGGER IF EXISTS richiede_maggiorenne ON public.jobs;
CREATE TRIGGER richiede_maggiorenne
  BEFORE INSERT ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION public.richiede_maggiorenne();

CREATE OR REPLACE FUNCTION public.scrive_un_utente()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT current_user IN ('authenticated', 'anon')
     AND coalesce(current_setting('politask.server', true), '') <> 'on';
$$;

DROP POLICY IF EXISTS "Employers can create chats when accepting" ON public.chats;

CREATE OR REPLACE FUNCTION public.proteggi_messaggio()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  letto boolean := NEW.is_read;
BEGIN
  IF public.scrive_un_utente() THEN
    NEW := OLD;
    NEW.is_read := letto;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS proteggi_messaggio ON public.messages;
CREATE TRIGGER proteggi_messaggio
  BEFORE UPDATE ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.proteggi_messaggio();

CREATE OR REPLACE FUNCTION public.recensibile(p_job uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT j.owner_id
    FROM public.applications a
    JOIN public.jobs j ON j.id = a.job_id
   WHERE a.job_id = p_job
     AND a.applicant_id = auth.uid()
     AND a.status = 'completed'
   LIMIT 1;
$$;

REVOKE EXECUTE ON FUNCTION public.recensibile(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.recensibile(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.proteggi_recensione()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  attivita uuid;
  voto double precision;
  testo text;
BEGIN
  IF NOT public.scrive_un_utente() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    attivita := public.recensibile(NEW.job_id);
    IF attivita IS NULL THEN
      RAISE EXCEPTION 'recensione_non_permessa' USING ERRCODE = 'P0001';
    END IF;
    IF EXISTS (SELECT 1 FROM public.reviews r WHERE r.job_id = NEW.job_id AND r.worker_id = auth.uid()) THEN
      RAISE EXCEPTION 'gia_recensito' USING ERRCODE = 'P0001';
    END IF;
    NEW.worker_id := auth.uid();
    NEW.employer_id := attivita;
    NEW.created_at := now();
    NEW.nascosto_il := NULL;
    RETURN NEW;
  END IF;

  voto := NEW.rating;
  testo := NEW.comment;
  NEW := OLD;
  NEW.rating := voto;
  NEW.comment := testo;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS proteggi_recensione ON public.reviews;
CREATE TRIGGER proteggi_recensione
  BEFORE INSERT OR UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.proteggi_recensione();

CREATE OR REPLACE FUNCTION public.candidatura_campi_fissi()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF public.scrive_un_utente() THEN
    NEW.job_id := OLD.job_id;
    NEW.applicant_id := OLD.applicant_id;
    NEW.job_title := OLD.job_title;
    NEW.employer_name := OLD.employer_name;
    NEW.created_at := OLD.created_at;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS candidatura_campi_fissi ON public.applications;
CREATE TRIGGER candidatura_campi_fissi
  BEFORE UPDATE ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.candidatura_campi_fissi();

REVOKE EXECUTE ON FUNCTION public.nome_di(uuid) FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.preferenza_notifiche(uuid, text) FROM anon, authenticated, PUBLIC;