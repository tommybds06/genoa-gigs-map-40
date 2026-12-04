-- =====================================================================
-- LE FALLE CHIUSE DAL GIRO DI SICUREZZA (4 dicembre 2026)
--
-- Tommaso: «l'app è sicura?». Le prime tre erano note; le altre (4–8) le
-- ha trovate la lettura delle regole VERE del database
-- (`supabase/diagnosi-sicurezza.sql`, eseguita da Lovable il 4 dicembre).
--
--   1. Un annuncio NASCOSTO dopo tre segnalazioni (o tolto dal moderatore)
--      accettava ancora candidature, se le si mandava chiamando il server
--      senza passare dall'app: il controllo guardava solo stato e scadenza.
--   2. L'ANTEPRIMA in lista delle chat (vista `chat_overview`) mostrava il
--      testo di un messaggio TOLTO dopo una segnalazione: in chat c'era già
--      «Messaggio tolto dopo una segnalazione», in lista il testo vero.
--   3. I 18 ANNI: il database rifiutava una data da minorenne, ma non
--      l'ASSENZA della data. Chi si è iscritto prima che la chiedessimo (i
--      worker prima del 24 ottobre, gli employer prima del 1° dicembre) non
--      l'ha mai dichiarata, e la si poteva saltare chiamando il server a
--      mano. Ora candidarsi e pubblicare un annuncio richiedono la data di
--      nascita E la conferma dei 18 anni (Termini, art. 3.1). L'app la
--      chiede, una volta, a chi non l'ha data (`CancelloDocumenti`).
--
--   4. CHAT CON CHIUNQUE: la regola «Employers can create chats when
--      accepting» controllava solo `employer_id = me`. Qualunque iscritto
--      poteva aprire una chat con QUALUNQUE altro utente (mettendosi lui
--      come «employer») e scrivergli, senza candidatura: molestie, e la
--      «ricerca dei lavoratori» che i Termini escludono. L'app apre le chat
--      solo con `apri_chat` (SECURITY DEFINER, dal 15 novembre): la regola
--      non serve più a niente e si toglie.
--   5. MESSAGGI RISCRIVIBILI: «Users can mark their received messages as
--      read» lasciava cambiare QUALUNQUE colonna dei messaggi ricevuti, il
--      testo compreso. Chi riceveva «ok, 10 €/h» poteva farlo diventare
--      «ok, 5 €/h»: la chat è la traccia degli accordi. Ora l'utente cambia
--      solo `is_read`.
--   6. RECENSIONI FINTE: bastava `worker_id = me` per recensire QUALUNQUE
--      attività, quante volte si voleva, anche senza averci mai lavorato; e
--      l'autore poteva rimettere visibile una recensione tolta dal
--      moderatore. Ora si recensisce solo un lavoro CONCLUSO con quella
--      attività, una volta; dopo si cambiano solo voto e commento.
--   7. CANDIDATURE SPOSTABILI: l'attività poteva cambiare `applicant_id` o
--      `job_id` delle candidature ai suoi annunci (assumere «per finta» uno
--      studente qualunque, che si trovava il cartellino in bacheca). Ora
--      chi è candidato e a cosa non cambia più.
--   8. FILE SENZA LIMITI: i due contenitori dello Storage accettavano file
--      di qualunque peso, e quello pubblico delle foto qualunque tipo (una
--      pagina web caricata lì avrebbe avuto un indirizzo pubblico). Ora:
--      foto profilo solo immagini, 5 MB; allegati della chat 10 MB, come
--      già dice l'app.
--   + due funzioni interne chiamabili da chiunque (`nome_di`,
--     `preferenza_notifiche`): ora solo dal database.
--
-- I controlli 5–7 valgono per chi scrive DIRETTAMENTE (ruolo
-- `authenticated`/`anon`): le funzioni del database (moderazione, pg_cron,
-- `dopo_segnalazione`) girano col proprietario e mettono
-- `politask.server`, e passano come prima.
--
-- ⚠️ ORDINE: PRIMA il sito pubblicato (Publish → Update in Lovable), POI
-- questa migration. Senza la schermata nuova, chi non ha mai dato la data
-- si vedrebbe rifiutare candidature e annunci senza sapere perché.
--
-- Rieseguibile: CREATE OR REPLACE e DROP … IF EXISTS.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. CANDIDATURE: anche l'annuncio NASCOSTO non le accetta più.
--    Identica a 20261023120000 + la riga su `nascosto_il`.
-- ---------------------------------------------------------------------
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


