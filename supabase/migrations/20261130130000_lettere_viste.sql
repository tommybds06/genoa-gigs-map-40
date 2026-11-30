-- =====================================================================
-- LE LETTERE APERTE SI RICORDANO NEL DATABASE (30 novembre 2026)
--
-- Le risposte alle candidature arrivano al worker come lettere chiuse
-- (Lista → Candidature, `LetteraRisposta`): l'esito si legge aprendole.
-- Nella prova «aperta» stava nel telefono (localStorage): aperta sul Pixel,
-- dal computer arrivava ancora chiusa. Approvata la lettera, si ricorda qui.
--
-- `applications.esito_visto`: lo STATO della candidatura che il worker ha
-- visto aprendo la lettera ('accepted' o 'rejected'). La lettera è chiusa se
-- lo stato di adesso è una risposta e non è quello visto: se l'attività
-- cambia esito dopo, arriva una lettera nuova senza azzerare niente.
-- Un testo e non una data apposta: con una data bisognerebbe confrontarla
-- con `updated_at`, che si muove anche per altro (`is_reviewed`, il trigger
-- che la aggiorna a ogni modifica).
--
-- `proteggi_candidatura` (ottobre) lasciava al worker solo `is_reviewed`:
-- ora anche `esito_visto`, ma solo per dire «ho visto lo stato che c'è
-- adesso» — qualunque valore mandi l'app, il database scrive lo stato
-- attuale. Il resto della funzione è identico.
--
-- ⚠️ Prima la migration, poi il codice: l'app scrive `esito_visto` aprendo
-- una lettera (se la colonna non c'è, la scrittura fallisce in silenzio e
-- la lettera resta ricordata solo nel telefono, come nella prova).
--
-- Rieseguibile.
-- =====================================================================

ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS esito_visto text;

CREATE OR REPLACE FUNCTION public.proteggi_candidatura()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> NEW.applicant_id THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.status := 'pending';
    NEW.is_reviewed := false;
    NEW.esito_visto := NULL;
    RETURN NEW;
  END IF;

  -- «Ho visto la risposta»: vale sempre lo stato di adesso.
  IF NEW.esito_visto IS DISTINCT FROM OLD.esito_visto THEN
    NEW.esito_visto := OLD.status;
  END IF;

  IF (to_jsonb(NEW) - 'is_reviewed' - 'esito_visto' - 'updated_at')
     IS DISTINCT FROM (to_jsonb(OLD) - 'is_reviewed' - 'esito_visto' - 'updated_at') THEN
    RAISE EXCEPTION 'Il candidato puo'' modificare solo is_reviewed ed esito_visto'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.proteggi_candidatura() FROM anon, authenticated, PUBLIC;
