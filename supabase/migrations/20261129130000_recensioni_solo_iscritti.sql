-- =====================================================================
-- LE RECENSIONI SI LEGGONO SOLO DA DENTRO L'APP (29 novembre 2026)
--
-- Dal controllo di sicurezza di Lovable («Anyone can read every record in
-- reviews»), verificato da fuori: con la sola chiave pubblica (che sta nel
-- codice dell'app, quindi è di tutti) e SENZA account, una GET a
-- /rest/v1/reviews restituiva tutte le recensioni (206, 10 righe): testo,
-- voto, chi le ha scritte e per chi. La policy «Anyone can view reviews»
-- (gennaio) era USING (true) per tutti i ruoli, `anon` compreso.
--
-- Ora le legge chi è iscritto, come i profili (agosto): servono al profilo
-- pubblico di un'attività, che si vede solo da dentro l'app.
--
-- ⚠️ Gli altri due avvisi dello stesso controllo NON vanno «sistemati»:
--   • `profiles` leggibile da ogni iscritto è voluto (profili pubblici,
--     nomi in chat, chi offre un annuncio). I dati privati stanno in
--     `profili_riservati`, che legge solo il proprietario. Restringerlo a
--     `auth.uid() = id` romperebbe mappa, chat e profili.
--   • `quartieri` sono i centri dei quartieri di Genova: dati pubblici.
--
-- Rieseguibile. Nessun codice dipende da lei: si applica quando si vuole.
-- =====================================================================

DROP POLICY IF EXISTS "Anyone can view reviews" ON public.reviews;
DROP POLICY IF EXISTS "Gli iscritti leggono le recensioni" ON public.reviews;
CREATE POLICY "Gli iscritti leggono le recensioni"
  ON public.reviews FOR SELECT TO authenticated USING (true);

REVOKE SELECT ON public.reviews FROM anon;
