-- =====================================================================
-- GLI ANNUNCI DI UN PRIVATO RESTANO DOVE SONO NATI (7 dicembre)
-- =====================================================================
--
-- Da oggi il privato può cambiare la sua zona anche da Modifica profilo
-- (prima solo in configurazione). Decisione di Tommaso: gli annunci GIÀ
-- PUBBLICATI restano dove sono, tutti; la zona nuova vale per quelli che
-- nascono dopo. La zona è del profilo, non del singolo annuncio: chi cerca
-- aiuto per un trasloco o una babysitter dai nonni cambia la zona, e gli
-- annunci di prima non devono traslocare con lui. E chi si è candidato l'ha
-- fatto per quel posto.
--
-- Nel database succedeva il contrario, per due motivi, chiusi qui:
-- 1. `pubblica_riservati` (cambio della zona) spostava TUTTI gli annunci
--    del privato, anche quelli passati e con candidature. Ora sposta solo
--    il profilo. Identica a drizzle 0005 meno quel blocco.
-- 2. `posizione_annuncio` (BEFORE INSERT OR UPDATE su `jobs`) rimetteva
--    l'annuncio sulla zona ATTUALE del profilo a ogni modifica: anche la
--    chiusura automatica di notte, o una correzione della descrizione,
--    l'avrebbe spostato. Ora in modifica tiene la posizione che aveva. Se
--    non ne aveva (un annuncio nato prima della zona) prende quella di
--    adesso, come prima. Alla nascita, come prima: la zona del profilo,
--    qualunque cosa mandi l'app. Le attività: come prima.
--
-- Lo spostamento casuale (fino a 100 m, `profili_riservati`) resta lo
-- stesso anche con la zona nuova: la differenza fra due centri pubblici è
-- la stessa dei due centri veri, e non dice dove sono.
--
-- Ordine indifferente rispetto al codice. Rieseguibile.
-- =====================================================================

CREATE OR REPLACE FUNCTION public.pubblica_riservati()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  pub_lat DOUBLE PRECISION;
  pub_lng DOUBLE PRECISION;
BEGIN
  PERFORM set_config('politask.server', 'on', true);

  IF NEW.area_lat IS NOT NULL AND NEW.area_lng IS NOT NULL THEN
    pub_lat := NEW.area_lat + NEW.spostamento_nord_m / 111320.0;
    pub_lng := NEW.area_lng + NEW.spostamento_est_m / (111320.0 * cos(radians(NEW.area_lat)));

    UPDATE public.profiles
       SET lat = pub_lat, lng = pub_lng, area_raggio = NEW.area_raggio
     WHERE id = NEW.id AND tipo_employer = 'privato';
  END IF;

  -- La partita IVA la scrive l'edge function (auth.uid() NULL). Se la cambia
  -- l'utente, quella verificata non è più questa.
  IF TG_OP = 'UPDATE' AND auth.uid() IS NOT NULL
     AND NEW.partita_iva IS DISTINCT FROM OLD.partita_iva THEN
    UPDATE public.profiles
       SET piva_verificata = false, piva_verificata_il = NULL
     WHERE id = NEW.id;
  END IF;

  PERFORM set_config('politask.server', '', true);
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.pubblica_riservati() FROM anon, authenticated, PUBLIC;


CREATE OR REPLACE FUNCTION public.posizione_annuncio()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  p RECORD;
BEGIN
  SELECT tipo_employer, lat, lng, area_raggio INTO p
    FROM public.profiles WHERE id = NEW.owner_id;

  IF p.tipo_employer = 'privato' THEN
    IF TG_OP = 'UPDATE' AND OLD.lat IS NOT NULL AND OLD.lng IS NOT NULL THEN
      -- Già pubblicato: resta dov'è, qualunque cosa mandi l'app.
      NEW.lat := OLD.lat;
      NEW.lng := OLD.lng;
      NEW.area_raggio := COALESCE(OLD.area_raggio, 300);
    ELSE
      NEW.lat := p.lat;
      NEW.lng := p.lng;
      NEW.area_raggio := COALESCE(p.area_raggio, 300);
    END IF;
  ELSE
    NEW.area_raggio := NULL;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.posizione_annuncio() FROM anon, authenticated, PUBLIC;
