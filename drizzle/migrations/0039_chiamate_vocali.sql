-- lovable-cron-fallback-reviewed: controllo temporale necessario per chiudere le chiamate abbandonate anche senza telefoni collegati; cadenza richiesta ogni minuto, 1440 esecuzioni al giorno, con possibile aumento dei costi Cloud.
-- LE CHIAMATE VOCALI (24 dicembre 2026)
--
-- Tommaso: «io vorrei aggiungere le chiamate». Solo voce, fra due persone che
-- hanno già una chat, dentro l'app: nessuno deve dare il numero.
--
-- COME FUNZIONA. La voce va da un telefono all'altro con WebRTC, cifrata; in
-- mezzo c'è un ponte (Cloudflare) così nessuno dei due vede l'indirizzo di
-- rete dell'altro. Questa tabella serve solo a TROVARSI: chi chiama ci
-- scrive la sua «offerta», chi risponde la sua «risposta» (due testi
-- tecnici, senza voce né contenuti), e a chiamata finita si cancellano. Le
-- chiavi del ponte le dà la funzione `chiavi-chiamata`, a chi è in una
-- chiamata aperta.
--
-- CHI PUÒ CHIAMARE CHI. Nessuno sconosciuto: serve una chat, e l'altra persona
-- deve aver già detto qualcosa (un messaggio) o esserci un lavoro o una
-- candidatura accettata fra i due. Niente fra persone bloccate. Chi non
-- vuole chiamate le spegne (`preferenze_notifiche.chiamate`). Dopo tre
-- chiamate senza risposta in dieci minuti, basta.
--
-- NON SI REGISTRA NIENTE. Restano chi, quando e quanto: il timbro in chat
-- («Chiamata di 4 minuti.») e, per 30 giorni, la riga qui.
--
-- Rieseguibile. ⚠️ Va DOPO 20261224120000_richiama_da_parte_grazie.sql
-- (riscrive `crea_notifica` e `pulizia_dati` partendo da quelle).

-- ---------------------------------------------------------------------
-- 1. LA TABELLA
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.chiamate (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id        uuid NOT NULL REFERENCES public.chats(id) ON DELETE CASCADE,
  chiamante      uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  chiamato       uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  -- squilla → in_corso → finita
  --        ↘ persa (nessuno ha risposto) | annullata (chi chiama ci ha
  --          ripensato) | rifiutata
  stato          text NOT NULL DEFAULT 'squilla',
  creata_il      timestamptz NOT NULL DEFAULT now(),
  risposta_il    timestamptz,
  finita_il      timestamptz,
  -- «Ci sono ancora»: ogni telefono lo dice ogni pochi secondi. Se smettono
  -- tutti e due, la chiamata si chiude da sola.
  viva_chiamante timestamptz NOT NULL DEFAULT now(),
  viva_chiamato  timestamptz,
  -- Ogni offerta nuova è un giro (la prima, e una ogni volta che cambia la
  -- rete: dal Wi-Fi ai dati). La risposta vale solo per il suo giro.
  giro           integer NOT NULL DEFAULT 0,
  offerta        text,
  risposta       text,
  CONSTRAINT chiamate_stato CHECK (stato IN ('squilla', 'in_corso', 'finita', 'persa', 'annullata', 'rifiutata')),
  CONSTRAINT chiamate_due CHECK (chiamante <> chiamato),
  CONSTRAINT chiamate_offerta CHECK (offerta IS NULL OR char_length(offerta) <= 20000),
  CONSTRAINT chiamate_risposta CHECK (risposta IS NULL OR char_length(risposta) <= 20000)
);
CREATE INDEX IF NOT EXISTS chiamate_aperte ON public.chiamate (chiamato, chiamante) WHERE stato IN ('squilla', 'in_corso');
CREATE INDEX IF NOT EXISTS chiamate_recenti ON public.chiamate (chiamante, creata_il);

