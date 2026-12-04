-- =====================================================================
-- DIAGNOSI DELLA SICUREZZA — UNA query, solo letture, non cambia niente.
-- (4 dicembre 2026)
--
-- Si incolla in Lovable: «Esegui questa query così com'è e incolla qui il
-- risultato COMPLETO, tutte le righe, senza riassumere». Non legge NESSUN
-- dato degli utenti: solo le regole del database.
--
-- Le regole VERE, non quelle dei file in `supabase/migrations/`: le prime
-- tabelle le ha create Lovable prima che scrivessimo le migration noi, e
-- il database può non coincidere coi file. Per ogni oggetto:
--   tabella  → RLS accesa o spenta, cosa possono fare l'anonimo (chiunque
--              abbia la chiave pubblica, cioè chiunque apra il sito) e
--              l'iscritto, SE le regole glielo lasciano;
--   vista    → se legge coi permessi di chi guarda o del proprietario
--              (che salterebbe le regole);
--   regola   → per chi vale e la condizione (USING / CHECK);
--   funzione → SECURITY DEFINER (gira coi permessi del proprietario) e chi
--              la può chiamare;
--   bucket   → pubblico o no, limiti di peso e di tipo.
-- =====================================================================
WITH permessi AS (
  SELECT c.oid,
    concat_ws(',',
      CASE WHEN has_table_privilege('anon', c.oid, 'SELECT') THEN 'legge' END,
      CASE WHEN has_table_privilege('anon', c.oid, 'INSERT') THEN 'crea' END,
      CASE WHEN has_table_privilege('anon', c.oid, 'UPDATE') THEN 'modifica' END,
      CASE WHEN has_table_privilege('anon', c.oid, 'DELETE') THEN 'cancella' END) AS anon,
    concat_ws(',',
      CASE WHEN has_table_privilege('authenticated', c.oid, 'SELECT') THEN 'legge' END,
      CASE WHEN has_table_privilege('authenticated', c.oid, 'INSERT') THEN 'crea' END,
      CASE WHEN has_table_privilege('authenticated', c.oid, 'UPDATE') THEN 'modifica' END,
      CASE WHEN has_table_privilege('authenticated', c.oid, 'DELETE') THEN 'cancella' END) AS iscritti
  FROM pg_class c JOIN pg_namespace s ON s.oid = c.relnamespace
  WHERE s.nspname = 'public' AND c.relkind IN ('r', 'v', 'm', 'p')
)
SELECT sezione, oggetto, dettaglio FROM (
  -- 1. Tabelle e viste
  SELECT 1 AS n,
    CASE WHEN c.relkind IN ('v', 'm') THEN 'vista' ELSE 'tabella' END AS sezione,
    c.relname::text AS oggetto,
    concat_ws(' · ',
      CASE WHEN c.relkind IN ('v', 'm')
        THEN CASE WHEN coalesce(array_to_string(c.reloptions, ','), '') LIKE '%security_invoker=true%'
               THEN 'coi permessi di chi legge' ELSE 'coi permessi del PROPRIETARIO' END
        ELSE CASE WHEN c.relrowsecurity THEN 'RLS accesa' ELSE 'RLS SPENTA' END
          || CASE WHEN c.relforcerowsecurity THEN ' (forzata)' ELSE '' END
      END,
      'anonimo: ' || coalesce(nullif(p.anon, ''), 'niente'),
      'iscritti: ' || coalesce(nullif(p.iscritti, ''), 'niente')) AS dettaglio
  FROM pg_class c
  JOIN pg_namespace s ON s.oid = c.relnamespace
  JOIN permessi p ON p.oid = c.oid
  WHERE s.nspname = 'public' AND c.relkind IN ('r', 'v', 'm', 'p')

  UNION ALL
  -- 2. Le regole (RLS), anche quelle dello Storage
  SELECT 2, 'regola',
    pol.schemaname || '.' || pol.tablename || ' — ' || pol.policyname,
    concat_ws(' · ',
      pol.cmd,
      CASE WHEN pol.permissive = 'PERMISSIVE' THEN NULL ELSE 'RESTRITTIVA' END,
      'per ' || array_to_string(pol.roles, ','),
      'USING ' || pol.qual,
      'CHECK ' || pol.with_check)
  FROM pg_policies pol
  WHERE pol.schemaname IN ('public', 'storage')

  UNION ALL
  -- 3. Le funzioni: chi le può chiamare (i trigger non si chiamano a mano)
  SELECT 3, 'funzione',
    f.proname || '(' || pg_get_function_identity_arguments(f.oid) || ')',
    concat_ws(' · ',
      CASE WHEN f.prosecdef THEN 'SECURITY DEFINER' ELSE 'coi permessi di chi chiama' END,
      CASE WHEN f.prorettype = 'trigger'::regtype THEN 'trigger (non si chiama a mano)' ELSE
        concat_ws(' · ',
          CASE WHEN has_function_privilege('anon', f.oid, 'EXECUTE') THEN 'l''ANONIMO può chiamarla' END,
          CASE WHEN has_function_privilege('authenticated', f.oid, 'EXECUTE') THEN 'gli iscritti possono chiamarla' END,
          CASE WHEN NOT has_function_privilege('anon', f.oid, 'EXECUTE')
                AND NOT has_function_privilege('authenticated', f.oid, 'EXECUTE') THEN 'solo il server' END)
      END)
  FROM pg_proc f
  JOIN pg_namespace s ON s.oid = f.pronamespace
  WHERE s.nspname = 'public' AND f.prokind = 'f'
    AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = f.oid AND d.deptype = 'e')

  UNION ALL
  -- 4. I bucket dello Storage
  SELECT 4, 'bucket', b.id::text,
    concat_ws(' · ',
      CASE WHEN b.public THEN 'PUBBLICO (chiunque col link)' ELSE 'privato (link firmati)' END,
      'peso massimo ' || coalesce(b.file_size_limit::text || ' byte', 'nessuno'),
      'tipi ' || coalesce(array_to_string(b.allowed_mime_types, ','), 'tutti'))
  FROM storage.buckets b

  UNION ALL
  -- 5. I trigger, per sapere quali protezioni ci sono davvero
  SELECT 5, 'trigger', t.tgrelid::regclass::text || ' — ' || t.tgname,
    pg_get_triggerdef(t.oid)
  FROM pg_trigger t
  JOIN pg_class c ON c.oid = t.tgrelid
  JOIN pg_namespace s ON s.oid = c.relnamespace
  WHERE s.nspname = 'public' AND NOT t.tgisinternal
) righe
ORDER BY n, oggetto;
