-- =====================================================================
-- VIA I CUORI (1° dicembre 2026)
--
-- Il «cuore» era il segno che l'attività lasciava al worker a lavoro
-- concluso, pubblico nel suo storico (migration 20261021120000). Tolto per
-- prudenza legale (Tommaso, su indicazione dei legali): un giudizio
-- pubblico di chi offre lavoro su chi lo fa. L'app non lo chiede e non lo
-- mostra più; qui si cancella ciò che c'è già, così non resta da nessuna
-- parte:
--   1. i cuori già messi (`cartellini.cuore` torna NULL);
--   2. le notifiche «Lavoro confermato: ora è sul tuo profilo», che
--      nascevano dal cuore;
--   3. la funzione che li leggeva per il profilo pubblico;
--   4. il trigger delle notifiche dei cartellini resta solo per «ti ha
--      scelto» (all'inserimento): un cuore scritto chiamando le API a mano
--      non avvisa più nessuno.
-- Le colonne `cuore` ed `esito_il` restano (vuote): toglierle non serve e
-- costringerebbe Lovable a rigenerare i tipi per niente.
--
-- Ordine: indifferente. Il codice nuovo non usa più niente di tutto
-- questo; quello vecchio, se la funzione sparisce prima, non mostra i cuori
-- e basta (la lettura fallisce senza rompere la pagina).
--
-- Rieseguibile.
-- =====================================================================

UPDATE public.cartellini SET cuore = NULL WHERE cuore IS NOT NULL;

DELETE FROM public.notifiche WHERE tipo = 'lavoro_confermato';

DROP FUNCTION IF EXISTS public.cuori_del_worker(uuid);

CREATE OR REPLACE FUNCTION public.notifiche_cartellini()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  j record;
  v_chat uuid;
BEGIN
  SELECT id, owner_id, title, tags INTO j FROM jobs WHERE id = NEW.job_id;
  IF NOT FOUND THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    SELECT id INTO v_chat FROM chats WHERE job_id = j.id AND worker_id = NEW.worker_id LIMIT 1;
    PERFORM public.crea_notifica(NEW.worker_id, 'scelto',
      public.nome_di(j.owner_id) || ' ti ha scelto per ' || public.ruolo_annuncio(j.tags, j.title), j.title,
      CASE WHEN v_chat IS NULL THEN 'bacheca' ELSE 'chat' END, coalesce(v_chat, NEW.id),
      'scelto:' || NEW.application_id, 'unico');
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.notifiche_cartellini() FROM anon, authenticated, PUBLIC;

DROP TRIGGER IF EXISTS notifiche_cartellini ON public.cartellini;
CREATE TRIGGER notifiche_cartellini
  AFTER INSERT ON public.cartellini
  FOR EACH ROW EXECUTE FUNCTION public.notifiche_cartellini();
