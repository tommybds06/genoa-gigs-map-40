-- =====================================================================
-- LE ULTIME TRE CHIUSURE (4 dicembre 2026)
--
-- I tre rischi «bassi» rimasti dal giro di sicurezza; Tommaso: «anche
-- questi da risolvere».
--
--   1. ANNUNCI SCADUTI O NASCOSTI LEGGIBILI. La regola «Anyone can view
--      open jobs» guardava solo `status = 'open'`: un annuncio scaduto da
--      mesi, o nascosto dopo tre segnalazioni, lo leggeva qualunque
--      iscritto chiamando le API. Ora un annuncio si legge se è ATTIVO
--      (aperto, non scaduto, non nascosto), oppure se chi legge ci si è
--      CANDIDATO (la chat, la bacheca, le candidature continuano a
--      trovarlo), oppure se è suo (la regola «Owners can view own jobs»,
--      che non cambia). Il controllo sulla candidatura passa da una
--      funzione SECURITY DEFINER: una regola su `jobs` che legge
--      `applications`, la cui regola legge `jobs`, girerebbe in tondo (è il
--      motivo per cui ad aprile era stata tolta «Workers can view jobs they
--      applied to»).
--   2. IL RUOLO SI CAMBIAVA DA SÉ. Chi aveva finito la configurazione
--      poteva passare da worker a employer (o il contrario) scrivendo nel
--      proprio profilo. Ora il ruolo si sceglie finché la configurazione
--      non è finita (`is_onboarded`), poi resta; e `is_onboarded` non torna
--      indietro. Fissi anche i punti della gamification (`xp_points`,
--      `level`: li darà il server), `is_demo` ed `eliminato_il`.
--   3. CHI È MODERATORE. `e_moderatore(id)` diceva a qualunque iscritto se
--      un ALTRO utente è moderatore. La regola delle segnalazioni ora usa
--      `sono_moderatore()` (solo per sé) e `e_moderatore` la chiamano solo
--      le funzioni del database.
--   4. LE RECENSIONI NASCOSTE dopo una segnalazione si leggevano ancora
--      via API (l'app le filtra). Ora solo chi le ha scritte.
--   + I limiti dei file nello Storage: erano in 20261204120000, ma nella
--     copia eseguita da Lovable (drizzle 0026) non ci sono. Ripetuti qui.
--     ⚠️ Se Lovable risponde di non poter modificare `storage.buckets`, si
--     impostano dal pannello dello Storage: foto profilo 5 MB e solo
--     immagini (`image/*`), allegati della chat 10 MB.
--
-- ORDINE: indifferente rispetto al codice (l'app non cambia).
-- Rieseguibile: CREATE OR REPLACE e DROP … IF EXISTS.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. GLI ANNUNCI: attivi per tutti gli iscritti, gli altri a chi si è
--    candidato (e al proprietario, regola a parte).
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ho_candidatura(p_job uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.applications a
     WHERE a.job_id = p_job AND a.applicant_id = auth.uid()
  );
$$;

REVOKE EXECUTE ON FUNCTION public.ho_candidatura(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.ho_candidatura(uuid) TO authenticated;

DROP POLICY IF EXISTS "Anyone can view open jobs" ON public.jobs;
DROP POLICY IF EXISTS "Annunci attivi, o quelli a cui mi sono candidato" ON public.jobs;
CREATE POLICY "Annunci attivi, o quelli a cui mi sono candidato"
  ON public.jobs FOR SELECT TO authenticated
  USING (
    status = 'open'
    AND (
      (scade_il > now() AND nascosto_il IS NULL)
      OR public.ho_candidatura(id)
    )
  );


-- ---------------------------------------------------------------------
-- 2. IL PROFILO: ruolo, configurazione finita, punti, dati di sistema.
--    Come i trigger di 20261204120000: NON SECURITY DEFINER, e vale solo
--    per chi scrive direttamente (`scrive_un_utente()`). La lapide di
--    «Elimina account» e le funzioni del server passano come prima.
--    Prima (in ordine alfabetico) di `proteggi_profilo`, che resta com'è.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.profilo_campi_fissi()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NOT public.scrive_un_utente() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.is_demo := false;
    NEW.eliminato_il := NULL;
    RETURN NEW;
  END IF;

  IF OLD.is_onboarded IS TRUE THEN
    NEW.role := OLD.role;
    NEW.is_onboarded := true;
  END IF;
  NEW.xp_points := OLD.xp_points;
  NEW.level := OLD.level;
  NEW.is_demo := OLD.is_demo;
  NEW.eliminato_il := OLD.eliminato_il;
  NEW.created_at := OLD.created_at;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profilo_campi_fissi ON public.profiles;
CREATE TRIGGER profilo_campi_fissi
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.profilo_campi_fissi();


-- ---------------------------------------------------------------------
-- 3. CHI È MODERATORE lo sa solo lui (e il database).
-- ---------------------------------------------------------------------
DROP POLICY IF EXISTS "Chi segnala legge le sue, i moderatori tutte" ON public.segnalazioni;
CREATE POLICY "Chi segnala legge le sue, i moderatori tutte"
  ON public.segnalazioni FOR SELECT TO authenticated
  USING (autore_id = auth.uid() OR public.sono_moderatore());

REVOKE EXECUTE ON FUNCTION public.e_moderatore(uuid) FROM anon, authenticated, PUBLIC;


-- ---------------------------------------------------------------------
-- 4. LE RECENSIONI NASCOSTE (dopo una segnalazione) non si leggono più
--    via API: l'app le filtrava già (`useRecensioni`), il database no.
--    Le legge ancora chi le ha scritte: la bacheca del worker capisce da
--    lì che il lavoro è già recensito (se no tornerebbe «Da recensire», e
--    la nuova recensione verrebbe rifiutata con 'gia_recensito').
-- ---------------------------------------------------------------------
DROP POLICY IF EXISTS "Gli iscritti leggono le recensioni" ON public.reviews;
DROP POLICY IF EXISTS "Gli iscritti leggono le recensioni visibili, l'autore le sue" ON public.reviews;
CREATE POLICY "Gli iscritti leggono le recensioni visibili, l'autore le sue"
  ON public.reviews FOR SELECT TO authenticated
  USING (nascosto_il IS NULL OR worker_id = auth.uid());


-- ---------------------------------------------------------------------
-- + I LIMITI DEI FILE (vedi in testa).
-- ---------------------------------------------------------------------
UPDATE storage.buckets
   SET file_size_limit = 5242880, allowed_mime_types = ARRAY['image/*']
 WHERE id = 'profile-photos';

UPDATE storage.buckets
   SET file_size_limit = 10485760
 WHERE id = 'chat-attachments';
