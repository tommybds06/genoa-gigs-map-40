CREATE TABLE IF NOT EXISTS public.accettazioni (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  documento  text NOT NULL CHECK (documento IN ('termini', 'clausole', 'privacy')),
  versione   text NOT NULL CHECK (char_length(versione) BETWEEN 1 AND 20),
  azione     text NOT NULL CHECK (azione IN ('accettato', 'visto')),
  il         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT accettazioni_azione_valida CHECK (
    (documento = 'termini')
    OR (documento = 'clausole' AND azione = 'accettato')
    OR (documento = 'privacy' AND azione = 'visto')
  ),
  CONSTRAINT accettazioni_una_volta UNIQUE (user_id, documento, versione, azione)
);

ALTER TABLE public.accettazioni ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "accettazioni: leggo le mie" ON public.accettazioni;
CREATE POLICY "accettazioni: leggo le mie" ON public.accettazioni
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

REVOKE ALL ON public.accettazioni FROM anon, authenticated;
GRANT SELECT ON public.accettazioni TO authenticated;
GRANT ALL ON public.accettazioni TO service_role;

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

CREATE EXTENSION IF NOT EXISTS pg_cron;

SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'politask-pulizia-accettazioni';

SELECT cron.schedule('politask-pulizia-accettazioni', '45 3 1 * *', $$SELECT public.pulizia_accettazioni();$$);