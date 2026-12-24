-- =====================================================================
-- RICHIAMA, DA PARTE, GRAZIE — 24 dicembre 2026
-- =====================================================================
-- Il «dopo» di un annuncio, deciso con Tommaso il 24 dicembre:
--
-- 1. LA RISPOSTA A CHI NON È STATO SCELTO dice la verità e ringrazia.
--    - `applications.esito_motivo`: 'altra_persona' (qualcuno è stato scelto),
--      'chiuso' (annuncio tolto senza scegliere nessuno), 'scaduto' (nessuna
--      risposta). La lettera diceva sempre «Hanno scelto un'altra persona»,
--      anche quando non era vero.
--    - `applications.risposta_testo`: il messaggio che chi offre può scrivere
--      per tutti, da «Ho trovato» o «Togli dalla mappa».
--    - Se chi offre non risponde, TRE GIORNI dopo la scadenza dell'annuncio
--      la candidatura si chiude da sola con un ringraziamento
--      (`rispondi_annunci_scaduti`, ogni mattina). Chi ha una chat aperta
--      (accettato) o è in prova non si tocca.
--
-- 2. DA PARTE. Fra chi si è candidato, chi offre può tenere da parte qualcuno
--    per la prossima volta. La persona LO SA (la lettera, o una notifica) e
--    può dire di no quando vuole: da lì in poi non la può più tenere da parte
--    né richiamare, finché non si ricandida lei. Dura 12 mesi. Chi offre non
--    cerca fra gli iscritti: vede solo chi si è candidato da lui.
--
-- 3. RICHIAMA. A chi ha già lavorato con lui, o è da parte, chi offre
--    propone un lavoro in chat (`proposte`): giorno, orario, paga. Non va
--    sulla mappa. «Ci sono» fa nascere il lavoro (annuncio chiuso con
--    `su_proposta`, candidatura assunta, cartellino): da lì in poi è un
--    lavoro come gli altri (bacheca, «ho finito», recensione, storico).
--
-- ORDINE: prima questa, POI il push (il codice legge tabelle e colonne
-- nuove), poi ripubblicare `invia-notifiche` (due righe nuove nelle email).
-- L'app di prima continua a funzionare: `ho_trovato` e `chiudi_annuncio`
-- hanno solo parametri in più, facoltativi.
--
-- Rieseguibile. Le funzioni che esistevano già sono IDENTICHE a quelle
-- eseguite, più le righe segnate «24 dicembre».
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. COLONNE E TABELLE
-- ---------------------------------------------------------------------
ALTER TABLE public.applications
  ADD COLUMN IF NOT EXISTS esito_motivo text,
  ADD COLUMN IF NOT EXISTS risposta_testo text;
ALTER TABLE public.applications DROP CONSTRAINT IF EXISTS applications_esito_motivo;
ALTER TABLE public.applications ADD CONSTRAINT applications_esito_motivo
  CHECK (esito_motivo IS NULL OR esito_motivo IN ('altra_persona', 'chiuso', 'scaduto'));
ALTER TABLE public.applications DROP CONSTRAINT IF EXISTS applications_risposta_testo;
ALTER TABLE public.applications ADD CONSTRAINT applications_risposta_testo
  CHECK (risposta_testo IS NULL OR char_length(risposta_testo) <= 400);

-- Un lavoro nato da una proposta: non è mai stato sulla mappa, e in «Annunci»
-- non c'è.
ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS su_proposta boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.da_parte (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employer_id    uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  worker_id      uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  -- La candidatura da cui viene. Se l'annuncio viene eliminato, restano il
  -- titolo e i mestieri copiati qui.
  application_id uuid REFERENCES public.applications(id) ON DELETE SET NULL,
  titolo         text NOT NULL DEFAULT 'Lavoro',
  tags           text[] NOT NULL DEFAULT '{}',
  creata_il      timestamptz NOT NULL DEFAULT now(),
  -- «Non mi interessa». Chi offre non legge la riga: la persona sparisce
  -- dal suo elenco.
  rifiutata_il   timestamptz,
  CONSTRAINT da_parte_una_volta UNIQUE (employer_id, worker_id)
);
CREATE INDEX IF NOT EXISTS da_parte_worker ON public.da_parte (worker_id);

CREATE TABLE IF NOT EXISTS public.proposte (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employer_id    uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  worker_id      uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  chat_id        uuid REFERENCES public.chats(id) ON DELETE CASCADE,
  titolo         text NOT NULL,
  tags           text[] NOT NULL DEFAULT '{}',
  -- Come nel cartellino: inizio = fine è un giorno solo, fine vuota è «da
  -- quel giorno».
  data_inizio    date NOT NULL,
  data_fine      date,
  orari          text,
  paga_importo   numeric(8,2),
  paga_unita     text,
  nota           text,
  stato          text NOT NULL DEFAULT 'attesa',
  creata_il      timestamptz NOT NULL DEFAULT now(),
  risposta_il    timestamptz,
  -- Il lavoro nato con «Ci sono».
  job_id         uuid REFERENCES public.jobs(id) ON DELETE SET NULL,
  application_id uuid REFERENCES public.applications(id) ON DELETE SET NULL,
  CONSTRAINT proposte_titolo CHECK (char_length(btrim(titolo)) BETWEEN 3 AND 100),
  CONSTRAINT proposte_date CHECK (data_fine IS NULL OR data_fine >= data_inizio),
  CONSTRAINT proposte_orari CHECK (orari IS NULL OR char_length(orari) <= 200),
  CONSTRAINT proposte_paga CHECK (paga_importo IS NULL OR paga_importo >= 0),
  CONSTRAINT proposte_unita CHECK (paga_unita IS NULL OR paga_unita IN ('ora', 'giorno', 'settimana', 'mese', 'forfait')),
  CONSTRAINT proposte_nota CHECK (nota IS NULL OR char_length(nota) <= 300),
  CONSTRAINT proposte_stato CHECK (stato IN ('attesa', 'accettata', 'rifiutata', 'ritirata'))
);
CREATE INDEX IF NOT EXISTS proposte_employer ON public.proposte (employer_id, data_inizio);
CREATE INDEX IF NOT EXISTS proposte_worker ON public.proposte (worker_id, data_inizio);

