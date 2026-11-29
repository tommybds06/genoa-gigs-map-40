-- =====================================================================
-- LA MODIFICA DI UN ANNUNCIO DOPO LE CANDIDATURE (29 novembre 2026)
--
-- Tommaso: «potresti mettere un annuncio che dice 11 euro all'ora e
-- cambiarlo a 8 dopo aver ricevuto delle candidature». Decisione (sua, su
-- mia proposta):
--   • SENZA candidature si può cambiare tutto;
--   • dalla PRIMA candidatura titolo, mestiere, durata e quantità restano
--     come li hanno visti i candidati; la paga può solo SALIRE; descrizione
--     e orario si possono cambiare, ma chi si è candidato viene avvisato e
--     la scheda dice «Modificato il …».
--
-- Lo impone il DATABASE, non solo l'app (che chiamata a mano lo
-- aggirerebbe). E il testo della paga («11€/h netti») con candidature lo
-- riscrive il database dall'importo: prima l'app salvava un testo libero,
-- e «8€/h» poteva stare accanto a un importo vero di 11.
--
-- Rieseguibile. Da applicare in Lovable PRIMA del push (l'app legge
-- `modificato_il`).
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Quando è stato modificato (dopo le candidature)
-- ---------------------------------------------------------------------
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS modificato_il timestamptz;


-- ---------------------------------------------------------------------
-- 2. Il testo della paga, come lo scrive l'app (`testoPaga`, lib/prezzi.ts)
--    «9€/h netti», «9,50€/h lordi», «1200€/mese netti», «12.000€ forfait
--    lordi»: i centesimi solo se ci sono, il punto delle migliaia solo da
--    5 cifre in su (è così che fa toLocaleString in italiano).
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.testo_paga(p_tipo text, p_importo numeric, p_lorda boolean)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_tondo numeric := round(p_importo, 2);
  v_intero text := trunc(v_tondo)::bigint::text;
  v_numero text;
BEGIN
  IF length(v_intero) >= 5 THEN
    v_intero := reverse(regexp_replace(reverse(v_intero), '(\d{3})(?=\d)', '\1.', 'g'));
  END IF;
  IF p_importo = trunc(p_importo) THEN
    v_numero := v_intero;
  ELSE
    v_numero := v_intero || ',' || lpad(((v_tondo - trunc(v_tondo)) * 100)::int::text, 2, '0');
  END IF;
  RETURN v_numero || '€'
    || CASE p_tipo
         WHEN 'oraria' THEN '/h'
         WHEN 'giornaliera' THEN '/giorno'
         WHEN 'settimanale' THEN '/settimana'
         WHEN 'mensile' THEN '/mese'
         WHEN 'forfait' THEN ' forfait'
         ELSE ''
       END
    || CASE WHEN p_lorda THEN ' lordi' ELSE ' netti' END;
END;
$$;


-- ---------------------------------------------------------------------
-- 3. Cosa si può cambiare quando ci sono candidature
--    Solo le modifiche degli UTENTI: il database stesso (chiusure, cron,
--    scadenze) passa com'è.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.proteggi_modifica_annuncio()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR current_setting('politask.server', true) = 'on' THEN
    RETURN NEW;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.applications WHERE job_id = OLD.id) THEN
    RETURN NEW;
  END IF;

  -- Come li hanno visti i candidati.
  NEW.title            := OLD.title;
  NEW.tags             := OLD.tags;
  NEW.category         := OLD.category;
  NEW.paga_tipo        := OLD.paga_tipo;
  NEW.paga_lorda       := OLD.paga_lorda;
  NEW.ore_totali       := OLD.ore_totali;
  NEW.ore_giorno       := OLD.ore_giorno;
  NEW.giorni           := OLD.giorni;
  NEW.ore_settimana    := OLD.ore_settimana;
  NEW.giorni_settimana := OLD.giorni_settimana;
  NEW.settimane        := OLD.settimane;

  -- La paga: solo in su, e il testo lo scrive il database.
  IF OLD.paga_importo IS NULL THEN
    -- Annuncio di prima della paga strutturata: resta com'era.
    NEW.paga_importo := NULL;
    NEW.price := OLD.price;
  ELSIF NEW.paga_importo IS NULL OR NEW.paga_importo < OLD.paga_importo THEN
    RAISE EXCEPTION 'paga_solo_in_su' USING ERRCODE = 'P0001';
  ELSIF NEW.paga_importo > OLD.paga_importo THEN
    NEW.price := public.testo_paga(OLD.paga_tipo, NEW.paga_importo, OLD.paga_lorda);
  ELSE
    NEW.price := OLD.price;
  END IF;

  IF NEW.description IS DISTINCT FROM OLD.description
     OR NEW.schedule IS DISTINCT FROM OLD.schedule
     OR NEW.paga_importo IS DISTINCT FROM OLD.paga_importo THEN
    NEW.modificato_il := now();
  ELSE
    NEW.modificato_il := OLD.modificato_il;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS proteggi_modifica_annuncio ON public.jobs;
