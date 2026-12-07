-- =====================================================================
-- LA LISTA DELLE CHAT: I MESSAGGI AUTOMATICI E IL MESTIERE DALLA VISTA
-- (7 dicembre) — l'ultima delle migration «rimandate» di ottobre
-- =====================================================================
--
-- Delle due rimandate (CLAUDE.md §14), il trigger su `chats.updated_at`
-- c'era già: `touch_chat_updated_at`, applicato l'8 agosto. Restava questa.
--
-- 1. `last_message_is_system`. L'anteprima in lista riconosceva i messaggi
--    automatici DAL TESTO (`eMessaggioDiSistema`), perché la vista non
--    portava `is_system`. Quindi chiunque scrivesse a mano «Assunzione
--    confermata per questo incarico.» vedeva in lista, dall'altra parte,
--    «Complimenti! Hai ottenuto questo lavoro.»: un'assunzione finta. La
--    chat aperta invece guarda già `is_system`. Ora anche la lista.
-- 2. `job_tags`, i tag del lavoro corrente della chat: la striscia in testa
--    alla chat ne prende l'icona del mestiere. Prima una lettura in più a
--    ogni chat aperta (`tag-annuncio`), che resta solo come ripiego.
--
-- La vista è IDENTICA a quella eseguita da Lovable (drizzle 0026,
-- `chiusure_sicurezza`): stesse colonne nello stesso ordine, le due nuove
-- IN FONDO (CREATE OR REPLACE VIEW non permette altro), e `m.is_system`
-- in più nella lettura dell'ultimo messaggio. Resta `security_invoker`:
-- chi guarda legge con i suoi permessi, come prima.
--
-- Ordine indifferente rispetto al codice: l'app legge le due colonne se ci
-- sono, se no fa come prima (testo, lettura a parte).
-- Rieseguibile.
-- =====================================================================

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
  a.status AS application_status,
  lm.is_system AS last_message_is_system,
  j.tags AS job_tags
FROM public.chats c
LEFT JOIN public.jobs j ON j.id = coalesce(c.lavoro_corrente, c.job_id)
LEFT JOIN public.profiles w ON w.id = c.worker_id
LEFT JOIN public.profiles e ON e.id = c.employer_id
LEFT JOIN LATERAL (
  SELECT m.content, m.created_at, m.sender_id, m.attachment_url, m.nascosto_il, m.is_system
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