-- ---------------------------------------------------------------------
-- 2. L'ANTEPRIMA DELLE CHAT: un messaggio tolto non mostra il suo testo.
--    Stesse colonne, stesso ordine, stessi tipi di 20261115120000: cambia
--    solo l'ultimo messaggio (`nascosto_il` letto nella LATERAL), che se è
--    stato tolto diventa la stessa frase della chat, senza allegato.
-- ---------------------------------------------------------------------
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


-- ---------------------------------------------------------------------
-- 3. I 18 ANNI DICHIARATI, per candidarsi e per pubblicare.
--    Chi scrive è l'utente collegato (`auth.uid()`); il database stesso
--    (pg_cron, i dati di esempio, le funzioni SECURITY DEFINER chiamate dal
--    server) non ha un utente e passa. La data da minorenne la rifiuta già
--    `prepara_riservati` (20261024120000).
-- ---------------------------------------------------------------------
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


-- ---------------------------------------------------------------------
-- Chi scrive è un UTENTE (non il database)? Vale per i trigger qui sotto,
-- che NON sono SECURITY DEFINER apposta: così `current_user` è il ruolo di
-- chi ha mandato la richiesta, e dentro le funzioni del database è il
-- proprietario.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.scrive_un_utente()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT current_user IN ('authenticated', 'anon')
     AND coalesce(current_setting('politask.server', true), '') <> 'on';
$$;


-- ---------------------------------------------------------------------
-- 4. NIENTE CHAT APERTE A MANO: le apre solo `apri_chat`.
-- ---------------------------------------------------------------------
DROP POLICY IF EXISTS "Employers can create chats when accepting" ON public.chats;


-- ---------------------------------------------------------------------
-- 5. DEI MESSAGGI RICEVUTI SI CAMBIA SOLO «LETTO».
-- ---------------------------------------------------------------------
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


-- ---------------------------------------------------------------------
-- 6. LE RECENSIONI: solo di un lavoro concluso, una volta.
--    `recensibile` dice per chi chiama (mai per un altro) l'attività del
--    lavoro, se ha una candidatura CONCLUSA per quell'annuncio. SECURITY
--    DEFINER perché il worker non legge gli annunci chiusi (§18).
-- ---------------------------------------------------------------------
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

  -- In modifica: solo voto e commento.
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


-- ---------------------------------------------------------------------
-- 7. CHI È CANDIDATO, E A COSA, NON CAMBIA.
--    Prima (in ordine alfabetico) di `proteggi_candidatura`, che resta
--    com'è per il worker.
-- ---------------------------------------------------------------------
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


-- ---------------------------------------------------------------------
-- 8. I LIMITI DEI FILE. Gli stessi dell'app (`MAX_BYTE_FOTO` 5 MB,
--    `MAX_BYTE_DOCUMENTO` 10 MB). Il tipo solo sulle foto: negli allegati
--    i vocali arrivano con il codec nel tipo («audio/webm;codecs=opus»), e
--    un elenco sbagliato li fermerebbe.
-- ---------------------------------------------------------------------
UPDATE storage.buckets
   SET file_size_limit = 5242880, allowed_mime_types = ARRAY['image/*']
 WHERE id = 'profile-photos';

UPDATE storage.buckets
   SET file_size_limit = 10485760
 WHERE id = 'chat-attachments';


-- ---------------------------------------------------------------------
-- + Due funzioni interne: le usano solo le funzioni del database.
-- ---------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.nome_di(uuid) FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.preferenza_notifiche(uuid, text) FROM anon, authenticated, PUBLIC;