CREATE TRIGGER proteggi_modifica_annuncio
  BEFORE UPDATE ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION public.proteggi_modifica_annuncio();


-- ---------------------------------------------------------------------
-- 4. Il tipo di notifica nuovo: «annuncio_modificato»
--    `crea_notifica` è quella del 11 novembre (notifiche_esito_e_prova),
--    identica, con una riga in più nel CASE.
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


-- ---------------------------------------------------------------------
-- 5. Chi si è candidato viene avvisato
--    A chi aspetta, è in prova o è assunto: non a chi è stato rifiutato o
--    ha finito. Raggruppata: modifiche di fila sullo stesso annuncio, non
--    ancora lette, diventano una notifica sola.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.avvisa_modifica_annuncio()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_paga boolean := NEW.paga_importo IS DISTINCT FROM OLD.paga_importo;
  v_altro text[] := '{}';
  v_verbo text;
  v_testo text;
  r record;
BEGIN
  IF NEW.modificato_il IS NOT DISTINCT FROM OLD.modificato_il THEN
    RETURN NEW;
  END IF;
  IF NEW.schedule IS DISTINCT FROM OLD.schedule THEN
    v_altro := v_altro || 'l''orario'::text;
  END IF;
  IF NEW.description IS DISTINCT FROM OLD.description THEN
    v_altro := v_altro || 'la descrizione'::text;
  END IF;
  IF NOT v_paga AND cardinality(v_altro) = 0 THEN
    RETURN NEW;
  END IF;
  -- «La paga sale a 12,50€/h netti. Cambia anche l'orario.»
  -- «Cambiano l'orario e la descrizione.»
  v_verbo := CASE WHEN cardinality(v_altro) > 1 THEN 'ambiano' ELSE 'ambia' END;
  IF v_paga THEN
    v_testo := 'La paga sale a ' || NEW.price || '.';
    IF cardinality(v_altro) > 0 THEN
      v_testo := v_testo || ' C' || v_verbo || ' anche ' || array_to_string(v_altro, ' e ') || '.';
    END IF;
  ELSE
    v_testo := 'C' || v_verbo || ' ' || array_to_string(v_altro, ' e ') || '.';
  END IF;

  FOR r IN
    SELECT DISTINCT applicant_id FROM public.applications
     WHERE job_id = NEW.id AND status IN ('pending', 'accepted', 'hired')
  LOOP
    PERFORM public.crea_notifica(
      r.applicant_id, 'annuncio_modificato',
      'È cambiato «' || NEW.title || '»',
      v_testo,
      'annuncio', NEW.id,
      'modifica:' || NEW.id, 'gruppo',
      'L''annuncio è cambiato %s volte: guarda com''è adesso.'
    );
  END LOOP;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS avvisa_modifica_annuncio ON public.jobs;
CREATE TRIGGER avvisa_modifica_annuncio
  AFTER UPDATE ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION public.avvisa_modifica_annuncio();
