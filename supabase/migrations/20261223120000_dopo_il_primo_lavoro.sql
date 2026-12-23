-- =====================================================================
-- DOPO IL PRIMO LAVORO VERO — 23 dicembre 2026
-- =====================================================================
-- Il primo annuncio di un'attività vera (16 dicembre) ha trovato la persona
-- in un giorno; tutto quello che viene DOPO si è perso per strada. Quattro
-- cose, decise con Tommaso:
--
-- 1. ELIMINARE UN ANNUNCIO NON CANCELLA PIÙ UN LAVORO. «Elimina» era l'unico
--    modo di togliere un annuncio dalla sua pagina, e a cascata portava via
--    candidature, cartellino, storico di chi aveva lavorato e recensioni:
--    un'attività poteva far sparire così una recensione negativa. Ora con
--    qualcuno in prova, assunto o concluso il database rifiuta
--    (`annuncio_con_lavoro`); l'annuncio si toglie dalla mappa e basta. E
--    una candidatura assunta o conclusa non torna più «rifiutata» (era
--    l'altro modo di far sparire lo stesso lavoro).
--
-- 2. «HO TROVATO» (`ho_trovato`, `chiudi_annuncio`). Chi aveva trovato non
--    collegava «Assumi» a «togli l'annuncio», e chi non veniva scelto
--    restava in attesa senza sapere niente. Togliendo l'annuncio dalla mappa
--    tutte le candidature ancora aperte ricevono la risposta (la lettera di
--    sempre, 'rejected'). Chi è IN PROVA (ha un cartellino) non si tocca.
--    `ho_trovato` assume anche chi è stato scelto, solo fra chi è già stato
--    accettato: con gli altri nessuno ha ancora parlato.
--
-- 3. «HO FINITO» (`segnala_fine`, `rimanda_fine`, `concludi_lavoro`). Finora
--    chiudeva un lavoro solo chi l'aveva offerto, che può dimenticarsene o
--    non volere la recensione. Ora lo dice anche chi ha lavorato:
--      - ASSUNTO: chi offre conferma, oppure rimanda («continua»); se tace,
--        dopo 7 giorni si chiude da solo. Dopo un rinvio si può ridire
--        passata una settimana, e allora chiude subito: un rinvio non può
--        diventare un modo per non essere mai recensiti.
--      - SOLO ACCETTATO (mai premuto «Assumi»): serve sempre la conferma. Chi
--        è stato scartato al colloquio non può darsi un lavoro da sé.
--    Le date del lavoro (`svolto_dal`, `svolto_al`) restano sulla
--    candidatura, per lo storico: il cartellino ha anche la paga e gli altri
--    non lo leggono.
--
-- 4. L'EMAIL A CHI NON HA LETTO. Su iPhone in Safari le notifiche non
--    esistono: chi era stato scelto non sapeva né della risposta né del
--    messaggio. Dopo 30 minuti senza lettura parte un'email per la risposta
--    a una candidatura e per il primo messaggio di una persona (vedi
--    `notifiche_messaggi` per gli altri). Nell'email dei messaggi il testo
--    non c'è: lo decide la funzione `invia-notifiche`.
--
-- ORDINE: prima questa, POI il push (il codice legge le colonne nuove e
-- chiama le funzioni), poi ripubblicare `invia-notifiche`. L'app di prima
-- continua a funzionare: «Elimina» su un annuncio con un lavoro dà errore.
--
-- Rieseguibile. Le funzioni già esistenti sono IDENTICHE a quelle eseguite,
-- più le righe segnate «23 dicembre» o descritte qui.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. LE COLONNE
-- ---------------------------------------------------------------------
ALTER TABLE public.applications
  -- Chi ha lavorato ha detto «ho finito», e chi offre ha risposto «continua».
  ADD COLUMN IF NOT EXISTS fine_segnalata_il timestamptz,
  ADD COLUMN IF NOT EXISTS fine_rimandata_il timestamptz,
  -- Quando si è lavorato davvero, scritto alla chiusura.
  ADD COLUMN IF NOT EXISTS svolto_dal date,
  ADD COLUMN IF NOT EXISTS svolto_al date;

-- ---------------------------------------------------------------------
-- 1. ELIMINARE NON CANCELLA UN LAVORO
-- ---------------------------------------------------------------------
-- SECURITY DEFINER: chi offre non legge le recensioni nascoste, ma devono
-- contare anche quelle.
CREATE OR REPLACE FUNCTION public.annuncio_con_lavoro(p_annuncio uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM applications a WHERE a.job_id = p_annuncio AND a.status IN ('hired', 'completed'))
      OR EXISTS (SELECT 1 FROM cartellini c WHERE c.job_id = p_annuncio)
      OR EXISTS (SELECT 1 FROM reviews r WHERE r.job_id = p_annuncio);
$$;
REVOKE EXECUTE ON FUNCTION public.annuncio_con_lavoro(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.annuncio_con_lavoro(uuid) TO authenticated;

-- ⚠️ NON SECURITY DEFINER: `scrive_un_utente()` guarda chi scrive (§36). Il
-- database stesso (account eliminato, pulizia dei dati) passa.
CREATE OR REPLACE FUNCTION public.annuncio_non_eliminabile()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF public.scrive_un_utente() AND public.annuncio_con_lavoro(OLD.id) THEN
    RAISE EXCEPTION 'annuncio_con_lavoro' USING ERRCODE = 'P0001';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS annuncio_non_eliminabile ON public.jobs;
CREATE TRIGGER annuncio_non_eliminabile
  BEFORE DELETE ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION public.annuncio_non_eliminabile();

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

-- Chi si è candidato: identica, più il passaggio per le funzioni del server.
CREATE OR REPLACE FUNCTION public.proteggi_candidatura()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> NEW.applicant_id
     -- «Ho finito» (23 dicembre): lo scrive `segnala_fine`, non l'app.
     OR coalesce(current_setting('politask.server', true), '') = 'on' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.status := 'pending';
    NEW.is_reviewed := false;
    NEW.esito_visto := NULL;
    RETURN NEW;
  END IF;

  -- «Ho visto la risposta»: vale sempre lo stato di adesso.
  IF NEW.esito_visto IS DISTINCT FROM OLD.esito_visto THEN
    NEW.esito_visto := OLD.status;
  END IF;

  IF (to_jsonb(NEW) - 'is_reviewed' - 'esito_visto' - 'updated_at')
     IS DISTINCT FROM (to_jsonb(OLD) - 'is_reviewed' - 'esito_visto' - 'updated_at') THEN
    RAISE EXCEPTION 'Il candidato puo'' modificare solo is_reviewed ed esito_visto'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

-- Le date del lavoro alla chiusura, da qualunque parte arrivi (chat,
-- bacheca, chiusura automatica): quelle passate a `concludi_lavoro`, se no
-- quelle del cartellino. Senza una data di fine resta vuota: meglio niente
-- di un giorno inventato.
CREATE OR REPLACE FUNCTION public.candidatura_date_lavoro()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c record;
  v_oggi date := date(now() AT TIME ZONE 'Europe/Rome');
BEGIN
  SELECT data_inizio, data_fine INTO c FROM cartellini WHERE application_id = NEW.id;
  NEW.svolto_dal := coalesce(NEW.svolto_dal, c.data_inizio);
  -- ⚠️ Il CASE serve: `least(NULL, oggi)` in Postgres dà oggi, non NULL.
  NEW.svolto_al := coalesce(NEW.svolto_al, CASE WHEN c.data_fine IS NOT NULL THEN least(c.data_fine, v_oggi) END);
  -- Lavoro lungo senza data di fine: vale il giorno di «ho finito». Su uno
  -- corto no: segnato il lunedì, un turno di domenica diventerebbe «20–21».
  IF NEW.svolto_al IS NULL AND NEW.fine_segnalata_il IS NOT NULL
     AND date(NEW.fine_segnalata_il AT TIME ZONE 'Europe/Rome') - NEW.svolto_dal >= 14 THEN
    NEW.svolto_al := date(NEW.fine_segnalata_il AT TIME ZONE 'Europe/Rome');
  END IF;
  -- Chiuso prima di cominciare: le date previste non dicono niente.
  IF NEW.svolto_dal > NEW.svolto_al OR NEW.svolto_dal > v_oggi THEN
    NEW.svolto_dal := NULL;
    NEW.svolto_al := NULL;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.candidatura_date_lavoro() FROM anon, authenticated, PUBLIC;

-- Il nome conta: i trigger partono in ordine alfabetico, dopo
-- `candidatura_campi_fissi`.
DROP TRIGGER IF EXISTS candidatura_date_lavoro ON public.applications;
CREATE TRIGGER candidatura_date_lavoro
  BEFORE UPDATE OF status ON public.applications
  FOR EACH ROW
  WHEN (NEW.status = 'completed' AND OLD.status IS DISTINCT FROM 'completed')
  EXECUTE FUNCTION public.candidatura_date_lavoro();

-- ---------------------------------------------------------------------
-- 2. «HO TROVATO»
-- ---------------------------------------------------------------------
-- Toglie l'annuncio dalla mappa e risponde a tutti gli altri. Restituisce a
-- quante persone è arrivata la risposta.
CREATE OR REPLACE FUNCTION public.chiudi_annuncio(p_annuncio uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  n integer;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM jobs WHERE id = p_annuncio AND owner_id = auth.uid()) THEN
    RAISE EXCEPTION 'non_autorizzato' USING ERRCODE = '42501';
  END IF;

  UPDATE applications a
     SET status = 'rejected'
   WHERE a.job_id = p_annuncio
     AND a.status IN ('pending', 'accepted')
     -- In prova: ha un cartellino, si decide dalla bacheca.
     AND NOT EXISTS (SELECT 1 FROM cartellini c WHERE c.application_id = a.id);
  GET DIAGNOSTICS n = ROW_COUNT;

  UPDATE jobs SET status = 'closed' WHERE id = p_annuncio AND status <> 'closed';
  RETURN n;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.chiudi_annuncio(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.chiudi_annuncio(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.ho_trovato(p_annuncio uuid, p_scelte uuid[])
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

  RETURN chiudi_annuncio(p_annuncio);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.ho_trovato(uuid, uuid[]) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.ho_trovato(uuid, uuid[]) TO authenticated;

-- ---------------------------------------------------------------------
-- 3. «HO FINITO»
-- ---------------------------------------------------------------------
-- Chi ha offerto il lavoro lo conclude, con le date se le sa. Rifatto due
-- volte non fa niente.
CREATE OR REPLACE FUNCTION public.concludi_lavoro(p_candidatura uuid, p_dal date DEFAULT NULL, p_al date DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  a record;
  v_oggi date := date(now() AT TIME ZONE 'Europe/Rome');
BEGIN
  SELECT ap.id, ap.status, ap.job_id, j.owner_id INTO a
    FROM applications ap JOIN jobs j ON j.id = ap.job_id
   WHERE ap.id = p_candidatura
     FOR UPDATE OF ap;
  IF NOT FOUND OR a.owner_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'non_autorizzato' USING ERRCODE = '42501';
  END IF;
  IF a.status = 'completed' THEN RETURN; END IF;
  IF a.status NOT IN ('accepted', 'hired') THEN
    RAISE EXCEPTION 'non_in_corso' USING ERRCODE = 'P0001';
  END IF;
  IF p_dal > p_al OR p_al > v_oggi OR p_dal > v_oggi THEN
    RAISE EXCEPTION 'date_non_valide' USING ERRCODE = 'P0001';
  END IF;

  UPDATE applications
     SET status = 'completed', svolto_dal = p_dal, svolto_al = p_al
   WHERE id = p_candidatura;

  -- Nessun altro in prova o al lavoro: l'annuncio non serve più.
  IF NOT EXISTS (SELECT 1 FROM applications
                  WHERE job_id = a.job_id AND status IN ('accepted', 'hired')) THEN
    PERFORM chiudi_annuncio(a.job_id);
  END IF;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.concludi_lavoro(uuid, date, date) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.concludi_lavoro(uuid, date, date) TO authenticated;

-- Chi ha lavorato: «ho finito». 'attesa' = si aspetta chi offre; 'concluso' =
-- chiuso subito (l'aveva già detto, e chi offre aveva rimandato da più di una
-- settimana).
CREATE OR REPLACE FUNCTION public.segnala_fine(p_candidatura uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  a record;
  v_inizio date;
  v_nome text;
BEGIN
  SELECT ap.id, ap.status, ap.applicant_id, ap.fine_segnalata_il, ap.fine_rimandata_il, j.owner_id INTO a
    FROM applications ap JOIN jobs j ON j.id = ap.job_id
   WHERE ap.id = p_candidatura
     FOR UPDATE OF ap;
  IF NOT FOUND OR a.applicant_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'non_autorizzato' USING ERRCODE = '42501';
  END IF;
  IF a.status NOT IN ('accepted', 'hired') THEN
    RAISE EXCEPTION 'non_in_corso' USING ERRCODE = 'P0001';
  END IF;
  IF a.fine_segnalata_il IS NOT NULL THEN RETURN 'attesa'; END IF;
  SELECT data_inizio INTO v_inizio FROM cartellini WHERE application_id = a.id;
  IF v_inizio > date(now() AT TIME ZONE 'Europe/Rome') THEN
    RAISE EXCEPTION 'non_ancora_iniziato' USING ERRCODE = 'P0001';
  END IF;
  IF a.fine_rimandata_il > now() - INTERVAL '7 days' THEN
    RAISE EXCEPTION 'rimandata_da_poco' USING ERRCODE = 'P0001';
  END IF;

  PERFORM set_config('politask.server', 'on', true);
  IF a.status = 'hired' AND a.fine_rimandata_il IS NOT NULL THEN
    UPDATE applications SET fine_segnalata_il = now(), status = 'completed' WHERE id = a.id;
    PERFORM set_config('politask.server', '', true);
    RETURN 'concluso';
  END IF;
  UPDATE applications SET fine_segnalata_il = now() WHERE id = a.id;
  PERFORM set_config('politask.server', '', true);

  v_nome := nome_di(a.applicant_id);
  PERFORM crea_notifica(a.owner_id, 'fine_da_confermare',
    v_nome || CASE a.status WHEN 'hired' THEN ' dice che il lavoro è finito' ELSE ' dice di aver lavorato con te' END,
    CASE a.status WHEN 'hired'
      THEN 'Confermi? Se non rispondi, si chiude da solo tra 7 giorni.'
      ELSE 'Confermi? Senza la tua conferma non succede niente.'
    END,
    'conferma_fine', a.id, 'fine:' || a.id || ':' || date(now() AT TIME ZONE 'Europe/Rome'), 'unico');
  RETURN 'attesa';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.segnala_fine(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.segnala_fine(uuid) TO authenticated;

-- Chi offre: «no, continua» (o, per chi è solo accettato, «non ha lavorato»).
CREATE OR REPLACE FUNCTION public.rimanda_fine(p_candidatura uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  a record;
BEGIN
  SELECT ap.id, ap.status, ap.applicant_id, ap.fine_segnalata_il, j.owner_id INTO a
    FROM applications ap JOIN jobs j ON j.id = ap.job_id
   WHERE ap.id = p_candidatura
     FOR UPDATE OF ap;
  IF NOT FOUND OR a.owner_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'non_autorizzato' USING ERRCODE = '42501';
  END IF;
  IF a.fine_segnalata_il IS NULL OR a.status NOT IN ('accepted', 'hired') THEN RETURN; END IF;

  UPDATE applications SET fine_segnalata_il = NULL, fine_rimandata_il = now() WHERE id = a.id;
  PERFORM crea_notifica(a.applicant_id, 'lavoro_continua',
    nome_di(a.owner_id) || CASE a.status WHEN 'hired' THEN ': il lavoro continua' ELSE ' non ha confermato il lavoro' END,
    CASE a.status WHEN 'hired'
      THEN 'Se per te è finito, tra una settimana puoi segnarlo di nuovo e si chiude.'
      ELSE 'Se hai lavorato lì, scrivi in chat per chiarire.'
    END,
    'bacheca', a.id, 'continua:' || a.id || ':' || date(now() AT TIME ZONE 'Europe/Rome'), 'unico');
END;
$$;
REVOKE EXECUTE ON FUNCTION public.rimanda_fine(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.rimanda_fine(uuid) TO authenticated;

-- La chiusura automatica (ogni notte, pg_cron): la data di fine passata da 7
-- giorni, come prima, oppure «ho finito» senza risposta da 7 giorni.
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
    -- Il motivo decide solo cosa si legge in chat.
    SELECT c.application_id, c.job_id, c.worker_id, c.employer_id,
           CASE WHEN a.fine_segnalata_il < now() - INTERVAL '7 days'
                THEN 'era stato segnato come finito il ' || to_char(a.fine_segnalata_il AT TIME ZONE 'Europe/Rome', 'DD/MM') || '.'
                ELSE 'era previsto fino al ' || to_char(c.data_fine, 'DD/MM') || '.'
           END AS motivo
      FROM public.cartellini c
      JOIN public.applications a ON a.id = c.application_id
     WHERE a.status = 'hired'
       AND (c.data_fine + 7 < CURRENT_DATE
            -- «Ho finito», e chi offre non ha risposto per 7 giorni.
            OR a.fine_segnalata_il < now() - INTERVAL '7 days')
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
        'Il lavoro si è chiuso automaticamente: ' || r.motivo,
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
REVOKE EXECUTE ON FUNCTION public.chiudi_lavori_scaduti() FROM anon, authenticated, PUBLIC;

-- ---------------------------------------------------------------------
-- 4. LE NOTIFICHE E LE EMAIL
-- ---------------------------------------------------------------------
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

CREATE OR REPLACE FUNCTION public.notifiche_messaggi()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c record;
  v_nome text;
  v_testo text;
  v_a uuid;
  v_id uuid;
BEGIN
  IF coalesce(NEW.is_system, false) THEN RETURN NEW; END IF;
  SELECT id, worker_id, employer_id INTO c FROM chats WHERE id = NEW.chat_id;
  IF NOT FOUND THEN RETURN NEW; END IF;
  v_nome := public.nome_di(NEW.sender_id);
  v_testo := CASE
    WHEN coalesce(trim(NEW.content), '') IN ('', '📷 Foto') AND NEW.attachment_url IS NOT NULL THEN 'Ti ha mandato una foto'
    WHEN length(NEW.content) > 80 THEN left(NEW.content, 79) || '…'
    ELSE NEW.content
  END;
  v_a := CASE WHEN NEW.sender_id = c.worker_id THEN c.employer_id ELSE c.worker_id END;
  v_id := public.crea_notifica(
    v_a, 'messaggio', v_nome, v_testo, 'chat', c.id, 'chat:' || c.id, 'gruppo',
    '%s nuovi messaggi da ' || v_nome);

  -- Chi scrive in chat ha visto la risposta alla sua candidatura, anche se
  -- non ha aperto la lettera: niente email per dirglielo.
  UPDATE notifiche SET letta_il = now()
   WHERE utente_id = NEW.sender_id AND tipo = 'risposta' AND letta_il IS NULL
     AND riferimento IN (SELECT a.id FROM applications a JOIN jobs j ON j.id = a.job_id
                          WHERE a.applicant_id = NEW.sender_id AND j.owner_id = v_a);

  -- L'EMAIL, se dopo mezz'ora non è stato letto (23 dicembre):
  --   - il PRIMO messaggio di una persona in quella chat, sempre;
  --   - gli altri solo a chi non ha nessun telefono iscritto alle notifiche
  --     (iPhone in Safari), al massimo una al giorno per chat.
  -- ⚠️ `email_inviata_il` la funzione d'invio la scrive anche quando NON
  -- manda niente perché la notifica è già letta, e lì toglie `email_dopo`:
  -- un'email partita davvero ha tutte e due.
  IF v_id IS NOT NULL AND (
    NOT EXISTS (SELECT 1 FROM messages m
                 WHERE m.chat_id = NEW.chat_id AND m.sender_id = NEW.sender_id
                   AND m.id <> NEW.id AND NOT coalesce(m.is_system, false))
    OR (NOT EXISTS (SELECT 1 FROM iscrizioni_push i WHERE i.utente_id = v_a)
        AND NOT EXISTS (SELECT 1 FROM notifiche n
                         WHERE n.utente_id = v_a AND n.chiave = 'chat:' || c.id AND n.id <> v_id
                           AND n.email_dopo IS NOT NULL AND n.email_inviata_il > now() - INTERVAL '24 hours'))
  ) THEN
    UPDATE notifiche
       SET canali = canali || '{email}'::text[], email_dopo = now() + INTERVAL '30 minutes'
     WHERE id = v_id AND email_dopo IS NULL AND email_inviata_il IS NULL;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.notifiche_messaggi() FROM anon, authenticated, PUBLIC;

CREATE OR REPLACE FUNCTION public.notifiche_a_orario()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r record;
  v_oggi date := date(now() AT TIME ZONE 'Europe/Rome');
BEGIN
  -- Annuncio in scadenza tra 6 ore (app).
  FOR r IN SELECT id, owner_id, title FROM jobs
            WHERE status = 'open' AND scade_il > now() AND scade_il <= now() + INTERVAL '6 hours'
  LOOP
    PERFORM crea_notifica(r.owner_id, 'in_scadenza', 'Il tuo annuncio scade tra poche ore', r.title,
      'annunci', r.id, 'in_scadenza:' || r.id, 'unico');
  END LOOP;

  -- Scaduto senza nessuno scelto (in prova, assunto o concluso): com'è
  -- andata, e quante candidature aspettano ancora una risposta.
  FOR r IN SELECT j.id, j.owner_id, j.title,
                  (SELECT count(*) FROM applications a
                    WHERE a.job_id = j.id AND a.status = 'pending') AS in_attesa
             FROM jobs j
            WHERE j.status = 'open' AND j.scade_il <= now() AND j.scade_il > now() - INTERVAL '1 day'
              AND NOT EXISTS (SELECT 1 FROM applications a
                               WHERE a.job_id = j.id AND a.status IN ('accepted', 'hired', 'completed'))
  LOOP
    PERFORM crea_notifica(r.owner_id, 'scaduto', 'Il tuo annuncio è scaduto',
      r.title || ' · ' || CASE r.in_attesa
        WHEN 0 THEN 'nessuna candidatura in attesa'
        WHEN 1 THEN '1 candidatura in attesa'
        ELSE r.in_attesa || ' candidature in attesa'
      END,
      'annunci', r.id, 'scaduto:' || r.id, 'unico');
  END LOOP;

  -- I giorni previsti sono passati: il lavoro è finito? (a chi l'ha offerto)
  FOR r IN SELECT c.id, c.employer_id, c.worker_id FROM cartellini c
             JOIN applications a ON a.id = c.application_id
            WHERE c.data_fine IS NOT NULL AND c.data_fine < v_oggi AND a.status IN ('accepted', 'hired')
              -- Già chiesto da chi ha lavorato («Ho finito»).
              AND a.fine_segnalata_il IS NULL
  LOOP
    PERFORM crea_notifica(r.employer_id, 'lavoro_finito',
      'Il lavoro con ' || nome_di(r.worker_id) || ' è finito?', 'Segnalo come concluso',
      'bacheca', r.id, 'finito:' || r.id, 'unico');
  END LOOP;

  -- La stessa domanda a chi ha LAVORATO (23 dicembre): è chi ha interesse a
  -- chiudere (storico e recensione). Passata la data di fine; oppure, se
  -- nessuno l'ha scritta, una settimana dopo l'assunzione per i lavori «Una
  -- tantum».
  FOR r IN SELECT c.id, c.employer_id, c.worker_id FROM cartellini c
             JOIN applications a ON a.id = c.application_id AND a.status = 'hired'
             JOIN jobs j ON j.id = c.job_id
            WHERE a.fine_segnalata_il IS NULL AND a.fine_rimandata_il IS NULL
              AND (c.data_fine < v_oggi
                   OR (c.data_fine IS NULL AND c.assunto_il <= v_oggi - 7 AND 'Una tantum' = ANY (j.tags)))
  LOOP
    PERFORM crea_notifica(r.worker_id, 'hai_finito',
      'Hai finito di lavorare da ' || nome_di(r.employer_id) || '?',
      'Se lo segni, il lavoro entra nel tuo storico',
      'bacheca', r.id, 'hai_finito:' || r.id, 'unico');
  END LOOP;

  -- Promemoria del primo giorno di lavoro, dal CARTELLINO (20261107120000).
  IF extract(hour FROM now() AT TIME ZONE 'Europe/Rome') >= 18 THEN
    FOR r IN SELECT c.id, c.employer_id, c.worker_id, c.data_inizio,
                    c.data_fine = c.data_inizio AS un_giorno,
                    nullif(btrim(c.orari), '') AS orari
               FROM cartellini c
               JOIN applications a ON a.id = c.application_id AND a.status IN ('accepted', 'hired')
              WHERE c.data_inizio = v_oggi + 1
    LOOP
      PERFORM crea_notifica(r.worker_id, 'promemoria',
        CASE WHEN r.un_giorno THEN 'Domani lavori da ' ELSE 'Domani inizi a lavorare da ' END || nome_di(r.employer_id),
        coalesce(r.orari, 'Promemoria'),
        'bacheca', r.id, 'promemoria:' || r.id || ':' || r.data_inizio, 'unico');
    END LOOP;
  END IF;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.notifiche_a_orario() FROM anon, authenticated, PUBLIC;

-- Aperta la lettera, la notifica «ha risposto» è letta: niente email mezz'ora
-- dopo per una cosa già vista.
CREATE OR REPLACE FUNCTION public.lettera_vista()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE notifiche SET letta_il = now()
   WHERE utente_id = NEW.applicant_id AND letta_il IS NULL
     AND chiave = 'risposta:' || NEW.id || ':' || NEW.esito_visto;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.lettera_vista() FROM anon, authenticated, PUBLIC;

DROP TRIGGER IF EXISTS lettera_vista ON public.applications;
CREATE TRIGGER lettera_vista
  AFTER UPDATE OF esito_visto ON public.applications
  FOR EACH ROW
  WHEN (NEW.esito_visto IS DISTINCT FROM OLD.esito_visto)
  EXECUTE FUNCTION public.lettera_vista();
