-- =====================================================================
-- OGNI ANNUNCIO DURA 7 GIORNI — 13 dicembre 2026
--
-- Decisione di Tommaso: un annuncio resta sulla mappa 7 giorni (erano 48
-- ore) e l'allungamento a pagamento non c'è più, e con lui il pacchetto.
-- L'unica opzione resta il potenziamento. Perché: l'allungamento lo
-- comprava solo chi non sapeva di poter ripubblicare gratis, e a parità di
-- annunci pubblicati 7 giorni riempiono la mappa 3,5 volte tanto.
--
-- ⚠️ ORDINE: PRIMA questa migration, POI il push e Publish → Update.
--    Al contrario la versione nuova dell'app direbbe «7 giorni» mentre il
--    database ne dà 2. Così, invece, per qualche minuto l'app vecchia dice
--    «48 ore» di un annuncio che ne dura di più: innocuo. E se l'app vecchia
--    (rimasta aperta su un telefono) manda ancora «allungamento» o
--    «pacchetto», ci pensa il trigger qui sotto.
--
-- Rieseguibile.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. LA SCADENZA (sostituisce quella del 5 novembre,
--    20261105120000_opzioni_annuncio.sql)
--
--    Alla creazione da utente: 7 giorni, qualunque `scade_il` mandi l'app.
--    Le opzioni tolte si traducono: «allungamento» → nessuna (i 7 giorni ci
--    sono già), «pacchetto» → potenziamento; i loro prezzi non si salvano.
--    In modifica da utente, come prima, non cambiano né la scadenza né
--    l'opzione né i prezzi. Il server (auth.uid() NULL) resta libero.
--    ⚠️ Lato app il numero è `GIORNI_ANNUNCIO` in lib/scadenzaAnnunci.ts:
--    vanno cambiati insieme.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.proteggi_scadenza_annuncio()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL THEN
      NEW.scade_il := now() + INTERVAL '7 days';
      IF NEW.opzione = 'allungamento' THEN
        NEW.opzione := 'nessuna';
      ELSIF NEW.opzione = 'pacchetto' THEN
        NEW.opzione := 'potenziamento';
      END IF;
      NEW.prezzo_allungamento := NULL;
      NEW.prezzo_pacchetto := NULL;
    END IF;
    NEW.scadenza_vista := false;
  ELSIF auth.uid() IS NOT NULL THEN
    NEW.scade_il := OLD.scade_il;
    NEW.opzione := OLD.opzione;
    NEW.prezzo_potenziamento := OLD.prezzo_potenziamento;
    NEW.prezzo_allungamento := OLD.prezzo_allungamento;
    NEW.prezzo_pacchetto := OLD.prezzo_pacchetto;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS proteggi_scadenza_annuncio ON public.jobs;
CREATE TRIGGER proteggi_scadenza_annuncio
  BEFORE INSERT OR UPDATE ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION public.proteggi_scadenza_annuncio();

-- Chi inserisce dal server (i dati di esempio, `carica-demo.sql`) prende il
-- default: anche lui 7 giorni.
ALTER TABLE public.jobs ALTER COLUMN scade_il SET DEFAULT (now() + INTERVAL '7 days');


-- ---------------------------------------------------------------------
-- 2. GLI ANNUNCI SULLA MAPPA ADESSO arrivano anche loro a 7 giorni dalla
--    pubblicazione. Solo quelli ancora attivi: uno già scaduto NON torna
--    (chi l'ha pubblicato ha avuto l'avviso, e magari l'ha già ripubblicato:
--    sulla mappa sarebbe doppio). Mai accorciati (GREATEST): uno nato con
--    l'allungamento ha già i suoi 7 giorni.
--    Gira senza utente, quindi il trigger qui sopra lo lascia passare; non
--    tocca `modificato_il`, quindi nessun avviso «annuncio modificato» ai
--    candidati.
-- ---------------------------------------------------------------------
UPDATE public.jobs
   SET scade_il = GREATEST(scade_il, created_at + INTERVAL '7 days')
 WHERE status = 'open'
   AND scade_il > now()
   AND scade_il < created_at + INTERVAL '7 days';
