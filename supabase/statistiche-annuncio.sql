-- =====================================================================
-- I NUMERI DI UN ANNUNCIO, dalla pubblicazione alla scelta.
-- UNA query, solo letture, non cambia niente. (17 dicembre 2026)
--
-- Si incolla in Lovable («Esegui questa query così com'è e mostrami il
-- risultato»). Per un altro giorno si cambia la data nella prima riga.
-- Prende l'annuncio VERO (niente dati di esempio) di quel giorno in cui
-- qualcuno è stato scelto; gli altri dello stesso giorno li elenca in
-- fondo, per accorgersi se ha preso quello sbagliato.
--
-- Niente nomi e niente testo dei messaggi: solo orari e conteggi.
-- Gli orari vengono da dove il database li scrive: la candidatura, le
-- notifiche «ha risposto» e «ti ha scelto» (nascono nel momento esatto del
-- cambio di stato), i messaggi.
-- ⚠️ Le VISTE sono una per sessione dell'app, non una per persona, e
-- contano anche gli account di prova (chi ha pubblicato no).
-- =====================================================================
WITH g AS (SELECT DATE '2026-12-16' AS giorno),
veri AS (
  SELECT j.* FROM jobs j, g
   WHERE NOT j.is_demo AND (j.created_at AT TIME ZONE 'Europe/Rome')::date = g.giorno
),
j AS (
  SELECT v.* FROM veri v
   ORDER BY EXISTS (SELECT 1 FROM applications a WHERE a.job_id = v.id AND a.status IN ('hired', 'completed')) DESC,
            EXISTS (SELECT 1 FROM applications a WHERE a.job_id = v.id AND a.status = 'accepted') DESC,
            v.created_at
   LIMIT 1
),
cand AS (
  SELECT a.*, row_number() OVER (ORDER BY a.created_at) AS posto,
         p.created_at AS iscrizione,
         (SELECT min(n.creata_il) FROM notifiche n WHERE n.chiave LIKE 'risposta:' || a.id || ':%') AS risposta_il,
         coalesce((SELECT min(n.creata_il) FROM notifiche n WHERE n.chiave = 'scelto:' || a.id),
                  CASE WHEN a.status = 'hired' THEN a.updated_at END) AS scelta_il
    FROM applications a JOIN j ON a.job_id = j.id
    LEFT JOIN profiles p ON p.id = a.applicant_id
),
scelta AS (
  SELECT * FROM cand WHERE status IN ('hired', 'completed', 'accepted')
   ORDER BY (status <> 'accepted') DESC, scelta_il LIMIT 1
),
msg AS (
  SELECT m.created_at, m.sender_id = j.owner_id AS attivita
    FROM messages m JOIN chats c ON c.id = m.chat_id, j, scelta s
   WHERE c.employer_id = j.owner_id AND c.worker_id = s.applicant_id
     AND NOT m.is_system AND m.created_at >= j.created_at
),
durate AS (SELECT ARRAY['Una tantum', 'Giorni', 'Settimane', 'Mesi', 'Continuativo'] AS nomi),
studenti AS (
  SELECT p.id, p.created_at,
         EXISTS (SELECT 1 FROM unnest(p.tags) AS x(tag), durate d WHERE x.tag = ANY (j.tags) AND NOT x.tag = ANY (d.nomi)) AS stesso_ruolo
    FROM profiles p, j
   WHERE p.role = 'worker' AND NOT p.is_demo AND p.eliminato_il IS NULL AND p.is_onboarded
),
righe (n, voce, testo, quando, da) AS (
  SELECT 1, 'annuncio', concat_ws(' · ', j.title, array_to_string(j.tags, ', '), j.price, j.neighborhood), NULL::timestamptz, NULL::timestamptz FROM j
  UNION ALL SELECT 2, 'opzione scelta', j.opzione || coalesce(' (potenziamento mostrato a ' || j.prezzo_potenziamento || ' €)', ''), NULL, NULL FROM j
  UNION ALL SELECT 3, 'pubblicato', '', j.created_at, NULL FROM j
  UNION ALL SELECT 4, 'stato adesso', j.status, NULL, NULL FROM j
  UNION ALL SELECT 10, 'studenti iscritti in quel momento',
         count(*) || ', di cui ' || count(*) FILTER (WHERE st.stesso_ruolo) || ' con questo mestiere nel profilo', NULL, NULL
    FROM j LEFT JOIN studenti st ON st.created_at <= j.created_at
   GROUP BY j.id HAVING count(st.id) > 0
  UNION ALL SELECT 11, 'altri annunci veri sulla mappa in quel momento',
         (SELECT count(*) FROM jobs x WHERE NOT x.is_demo AND x.id <> j.id AND x.created_at < j.created_at AND x.scade_il > j.created_at)::text, NULL, NULL FROM j
  UNION ALL SELECT 20, 'viste (una per sessione)', coalesce((SELECT s.viste FROM statistiche_annunci s WHERE s.job_id = j.id), 0)::text, NULL, NULL FROM j
  UNION ALL SELECT 21, 'aperture della scheda', coalesce((SELECT s.aperture FROM statistiche_annunci s WHERE s.job_id = j.id), 0)::text, NULL, NULL FROM j
  UNION ALL SELECT 30, 'candidature', (SELECT count(*) FROM cand)::text || coalesce(': ' ||
         (SELECT string_agg(k.status || ' ' || k.q, ', ') FROM (SELECT status, count(*) AS q FROM cand GROUP BY status ORDER BY status) k), ''), NULL, NULL FROM j
  UNION ALL SELECT 31, 'orari delle candidature', (SELECT string_agg(to_char(created_at AT TIME ZONE 'Europe/Rome', 'DD/MM HH24:MI'), ', ' ORDER BY created_at) FROM cand), NULL, NULL FROM j
  UNION ALL SELECT 32, 'candidati iscritti dopo la pubblicazione', (SELECT count(*) FROM cand c WHERE c.iscrizione > j.created_at)::text, NULL, NULL FROM j
  UNION ALL SELECT 33, 'prima candidatura', '', (SELECT min(created_at) FROM cand), j.created_at FROM j
  UNION ALL SELECT 34, 'prima risposta dell''attività', '', (SELECT min(risposta_il) FROM cand), j.created_at FROM j
  UNION ALL SELECT 40, 'persona scelta: arrivata per', s.posto || 'ª su ' || (SELECT count(*) FROM cand), s.created_at, j.created_at FROM scelta s, j
  UNION ALL SELECT 41, 'persona scelta: risposta dell''attività', '', s.risposta_il, s.created_at FROM scelta s
  UNION ALL SELECT 42, 'persona scelta: assunta', 'stato ' || s.status, s.scelta_il, j.created_at FROM scelta s, j
  UNION ALL SELECT 43, 'persona scelta: iscritta', '', s.iscrizione, NULL FROM scelta s
  UNION ALL SELECT 50, 'messaggi con la persona scelta',
         (SELECT count(*) || ' (attività ' || count(*) FILTER (WHERE attivita) || ', studente ' || count(*) FILTER (WHERE NOT attivita) || ')' FROM msg), NULL, NULL FROM j
  UNION ALL SELECT 51, 'primo messaggio dell''attività', '', (SELECT min(created_at) FROM msg WHERE attivita), s.risposta_il FROM scelta s
  UNION ALL SELECT 52, 'primo messaggio dello studente', '', (SELECT min(created_at) FROM msg WHERE NOT attivita), s.risposta_il FROM scelta s
  UNION ALL SELECT 53, 'ultimo messaggio prima della scelta', '', (SELECT max(created_at) FROM msg WHERE created_at <= s.scelta_il), NULL FROM scelta s
  UNION ALL SELECT 54, 'cartellino', concat_ws(', ',
         CASE WHEN c.data_inizio IS NULL THEN 'senza data di inizio' ELSE 'data di inizio' END,
         CASE WHEN c.paga_importo IS NULL THEN 'senza paga' ELSE 'paga' END,
         CASE WHEN c.orari IS NULL AND c.giorni IS NULL THEN 'senza orari' ELSE 'giorni o orari' END), NULL, NULL
    FROM cartellini c JOIN scelta s ON s.id = c.application_id
  UNION ALL SELECT 60, 'notifica ' || n.tipo || CASE WHEN n.utente_id = j.owner_id THEN ' (attività)' ELSE ' (studente)' END,
         'push: ' || coalesce(n.push_esito, 'nessun esito') || coalesce(' · letta alle ' || to_char(n.letta_il AT TIME ZONE 'Europe/Rome', 'HH24:MI'), ' · non letta')
           || CASE WHEN n.email_inviata_il IS NOT NULL THEN ' · email' ELSE '' END, n.creata_il, NULL
    FROM notifiche n, j
   WHERE n.chiave = 'candidature:' || j.id
      OR n.chiave IN (SELECT 'scelto:' || id FROM scelta)
      OR n.chiave LIKE (SELECT 'risposta:' || id || ':%' FROM scelta)
  UNION ALL SELECT 61, 'avvisi «lavoro vicino» mandati', (SELECT count(*) FROM notifiche n WHERE n.chiave = 'vicino:' || j.id)::text, NULL, NULL FROM j
  UNION ALL SELECT 70, 'nuovi iscritti quel giorno',
         count(*) FILTER (WHERE p.role = 'worker') || ' studenti, ' || count(*) FILTER (WHERE p.role = 'employer') || ' chi offre', NULL, NULL
    FROM profiles p, g WHERE NOT p.is_demo AND (p.created_at AT TIME ZONE 'Europe/Rome')::date = g.giorno
  UNION ALL SELECT 80, 'altri annunci veri di quel giorno',
         coalesce((SELECT string_agg(v.title || ' ' || to_char(v.created_at AT TIME ZONE 'Europe/Rome', 'HH24:MI'), ', ') FROM veri v WHERE v.id <> j.id), 'nessuno'), NULL, NULL FROM j
)
SELECT voce, concat_ws(' · ', nullif(testo, ''),
         to_char(quando AT TIME ZONE 'Europe/Rome', 'DD/MM HH24:MI'),
         'dopo ' || floor(extract(epoch FROM quando - da) / 3600)::int || 'h '
                 || floor(mod(extract(epoch FROM quando - da)::numeric, 3600) / 60)::int || 'm') AS valore
  FROM righe ORDER BY n, quando;
