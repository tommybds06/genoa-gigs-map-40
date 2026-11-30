-- =====================================================================
-- UN MOTIVO IN PIÙ: «CONTENUTI INAPPROPRIATI» (30 novembre 2026)
--
-- Tommaso, provando Segnala: la segnalazione di un profilo aveva gli stessi
-- motivi di un annuncio («lavoro irregolare» per un profilo, «informazioni
-- false» per un messaggio: poco convincente). Ora ogni cosa ha i suoi
-- (`MOTIVI` in `lib/segnalazioni.ts`), e a profili, messaggi, annunci e
-- recensioni serviva un motivo che prima non c'era: foto o testi
-- inappropriati. Le altre chiavi restano le stesse.
--
-- Rieseguibile. L'app nuova manda 'inappropriato': prima questa migration,
-- poi il push (se no quella scelta viene rifiutata dal database).
-- =====================================================================

ALTER TABLE public.segnalazioni DROP CONSTRAINT IF EXISTS segnalazioni_motivo_check;
ALTER TABLE public.segnalazioni ADD CONSTRAINT segnalazioni_motivo_check
  CHECK (motivo IN ('truffa', 'molestie', 'irregolare', 'falso', 'inappropriato', 'spam', 'altro'));

-- Il motivo detto per esteso, nelle notifiche: identica + una riga.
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
