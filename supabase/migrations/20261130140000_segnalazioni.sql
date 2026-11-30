-- =====================================================================
-- SEGNALA (30 novembre 2026) — Fase A di Segnala/Blocca
--
-- Si segnalano quattro cose: un ANNUNCIO, un PROFILO, un MESSAGGIO, una
-- RECENSIONE, con un motivo fra sei (e una nota, obbligatoria per «Altro»).
-- Le guarda un MODERATORE (per ora Tommaso) nella pagina /moderazione, che
-- decide: «Va bene così» o «Togli».
--
--   1. `moderatori` + `e_moderatore()` / `sono_moderatore()`.
--   2. `segnalazioni`: una per persona per oggetto. La COPIA del contenuto
--      e la persona segnalata le scrive il DATABASE al momento della
--      segnalazione (`prepara_segnalazione`): se poi l'annuncio cambia o il
--      messaggio sparisce, la prova resta; e il client non può inventarle.
--      Un messaggio lo segnala solo chi è nella chat, e non il proprio.
--   3. `nascosto_il` su annunci, recensioni e messaggi.
--   4. Dopo la segnalazione (`dopo_segnalazione`): ai moderatori una
--      notifica; un annuncio o una recensione segnalati da TRE persone
--      diverse si nascondono subito, in attesa (solo i contenuti pubblici:
--      un messaggio lo vede solo chi l'ha ricevuto, e nascondere un profilo
--      intero per tre segnalazioni sarebbe un'arma per i dispetti).
--   5. `decidi_segnalazione(tipo, oggetto, esito)`, solo per i moderatori:
--      chiude tutte le segnalazioni aperte di quell'oggetto e ne applica
--      l'effetto; avvisa chi ha segnalato e, se si toglie, chi è segnalato.
--   6. `crea_notifica` ridefinita IDENTICA a quella del 29 novembre, più
--      quattro tipi: segnalazione, segnalazione_esito, in_revisione,
--      contenuto_tolto (categoria 'account', che non si spegne).
--
-- ⚠️ Prima la migration, poi il codice: mappa, Lista e profili filtrano su
-- `nascosto_il` (una colonna che non c'è fa fallire tutta la lettura).
--
-- Per diventare moderatore (una volta, in Lovable, con la propria email):
--   INSERT INTO public.moderatori (utente_id)
--   SELECT id FROM auth.users WHERE email = 'LA-TUA-EMAIL'
--   ON CONFLICT DO NOTHING;
--
-- Rieseguibile.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. I moderatori
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.moderatori (
  utente_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  creato_il timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.moderatori TO service_role; -- aggiunta da Lovable (drizzle 0020)
-- Nessuna policy: la legge solo il database (le funzioni qui sotto).
ALTER TABLE public.moderatori ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.e_moderatore(p_utente uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p_utente IS NOT NULL AND EXISTS (SELECT 1 FROM public.moderatori WHERE utente_id = p_utente);
$$;
REVOKE EXECUTE ON FUNCTION public.e_moderatore(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.e_moderatore(uuid) TO authenticated;

-- Per l'app: «sono un moderatore?» (la voce in Impostazioni, la pagina).
CREATE OR REPLACE FUNCTION public.sono_moderatore()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.e_moderatore(auth.uid());
$$;
REVOKE EXECUTE ON FUNCTION public.sono_moderatore() FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.sono_moderatore() TO authenticated;


-- ---------------------------------------------------------------------
-- 2. Le segnalazioni
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.segnalazioni (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  autore_id     uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  tipo          text NOT NULL CHECK (tipo IN ('annuncio', 'profilo', 'messaggio', 'recensione')),
  oggetto_id    uuid NOT NULL,
  segnalato_id  uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  motivo        text NOT NULL CHECK (motivo IN ('truffa', 'molestie', 'irregolare', 'falso', 'spam', 'altro')),
  nota          text CHECK (nota IS NULL OR char_length(nota) <= 500),
  copia         jsonb NOT NULL DEFAULT '{}'::jsonb,
  stato         text NOT NULL DEFAULT 'aperta' CHECK (stato IN ('aperta', 'tolta', 'va_bene')),
  creata_il     timestamptz NOT NULL DEFAULT now(),
  decisa_il     timestamptz,
  deciso_da     uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  -- «Altro» senza due parole non dice niente a chi deve decidere.
  CONSTRAINT altro_con_nota CHECK (motivo <> 'altro' OR char_length(btrim(coalesce(nota, ''))) >= 10),
  CONSTRAINT una_per_persona UNIQUE (autore_id, tipo, oggetto_id)
);
CREATE INDEX IF NOT EXISTS segnalazioni_oggetto ON public.segnalazioni (tipo, oggetto_id) WHERE stato = 'aperta';

ALTER TABLE public.segnalazioni ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Chi segnala scrive le sue" ON public.segnalazioni;
CREATE POLICY "Chi segnala scrive le sue" ON public.segnalazioni
  FOR INSERT TO authenticated WITH CHECK (autore_id = auth.uid());
DROP POLICY IF EXISTS "Chi segnala legge le sue, i moderatori tutte" ON public.segnalazioni;
CREATE POLICY "Chi segnala legge le sue, i moderatori tutte" ON public.segnalazioni
  FOR SELECT TO authenticated USING (autore_id = auth.uid() OR public.e_moderatore());
-- Niente UPDATE né DELETE dall'app: le decisioni passano da `decidi_segnalazione`.
GRANT SELECT, INSERT ON public.segnalazioni TO authenticated;
GRANT ALL ON public.segnalazioni TO service_role; -- aggiunta da Lovable (drizzle 0020)

-- La copia e la persona segnalata, dal database.
CREATE OR REPLACE FUNCTION public.prepara_segnalazione()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r record;
BEGIN
  IF auth.uid() IS NOT NULL THEN
    NEW.autore_id := auth.uid();
  END IF;
  NEW.stato := 'aperta';
  NEW.decisa_il := NULL;
  NEW.deciso_da := NULL;
  NEW.creata_il := now();
  NEW.nota := NULLIF(btrim(coalesce(NEW.nota, '')), '');

  IF NEW.tipo = 'annuncio' THEN
    SELECT j.*, p.full_name AS autore INTO r
      FROM jobs j LEFT JOIN profiles p ON p.id = j.owner_id WHERE j.id = NEW.oggetto_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'oggetto_inesistente' USING ERRCODE = 'P0001'; END IF;
    NEW.segnalato_id := r.owner_id;
    NEW.copia := jsonb_build_object('titolo', r.title, 'descrizione', r.description, 'paga', r.price,
      'orario', r.schedule, 'quartiere', r.neighborhood, 'tags', to_jsonb(r.tags), 'autore', r.autore);

  ELSIF NEW.tipo = 'profilo' THEN
    SELECT * INTO r FROM profiles WHERE id = NEW.oggetto_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'oggetto_inesistente' USING ERRCODE = 'P0001'; END IF;
    NEW.segnalato_id := r.id;
    NEW.copia := jsonb_build_object('nome', r.full_name, 'presentazione', r.bio, 'cerca', r.looking_for,
      'esperienze', r.experience, 'foto', to_jsonb(r.photos), 'avatar', r.avatar_url,
      'indirizzo', r.address_text, 'social', r.social_links, 'ruolo', r.role::text);

  ELSIF NEW.tipo = 'messaggio' THEN
    SELECT m.*, p.full_name AS autore, c.worker_id, c.employer_id INTO r
      FROM messages m
      JOIN chats c ON c.id = m.chat_id
      LEFT JOIN profiles p ON p.id = m.sender_id
     WHERE m.id = NEW.oggetto_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'oggetto_inesistente' USING ERRCODE = 'P0001'; END IF;
    -- Solo chi è nella chat, e non i propri messaggi né quelli automatici.
    IF auth.uid() IS NOT NULL AND auth.uid() NOT IN (r.worker_id, r.employer_id) THEN
      RAISE EXCEPTION 'non_partecipante' USING ERRCODE = '42501';
    END IF;
    IF r.is_system THEN RAISE EXCEPTION 'messaggio_automatico' USING ERRCODE = 'P0001'; END IF;
    NEW.segnalato_id := r.sender_id;
    NEW.copia := jsonb_build_object('testo', r.content, 'allegato', r.attachment_url, 'chat', r.chat_id,
      'inviato_il', r.created_at, 'autore', r.autore);

  ELSIF NEW.tipo = 'recensione' THEN
    SELECT v.*, w.full_name AS autore, e.full_name AS attivita INTO r
      FROM reviews v
      LEFT JOIN profiles w ON w.id = v.worker_id
      LEFT JOIN profiles e ON e.id = v.employer_id
     WHERE v.id = NEW.oggetto_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'oggetto_inesistente' USING ERRCODE = 'P0001'; END IF;
    NEW.segnalato_id := r.worker_id;
    NEW.copia := jsonb_build_object('voto', r.rating, 'testo', r.comment, 'autore', r.autore,
      'attivita', r.attivita, 'attivita_id', r.employer_id, 'scritta_il', r.created_at);
  END IF;

  IF NEW.segnalato_id IS NOT NULL AND NEW.segnalato_id = NEW.autore_id THEN
    RAISE EXCEPTION 'te_stesso' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.prepara_segnalazione() FROM anon, authenticated, PUBLIC;

DROP TRIGGER IF EXISTS prepara_segnalazione ON public.segnalazioni;
CREATE TRIGGER prepara_segnalazione
  BEFORE INSERT ON public.segnalazioni
  FOR EACH ROW EXECUTE FUNCTION public.prepara_segnalazione();


-- ---------------------------------------------------------------------
-- 3. Nascosto (in attesa, o tolto)
-- ---------------------------------------------------------------------
ALTER TABLE public.jobs     ADD COLUMN IF NOT EXISTS nascosto_il timestamptz;
ALTER TABLE public.reviews  ADD COLUMN IF NOT EXISTS nascosto_il timestamptz;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS nascosto_il timestamptz;


-- ---------------------------------------------------------------------
-- 4. Le notifiche nuove: crea_notifica, identica + quattro tipi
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
  v_email text; -- 'dopo_2_ore' | 'subito' | NULL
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
          CASE v_email WHEN 'dopo_2_ore' THEN v_mostra + INTERVAL '2 hours' WHEN 'subito' THEN now() END)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.crea_notifica(uuid, text, text, text, text, uuid, text, text, text) FROM anon, authenticated, PUBLIC;



-- Il motivo detto per esteso (notifiche).
CREATE OR REPLACE FUNCTION public.motivo_segnalazione(p_motivo text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE p_motivo
    WHEN 'truffa'     THEN 'truffa o richiesta di soldi'
    WHEN 'molestie'   THEN 'molestie o offese'
    WHEN 'irregolare' THEN 'lavoro irregolare o pericoloso'
    WHEN 'falso'      THEN 'informazioni false'
    WHEN 'spam'       THEN 'spam o pubblicità'
    ELSE 'un altro motivo'
  END;
$$;


-- ---------------------------------------------------------------------
-- 5. Dopo una segnalazione: i moderatori, e i tre che nascondono
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.dopo_segnalazione()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cosa text;
  v_quanti integer;
  m record;
BEGIN
  v_cosa := CASE NEW.tipo
    WHEN 'annuncio'   THEN 'l''annuncio «' || coalesce(NEW.copia->>'titolo', '') || '»'
    WHEN 'profilo'    THEN 'il profilo di ' || coalesce(NEW.copia->>'nome', 'qualcuno')
    WHEN 'messaggio'  THEN 'un messaggio di ' || coalesce(NEW.copia->>'autore', 'qualcuno')
    ELSE 'una recensione di ' || coalesce(NEW.copia->>'autore', 'qualcuno')
  END;
  FOR m IN SELECT utente_id FROM public.moderatori WHERE utente_id IS DISTINCT FROM NEW.autore_id LOOP
    PERFORM public.crea_notifica(
      m.utente_id, 'segnalazione',
      'Nuova segnalazione',
      'Hanno segnalato ' || v_cosa || ' per ' || public.motivo_segnalazione(NEW.motivo) || '.',
      'moderazione', NEW.id,
      'segnalazioni', 'gruppo',
      '%s segnalazioni da guardare.'
    );
  END LOOP;

  IF NEW.tipo IN ('annuncio', 'recensione') THEN
    SELECT count(DISTINCT autore_id) INTO v_quanti FROM public.segnalazioni
     WHERE tipo = NEW.tipo AND oggetto_id = NEW.oggetto_id AND stato = 'aperta';
    IF v_quanti >= 3 THEN
      PERFORM set_config('politask.server', 'on', true);
      IF NEW.tipo = 'annuncio' THEN
        UPDATE public.jobs SET nascosto_il = now() WHERE id = NEW.oggetto_id AND nascosto_il IS NULL;
        IF FOUND AND NEW.segnalato_id IS NOT NULL THEN
          PERFORM public.crea_notifica(
            NEW.segnalato_id, 'in_revisione',
            'Il tuo annuncio è in revisione',
            '«' || coalesce(NEW.copia->>'titolo', '') || '» è stato segnalato da più persone: per ora non è sulla mappa. Lo guardiamo e ti diciamo.',
            'annunci', NEW.oggetto_id,
            'revisione:' || NEW.oggetto_id, 'unico'
          );
        END IF;
      ELSE
        UPDATE public.reviews SET nascosto_il = now() WHERE id = NEW.oggetto_id AND nascosto_il IS NULL;
      END IF;
      PERFORM set_config('politask.server', '', true);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.dopo_segnalazione() FROM anon, authenticated, PUBLIC;

DROP TRIGGER IF EXISTS dopo_segnalazione ON public.segnalazioni;
CREATE TRIGGER dopo_segnalazione
  AFTER INSERT ON public.segnalazioni
  FOR EACH ROW EXECUTE FUNCTION public.dopo_segnalazione();


-- ---------------------------------------------------------------------
-- 6. La decisione del moderatore
--    'tolta': annuncio chiuso e nascosto, recensione e messaggio nascosti,
--    profilo: un avviso a chi è segnalato (sospendere un account è per dopo).
--    'va_bene': annuncio e recensione ricompaiono.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.decidi_segnalazione(p_tipo text, p_oggetto uuid, p_esito text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_quante integer;
  v_segnalato uuid;
  v_copia jsonb;
  v_motivo text;
  v_titolo text;
  v_testo text;
  v_azione text;
  v_rif uuid;
  v_autori uuid[];
  v_autore uuid;
BEGIN
  IF NOT public.e_moderatore() THEN
    RAISE EXCEPTION 'non_moderatore' USING ERRCODE = '42501';
  END IF;
  IF p_esito NOT IN ('tolta', 'va_bene') THEN
    RAISE EXCEPTION 'esito_sconosciuto' USING ERRCODE = 'P0001';
  END IF;

  -- Il motivo più scelto, la persona e la copia (dalla più recente).
  SELECT segnalato_id, copia INTO v_segnalato, v_copia FROM public.segnalazioni
   WHERE tipo = p_tipo AND oggetto_id = p_oggetto AND stato = 'aperta'
   ORDER BY creata_il DESC LIMIT 1;
  SELECT motivo INTO v_motivo FROM public.segnalazioni
   WHERE tipo = p_tipo AND oggetto_id = p_oggetto AND stato = 'aperta'
   GROUP BY motivo ORDER BY count(*) DESC, max(creata_il) DESC LIMIT 1;

  WITH chiuse AS (
    UPDATE public.segnalazioni
       SET stato = p_esito, decisa_il = now(), deciso_da = auth.uid()
     WHERE tipo = p_tipo AND oggetto_id = p_oggetto AND stato = 'aperta'
    RETURNING autore_id
  )
  SELECT count(*), array_agg(DISTINCT autore_id) FILTER (WHERE autore_id IS NOT NULL)
    INTO v_quante, v_autori FROM chiuse;
  IF v_quante = 0 THEN
    RETURN 0;
  END IF;

  PERFORM set_config('politask.server', 'on', true);
  IF p_tipo = 'annuncio' THEN
    IF p_esito = 'tolta' THEN
      UPDATE public.jobs SET status = 'closed', nascosto_il = coalesce(nascosto_il, now()) WHERE id = p_oggetto;
    ELSE
      UPDATE public.jobs SET nascosto_il = NULL WHERE id = p_oggetto AND status = 'open';
    END IF;
  ELSIF p_tipo = 'recensione' THEN
    UPDATE public.reviews SET nascosto_il = CASE WHEN p_esito = 'tolta' THEN coalesce(nascosto_il, now()) END
     WHERE id = p_oggetto;
  ELSIF p_tipo = 'messaggio' AND p_esito = 'tolta' THEN
    UPDATE public.messages SET nascosto_il = coalesce(nascosto_il, now()) WHERE id = p_oggetto;
  END IF;
  PERFORM set_config('politask.server', '', true);

  -- A chi ha segnalato: com'è andata (una notifica a testa, anche per più segnalazioni).
  FOREACH v_autore IN ARRAY coalesce(v_autori, '{}'::uuid[]) LOOP
    PERFORM public.crea_notifica(
      v_autore, 'segnalazione_esito',
      'Abbiamo guardato la tua segnalazione',
      CASE
        WHEN p_esito = 'va_bene' THEN 'Non abbiamo trovato niente contro le regole di Politask. Grazie lo stesso di avercelo detto.'
        WHEN p_tipo = 'profilo' THEN 'Abbiamo avvisato la persona. Grazie: ci aiuti a tenere Politask un posto pulito.'
        ELSE 'L''abbiamo tolto. Grazie: ci aiuti a tenere Politask un posto pulito.'
      END,
      NULL, NULL,
      'esito:' || p_tipo || ':' || p_oggetto, 'unico'
    );
  END LOOP;

  -- A chi è stato segnalato, se si toglie qualcosa.
  IF p_esito = 'tolta' AND v_segnalato IS NOT NULL THEN
    v_motivo := public.motivo_segnalazione(v_motivo);
    IF p_tipo = 'annuncio' THEN
      v_titolo := 'Abbiamo tolto il tuo annuncio';
      v_testo := '«' || coalesce(v_copia->>'titolo', '') || '» è stato segnalato per ' || v_motivo || ' e non rispetta le regole di Politask.';
      v_azione := 'annunci'; v_rif := p_oggetto;
    ELSIF p_tipo = 'recensione' THEN
      v_titolo := 'Abbiamo tolto una tua recensione';
      v_testo := 'La recensione per ' || coalesce(v_copia->>'attivita', 'un''attività') || ' è stata segnalata per ' || v_motivo || ' e non rispetta le regole di Politask.';
      v_azione := NULL; v_rif := NULL;
    ELSIF p_tipo = 'messaggio' THEN
      v_titolo := 'Abbiamo tolto un tuo messaggio';
      v_testo := 'Un tuo messaggio è stato segnalato per ' || v_motivo || ' e non rispetta le regole di Politask.';
      v_azione := 'chat'; v_rif := (v_copia->>'chat')::uuid;
    ELSE
      v_titolo := 'Il tuo profilo è stato segnalato';
      v_testo := 'Per ' || v_motivo || '. Controlla che quello che scrivi e le tue foto rispettino le regole di Politask.';
      v_azione := 'profilo'; v_rif := NULL;
    END IF;
    PERFORM public.crea_notifica(v_segnalato, 'contenuto_tolto', v_titolo, v_testo, v_azione, v_rif,
      'tolto:' || p_tipo || ':' || p_oggetto, 'unico');
  END IF;

  RETURN v_quante;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.decidi_segnalazione(text, uuid, text) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.decidi_segnalazione(text, uuid, text) TO authenticated;
