-- =====================================================================
-- ELIMINARE UN PROPRIO MESSAGGIO, PER TUTTI E DUE (7 dicembre)
-- =====================================================================
--
-- Tommaso: «la possibilità di eliminare un proprio messaggio, stile
-- Telegram, che se lo elimini si elimina per entrambi senza tracce».
--
-- `elimina_messaggio(id)`, l'unico modo di cancellare un messaggio (sulla
-- tabella non c'è nessuna regola di DELETE, e resta così):
-- - solo chi l'ha scritto, e mai un messaggio automatico (i timbri);
-- - nessun limite di tempo, come Telegram nelle chat a due;
-- - CANCELLA la riga, non la segna: al suo posto non resta niente. Le
--   risposte che lo citavano restano, senza la citazione (`reply_to_id` è
--   già ON DELETE SET NULL);
-- - toglie anche la sua traccia nel centro notifiche dell'altro: la notifica
--   di quel messaggio da solo (che ne riporta il testo) sparisce; un gruppo
--   non letto che lo contava («3 nuovi messaggi da …») scende di uno, e
--   tornato a uno riporta il testo del messaggio che resta;
-- - restituisce il percorso dell'allegato, se c'era: il FILE lo cancella
--   l'app dallo Storage (le regole lo permettono a chi l'ha caricato; il
--   database non può cancellare un file, solo la sua riga di registro).
--
-- Cosa NON tocca, di proposito:
-- - la copia nelle SEGNALAZIONI: se l'altro l'aveva già segnalato, chi
--   modera la vede ancora (`segnalazioni.oggetto_id` non è una chiave
--   esterna). Se no si scrive un insulto, lo si cancella e la segnalazione
--   resta vuota;
-- - il push già arrivato sul telefono dell'altro: Chrome obbliga a
--   mostrare una notifica per ogni push (§28), quindi «ritirarlo»
--   vorrebbe dire mandarne un altro.
--
-- Il testo della notifica va calcolato come `notifiche_messaggi` (drizzle
-- 0008): `anteprima_notifica_messaggio` ne è la copia, da tenere uguale.
--
-- ⚠️ PRIMA del push del codice: l'app chiama la funzione. Rieseguibile.
-- =====================================================================

CREATE OR REPLACE FUNCTION public.anteprima_notifica_messaggio(p_contenuto text, p_allegato text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN coalesce(trim(p_contenuto), '') IN ('', '📷 Foto') AND p_allegato IS NOT NULL THEN 'Ti ha mandato una foto'
    WHEN length(p_contenuto) > 80 THEN left(p_contenuto, 79) || '…'
    ELSE p_contenuto
  END;
$$;

REVOKE EXECUTE ON FUNCTION public.anteprima_notifica_messaggio(text, text) FROM anon, authenticated, PUBLIC;


CREATE OR REPLACE FUNCTION public.elimina_messaggio(p_messaggio uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  m           public.messages%ROWTYPE;
  v_worker    uuid;
  v_employer  uuid;
  v_altro     uuid;
  v_chiave    text;
  g_id        uuid;
  g_conteggio integer;
  r_contenuto text;
  r_allegato  text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'non_autorizzato' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO m FROM public.messages WHERE id = p_messaggio FOR UPDATE;
  -- Già eliminato (due tocchi, o da un altro telefono): niente da fare.
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  IF m.sender_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'non_tuo' USING ERRCODE = '42501';
  END IF;
  IF coalesce(m.is_system, false) THEN
    RAISE EXCEPTION 'automatico' USING ERRCODE = '42501';
  END IF;

  SELECT worker_id, employer_id INTO v_worker, v_employer FROM public.chats WHERE id = m.chat_id;
  v_altro := CASE WHEN m.sender_id = v_worker THEN v_employer ELSE v_worker END;
  v_chiave := 'chat:' || m.chat_id;

  DELETE FROM public.messages WHERE id = m.id;

  IF v_altro IS NOT NULL THEN
    -- 1. La notifica di QUESTO messaggio da solo: ne riporta il testo.
    --    Letta o no, sparisce. Il testo e l'ora dicono che è la sua.
    --    Una sola: due messaggi uguali nello stesso minuto hanno ciascuno
    --    la sua, e si toglie quella più vicina nel tempo.
    DELETE FROM public.notifiche
     WHERE id = (
       SELECT id FROM public.notifiche
        WHERE utente_id = v_altro
          AND tipo = 'messaggio'
          AND chiave = v_chiave
          AND conteggio = 1
          AND testo = public.anteprima_notifica_messaggio(m.content, m.attachment_url)
          AND creata_il BETWEEN m.created_at - INTERVAL '1 minute' AND m.created_at + INTERVAL '1 minute'
        ORDER BY abs(extract(epoch FROM creata_il - m.created_at))
        LIMIT 1
     );

    -- 2. Il gruppo NON LETTO che lo contava: quello nato prima di lui (un
    --    messaggio nuovo si somma al gruppo non letto, `crea_notifica`).
    --    Uno letto dice solo «N nuovi messaggi da …», senza testo: resta.
    SELECT id, conteggio INTO g_id, g_conteggio
      FROM public.notifiche
     WHERE utente_id = v_altro
       AND tipo = 'messaggio'
       AND chiave = v_chiave
       AND letta_il IS NULL
       AND conteggio > 1
       AND creata_il <= m.created_at + INTERVAL '1 minute'
     ORDER BY creata_il DESC
     LIMIT 1
     FOR UPDATE;

    IF g_id IS NOT NULL THEN
      IF g_conteggio - 1 > 1 THEN
        UPDATE public.notifiche
           SET conteggio = g_conteggio - 1,
               testo = (g_conteggio - 1) || ' nuovi messaggi da ' || coalesce(public.nome_di(m.sender_id), '')
         WHERE id = g_id;
      ELSE
        -- Ne resta uno: la notifica torna come quella di un messaggio solo,
        -- col SUO testo (l'ultimo che resta di chi scrive).
        SELECT content, attachment_url INTO r_contenuto, r_allegato
          FROM public.messages
         WHERE chat_id = m.chat_id
           AND sender_id = m.sender_id
           AND NOT coalesce(is_system, false)
         ORDER BY created_at DESC
         LIMIT 1;
        IF FOUND THEN
          UPDATE public.notifiche
             SET conteggio = 1,
                 testo = public.anteprima_notifica_messaggio(r_contenuto, r_allegato)
           WHERE id = g_id;
        ELSE
          DELETE FROM public.notifiche WHERE id = g_id;
        END IF;
      END IF;
    END IF;
  END IF;

  RETURN m.attachment_url;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.elimina_messaggio(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.elimina_messaggio(uuid) TO authenticated;
