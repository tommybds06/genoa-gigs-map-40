-- RIMETTE UN LAVORO CANCELLATO CON «ELIMINA» (23 dicembre 2026).
-- Ricrea l'annuncio (già tolto dalla mappa), la candidatura «assunta» e il
-- cartellino, coi codici originali letti dalle notifiche, e li riattacca alla
-- chat. Nessuna notifica e nessun messaggio a nessuno. Se qualcosa non torna
-- si ferma e non cambia niente; rieseguita, non fa niente.
DO $$
DECLARE
  -- I codici originali, letti dalle notifiche col controllo del 23 dicembre.
  v_candidatura  uuid := '8abc5dd9-6b8b-4742-ae99-e035a76705fb';
  v_annuncio     uuid := '71b6e7ee-ec77-4be6-b1a2-a052009ae14a';
  v_titolo       text := 'Cameriere/a';
  v_tag          text[] := ARRAY['Cameriere'];
  v_pubblicato   timestamptz := '2026-12-16 11:00 Europe/Rome'; -- circa
  v_candidata_il timestamptz := '2026-12-16 12:00 Europe/Rome'; -- circa
  v_dal          date := '2026-12-19';
  v_al           date := '2026-12-20';

  c record; p record; v_chat uuid; v_assunta timestamptz;
BEGIN
  IF EXISTS (SELECT 1 FROM applications WHERE id = v_candidatura) THEN
    RAISE NOTICE 'La candidatura c''è già: non cambio niente.'; RETURN;
  END IF;
  SELECT n.riferimento INTO v_chat FROM notifiche n WHERE n.tipo = 'scelto' AND n.chiave = 'scelto:' || v_candidatura;
  SELECT * INTO c FROM chats WHERE id = v_chat AND unita_in IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Non trovo la chat di questa candidatura'; END IF;
  IF coalesce(c.lavoro_corrente, c.job_id) IS NOT NULL THEN RAISE EXCEPTION 'La chat ha già un altro lavoro'; END IF;
  IF NOT EXISTS (SELECT 1 FROM notifiche n WHERE n.utente_id = c.employer_id AND n.tipo = 'candidatura' AND n.riferimento = v_annuncio) THEN
    RAISE EXCEPTION 'L''annuncio non è di questa attività';
  END IF;

  SELECT max(created_at) INTO v_assunta FROM messages
   WHERE chat_id = c.id AND is_system AND content LIKE 'Assunzione confermata%';
  IF v_assunta IS NULL THEN RAISE EXCEPTION 'In questa chat non c''è nessuna assunzione'; END IF;

  SELECT * INTO p FROM profiles WHERE id = c.employer_id;

  -- Zitti mentre si rimettono le righe: non sono fatti nuovi.
  ALTER TABLE applications DISABLE TRIGGER notifiche_candidature;
  ALTER TABLE cartellini DISABLE TRIGGER notifiche_cartellini;
  ALTER TABLE jobs DISABLE TRIGGER notifiche_lavoro_vicino;
  ALTER TABLE chats DISABLE TRIGGER update_chats_updated_at;

  -- Aperto solo per far passare la candidatura, chiuso tre righe più sotto:
  -- è tutto in un colpo, nessuno lo vede sulla mappa.
  INSERT INTO jobs (id, owner_id, title, tags, lat, lng, neighborhood, status, created_at, scade_il)
  VALUES (v_annuncio, c.employer_id, v_titolo, v_tag, p.lat, p.lng, p.neighborhood, 'open', v_pubblicato, now() + INTERVAL '1 hour');
  INSERT INTO applications (id, job_id, applicant_id, status, job_title, employer_name, created_at, updated_at, esito_visto)
  VALUES (v_candidatura, v_annuncio, c.worker_id, 'hired', v_titolo, p.full_name, v_candidata_il, v_assunta, 'hired');
  INSERT INTO cartellini (application_id, employer_id, worker_id, job_id, data_inizio, data_fine, assunto_il, created_at)
  VALUES (v_candidatura, c.employer_id, c.worker_id, v_annuncio, v_dal, v_al, date(v_assunta AT TIME ZONE 'Europe/Rome'), v_assunta);
  UPDATE jobs SET status = 'closed', scade_il = v_pubblicato + INTERVAL '7 days', scadenza_vista = true WHERE id = v_annuncio;
  UPDATE chats SET job_id = v_annuncio, lavoro_corrente = v_annuncio WHERE id = c.id;

  ALTER TABLE applications ENABLE TRIGGER notifiche_candidature;
  ALTER TABLE cartellini ENABLE TRIGGER notifiche_cartellini;
  ALTER TABLE jobs ENABLE TRIGGER notifiche_lavoro_vicino;
  ALTER TABLE chats ENABLE TRIGGER update_chats_updated_at;
  RAISE NOTICE 'Rimesso: annuncio %, candidatura %', v_annuncio, v_candidatura;
END $$;