-- Si leggono le proprie; si scrive SOLO dalle funzioni qui sotto.
ALTER TABLE public.chiamate ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.chiamate FROM anon, authenticated;
GRANT SELECT ON public.chiamate TO authenticated;
GRANT ALL ON public.chiamate TO service_role;
DROP POLICY IF EXISTS "Chiamate: leggo le mie" ON public.chiamate;
CREATE POLICY "Chiamate: leggo le mie"
  ON public.chiamate FOR SELECT TO authenticated
  USING (chiamante = auth.uid() OR chiamato = auth.uid());

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (SELECT 1 FROM pg_publication_tables
                      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'chiamate') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.chiamate;
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- 2. LA PREFERENZA E LE NOTIFICHE
--    `crea_notifica`, `preferenza_notifiche` e `pulizia_dati`: identiche a
--    prima, più le righe delle chiamate.
-- ---------------------------------------------------------------------
ALTER TABLE public.preferenze_notifiche ADD COLUMN IF NOT EXISTS chiamate boolean NOT NULL DEFAULT true;

CREATE OR REPLACE FUNCTION public.preferenza_notifiche(p_utente uuid, p_categoria text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE p_categoria
    WHEN 'candidature' THEN coalesce((SELECT candidature FROM preferenze_notifiche WHERE utente_id = p_utente), true)
    WHEN 'messaggi'    THEN coalesce((SELECT messaggi    FROM preferenze_notifiche WHERE utente_id = p_utente), true)
    WHEN 'vicini'      THEN coalesce((SELECT vicini      FROM preferenze_notifiche WHERE utente_id = p_utente), true)
    WHEN 'scadenze'    THEN coalesce((SELECT scadenze    FROM preferenze_notifiche WHERE utente_id = p_utente), true)
    WHEN 'chiamate'    THEN coalesce((SELECT chiamate    FROM preferenze_notifiche WHERE utente_id = p_utente), true)
    WHEN 'promemoria'  THEN coalesce((SELECT promemoria  FROM preferenze_notifiche WHERE utente_id = p_utente), false)
    ELSE true
  END
$$;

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
    -- Le chiamate (24 dicembre): mentre squilla, e poi se nessuno ha risposto
    -- (la stessa riga, riscritta da `fine_chiamata`).
    WHEN 'chiamata'            THEN v_categoria := 'chiamate';    v_canali := '{app,push}';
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
REVOKE EXECUTE ON FUNCTION public.preferenza_notifiche(uuid, text) FROM anon, authenticated, PUBLIC;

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

  -- Le chiamate servono solo a collegarsi: il timbro in chat resta.
  DELETE FROM chiamate WHERE creata_il < now() - interval '30 days';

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

-- ---------------------------------------------------------------------
-- 3. COME FINISCE (solo il database la chiama)
-- ---------------------------------------------------------------------

-- È davvero aperta? Una riga può restare «squilla» se il telefono di chi
-- chiama si spegne: dopo un minuto non vale più.
CREATE OR REPLACE FUNCTION public.chiamata_aperta(c public.chiamate)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT CASE c.stato
    WHEN 'squilla'  THEN c.creata_il > now() - INTERVAL '60 seconds'
    WHEN 'in_corso' THEN greatest(c.viva_chiamante, c.viva_chiamato, c.risposta_il) > now() - INTERVAL '60 seconds'
    ELSE false
  END;
$$;
REVOKE EXECUTE ON FUNCTION public.chiamata_aperta(public.chiamate) FROM anon, authenticated, PUBLIC;

-- Chiude la riga, scrive il timbro in chat e sistema la notifica.
CREATE OR REPLACE FUNCTION public.fine_chiamata(p_id uuid, p_stato text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c chiamate%ROWTYPE;
  v_fine timestamptz := now();
  v_secondi integer;
  v_durata text;
BEGIN
  SELECT * INTO c FROM chiamate WHERE id = p_id FOR UPDATE;
  IF NOT FOUND OR c.stato NOT IN ('squilla', 'in_corso') THEN RETURN; END IF;
  -- Chiusa perché nessuno c'era più: è finita all'ultimo «ci sono».
  IF c.stato = 'in_corso' AND NOT chiamata_aperta(c) THEN
    v_fine := greatest(c.viva_chiamante, c.viva_chiamato, c.risposta_il);
  END IF;

  -- Offerta e risposta non servono più: via subito.
  UPDATE chiamate SET stato = p_stato, finita_il = v_fine, offerta = NULL, risposta = NULL WHERE id = p_id;

  IF p_stato = 'finita' THEN
    v_secondi := greatest(1, round(extract(epoch FROM v_fine - c.risposta_il))::integer);
    v_durata := CASE
      WHEN v_secondi = 1 THEN '1 secondo'
      WHEN v_secondi < 60 THEN v_secondi || ' secondi'
      WHEN round(v_secondi / 60.0) = 1 THEN '1 minuto'
      ELSE round(v_secondi / 60.0) || ' minuti' END;
    -- Letta: non è una novità per nessuno dei due.
    INSERT INTO messages (chat_id, sender_id, content, is_system, is_read)
    VALUES (c.chat_id, c.chiamante, 'Chiamata di ' || v_durata || '.', true, true);
  ELSIF p_stato = 'rifiutata' THEN
    INSERT INTO messages (chat_id, sender_id, content, is_system, is_read)
    VALUES (c.chat_id, c.chiamante, 'Chiamata non accettata.', true, true);
  ELSE
    INSERT INTO messages (chat_id, sender_id, content, is_system)
    VALUES (c.chat_id, c.chiamante, 'Chiamata senza risposta.', true);
  END IF;

  IF p_stato = 'rifiutata' THEN
    UPDATE notifiche SET titolo = nome_di(c.chiamante) || ' ti ha chiamato', testo = 'Hai rifiutato', letta_il = now()
     WHERE utente_id = c.chiamato AND chiave = 'chiamata:' || c.id AND letta_il IS NULL;
  ELSIF p_stato IN ('persa', 'annullata') THEN
    -- «Ti sta chiamando» non è più vero: la stessa notifica diventa «Chiamata
    -- persa», anche sul telefono (stessa chiave = prende il suo posto).
    -- `conteggio` è nominato perché è la colonna che fa ripartire l'invio.
    UPDATE notifiche
       SET tipo = 'chiamata_persa', titolo = 'Chiamata persa', testo = nome_di(c.chiamante) || ' ti ha chiamato',
           conteggio = conteggio, aggiornata_il = now(), push_inviata_il = NULL
     WHERE utente_id = c.chiamato AND chiave = 'chiamata:' || c.id AND letta_il IS NULL;
  END IF;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.fine_chiamata(uuid, text) FROM anon, authenticated, PUBLIC;

-- ---------------------------------------------------------------------
-- 4. CHIAMARE, RISPONDERE, CHIUDERE
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.chiama(p_chat uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_io uuid := auth.uid();
  v_altro uuid;
  v_chat uuid;
  h record;
  r chiamate%ROWTYPE;
  v_id uuid;
BEGIN
  SELECT coalesce(unita_in, id) INTO v_chat FROM chats WHERE id = p_chat;
  SELECT id, worker_id, employer_id INTO h FROM chats WHERE id = v_chat;
  IF v_io IS NULL OR h.id IS NULL OR v_io NOT IN (h.worker_id, h.employer_id) THEN
    RAISE EXCEPTION 'non_autorizzato' USING ERRCODE = '42501';
  END IF;
  v_altro := CASE WHEN v_io = h.worker_id THEN h.employer_id ELSE h.worker_id END;
  -- Una per volta fra le stesse due persone.
  PERFORM pg_advisory_xact_lock(hashtext('chiamata:' || v_chat::text));

  IF EXISTS (SELECT 1 FROM profiles WHERE id = v_altro AND eliminato_il IS NOT NULL) THEN
    RAISE EXCEPTION 'account_eliminato' USING ERRCODE = 'P0001';
  END IF;
  IF blocco_con(v_altro) THEN
    RAISE EXCEPTION 'bloccato' USING ERRCODE = 'P0001';
  END IF;
  -- L'altra persona ha già parlato con me, o c'è (stato) un lavoro fra noi.
  IF NOT EXISTS (SELECT 1 FROM messages WHERE chat_id = v_chat AND sender_id = v_altro AND NOT coalesce(is_system, false))
     AND NOT EXISTS (
       SELECT 1 FROM applications a JOIN jobs j ON j.id = a.job_id
        WHERE a.applicant_id = h.worker_id AND j.owner_id = h.employer_id
          AND a.status IN ('accepted', 'hired', 'completed'))
  THEN
    RAISE EXCEPTION 'non_ancora' USING ERRCODE = 'P0001';
  END IF;
  IF NOT preferenza_notifiche(v_altro, 'chiamate') THEN
    RAISE EXCEPTION 'chiamate_spente' USING ERRCODE = 'P0001';
  END IF;

  -- Le righe rimaste aperte per sbaglio (un telefono spento) si chiudono qui.
  FOR r IN SELECT c.* FROM chiamate c
            WHERE c.stato IN ('squilla', 'in_corso') AND (c.chiamante IN (v_io, v_altro) OR c.chiamato IN (v_io, v_altro))
  LOOP
    IF NOT chiamata_aperta(r) THEN
      PERFORM fine_chiamata(r.id, CASE WHEN r.stato = 'in_corso' THEN 'finita' ELSE 'persa' END);
    ELSIF r.chiamante = v_io AND r.stato = 'squilla' THEN
      -- Chi ricomincia una chiamata ha lasciato la precedente.
      PERFORM fine_chiamata(r.id, 'annullata');
    ELSIF r.chiamato = v_io AND r.chiamante = v_altro AND r.stato = 'squilla' THEN
      RAISE EXCEPTION 'ti_sta_chiamando' USING ERRCODE = 'P0001';
    ELSIF v_io IN (r.chiamante, r.chiamato) THEN
      RAISE EXCEPTION 'gia_in_chiamata' USING ERRCODE = 'P0001';
    ELSE
      RAISE EXCEPTION 'occupato' USING ERRCODE = 'P0001';
    END IF;
  END LOOP;

  IF (SELECT count(*) FROM chiamate
       WHERE chiamante = v_io AND chiamato = v_altro AND stato IN ('persa', 'annullata', 'rifiutata')
         AND creata_il > now() - INTERVAL '10 minutes') >= 3 THEN
    RAISE EXCEPTION 'troppe_chiamate' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO chiamate (chat_id, chiamante, chiamato) VALUES (v_chat, v_io, v_altro) RETURNING id INTO v_id;
  PERFORM crea_notifica(v_altro, 'chiamata', nome_di(v_io) || ' ti sta chiamando', 'Tocca per rispondere',
    'chat', v_chat, 'chiamata:' || v_id, 'unico');
  RETURN v_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.chiama(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.chiama(uuid) TO authenticated;

-- L'offerta di chi chiama. Una nuova apre un giro nuovo (cambio di rete).
CREATE OR REPLACE FUNCTION public.offri_chiamata(p_id uuid, p_offerta text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c chiamate%ROWTYPE;
BEGIN
  SELECT * INTO c FROM chiamate WHERE id = p_id FOR UPDATE;
  IF NOT FOUND OR c.chiamante IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'non_autorizzato' USING ERRCODE = '42501';
  END IF;
  IF NOT chiamata_aperta(c) THEN
    RAISE EXCEPTION 'chiamata_finita' USING ERRCODE = 'P0001';
  END IF;
  UPDATE chiamate SET offerta = p_offerta, risposta = NULL, giro = giro + 1, viva_chiamante = now() WHERE id = p_id;
  RETURN c.giro + 1;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.offri_chiamata(uuid, text) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.offri_chiamata(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.rispondi_chiamata(p_id uuid, p_risposta text, p_giro integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c chiamate%ROWTYPE;
BEGIN
  SELECT * INTO c FROM chiamate WHERE id = p_id FOR UPDATE;
  IF NOT FOUND OR c.chiamato IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'non_autorizzato' USING ERRCODE = '42501';
  END IF;
  IF NOT chiamata_aperta(c) THEN
    RAISE EXCEPTION 'chiamata_finita' USING ERRCODE = 'P0001';
  END IF;
  -- Ha già risposto un altro telefono con lo stesso account, o l'offerta è
  -- cambiata nel frattempo.
  IF c.risposta IS NOT NULL OR c.offerta IS NULL OR c.giro <> p_giro THEN
    RAISE EXCEPTION 'gia_risposto' USING ERRCODE = 'P0001';
  END IF;
  UPDATE chiamate
     SET risposta = p_risposta, stato = 'in_corso',
         risposta_il = coalesce(risposta_il, now()), viva_chiamato = now()
   WHERE id = p_id;
  -- Nel centro notifiche «ti sta chiamando» non è più vero.
  UPDATE notifiche SET titolo = nome_di(c.chiamante) || ' ti ha chiamato', testo = 'Hai risposto', letta_il = now()
   WHERE utente_id = c.chiamato AND chiave = 'chiamata:' || c.id AND letta_il IS NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.rispondi_chiamata(uuid, text, integer) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.rispondi_chiamata(uuid, text, integer) TO authenticated;

-- «Ci sono ancora», e com'è la chiamata adesso: se il tempo reale perde un
-- avviso (telefono appena risvegliato), l'app lo sa da qui.
CREATE OR REPLACE FUNCTION public.batti_chiamata(p_id uuid)
RETURNS SETOF public.chiamate
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE chiamate c
     SET viva_chiamante = CASE WHEN c.chiamante = auth.uid() THEN now() ELSE c.viva_chiamante END,
         viva_chiamato  = CASE WHEN c.chiamato  = auth.uid() THEN now() ELSE c.viva_chiamato END
   WHERE c.id = p_id AND c.stato = 'in_corso' AND auth.uid() IN (c.chiamante, c.chiamato);
  RETURN QUERY SELECT * FROM chiamate c WHERE c.id = p_id AND auth.uid() IN (c.chiamante, c.chiamato);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.batti_chiamata(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.batti_chiamata(uuid) TO authenticated;

-- Sta squillando per me? Lo chiede l'app aprendosi o tornando in primo piano
-- (col push toccato, l'avviso dal vivo è già passato). Lo decide l'orologio
-- del database, non quello del telefono.
CREATE OR REPLACE FUNCTION public.chiamata_in_arrivo()
RETURNS SETOF public.chiamate
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.* FROM chiamate c
   WHERE c.chiamato = auth.uid() AND c.stato = 'squilla' AND chiamata_aperta(c)
   ORDER BY c.creata_il DESC LIMIT 1;
$$;
REVOKE EXECUTE ON FUNCTION public.chiamata_in_arrivo() FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.chiamata_in_arrivo() TO authenticated;

-- Chiude chi vuole, quando vuole. `p_nessuno`: chi chiama ha aspettato
-- abbastanza («persa») invece di ripensarci («annullata»).
CREATE OR REPLACE FUNCTION public.chiudi_chiamata(p_id uuid, p_nessuno boolean DEFAULT false)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c chiamate%ROWTYPE;
BEGIN
  SELECT * INTO c FROM chiamate WHERE id = p_id FOR UPDATE;
  IF NOT FOUND OR auth.uid() IS NULL OR auth.uid() NOT IN (c.chiamante, c.chiamato) THEN
    RAISE EXCEPTION 'non_autorizzato' USING ERRCODE = '42501';
  END IF;
  IF c.stato = 'in_corso' THEN
    PERFORM fine_chiamata(p_id, 'finita');
  ELSIF c.stato = 'squilla' THEN
    PERFORM fine_chiamata(p_id, CASE WHEN c.chiamato = auth.uid() THEN 'rifiutata' WHEN p_nessuno THEN 'persa' ELSE 'annullata' END);
  END IF;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.chiudi_chiamata(uuid, boolean) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.chiudi_chiamata(uuid, boolean) TO authenticated;

-- ---------------------------------------------------------------------
-- 5. LE CHIAMATE RIMASTE APERTE DA SOLE
--    Un telefono spento a metà: ogni minuto si chiudono, così chi non ha
--    risposto trova «Chiamata persa» e non «ti sta chiamando».
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.chiudi_chiamate_morte()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r chiamate%ROWTYPE;
  n integer := 0;
BEGIN
  FOR r IN SELECT c.* FROM chiamate c WHERE c.stato IN ('squilla', 'in_corso') LOOP
    IF NOT chiamata_aperta(r) THEN
      PERFORM fine_chiamata(r.id, CASE WHEN r.stato = 'in_corso' THEN 'finita' ELSE 'persa' END);
      n := n + 1;
    END IF;
  END LOOP;
  RETURN n;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.chiudi_chiamate_morte() FROM anon, authenticated, PUBLIC;

-- Eliminando l'account, via anche le sue chiamate.
CREATE OR REPLACE FUNCTION public.via_chiamate_eliminato()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.eliminato_il IS NOT NULL AND OLD.eliminato_il IS NULL THEN
    DELETE FROM chiamate WHERE chiamante = NEW.id OR chiamato = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.via_chiamate_eliminato() FROM anon, authenticated, PUBLIC;
DROP TRIGGER IF EXISTS via_chiamate_eliminato ON public.profiles;
CREATE TRIGGER via_chiamate_eliminato
  AFTER UPDATE OF eliminato_il ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.via_chiamate_eliminato();

CREATE EXTENSION IF NOT EXISTS pg_cron;
SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'politask-chiamate';
SELECT cron.schedule('politask-chiamate', '* * * * *', $$SELECT public.chiudi_chiamate_morte();$$);