-- La proposta in chat è un messaggio automatico che la indica: l'app la
-- disegna, una versione vecchia mostra il testo.
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS proposta_id uuid;
ALTER TABLE public.messages DROP CONSTRAINT IF EXISTS messages_proposta_id_fkey;
ALTER TABLE public.messages ADD CONSTRAINT messages_proposta_id_fkey
  FOREIGN KEY (proposta_id) REFERENCES public.proposte(id) ON DELETE SET NULL;

-- Si legge il proprio; si scrive SOLO dalle funzioni qui sotto.
ALTER TABLE public.da_parte ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proposte ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.da_parte, public.proposte FROM anon, authenticated;
GRANT SELECT ON public.da_parte, public.proposte TO authenticated;
GRANT ALL ON public.da_parte, public.proposte TO service_role;

DROP POLICY IF EXISTS "Da parte: leggo le mie, finché valgono" ON public.da_parte;
CREATE POLICY "Da parte: leggo le mie, finché valgono"
  ON public.da_parte FOR SELECT TO authenticated
  USING (rifiutata_il IS NULL AND (employer_id = auth.uid() OR worker_id = auth.uid()));

DROP POLICY IF EXISTS "Proposte: leggo le mie" ON public.proposte;
CREATE POLICY "Proposte: leggo le mie"
  ON public.proposte FOR SELECT TO authenticated
  USING (employer_id = auth.uid() OR worker_id = auth.uid());

-- Dal vivo: la risposta a una proposta si vede in chat senza ricaricare.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (SELECT 1 FROM pg_publication_tables
                      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'proposte') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.proposte;
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- 1. LA RISPOSTA E IL GRAZIE
-- ---------------------------------------------------------------------
-- Ha detto «non mi interessa» a chi chiede, dopo questa candidatura?
-- SECURITY DEFINER: chi offre quella riga non la legge. Risponde solo su chi
-- chiede (auth.uid()).
CREATE OR REPLACE FUNCTION public.non_vuole_contatti(p_worker uuid, p_candidata_il timestamptz)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM da_parte d
                  WHERE d.employer_id = auth.uid() AND d.worker_id = p_worker
                    AND d.rifiutata_il > p_candidata_il);
$$;
REVOKE EXECUTE ON FUNCTION public.non_vuole_contatti(uuid, timestamptz) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.non_vuole_contatti(uuid, timestamptz) TO authenticated;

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
    -- «Ho finito» e le date del lavoro: solo dalle funzioni qui sotto. Chi
    -- offre potrebbe se no cancellare la segnalazione prima dei 7 giorni.
    NEW.fine_segnalata_il := OLD.fine_segnalata_il;
    NEW.fine_rimandata_il := OLD.fine_rimandata_il;
    NEW.svolto_dal := OLD.svolto_dal;
    NEW.svolto_al := OLD.svolto_al;
    -- 24 dicembre: il perché e il messaggio li scrivono solo le funzioni; se
    -- chi offre cambia la risposta a mano, quelli di prima non valgono più.
    NEW.esito_motivo := CASE WHEN NEW.status IS DISTINCT FROM OLD.status THEN NULL ELSE OLD.esito_motivo END;
    NEW.risposta_testo := CASE WHEN NEW.status IS DISTINCT FROM OLD.status THEN NULL ELSE OLD.risposta_testo END;
    -- «Non mi interessa»: chi ha detto di no non si ricontatta da quella
    -- candidatura (24 dicembre).
    IF OLD.status = 'rejected' AND NEW.status IN ('accepted', 'hired')
       AND public.non_vuole_contatti(OLD.applicant_id, OLD.created_at) THEN
      RAISE EXCEPTION 'non_ricontattabile' USING ERRCODE = 'P0001';
    END IF;
    -- Un lavoro assunto o concluso non torna indietro: cambiandolo in
    -- «rifiutato» spariva dallo storico, e con lui il diritto di recensire.
    IF OLD.status = 'completed' AND NEW.status IS DISTINCT FROM 'completed' THEN
      RAISE EXCEPTION 'lavoro_concluso' USING ERRCODE = 'P0001';
    END IF;
    IF OLD.status = 'hired' AND NEW.status NOT IN ('hired', 'completed') THEN
      RAISE EXCEPTION 'gia_assunto' USING ERRCODE = 'P0001';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Tenere da parte una persona di un proprio annuncio. `false` = ha già detto di
