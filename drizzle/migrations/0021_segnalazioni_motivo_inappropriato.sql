ALTER TABLE public.segnalazioni DROP CONSTRAINT IF EXISTS segnalazioni_motivo_check;
ALTER TABLE public.segnalazioni ADD CONSTRAINT segnalazioni_motivo_check
  CHECK (motivo IN ('truffa', 'molestie', 'irregolare', 'falso', 'inappropriato', 'spam', 'altro'));

CREATE OR REPLACE FUNCTION public.motivo_segnalazione(p_motivo text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE p_motivo
    WHEN 'truffa'        THEN 'truffa o richiesta di soldi'
    WHEN 'molestie'      THEN 'molestie o offese'
    WHEN 'irregolare'    THEN 'lavoro irregolare o pericoloso'
    WHEN 'falso'         THEN 'informazioni false'
    WHEN 'inappropriato' THEN 'contenuti inappropriati'
    WHEN 'spam'          THEN 'spam o pubblicità'
    ELSE 'un altro motivo'
  END;
$$;