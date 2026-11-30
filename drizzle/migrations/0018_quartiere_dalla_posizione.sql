-- =====================================================================
-- IL QUARTIERE LO DICE IL PIN (30 novembre 2026)
--
-- Tommaso, con lo screenshot: filtro «Oregina», e sulla mappa un annuncio
-- ad Albaro. L'attività si era iscritta scegliendo «Oregina» come quartiere
-- e poi aveva messo il pin ad Albaro: l'annuncio prende il quartiere dal
-- PROFILO (scelto a mano in registrazione) e la posizione dal PIN (scelto
-- dopo, in configurazione), e nessuno controllava che combaciassero.
--
-- Ora il quartiere si ricava dalla posizione: il più vicino fra i centri
-- della tabella `quartieri` (gli stessi di `constants/quartieri.ts`; nell'app
-- lo stesso conto è `quartiereVicino` in `lib/quartiere.ts`).
--   1. `quartiere_vicino(lat, lng)`.
--   2. Gli ANNUNCI: a ogni inserimento o modifica, `neighborhood` dalla loro
--      posizione. Il trigger si chiama `quartiere_annuncio`: i BEFORE partono
--      in ordine alfabetico, quindi dopo `posizione_annuncio`, che per i
--      privati sposta l'annuncio sull'area pubblica.
--   3. I PROFILI di chi offre lavoro e ha un pin: stesso conto. In Modifica
--      profilo il quartiere di un employer col pin non si sceglie più.
--      I worker non hanno pin: il loro quartiere resta quello che scelgono.
--   4. Gli annunci e i profili già salvati, corretti una volta.
--
-- ⚠️ Il più vicino fra i CENTRI non è il confine vero: vicino al bordo fra
-- due quartieri può prendere quello accanto. Per il filtro basta.
--
-- Rieseguibile. Nessun codice dipende da lei (l'app fa già lo stesso conto
-- per il filtro): si applica quando si vuole.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Il quartiere più vicino a un punto
--    Distanza sul piano, con la longitudine accorciata dal coseno della
--    latitudine: a Genova un grado di longitudine è ~80 km, uno di
--    latitudine ~111.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.quartiere_vicino(p_lat double precision, p_lng double precision)
RETURNS text
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT nome
    FROM public.quartieri
   ORDER BY (lat - p_lat) ^ 2 + ((lng - p_lng) * cos(radians(p_lat))) ^ 2
   LIMIT 1;
$$;


-- ---------------------------------------------------------------------
-- 2. Gli annunci
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.quartiere_annuncio()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.lat IS NOT NULL AND NEW.lng IS NOT NULL AND NEW.lat <> 0 AND NEW.lng <> 0 THEN
    NEW.neighborhood := COALESCE(public.quartiere_vicino(NEW.lat, NEW.lng), NEW.neighborhood);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS quartiere_annuncio ON public.jobs;
CREATE TRIGGER quartiere_annuncio
  BEFORE INSERT OR UPDATE ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION public.quartiere_annuncio();


-- ---------------------------------------------------------------------
-- 3. I profili di chi offre lavoro (attività e privati) con un pin
--    Per un privato lat/lng sono il centro GIÀ SPOSTATO dell'area
--    (`pubblica_riservati`): il quartiere viene da lì, non da casa sua.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.quartiere_profilo()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.tipo_employer IS NOT NULL
     AND NEW.lat IS NOT NULL AND NEW.lng IS NOT NULL
     AND NEW.lat <> 0 AND NEW.lng <> 0 THEN
    NEW.neighborhood := COALESCE(public.quartiere_vicino(NEW.lat, NEW.lng), NEW.neighborhood);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS quartiere_profilo ON public.profiles;
CREATE TRIGGER quartiere_profilo
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.quartiere_profilo();


-- ---------------------------------------------------------------------
-- 4. Quelli già salvati
--    Come server (`politask.server`): le protezioni degli utenti non
--    devono fermare la correzione. `modificato_il` non cambia, quindi ai
--    candidati non parte nessun avviso di «annuncio modificato».
--    Le lapidi (account eliminati) non hanno posizione: restano fuori.
-- ---------------------------------------------------------------------
SELECT set_config('politask.server', 'on', true);

UPDATE public.jobs
   SET neighborhood = public.quartiere_vicino(lat, lng)
 WHERE lat IS NOT NULL AND lng IS NOT NULL AND lat <> 0 AND lng <> 0
   AND neighborhood IS DISTINCT FROM public.quartiere_vicino(lat, lng);

UPDATE public.profiles
   SET neighborhood = public.quartiere_vicino(lat, lng)
 WHERE tipo_employer IS NOT NULL
   AND eliminato_il IS NULL
   AND lat IS NOT NULL AND lng IS NOT NULL AND lat <> 0 AND lng <> 0
   AND neighborhood IS DISTINCT FROM public.quartiere_vicino(lat, lng);

SELECT set_config('politask.server', '', true);