-- no. Solo per il database: l'app passa da `metti_da_parte` e `ho_trovato`.
CREATE OR REPLACE FUNCTION public.segna_da_parte(p_candidatura uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  a record;
  v_id uuid;
BEGIN
  SELECT ap.id, ap.applicant_id, ap.created_at, coalesce(j.title, ap.job_title, 'Lavoro') AS titolo,
         coalesce(j.tags, '{}') AS tags, j.owner_id
    INTO a
    FROM applications ap JOIN jobs j ON j.id = ap.job_id
    JOIN profiles p ON p.id = ap.applicant_id AND p.eliminato_il IS NULL
   WHERE ap.id = p_candidatura;
  IF NOT FOUND THEN RETURN false; END IF;

  INSERT INTO da_parte (employer_id, worker_id, application_id, titolo, tags)
  VALUES (a.owner_id, a.applicant_id, a.id, a.titolo, a.tags)
  ON CONFLICT (employer_id, worker_id) DO UPDATE
     SET application_id = excluded.application_id, titolo = excluded.titolo, tags = excluded.tags,
         creata_il = now(), rifiutata_il = NULL
   -- Un «no» vale finché non è lei a ricandidarsi.
   WHERE da_parte.rifiutata_il IS NULL OR da_parte.rifiutata_il < a.created_at
  RETURNING id INTO v_id;
  RETURN v_id IS NOT NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.segna_da_parte(uuid) FROM anon, authenticated, PUBLIC;

-- ⚠️ Con i parametri in più sarebbe una SECONDA funzione con lo stesso nome,
-- e PostgREST non saprebbe quale chiamare: quella vecchia si toglie.
DROP FUNCTION IF EXISTS public.chiudi_annuncio(uuid);
CREATE OR REPLACE FUNCTION public.chiudi_annuncio(
  p_annuncio uuid, p_messaggio text DEFAULT NULL, p_da_parte uuid[] DEFAULT '{}'
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  n integer;
  -- 24 dicembre: il perché e il messaggio della risposta.
  v_motivo text := CASE WHEN annuncio_con_lavoro(p_annuncio) THEN 'altra_persona' ELSE 'chiuso' END;
  v_id uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM jobs WHERE id = p_annuncio AND owner_id = auth.uid()) THEN
    RAISE EXCEPTION 'non_autorizzato' USING ERRCODE = '42501';
  END IF;

  -- Prima della risposta: la lettera lo dice insieme (24 dicembre).
  FOR v_id IN SELECT ap.id FROM applications ap
               WHERE ap.id = ANY (coalesce(p_da_parte, '{}')) AND ap.job_id = p_annuncio
                 AND ap.status IN ('pending', 'accepted')
                 AND NOT blocco_con(ap.applicant_id)
                 AND NOT EXISTS (SELECT 1 FROM cartellini c WHERE c.application_id = ap.id)
  LOOP
    PERFORM segna_da_parte(v_id);
  END LOOP;

  UPDATE applications a
     SET status = 'rejected',
         esito_motivo = v_motivo,
         risposta_testo = nullif(btrim(left(p_messaggio, 400)), '')
   WHERE a.job_id = p_annuncio
     AND a.status IN ('pending', 'accepted')
     -- In prova: ha un cartellino, si decide dalla bacheca.
     AND NOT EXISTS (SELECT 1 FROM cartellini c WHERE c.application_id = a.id);
  GET DIAGNOSTICS n = ROW_COUNT;

  UPDATE jobs SET status = 'closed' WHERE id = p_annuncio AND status <> 'closed';
  RETURN n;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.chiudi_annuncio(uuid, text, uuid[]) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.chiudi_annuncio(uuid, text, uuid[]) TO authenticated;

DROP FUNCTION IF EXISTS public.ho_trovato(uuid, uuid[]);
CREATE OR REPLACE FUNCTION public.ho_trovato(
  p_annuncio uuid, p_scelte uuid[], p_messaggio text DEFAULT NULL, p_da_parte uuid[] DEFAULT '{}'
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  a record;
  v_chat uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM jobs WHERE id = p_annuncio AND owner_id = auth.uid()) THEN
    RAISE EXCEPTION 'non_autorizzato' USING ERRCODE = '42501';
  END IF;

  FOR a IN SELECT id, applicant_id, status FROM applications
            WHERE id = ANY (coalesce(p_scelte, '{}')) AND job_id = p_annuncio
            FOR UPDATE
  LOOP
    CONTINUE WHEN a.status IN ('hired', 'completed');
    IF a.status <> 'accepted' THEN
      RAISE EXCEPTION 'non_ancora_accettata' USING ERRCODE = 'P0001';
    END IF;
    -- I trigger dei blocchi guardano chi scrive, e qui scrive il database.
    IF blocco_con(a.applicant_id) THEN
      RAISE EXCEPTION 'bloccato' USING ERRCODE = 'P0001';
    END IF;
    UPDATE applications SET status = 'hired' WHERE id = a.id;
    v_chat := apri_chat(a.id);
    -- Lo stesso testo di `MESSAGGIO_ASSUNZIONE` (lib/messaggiSistema.ts): da lì
    -- la chat lo riscrive per chi legge.
    INSERT INTO messages (chat_id, sender_id, content, is_system)
    VALUES (v_chat, auth.uid(), 'Assunzione confermata per questo incarico.', true);
  END LOOP;

  RETURN chiudi_annuncio(p_annuncio, p_messaggio, p_da_parte);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.ho_trovato(uuid, uuid[], text, uuid[]) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.ho_trovato(uuid, uuid[], text, uuid[]) TO authenticated;

-- Nessuna risposta tre giorni dopo la scadenza: si chiude ringraziando. Solo
-- gli annunci scaduti da meno di 17 giorni: il primo giro non deve svegliare
-- chi si era candidato mesi fa.
CREATE OR REPLACE FUNCTION public.rispondi_annunci_scaduti()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  n integer;
BEGIN
  UPDATE applications a
     SET status = 'rejected', esito_motivo = 'scaduto', risposta_testo = NULL
    FROM jobs j
   WHERE j.id = a.job_id
     AND a.status = 'pending'
     AND j.scade_il <= now() - INTERVAL '3 days'
     AND j.scade_il > now() - INTERVAL '17 days'
     AND NOT EXISTS (SELECT 1 FROM cartellini c WHERE c.application_id = a.id);
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.rispondi_annunci_scaduti() FROM anon, authenticated, PUBLIC;

-- ---------------------------------------------------------------------
-- 2. DA PARTE
-- ---------------------------------------------------------------------
-- Dalla pagina dell'annuncio, anche passato: la persona riceve una notifica.
CREATE OR REPLACE FUNCTION public.metti_da_parte(p_candidatura uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  a record;
BEGIN
  SELECT ap.id, ap.applicant_id, ap.status, j.owner_id INTO a
    FROM applications ap JOIN jobs j ON j.id = ap.job_id
   WHERE ap.id = p_candidatura;
  IF NOT FOUND OR a.owner_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'non_autorizzato' USING ERRCODE = '42501';
  END IF;
  IF blocco_con(a.applicant_id) THEN
    RAISE EXCEPTION 'bloccato' USING ERRCODE = 'P0001';
  END IF;
  IF NOT segna_da_parte(a.id) THEN RETURN false; END IF;
  -- Una volta sola per attività: tenere e togliere a ripetizione non manda
  -- altri avvisi.
  PERFORM crea_notifica(a.applicant_id, 'da_parte',
    nome_di(a.owner_id) || ' ti tiene da parte',
    'Per un prossimo lavoro potrebbe scriverti. Se non ti interessa, puoi dirlo.',
    'da_parte', a.owner_id, 'da_parte:' || a.owner_id, 'unico');
  RETURN true;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.metti_da_parte(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.metti_da_parte(uuid) TO authenticated;

-- Chi offre toglie una persona dal suo elenco. Un «no» già detto resta.
CREATE OR REPLACE FUNCTION public.togli_da_parte(p_worker uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM da_parte WHERE employer_id = auth.uid() AND worker_id = p_worker AND rifiutata_il IS NULL;
$$;
REVOKE EXECUTE ON FUNCTION public.togli_da_parte(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.togli_da_parte(uuid) TO authenticated;

-- La persona: «non mi interessa».
CREATE OR REPLACE FUNCTION public.non_mi_interessa(p_employer uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE da_parte SET rifiutata_il = now()
   WHERE worker_id = auth.uid() AND employer_id = p_employer AND rifiutata_il IS NULL;
$$;
REVOKE EXECUTE ON FUNCTION public.non_mi_interessa(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.non_mi_interessa(uuid) TO authenticated;

-- ---------------------------------------------------------------------
-- 3. RICHIAMA
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.giorno_in_parole(p date)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT (ARRAY['lunedì','martedì','mercoledì','giovedì','venerdì','sabato','domenica'])[extract(isodow FROM p)::int]
      || ' ' || CASE WHEN extract(day FROM p) = 1 THEN '1°' ELSE extract(day FROM p)::int::text END || ' '
      || (ARRAY['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'])[extract(month FROM p)::int];
$$;

-- Si può richiamare chi ha lavorato (o lavora) da chi chiede, o è da parte.
CREATE OR REPLACE FUNCTION public.richiamabile(p_worker uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM profiles p WHERE p.id = p_worker AND p.eliminato_il IS NULL)
     AND (EXISTS (SELECT 1 FROM applications a JOIN jobs j ON j.id = a.job_id
                   WHERE j.owner_id = auth.uid() AND a.applicant_id = p_worker AND a.status IN ('hired', 'completed'))
          OR EXISTS (SELECT 1 FROM da_parte d
                      WHERE d.employer_id = auth.uid() AND d.worker_id = p_worker AND d.rifiutata_il IS NULL));
$$;
REVOKE EXECUTE ON FUNCTION public.richiamabile(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.richiamabile(uuid) TO authenticated;

-- La proposta. Restituisce la chat in cui è arrivata.
CREATE OR REPLACE FUNCTION public.proponi_lavoro(
  p_worker uuid, p_titolo text, p_tags text[], p_data_inizio date, p_data_fine date DEFAULT NULL,
  p_orari text DEFAULT NULL, p_paga_importo numeric DEFAULT NULL, p_paga_unita text DEFAULT NULL, p_nota text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_io uuid := auth.uid();
  v_oggi date := date(now() AT TIME ZONE 'Europe/Rome');
  v_titolo text := btrim(coalesce(p_titolo, ''));
  v_chat uuid;
  v_proposta uuid;
BEGIN
  IF v_io IS NULL OR NOT EXISTS (SELECT 1 FROM profiles WHERE id = v_io AND role = 'employer' AND eliminato_il IS NULL) THEN
    RAISE EXCEPTION 'non_autorizzato' USING ERRCODE = '42501';
  END IF;
  -- Come per pubblicare un annuncio (`richiede_maggiorenne`).
  IF NOT EXISTS (SELECT 1 FROM profili_riservati r
                  WHERE r.id = v_io AND r.data_nascita IS NOT NULL AND r.maggiorenne_confermato_il IS NOT NULL) THEN
    RAISE EXCEPTION 'eta_non_dichiarata' USING ERRCODE = 'P0001';
  END IF;
  IF blocco_con(p_worker) THEN
    RAISE EXCEPTION 'bloccato' USING ERRCODE = 'P0001';
  END IF;
  IF NOT richiamabile(p_worker) THEN
    RAISE EXCEPTION 'non_richiamabile' USING ERRCODE = 'P0001';
  END IF;
  IF char_length(v_titolo) NOT BETWEEN 3 AND 100 THEN
    RAISE EXCEPTION 'titolo_non_valido' USING ERRCODE = 'P0001';
  END IF;
  IF p_data_inizio IS NULL OR p_data_inizio < v_oggi OR p_data_inizio > v_oggi + 366 OR p_data_fine < p_data_inizio THEN
    RAISE EXCEPTION 'date_non_valide' USING ERRCODE = 'P0001';
  END IF;
  -- Non più di tre in attesa per la stessa persona.
  IF (SELECT count(*) FROM proposte WHERE employer_id = v_io AND worker_id = p_worker
         AND stato = 'attesa' AND data_inizio >= v_oggi) >= 3 THEN
    RAISE EXCEPTION 'troppe_proposte' USING ERRCODE = 'P0001';
  END IF;

  -- La chat della coppia (una sola). Chi è da parte può non averla ancora:
  -- nasce senza annuncio, il lavoro arriva con «Ci sono».
  SELECT id INTO v_chat FROM chats WHERE employer_id = v_io AND worker_id = p_worker AND unita_in IS NULL LIMIT 1;
  IF v_chat IS NULL THEN
    INSERT INTO chats (job_id, worker_id, employer_id) VALUES (NULL, p_worker, v_io) RETURNING id INTO v_chat;
  END IF;

  INSERT INTO proposte (employer_id, worker_id, chat_id, titolo, tags, data_inizio, data_fine, orari, paga_importo, paga_unita, nota)
  VALUES (v_io, p_worker, v_chat, v_titolo, coalesce(p_tags, '{}'), p_data_inizio, p_data_fine,
          nullif(btrim(p_orari), ''), p_paga_importo, CASE WHEN p_paga_importo IS NOT NULL THEN p_paga_unita END,
          nullif(btrim(left(p_nota, 300)), ''))
  RETURNING id INTO v_proposta;

  INSERT INTO messages (chat_id, sender_id, content, is_system, proposta_id)
  VALUES (v_chat, v_io, 'Proposta di lavoro: ' || v_titolo || ', ' || giorno_in_parole(p_data_inizio) || '.', true, v_proposta);

  PERFORM crea_notifica(p_worker, 'proposta', nome_di(v_io) || ' ti propone un lavoro',
    v_titolo || ', ' || giorno_in_parole(p_data_inizio) || coalesce(', ' || nullif(btrim(p_orari), ''), ''),
    'chat', v_chat, 'proposta:' || v_proposta, 'unico');
  RETURN v_chat;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.proponi_lavoro(uuid, text, text[], date, date, text, numeric, text, text) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.proponi_lavoro(uuid, text, text[], date, date, text, numeric, text, text) TO authenticated;

-- «Ci sono» / «Non posso».
CREATE OR REPLACE FUNCTION public.rispondi_proposta(p_proposta uuid, p_accetto boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r proposte%ROWTYPE;
  e record;
  v_job uuid;
  v_app uuid;
  v_nome text;
BEGIN
  SELECT * INTO r FROM proposte WHERE id = p_proposta FOR UPDATE;
  IF NOT FOUND OR r.worker_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'non_autorizzato' USING ERRCODE = '42501';
  END IF;
  IF r.stato = 'ritirata' THEN
    RAISE EXCEPTION 'proposta_ritirata' USING ERRCODE = 'P0001';
  END IF;
  IF r.stato <> 'attesa' THEN
    RAISE EXCEPTION 'gia_risposto' USING ERRCODE = 'P0001';
  END IF;
  v_nome := nome_di(r.worker_id);

  IF NOT p_accetto THEN
    UPDATE proposte SET stato = 'rifiutata', risposta_il = now() WHERE id = r.id;
    INSERT INTO messages (chat_id, sender_id, content, is_system)
    VALUES (r.chat_id, r.worker_id, 'Proposta rifiutata: ' || r.titolo || '.', true);
    PERFORM crea_notifica(r.employer_id, 'proposta_risposta', v_nome || ' non può',
      r.titolo || ', ' || giorno_in_parole(r.data_inizio), 'chat', r.chat_id, 'proposta:' || r.id, 'unico');
    RETURN;
  END IF;

  IF r.data_inizio < date(now() AT TIME ZONE 'Europe/Rome') THEN
    RAISE EXCEPTION 'proposta_scaduta' USING ERRCODE = 'P0001';
  END IF;
  IF blocco_con(r.employer_id) THEN
    RAISE EXCEPTION 'bloccato' USING ERRCODE = 'P0001';
  END IF;
  SELECT full_name, lat, lng, neighborhood, eliminato_il INTO e FROM profiles WHERE id = r.employer_id;
  IF e.eliminato_il IS NOT NULL THEN
    RAISE EXCEPTION 'account_eliminato' USING ERRCODE = 'P0001';
  END IF;

  -- Il lavoro: un annuncio già chiuso (mai stato sulla mappa), la candidatura
  -- assunta, il cartellino con giorni e paga. `politask.server`: le
  -- protezioni lasciano fare al database; `politask.proposta`: niente «nuova
  -- candidatura» né «ti ha scelto», chi accetta lo sa già.
  PERFORM set_config('politask.server', 'on', true);
  PERFORM set_config('politask.proposta', 'on', true);
  INSERT INTO jobs (owner_id, title, description, tags, price, schedule, lat, lng, neighborhood, status, su_proposta, paga_importo, paga_tipo)
  VALUES (r.employer_id, r.titolo, r.nota, r.tags,
          CASE WHEN r.paga_importo IS NOT NULL THEN
            replace(rtrim(rtrim(to_char(r.paga_importo, 'FM999999990.00'), '0'), '.'), '.', ',') || '€' ||
            CASE r.paga_unita WHEN 'ora' THEN '/h' WHEN 'giorno' THEN '/giorno' WHEN 'settimana' THEN '/settimana'
                              WHEN 'mese' THEN '/mese' WHEN 'forfait' THEN ' forfait' ELSE '' END END,
          r.orari, e.lat, e.lng, e.neighborhood, 'closed', true, r.paga_importo,
          CASE r.paga_unita WHEN 'ora' THEN 'oraria' WHEN 'giorno' THEN 'giornaliera' WHEN 'settimana' THEN 'settimanale'
                            WHEN 'mese' THEN 'mensile' WHEN 'forfait' THEN 'forfait' END)
  RETURNING id INTO v_job;

  INSERT INTO applications (job_id, applicant_id, status, job_title, employer_name)
  VALUES (v_job, r.worker_id, 'hired', r.titolo, e.full_name)
  RETURNING id INTO v_app;

  INSERT INTO cartellini (application_id, employer_id, worker_id, job_id, data_inizio, data_fine, paga_importo, paga_unita, orari, assunto_il)
  VALUES (v_app, r.employer_id, r.worker_id, v_job, r.data_inizio, r.data_fine, r.paga_importo, r.paga_unita, r.orari,
          date(now() AT TIME ZONE 'Europe/Rome'))
  ON CONFLICT (application_id) DO UPDATE
    SET data_inizio = excluded.data_inizio, data_fine = excluded.data_fine, paga_importo = excluded.paga_importo,
        paga_unita = excluded.paga_unita, orari = excluded.orari;
  PERFORM set_config('politask.server', '', true);
  PERFORM set_config('politask.proposta', '', true);

  UPDATE proposte SET stato = 'accettata', risposta_il = now(), job_id = v_job, application_id = v_app WHERE id = r.id;

  -- La chat passa al lavoro nuovo. Prima il lavoro corrente, poi la riga del
  -- lavoro (la cerca chi vuole «la chat di questo lavoro»): così non nasce il
  -- timbro «Nuovo lavoro», lo dice già quello qui sotto.
  UPDATE chats SET lavoro_corrente = v_job WHERE id = r.chat_id;
  INSERT INTO chats (job_id, worker_id, employer_id) VALUES (v_job, r.worker_id, r.employer_id);
  INSERT INTO messages (chat_id, sender_id, content, is_system)
  VALUES (r.chat_id, r.worker_id, 'Proposta accettata: ' || r.titolo || '.', true);

  PERFORM crea_notifica(r.employer_id, 'proposta_risposta', v_nome || ' ci sarà',
    r.titolo || ', ' || giorno_in_parole(r.data_inizio) || coalesce(', ' || r.orari, ''),
    'chat', r.chat_id, 'proposta:' || r.id, 'unico');
END;
$$;
REVOKE EXECUTE ON FUNCTION public.rispondi_proposta(uuid, boolean) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.rispondi_proposta(uuid, boolean) TO authenticated;

-- Chi offre ci ripensa, finché non c'è una risposta.
CREATE OR REPLACE FUNCTION public.ritira_proposta(p_proposta uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r proposte%ROWTYPE;
BEGIN
  SELECT * INTO r FROM proposte WHERE id = p_proposta FOR UPDATE;
  IF NOT FOUND OR r.employer_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'non_autorizzato' USING ERRCODE = '42501';
  END IF;
  IF r.stato = 'ritirata' THEN RETURN; END IF;
  IF r.stato <> 'attesa' THEN
    RAISE EXCEPTION 'gia_risposto' USING ERRCODE = 'P0001';
  END IF;
  UPDATE proposte SET stato = 'ritirata', risposta_il = now() WHERE id = r.id;
  -- L'avviso non ancora letto non serve più.
  DELETE FROM notifiche WHERE utente_id = r.worker_id AND chiave = 'proposta:' || r.id AND letta_il IS NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.ritira_proposta(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.ritira_proposta(uuid) TO authenticated;

-- ---------------------------------------------------------------------
-- 4. I TRIGGER E LE FUNZIONI DI PRIMA
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.candidatura_su_annuncio_attivo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- 24 dicembre: il lavoro nato da una proposta accettata.
  IF coalesce(current_setting('politask.proposta', true), '') = 'on' THEN RETURN NEW; END IF;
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

CREATE OR REPLACE FUNCTION public.notifiche_candidature()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  j record;
  v_ruolo text;
  v_chat uuid;
BEGIN
  -- 24 dicembre: nata da una proposta accettata, lo sanno già tutti e due.
  IF coalesce(current_setting('politask.proposta', true), '') = 'on' THEN RETURN NEW; END IF;
  SELECT id, owner_id, title, tags INTO j FROM jobs WHERE id = NEW.job_id;
  IF NOT FOUND THEN RETURN NEW; END IF;
  v_ruolo := public.ruolo_annuncio(j.tags, j.title);

  IF TG_OP = 'INSERT' THEN
    PERFORM public.crea_notifica(j.owner_id, 'candidatura', 'Nuova candidatura per ' || v_ruolo,
      j.title, 'candidature', j.id, 'candidature:' || j.id, 'gruppo', '%s nuove candidature per ' || v_ruolo);
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'hired' THEN
      SELECT id INTO v_chat FROM chats WHERE job_id = j.id AND worker_id = NEW.applicant_id LIMIT 1;
      PERFORM public.crea_notifica(NEW.applicant_id, 'scelto',
        public.nome_di(j.owner_id) || ' ti ha scelto per ' || v_ruolo, j.title,
        CASE WHEN v_chat IS NULL THEN 'bacheca' ELSE 'chat' END, coalesce(v_chat, NEW.id),
        'scelto:' || NEW.id, 'unico');
    ELSIF NEW.status = 'rejected' AND NEW.esito_motivo = 'scaduto' THEN
      -- 24 dicembre: nessuna risposta. Non è l'attività a rispondere, e non lo
      -- si fa credere: niente lettera, si dice com'è andata e si ringrazia.
      PERFORM public.crea_notifica(NEW.applicant_id, 'risposta',
        'La candidatura per ' || v_ruolo || ' si è chiusa',
        'Da ' || public.nome_di(j.owner_id) || ' non è arrivata una risposta. Grazie per la tua candidatura.',
        'mie_candidature', NEW.id, 'risposta:' || NEW.id || ':' || NEW.status, 'unico');
    ELSIF NEW.status IN ('accepted', 'rejected') THEN
      -- «Ha risposto» (5 dicembre): niente esito nella notifica, la lettera
      -- sigillata lo tiene per chi la apre. Una per risposta: se l'attività
      -- cambia idea (rifiutata → accettata) ne arriva un'altra.
      PERFORM public.crea_notifica(NEW.applicant_id, 'risposta',
        public.nome_di(j.owner_id) || ' ha risposto alla tua candidatura', j.title,
        'mie_candidature', NEW.id, 'risposta:' || NEW.id || ':' || NEW.status, 'unico');
    ELSIF NEW.status = 'completed' THEN
      PERFORM public.crea_notifica(NEW.applicant_id, 'recensione_da_fare',
        'Com''è andata da ' || public.nome_di(j.owner_id) || '?', 'Lascia una recensione',
        'recensione', NEW.id, 'recensione:' || NEW.id, 'unico');
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.notifiche_candidature() FROM anon, authenticated, PUBLIC;

CREATE OR REPLACE FUNCTION public.notifiche_cartellini()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  j record;
  v_chat uuid;
BEGIN
  -- 24 dicembre: vedi `notifiche_candidature`.
  IF coalesce(current_setting('politask.proposta', true), '') = 'on' THEN RETURN NEW; END IF;
  SELECT id, owner_id, title, tags INTO j FROM jobs WHERE id = NEW.job_id;
  IF NOT FOUND THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    SELECT id INTO v_chat FROM chats WHERE job_id = j.id AND worker_id = NEW.worker_id LIMIT 1;
    PERFORM public.crea_notifica(NEW.worker_id, 'scelto',
      public.nome_di(j.owner_id) || ' ti ha scelto per ' || public.ruolo_annuncio(j.tags, j.title), j.title,
      CASE WHEN v_chat IS NULL THEN 'bacheca' ELSE 'chat' END, coalesce(v_chat, NEW.id),
      'scelto:' || NEW.application_id, 'unico');
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.notifiche_cartellini() FROM anon, authenticated, PUBLIC;

CREATE OR REPLACE FUNCTION public.crea_notifica(
  p_utente uuid, p_tipo text, p_titolo text, p_testo text,
  p_azione text DEFAULT NULL, p_riferimento uuid DEFAULT NULL,
  p_chiave text DEFAULT NULL, p_modo text DEFAULT NULL, p_testo_gruppo text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_categoria text;
  v_canali text[];
  v_silenzio boolean := false;
  v_email text; -- 'dopo_30_minuti' | 'dopo_2_ore' | 'subito' | NULL
  v_mostra timestamptz;
  v_id uuid;
  v_conteggio integer;
BEGIN
  CASE p_tipo
    WHEN 'scelto'              THEN v_categoria := 'candidature'; v_canali := '{app,push,email}'; v_email := 'dopo_2_ore';
    WHEN 'candidatura'         THEN v_categoria := 'candidature'; v_canali := '{app,push,email}'; v_email := 'dopo_2_ore';
    WHEN 'messaggio'           THEN v_categoria := 'messaggi';    v_canali := '{app,push}';
    WHEN 'recensione_da_fare'  THEN v_categoria := 'candidature'; v_canali := '{app,push}';
    WHEN 'lavoro_confermato'   THEN v_categoria := 'candidature'; v_canali := '{app}';
    WHEN 'lavoro_vicino'       THEN v_categoria := 'vicini';      v_canali := '{app,push}'; v_silenzio := true;
    WHEN 'promemoria'          THEN v_categoria := 'promemoria';  v_canali := '{app,push}'; v_silenzio := true;
    WHEN 'in_scadenza'         THEN v_categoria := 'scadenze';    v_canali := '{app}';      v_silenzio := true;
    WHEN 'scaduto'             THEN v_categoria := 'scadenze';    v_canali := '{app,push}';
    WHEN 'lavoro_finito'       THEN v_categoria := 'scadenze';    v_canali := '{app,push}'; v_silenzio := true;
    WHEN 'recensione_ricevuta' THEN v_categoria := 'account';     v_canali := '{app}';
    WHEN 'verifica_piva'       THEN v_categoria := 'account';     v_canali := '{app,email}'; v_email := 'subito';
    -- La prova da Impostazioni: solo push (nel centro notifiche non si vede),
    -- categoria 'account', che non si spegne.
    WHEN 'prova'               THEN v_categoria := 'account';     v_canali := '{push}';
    -- Un annuncio a cui ti sei candidato è cambiato (29 novembre).
    WHEN 'annuncio_modificato' THEN v_categoria := 'candidature'; v_canali := '{app,push}';
    -- Segnalazioni (30 novembre): categoria 'account', che non si spegne.
    WHEN 'segnalazione'        THEN v_categoria := 'account';     v_canali := '{app,push}';
    WHEN 'segnalazione_esito'  THEN v_categoria := 'account';     v_canali := '{app,push}';
    WHEN 'in_revisione'        THEN v_categoria := 'account';     v_canali := '{app,push}';
    WHEN 'contenuto_tolto'     THEN v_categoria := 'account';     v_canali := '{app,push}';
    -- L'attività ha risposto a una candidatura (5 dicembre): l'esito no,
    -- lo dice la lettera da aprire in Lista › Candidature.
    -- Dal 23 dicembre anche per email, se dopo mezz'ora non è stata letta.
    WHEN 'risposta'            THEN v_categoria := 'candidature'; v_canali := '{app,push,email}'; v_email := 'dopo_30_minuti';
    -- «Ho finito» (23 dicembre). La domanda a chi offre ha una scadenza (7
    -- giorni, poi il lavoro si chiude): categoria 'account', non si spegne.
    WHEN 'fine_da_confermare'  THEN v_categoria := 'account';     v_canali := '{app,push,email}'; v_email := 'dopo_2_ore';
    WHEN 'lavoro_continua'     THEN v_categoria := 'candidature'; v_canali := '{app,push}';
    WHEN 'hai_finito'          THEN v_categoria := 'candidature'; v_canali := '{app,push}'; v_silenzio := true;
    -- Richiama e «da parte» (24 dicembre).
    WHEN 'proposta'            THEN v_categoria := 'candidature'; v_canali := '{app,push,email}'; v_email := 'dopo_30_minuti';
    WHEN 'proposta_risposta'   THEN v_categoria := 'candidature'; v_canali := '{app,push,email}'; v_email := 'dopo_2_ore';
    WHEN 'da_parte'            THEN v_categoria := 'candidature'; v_canali := '{app,push}';
    ELSE RAISE EXCEPTION 'tipo di notifica sconosciuto: %', p_tipo;
  END CASE;

  IF NOT public.preferenza_notifiche(p_utente, v_categoria) THEN
    RETURN NULL;
  END IF;

  IF p_modo = 'unico' AND EXISTS (
    SELECT 1 FROM notifiche WHERE utente_id = p_utente AND chiave = p_chiave
  ) THEN
    RETURN NULL;
  END IF;

  IF p_modo = 'gruppo' THEN
    SELECT id, conteggio INTO v_id, v_conteggio FROM notifiche
     WHERE utente_id = p_utente AND chiave = p_chiave AND letta_il IS NULL
       AND (p_tipo <> 'candidatura' OR creata_il > now() - INTERVAL '1 hour')
     ORDER BY creata_il DESC LIMIT 1
     FOR UPDATE;
    IF v_id IS NOT NULL THEN
      UPDATE notifiche
         SET conteggio = v_conteggio + 1,
             titolo = p_titolo,
             testo = format(p_testo_gruppo, v_conteggio + 1),
             aggiornata_il = now(),
             push_inviata_il = NULL -- il push si rimanda aggiornato
       WHERE id = v_id;
      RETURN v_id;
    END IF;
  END IF;

  v_mostra := CASE WHEN v_silenzio THEN public.orario_silenzio(now()) ELSE now() END;
  INSERT INTO notifiche (utente_id, tipo, categoria, titolo, testo, azione, riferimento, chiave,
                         canali, mostra_dal, giorno, email_dopo)
  VALUES (p_utente, p_tipo, v_categoria, p_titolo, p_testo, p_azione, p_riferimento, p_chiave,
          v_canali, v_mostra, date(v_mostra AT TIME ZONE 'Europe/Rome'),
          CASE v_email WHEN 'dopo_30_minuti' THEN v_mostra + INTERVAL '30 minutes'
                       WHEN 'dopo_2_ore' THEN v_mostra + INTERVAL '2 hours' WHEN 'subito' THEN now() END)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.crea_notifica(uuid, text, text, text, text, uuid, text, text, text) FROM anon, authenticated, PUBLIC;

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
  n_da_parte integer;
  n_proposte integer;
BEGIN
  -- 24 dicembre: «da parte» vale un anno; le proposte pure, dal loro giorno.
  DELETE FROM da_parte WHERE greatest(creata_il, rifiutata_il) < now() - interval '12 months';
  GET DIAGNOSTICS n_da_parte = ROW_COUNT;
  DELETE FROM proposte WHERE coalesce(data_fine, data_inizio) < current_date - 365;
  GET DIAGNOSTICS n_proposte = ROW_COUNT;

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
                            'candidature', n_candidature, 'annunci', n_annunci,
                            'da_parte', n_da_parte, 'proposte', n_proposte);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.pulizia_dati() FROM anon, authenticated, PUBLIC;

GRANT EXECUTE ON FUNCTION public.pulizia_dati() TO service_role;

-- Un BLOCCO chiude anche questo: niente «da parte», niente proposte in
-- attesa fra i due, in nessuna direzione.
CREATE OR REPLACE FUNCTION public.dopo_blocco()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM da_parte
   WHERE (employer_id = NEW.chi_blocca AND worker_id = NEW.bloccato)
      OR (employer_id = NEW.bloccato AND worker_id = NEW.chi_blocca);
  UPDATE proposte SET stato = 'ritirata', risposta_il = now()
   WHERE stato = 'attesa'
     AND ((employer_id = NEW.chi_blocca AND worker_id = NEW.bloccato)
       OR (employer_id = NEW.bloccato AND worker_id = NEW.chi_blocca));
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.dopo_blocco() FROM anon, authenticated, PUBLIC;
DROP TRIGGER IF EXISTS dopo_blocco ON public.blocchi;
CREATE TRIGGER dopo_blocco AFTER INSERT ON public.blocchi
  FOR EACH ROW EXECUTE FUNCTION public.dopo_blocco();

-- ACCOUNT ELIMINATO: come i blocchi (il profilo resta come lapide, la cascata
-- non scatta).
CREATE OR REPLACE FUNCTION public.via_da_parte_eliminato()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.eliminato_il IS NOT NULL AND OLD.eliminato_il IS NULL THEN
    DELETE FROM da_parte WHERE employer_id = NEW.id OR worker_id = NEW.id;
    UPDATE proposte SET stato = 'ritirata', risposta_il = now()
     WHERE stato = 'attesa' AND (employer_id = NEW.id OR worker_id = NEW.id);
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.via_da_parte_eliminato() FROM anon, authenticated, PUBLIC;
DROP TRIGGER IF EXISTS via_da_parte_eliminato ON public.profiles;
CREATE TRIGGER via_da_parte_eliminato
  AFTER UPDATE OF eliminato_il ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.via_da_parte_eliminato();

-- ---------------------------------------------------------------------
-- 5. OGNI MATTINA (09:30 UTC, 10:30 a Genova d'inverno): di giorno, perché
--    manda notifiche. ⚠️ Se pg_cron mancasse, fallisce solo questa parte.
-- ---------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pg_cron;
SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'politask-risposte';
SELECT cron.schedule('politask-risposte', '30 9 * * *', $$SELECT public.rispondi_annunci_scaduti();$$);
