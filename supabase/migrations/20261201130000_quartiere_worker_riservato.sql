-- =====================================================================
-- IL QUARTIERE DEI WORKER NEI DATI RISERVATI (1° dicembre 2026)
--
-- Nell'app il quartiere di un worker non si vede più (profilo pubblico,
-- 1° dicembre), ma stava in `profiles.neighborhood`, che ogni iscritto
-- legge chiamando le API: le regole RLS sono per RIGA, e la riga del
-- profilo è pubblica. L'informativa privacy (sez. 4) dice che non è
-- visibile agli altri: Tommaso, «rendiamolo non leggibile».
--
-- Ora il quartiere di un WORKER sta in `profili_riservati.quartiere`, che
-- legge solo il proprietario. Per gli employer non cambia niente: il
-- quartiere di un Privato è pubblico per scelta (sez. 4), quello di
-- un'Attività lo calcola il pin.
--
--   1. la colonna `profili_riservati.quartiere`;
--   2. un trigger su `profiles`: quando un worker scrive il quartiere
--      (registrazione, Scegli ruolo, Modifica profilo), il valore va nei
--      riservati e in `profiles` resta NULL. L'app continua a scriverlo
--      dove lo scriveva: non serve cambiarla per questo;
--   3. i quartieri dei worker che ci sono già, spostati;
--   4. «Nuovo lavoro vicino a te» lo legge dai riservati.
--
-- ⚠️ ORDINE, al contrario del solito: PRIMA il codice (che rilegge il
-- quartiere dai riservati, e se la colonna non c'è ancora si arrangia),
-- POI questa migration. Applicata prima, l'app vecchia perderebbe il
-- quartiere dei worker: Lista senza ordine per vicinanza, Modifica profilo
-- col campo vuoto.
--
-- Rieseguibile.
-- =====================================================================

ALTER TABLE public.profili_riservati ADD COLUMN IF NOT EXISTS quartiere text;

-- 2. Il trigger. AFTER, non BEFORE: i riservati hanno una chiave verso
--    `profiles`, e all'inserimento la riga del profilo deve esserci già.
--    Il secondo UPDATE (neighborhood → NULL) riattiva il trigger, che con
--    il quartiere vuoto non fa niente (WHEN).
CREATE OR REPLACE FUNCTION public.riserva_quartiere_worker()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profili_riservati (id, quartiere)
  VALUES (NEW.id, NEW.neighborhood)
  ON CONFLICT (id) DO UPDATE SET quartiere = EXCLUDED.quartiere;

  UPDATE public.profiles SET neighborhood = NULL WHERE id = NEW.id;
  RETURN NULL;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.riserva_quartiere_worker() FROM anon, authenticated, PUBLIC;

DROP TRIGGER IF EXISTS riserva_quartiere_worker ON public.profiles;
CREATE TRIGGER riserva_quartiere_worker
  AFTER INSERT OR UPDATE OF neighborhood, role ON public.profiles
  FOR EACH ROW
  WHEN (NEW.role = 'worker' AND NEW.neighborhood IS NOT NULL)
  EXECUTE FUNCTION public.riserva_quartiere_worker();

-- 3. Quelli che ci sono già.
INSERT INTO public.profili_riservati (id, quartiere)
SELECT id, neighborhood FROM public.profiles
 WHERE role = 'worker' AND neighborhood IS NOT NULL
ON CONFLICT (id) DO UPDATE SET quartiere = EXCLUDED.quartiere;

UPDATE public.profiles SET neighborhood = NULL
 WHERE role = 'worker' AND neighborhood IS NOT NULL;

-- 4. «Nuovo lavoro vicino a te» (20261105140000_notifiche, 4e): identica,
--    tranne il quartiere del worker, che ora sta nei riservati.
CREATE OR REPLACE FUNCTION public.notifiche_lavoro_vicino()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ruolo text;
  v_giorno date := date(public.orario_silenzio(now()) AT TIME ZONE 'Europe/Rome');
  p record;
BEGIN
  IF NEW.opzione NOT IN ('potenziamento', 'pacchetto') OR NEW.lat IS NULL OR NEW.lng IS NULL THEN
    RETURN NEW;
  END IF;
  v_ruolo := public.ruolo_annuncio(NEW.tags, NULL);
  IF v_ruolo IS NULL THEN RETURN NEW; END IF;

  FOR p IN
    SELECT pr.id FROM profiles pr
      LEFT JOIN profili_riservati ri ON ri.id = pr.id
      JOIN quartieri q ON q.nome = coalesce(ri.quartiere, pr.neighborhood)
     WHERE pr.role = 'worker'
       AND pr.id <> NEW.owner_id
       AND v_ruolo = ANY (pr.tags)
       AND public.distanza_m(q.lat, q.lng, NEW.lat, NEW.lng) <= 2000
       AND (SELECT count(*) FROM notifiche n
             WHERE n.utente_id = pr.id AND n.tipo = 'lavoro_vicino' AND n.giorno = v_giorno) < 2
  LOOP
    PERFORM public.crea_notifica(p.id, 'lavoro_vicino',
      'Nuovo lavoro vicino a te: ' || v_ruolo || coalesce(', ' || NEW.neighborhood, ''), NEW.title,
      'annuncio', NEW.id, 'vicino:' || NEW.id, 'unico');
  END LOOP;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.notifiche_lavoro_vicino() FROM anon, authenticated, PUBLIC;
