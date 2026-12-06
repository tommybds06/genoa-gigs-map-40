-- =====================================================================
-- LA NOTIFICA «HA RISPOSTO» — 5 dicembre 2026
-- =====================================================================
-- Tommaso, provando il giro intero con due telefoni: il worker accettato
-- non ha ricevuto niente. Sull'accettazione (e sul rifiuto) NON partiva
-- nessuna notifica: solo «ti ha scelto», che arriva con l'assunzione o col
-- cartellino. Con l'app chiusa lo si scopriva solo aprendola.
--
-- Cosa fa:
--   1. `crea_notifica`, IDENTICA a quella del 30 novembre (segnalazioni),
--      più un tipo: 'risposta' (categoria 'candidature', app + push, niente
--      email, niente fascia di silenzio: è una risposta che si aspetta).
--   2. `notifiche_candidature`, IDENTICA a quella del 5 novembre, più un
--      ramo: quando una candidatura diventa 'accepted' o 'rejected', a chi
--      si è candidato arriva «<attività> ha risposto alla tua candidatura»,
--      col titolo dell'annuncio. L'ESITO NON C'È: lo tiene la lettera
--      sigillata in Lista › Candidature (§33), dove porta il tocco
--      (azione 'mie_candidature', riferimento = la candidatura).
--      Una per risposta (chiave candidatura + stato): se l'attività cambia
--      idea ne arriva un'altra, se lo stato non cambia nessuna.
--
-- Il rifiuto lo fa solo l'attività dall'app (Annunci): nessuna funzione del
-- database rifiuta candidature in blocco (l'eliminazione dell'account le
-- CANCELLA), quindi non partono raffiche automatiche.
--
-- Ordine: indifferente rispetto al codice. Senza la migration l'app non
-- riceve notifiche di questo tipo; senza il codice nuovo una notifica
-- 'risposta' si vede nel centro notifiche con l'icona generica e il tocco
-- non porta da nessuna parte (`apriNotifica`, default).
--
-- Rieseguibile: solo CREATE OR REPLACE e REVOKE.
-- =====================================================================

-- 1. crea_notifica: identica + 'risposta'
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
    -- L'attività ha risposto a una candidatura (5 dicembre): l'esito no,
    -- lo dice la lettera da aprire in Lista › Candidature.
    WHEN 'risposta'            THEN v_categoria := 'candidature'; v_canali := '{app,push}';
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

-- 2. notifiche_candidature: identica + accettata/non scelta → «ha risposto».
--    Il trigger resta quello del 5 novembre (AFTER INSERT OR UPDATE OF status).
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
