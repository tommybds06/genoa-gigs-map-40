-- =====================================================================
-- BLOCCA (4 dicembre 2026) — la Fase B di Segnala/Blocca (CLAUDE.md §34).
--
-- Il piano approvato da Tommaso a fine novembre:
--   - si blocca una PERSONA, dal profilo pubblico o tenendo premuta la sua
--     chat; si sblocca dagli stessi posti e da Impostazioni → «Account
--     bloccati»;
--   - nessun messaggio in nessuna delle due direzioni (lo decide il
--     database, non l'app);
--   - chi blocca non vede più gli annunci dell'altro, e chi è bloccato non
--     si candida ai suoi;
--   - chi è bloccato NON lo sa: in chat legge solo «Non puoi più scrivere
--     in questa conversazione». Dirlo invita alle ripicche, o a farsi un
--     altro account (è come fa WhatsApp).
--
-- In più, perché il blocco tenga davvero:
--   - gli annunci si nascondono in TUTTE E DUE le direzioni: chi è bloccato
--     non vede quelli di chi l'ha bloccato. Se li vedesse, toccando
--     «Candidati» scoprirebbe il blocco; così semplicemente non li trova.
--     Restano visibili gli annunci a cui uno si era GIÀ candidato (chat,
--     bacheca, candidature continuano a trovarli);
--   - una candidatura già arrivata non si può più accettare né trasformare
--     in assunzione. «Concludi» invece sì: chiudere un lavoro con chi hai
--     bloccato deve restare possibile;
--   - niente notifica «Nuovo lavoro vicino a te» per gli annunci dell'altro;
--   - le recensioni NON si toccano: bloccare non deve servire a impedire
--     una recensione (si scrive solo a lavoro concluso, §36);
--   - quando un account viene eliminato, i suoi blocchi (fatti e subiti) si
--     cancellano: alla lapide non scrive più nessuno comunque.
--
-- Chi è bloccato non legge la tabella: ognuno legge solo i blocchi che ha
-- fatto. Le domande «c'è un blocco fra me e X?» passano da due funzioni
-- SECURITY DEFINER che rispondono solo per CHI CHIEDE (auth.uid()), mai su
-- due persone qualunque.
--
-- ORDINE: prima la migration, POI il push del codice (l'app legge la
-- tabella `blocchi` e chiama `stato_blocco`). Al contrario: in chat il
-- controllo fallisce e l'app fa come se non ci fossero blocchi (si arrangia),
-- ma «Blocca» risponde «Non sono riuscito».
-- Rieseguibile: IF NOT EXISTS, CREATE OR REPLACE, DROP … IF EXISTS.
-- Provata su PGlite (Postgres vero), due giri.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. LA TABELLA: una riga per «A ha bloccato B».
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.blocchi (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chi_blocca uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  bloccato uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  creato_il timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT blocchi_una_volta UNIQUE (chi_blocca, bloccato),
  CONSTRAINT blocchi_non_se_stessi CHECK (chi_blocca <> bloccato)
);
CREATE INDEX IF NOT EXISTS blocchi_bloccato ON public.blocchi (bloccato);

ALTER TABLE public.blocchi ENABLE ROW LEVEL SECURITY;
-- Supabase dà tutto alle tabelle nuove: si toglie, poi si ridà il giusto.
REVOKE ALL ON public.blocchi FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.blocchi TO authenticated;
-- Il servizio interno (funzioni del server), come per le altre tabelle:
-- mancava, l'ha notato Lovable.
GRANT ALL ON public.blocchi TO service_role;

DROP POLICY IF EXISTS "Leggo i blocchi che ho fatto" ON public.blocchi;
CREATE POLICY "Leggo i blocchi che ho fatto"
  ON public.blocchi FOR SELECT TO authenticated
  USING (chi_blocca = auth.uid());

DROP POLICY IF EXISTS "Blocco a nome mio" ON public.blocchi;
CREATE POLICY "Blocco a nome mio"
  ON public.blocchi FOR INSERT TO authenticated
  WITH CHECK (chi_blocca = auth.uid());

DROP POLICY IF EXISTS "Sblocco i miei" ON public.blocchi;
CREATE POLICY "Sblocco i miei"
  ON public.blocchi FOR DELETE TO authenticated
  USING (chi_blocca = auth.uid());

-- Chi blocca e quando li scrive il database: l'app manda solo chi.
CREATE OR REPLACE FUNCTION public.prepara_blocco()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF public.scrive_un_utente() THEN
    NEW.chi_blocca := auth.uid();
    NEW.creato_il := now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prepara_blocco ON public.blocchi;
CREATE TRIGGER prepara_blocco
  BEFORE INSERT ON public.blocchi
  FOR EACH ROW EXECUTE FUNCTION public.prepara_blocco();


-- ---------------------------------------------------------------------
-- 2. LE DOMANDE, solo su di sé.
--    `blocco_con(X)`: c'è un blocco fra me e X, in un verso o nell'altro?
--    La usano le regole degli annunci e i trigger qui sotto.
--    `stato_blocco(X)`: 'io' (l'ho bloccato io), 'altro' (mi ha bloccato
--    lui), NULL. La usa la chat per decidere cosa mettere al posto del
--    campo. 'io' vince: dopo «Sblocca» compare l'eventuale 'altro'.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.blocco_con(p_altro uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.blocchi b
     WHERE (b.chi_blocca = auth.uid() AND b.bloccato = p_altro)
        OR (b.chi_blocca = p_altro AND b.bloccato = auth.uid())
  );
