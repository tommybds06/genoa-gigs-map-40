-- =====================================================================
-- CERCARE FRA TUTTE LE CHAT (7 dicembre)
-- =====================================================================
--
-- La lente in Messaggi cerca in TUTTE le proprie chat: nomi e annunci li
-- cerca l'app (li ha già in memoria), il testo dei messaggi questa funzione
-- (l'app li ha in memoria solo per le chat aperte).
--
-- `cerca_messaggi(testo)`:
-- - gira coi permessi di CHI CERCA (SECURITY INVOKER): valgono le regole di
--   lettura di `messages`, quindi solo le chat in cui si è. La condizione
--   sulle chat è ripetuta solo perché il database parta da lì (le proprie
--   chat) invece di passare tutti i messaggi;
-- - senza badare ad ACCENTI e MAIUSCOLE, come «Cerca in chat»: «perche»
--   trova «perché», «sant'ilario» trova «Sant’Ilario» (l'apostrofo curvo
--   della tastiera dell'iPhone). `testo_per_cercare` è la stessa regola di
--   `senzaAccenti` in `src/lib/chatLista.ts`, per le lettere che si usano
--   in italiano (e in francese e spagnolo): da tenere uguali;
-- - non i messaggi automatici, non quelli tolti dalla moderazione, non i
--   segnaposto di foto e vocali («📷 Foto» troverebbe tutte le foto). Un
--   documento mandato da solo ha come testo «📄 nome.pdf», e si trova per
--   nome;
-- - `%` e `_` scritti da chi cerca valgono come caratteri, non come jolly;
-- - sotto i 2 caratteri niente; dal più recente, al massimo 80 (l'app poi
--   toglie le chat eliminate dalla propria lista e mette in evidenza il
--   pezzo trovato).
--
-- Senza questa funzione l'app ripiega su una ricerca semplice (`ilike`, che
-- non ignora gli accenti): l'ordine rispetto al push è indifferente.
-- Rieseguibile.
-- =====================================================================

CREATE OR REPLACE FUNCTION public.testo_per_cercare(p_testo text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT translate(
    lower(coalesce(p_testo, '')),
    'àáâäãåèéêëìíîïòóôöõùúûüçñÀÁÂÄÃÅÈÉÊËÌÍÎÏÒÓÔÖÕÙÚÛÜÇÑ’‘',
    'aaaaaaeeeeiiiiooooouuuucnaaaaaaeeeeiiiiooooouuuucn'''''
  );
$$;

REVOKE EXECUTE ON FUNCTION public.testo_per_cercare(text) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.testo_per_cercare(text) TO authenticated;


CREATE OR REPLACE FUNCTION public.cerca_messaggi(p_testo text)
RETURNS SETOF public.messages
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT m.*
    FROM public.messages m
   WHERE length(public.testo_per_cercare(trim(p_testo))) >= 2
     AND m.chat_id IN (
       SELECT c.id FROM public.chats c
        WHERE c.worker_id = auth.uid() OR c.employer_id = auth.uid()
     )
     AND NOT coalesce(m.is_system, false)
     AND m.nascosto_il IS NULL
     AND m.content NOT IN ('📷 Foto', '🎤 Vocale')
     AND public.testo_per_cercare(m.content) LIKE
         '%' || replace(replace(replace(public.testo_per_cercare(trim(p_testo)), '\', '\\'), '%', '\%'), '_', '\_') || '%'
   ORDER BY m.created_at DESC
   LIMIT 80;
$$;

REVOKE EXECUTE ON FUNCTION public.cerca_messaggi(text) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.cerca_messaggi(text) TO authenticated;
