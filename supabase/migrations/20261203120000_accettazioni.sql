-- =====================================================================
-- IL REGISTRO DELLE ACCETTAZIONI (3 dicembre 2026)
--
-- Termini d'uso e informativa privacy entrano nell'app. Qui si registra
-- chi ha accettato COSA e QUANDO, per poterlo dimostrare:
--
--   documento   azione      quando
--   termini     accettato   la casella in registrazione, o la schermata
--                           che ferma chi non li ha ancora accettati
--   clausole    accettato   la seconda casella delle Attività
--                           (artt. 1341–1342 c.c.), una per versione
--   termini     visto       l'avviso «dal … cambiano i Termini»
--   privacy     visto       l'informativa mostrata (accanto alla casella,
--                           o con l'avviso quando cambia). L'informativa
--                           NON si accetta: si registra che è stata data.
--
-- • Una riga per (utente, documento, versione, azione): la seconda volta
--   non cambia niente e resta la data della PRIMA.
-- • La data la mette il DATABASE, non il telefono (un orologio sbagliato
--   farebbe accettare nel passato o nel futuro). Per questo l'app non
--   scrive nella tabella: chiama `registra_accettazioni`.
-- • Legata a `profiles`, non a `auth.users`: quando un account si elimina
--   il profilo resta come «Account eliminato» e il registro con lui, per
--   10 anni (informativa, art. 11 e 12: il termine ordinario di
--   prescrizione). Poi lo toglie `pulizia_accettazioni()`, una volta al mese.
--
-- ⚠️ Ordine: indifferente. Senza la tabella l'app non ferma nessuno (la
-- lettura fallisce e lascia passare) e la registrazione funziona lo stesso:
-- chi si iscrive prima della migration accetterà dalla schermata dopo.
--
-- Rieseguibile.
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.accettazioni (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  documento  text NOT NULL CHECK (documento IN ('termini', 'clausole', 'privacy')),
  versione   text NOT NULL CHECK (char_length(versione) BETWEEN 1 AND 20),
  azione     text NOT NULL CHECK (azione IN ('accettato', 'visto')),
  il         timestamptz NOT NULL DEFAULT now(),
  -- Le clausole si approvano soltanto, l'informativa si mostra soltanto.
  CONSTRAINT accettazioni_azione_valida CHECK (
    (documento = 'termini')
    OR (documento = 'clausole' AND azione = 'accettato')
    OR (documento = 'privacy' AND azione = 'visto')
  ),
  CONSTRAINT accettazioni_una_volta UNIQUE (user_id, documento, versione, azione)
);

ALTER TABLE public.accettazioni ENABLE ROW LEVEL SECURITY;

-- Si leggono solo le proprie. Nessuna policy di scrittura: si scrive solo
-- con la funzione qui sotto, e non si cambia né si cancella niente.
DROP POLICY IF EXISTS "accettazioni: leggo le mie" ON public.accettazioni;
CREATE POLICY "accettazioni: leggo le mie" ON public.accettazioni
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- ⚠️ Supabase dà di serie TUTTI i permessi sulle tabelle nuove ad `anon` e
-- `authenticated`: senza policy la RLS blocca già le scritture, ma qui le
-- togliamo anche dai permessi, così le barriere sono due.
REVOKE ALL ON public.accettazioni FROM anon, authenticated;
GRANT SELECT ON public.accettazioni TO authenticated;
GRANT ALL ON public.accettazioni TO service_role;

-- ---------------------------------------------------------------------
-- registra_accettazioni([{documento, versione, azione}, …])
-- Risponde con quante righe NUOVE ha scritto (0 se c'erano già).
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.registra_accettazioni(p_voci jsonb)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  io uuid := auth.uid();
  n  integer;
BEGIN
  IF io IS NULL THEN
    RAISE EXCEPTION 'non_autenticato';
  END IF;
  IF jsonb_typeof(p_voci) IS DISTINCT FROM 'array' OR jsonb_array_length(p_voci) NOT BETWEEN 1 AND 10 THEN
    RAISE EXCEPTION 'voci_non_valide';
  END IF;

  INSERT INTO accettazioni (user_id, documento, versione, azione)
  SELECT io, v->>'documento', v->>'versione', v->>'azione'
    FROM jsonb_array_elements(p_voci) AS v
  ON CONFLICT ON CONSTRAINT accettazioni_una_volta DO NOTHING;

  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;

REVOKE ALL ON FUNCTION public.registra_accettazioni(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registra_accettazioni(jsonb) TO authenticated;

-- ---------------------------------------------------------------------
-- La pulizia: il registro di un account eliminato da più di 10 anni.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.pulizia_accettazioni()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  n integer;
BEGIN
  DELETE FROM accettazioni a
   USING profiles p
   WHERE a.user_id = p.id
     AND p.eliminato_il < now() - interval '10 years';
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;

REVOKE ALL ON FUNCTION public.pulizia_accettazioni() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pulizia_accettazioni() TO service_role;

-- Il primo del mese alle 03:45 UTC. ⚠️ Se pg_cron mancasse, fallisce solo
-- questa parte: tabella e funzioni restano.
CREATE EXTENSION IF NOT EXISTS pg_cron;

SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'politask-pulizia-accettazioni';

SELECT cron.schedule('politask-pulizia-accettazioni', '45 3 1 * *', $$SELECT public.pulizia_accettazioni();$$);