$$;
REVOKE EXECUTE ON FUNCTION public.blocco_con(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.blocco_con(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.stato_blocco(p_altro uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN NULL
    WHEN EXISTS (SELECT 1 FROM public.blocchi WHERE chi_blocca = auth.uid() AND bloccato = p_altro) THEN 'io'
    WHEN EXISTS (SELECT 1 FROM public.blocchi WHERE chi_blocca = p_altro AND bloccato = auth.uid()) THEN 'altro'
  END;
$$;
REVOKE EXECUTE ON FUNCTION public.stato_blocco(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.stato_blocco(uuid) TO authenticated;

-- L'annuncio X è di qualcuno con cui ho un blocco? Per la candidatura: chi è
-- bloccato l'annuncio non lo legge più (regola qui sotto), quindi il trigger
-- non saprebbe di chi è.
CREATE OR REPLACE FUNCTION public.annuncio_bloccato(p_job uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.jobs j
      JOIN public.blocchi b
        ON (b.chi_blocca = auth.uid() AND b.bloccato = j.owner_id)
        OR (b.chi_blocca = j.owner_id AND b.bloccato = auth.uid())
     WHERE j.id = p_job AND auth.uid() IS NOT NULL
  );
$$;
REVOKE EXECUTE ON FUNCTION public.annuncio_bloccato(uuid) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.annuncio_bloccato(uuid) TO authenticated;


-- ---------------------------------------------------------------------
-- 3. GLI ANNUNCI: quelli dell'altro spariscono, in tutte e due le direzioni.
--    È la regola di 20261204130000 con una condizione in più sugli annunci
--    attivi; quelli a cui ci si è candidati restano.
-- ---------------------------------------------------------------------
DROP POLICY IF EXISTS "Annunci attivi, o quelli a cui mi sono candidato" ON public.jobs;
CREATE POLICY "Annunci attivi, o quelli a cui mi sono candidato"
  ON public.jobs FOR SELECT TO authenticated
  USING (
    status = 'open'
    AND (
      (scade_il > now() AND nascosto_il IS NULL AND NOT public.blocco_con(owner_id))
      OR public.ho_candidatura(id)
    )
  );


-- ---------------------------------------------------------------------
-- 4. I MESSAGGI: nessuno, in nessuna direzione.
--    Come i trigger di 20261204120000: NON SECURITY DEFINER, e vale solo
--    per chi scrive dall'app (`scrive_un_utente()`). I messaggi del database
--    stesso (la chiusura automatica di un lavoro) passano.
--    Il nome viene prima di `reindirizza_messaggio` in ordine alfabetico:
--    gira sulla chat scritta dall'app, che ha gli stessi due partecipanti.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.messaggio_non_bloccato()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_altro uuid;
BEGIN
  IF NOT public.scrive_un_utente() THEN
    RETURN NEW;
  END IF;
  SELECT CASE WHEN c.employer_id = auth.uid() THEN c.worker_id ELSE c.employer_id END
    INTO v_altro
    FROM public.chats c
   WHERE c.id = NEW.chat_id;
  IF v_altro IS NOT NULL AND public.blocco_con(v_altro) THEN
    RAISE EXCEPTION 'bloccato' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS messaggio_non_bloccato ON public.messages;
CREATE TRIGGER messaggio_non_bloccato
  BEFORE INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.messaggio_non_bloccato();


-- ---------------------------------------------------------------------
-- 5. LE CANDIDATURE: niente candidature nuove, niente «Accetta» né
--    «Assumi» fra due persone con un blocco. «Concludi» (completed) e il
--    rifiuto restano possibili. Prima di `candidatura_su_annuncio_attivo`
--    in ordine alfabetico: chi è bloccato riceve 'bloccato', non «annuncio
--    non attivo».
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.candidatura_non_bloccata()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NOT public.scrive_un_utente() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF public.annuncio_bloccato(NEW.job_id) THEN
      RAISE EXCEPTION 'bloccato' USING ERRCODE = 'P0001';
    END IF;
  ELSIF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('accepted', 'hired') THEN
    -- Chi cambia lo stato è chi ha pubblicato l'annuncio: l'altro è chi si
    -- è candidato.
    IF public.blocco_con(NEW.applicant_id) THEN
      RAISE EXCEPTION 'bloccato' USING ERRCODE = 'P0001';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS candidatura_non_bloccata ON public.applications;
CREATE TRIGGER candidatura_non_bloccata
  BEFORE INSERT OR UPDATE OF status ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.candidatura_non_bloccata();


-- ---------------------------------------------------------------------
-- 6. «NUOVO LAVORO VICINO A TE»: non per gli annunci di chi ha un blocco
--    con te. La notifica la crea il database (`notifiche_lavoro_vicino`):
--    qui si scarta la riga prima che entri, senza riscrivere quella
--    funzione. SECURITY DEFINER: legge tutti i blocchi.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.notifica_non_bloccata()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.tipo = 'lavoro_vicino' AND EXISTS (
    SELECT 1 FROM public.jobs j
      JOIN public.blocchi b
        ON (b.chi_blocca = j.owner_id AND b.bloccato = NEW.utente_id)
        OR (b.chi_blocca = NEW.utente_id AND b.bloccato = j.owner_id)
     WHERE j.id = NEW.riferimento
  ) THEN
    RETURN NULL;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.notifica_non_bloccata() FROM anon, authenticated, PUBLIC;

DROP TRIGGER IF EXISTS notifica_non_bloccata ON public.notifiche;
CREATE TRIGGER notifica_non_bloccata
  BEFORE INSERT ON public.notifiche
  FOR EACH ROW EXECUTE FUNCTION public.notifica_non_bloccata();


-- ---------------------------------------------------------------------
-- 7. ACCOUNT ELIMINATO: via i suoi blocchi, fatti e subiti. Il profilo
--    resta come lapide (20261121120000), quindi la cascata non scatta.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.via_blocchi_eliminato()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.eliminato_il IS NOT NULL AND OLD.eliminato_il IS NULL THEN
    DELETE FROM public.blocchi WHERE chi_blocca = NEW.id OR bloccato = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.via_blocchi_eliminato() FROM anon, authenticated, PUBLIC;

DROP TRIGGER IF EXISTS via_blocchi_eliminato ON public.profiles;
CREATE TRIGGER via_blocchi_eliminato
  AFTER UPDATE OF eliminato_il ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.via_blocchi_eliminato();
