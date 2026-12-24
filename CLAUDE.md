# Politask — Memoria di progetto

> Letto automaticamente a ogni avvio nella cartella del progetto. È la memoria
> persistente: va aggiornato quando cambia lo stato del lavoro o quando si
> impara qualcosa che costerebbe tempo riscoprire.

---

# 1. Che cos'è Politask, e perché

**Il posto dove a Genova si incontrano chi offre un impiego e chi lo cerca**:
bar, negozi, attività e privati da una parte, persone in cerca di lavoro
dall'altra. Impieghi di ogni durata, da una sola serata a un posto
continuativo, e ognuno con la stessa dignità: in questa app non esiste un
«lavoretto». L'esperienza è **mobile-first e centrata sulla mappa**: apri
l'app e vedi *dove* c'è da lavorare, non una lista.

Il pubblico da cui si parte sono gli studenti universitari genovesi, Gen Z: da
lì discendono la navigazione a swipe, la bottom bar, i drawer, e il tono:
diretto, senza gergo da risorse umane. Ma l'app è aperta a chiunque cerchi un
impiego, per qualunque ragione lo cerchi: i testi non devono dare per scontato
chi c'è dall'altra parte, né far sembrare piccolo il lavoro che si offre.

Il nome gioca su due piani: **poli-** come molteplicità, e il **polpo** —
intelligenza pratica, tentacoli che arrivano dappertutto. È anche un animale
che a Genova significa qualcosa.

**Sistema a due ruoli**, presente ovunque nel codice: **worker** (arancio) e
**employer** (blu). Non è solo un colore: cambiano campi, schermate, testi e
permessi.

## Direzione estetica

**Hand-drawn ma pulito.** Non "sciatto per sembrare umano": i tratti sono
disegnati a mano da Tommaso in Illustrator, ma il sistema sotto è rigoroso.
Palette morbida, icone e illustrazioni custom, niente stock.

Il modello mentale è **inchiostro su cartoncino avorio**, non "UI su bianco".
Vedi la sezione 5.

---

# 2. Come si lavora qui

Tommaso è **già esperto di Adobe** (Illustrator quotidiano, After Effects in
pipeline) e disegna lui gli asset. Il ruolo di Claude è: capire il vincolo
tecnico, tradurlo in una specifica disegnabile, montare, e dire onestamente
quando qualcosa non funziona.

**Dal 4 ottobre 2026 il progetto si lavora in Claude Code** (prima in Cowork).

**Preferenze esplicite:**

- **Critica diretta, non validazione.** Se una cosa non va, dirlo e spiegare
  perché — meglio se con un numero.
- **Pianificazione per fasi**, con piani precisi prima di partire.
- **Iterazione visiva round-by-round** su logo, icone, componenti.
- Commit message **in italiano**, stile `tipo: descrizione` (`fix:`, `feat:`,
  `chore:`).

**Metodo di revisione (settembre 2026 in poi).** Si va **schermata per
schermata**. Tommaso manda uno screenshot annotato:

- **testo rosso senza punto interrogativo** = decisione presa, si esegue;
- **testo rosso con punto interrogativo** = dubbio, e vuole un parere
  argomentato basato su principi di UI/UX e su cosa fanno le app di successo,
  non un "come preferisci".

Ha chiesto esplicitamente di **non assecondare**: se una sua proposta ha un
difetto, va detto (è successo col pin coi prezzi — proposta mia, bocciata da lui
con un'obiezione giusta che non avevo considerato).

## ⚠️ Lezioni di metodo pagate care

Sono qui perché sono costate ore, non per completezza.

1. **Verificare col comando giusto.** Un comando che esce in silenzio non è una
   conferma finché non lo si è visto fallire almeno una volta. Vedi il typecheck
   in §3.
2. **Giudicare alla scala d'uso.** La texture è stata tarata a zoom 4×, dove
   tutto sembra plausibile. Le anteprime vanno generate a **390px reali**.
3. **Rinominare gli asset quando cambiano.** Il browser mette in cache per URL:
   un file sostituito senza cambiare nome fa sembrare che non succeda niente.
   Da qui `logo-*-v2.svg`, `shinjo-v1.woff2`.
4. **Fermarsi dopo il secondo tentativo fallito** e chiedersi se lo strumento è
   sbagliato, invece di tarare parametri. Sulla texture ci sono voluti cinque
   giri per arrivare a "non serve".
5. **Gli script di sostituzione vanno verificati rileggendo il file.** Due
   guardie sbagliate hanno stampato "✓" senza fare niente → crash in locale.
6. **Leggere il valore vero invece di dedurlo.** Il callback di Google l'avevo
   dedotto dal pannello Lovable: era sbagliato, e bastava leggere la barra degli
   indirizzi.
7. **Un valore di ripiego può essere una scrittura distruttiva.** `?? "worker"`
   sembrava innocuo e sovrascriveva il ruolo vero (§9).
8. ⚠️ **Un'anteprima con dati finti non deve MAI toccare oggetti globali.**
   Il 22–23 ottobre le anteprime della chat e del profilo sostituivano
   `window.fetch` per rispondere con dati finti, e lo facevano **al livello
   del modulo**. Ma l'anteprima era importata in `App.tsx`, quindi quel codice
   girava appena si apriva l'app, su qualunque pagina: per Tommaso, entrato
   col suo account worker, il profilo era «Masetto», gli annunci veri erano
   spariti dalla mappa, le recensioni pure. Il database non è mai stato
   toccato (la sostituzione inghiottiva anche le scritture) e cancellare i
   file non bastava: nelle schede già aperte la sostituzione restava in
   memoria fino a un ricaricamento completo. Regola: i dati finti si mettono
   nella **cache di react-query** o in un **Provider** dentro il componente
   dell'anteprima, mai in `window`, `fetch`, `localStorage` o simili; e se
   proprio serve intercettare la rete, dentro un `useEffect` del componente,
   rimettendo l'originale nel cleanup.
10. ⚠️ **Dopo un SQL in Lovable, aspettare il SUO commit su GitHub prima di
   pushare.** Lovable registra la migration (drizzle + types.ts) con commit
   che tiene da sé per un po': il 25 ottobre il `git pull` non li vedeva
   ancora, il push li ha scavalcati e Lovable ha dovuto ripristinarli su un
   ramo `lovable-sync`, poi unito a mano. Al merge `types.ts` si fonde in
   silenzio con campi DOPPI: il typecheck lo prende, si tiene il file di
   Lovable.
11. ⚠️ **Provare alla DENSITÀ vera, non solo alla larghezza.** Il Pixel ha
   2,625 pixel per punto: un difetto che cade «a metà pixel» (le giunture
   delle sagome in PNG, §6) a 2× e 3× non esiste e lì è un'impalcatura di
   linee. Le prove con Playwright/Chrome: `deviceScaleFactor: 2.625`.
12. ⚠️ **Ogni flusso che si cambia va riprovato per intero, accesso
   compreso.** Il 7 novembre la nuova `PageTransition` è passata da tutte le
   prove di navigazione e ha bloccato l'accesso (§25.4): nessuna prova
   passava dalla pagina di login a una scheda. Il banco per il cambio
   account si monta come in §25.7.
13. ⚠️ **Un bottone nuovo si prova TOCCANDOLO, non solo i pezzi dietro.**
   L'11 novembre la prova delle notifiche è stata collaudata sul database
   (PGlite) e sul service worker, non il bottone: staccava `supabase.rpc`
   dal client per aggirare i tipi (`const rpc = supabase.rpc`), dentro `rpc`
   `this` era vuoto, TypeError, e con `finally` senza `catch` l'errore
   spariva. Tommaso: «non c'è scritto nulla sotto». Regole: un metodo del
   client si chiama SEMPRE sul client; ogni azione asincrona con un
   `catch` che mostra l'errore; e il giro si prova sul banco col tocco vero.
14. ⚠️ **Un registro deve scrivere PRIMA, non a cose fatte.** Il 14
   dicembre la riga dell'apertura si scriveva al primo disegno (o dopo
   15 s): l'apertura peggiore, quella in cui il codice non partiva mai, non
   ha lasciato nessuna traccia. Ora la prima riga la scrive la pagina stessa,
   prima del codice (§17).
9. **`git pull --rebase` prima di ogni push.** Lovable committa da solo sullo
   stesso `main` (§12): pushare senza prima riallinearsi vuol dire farsi
   rifiutare il push, o peggio fare un merge che riporta indietro un suo fix.
   ⚠️ Fino a settembre la regola era «niente comandi git da parte di Claude»,
   ma era un limite dell'ambiente **Cowork**: lì `git status` lasciava un
   `.git/index.lock` che il sandbox non riusciva a cancellare, e ha bloccato due
   commit. In Claude Code quel problema non c'è e git si usa normalmente.

---

# 3. Stack e comandi

- **Frontend**: React 18 + TypeScript + Vite 5 (SWC)
- **UI**: Tailwind 3 + shadcn/ui (Radix) + `lucide-react` (in via di sostituzione
  con le icone custom)
- **Animazioni**: `framer-motion`, `canvas-confetti`
- **Mappa**: `mapbox-gl` + `react-map-gl`, token via edge function
  `get-mapbox-token`; `supercluster` per le zone (§6)
- **Backend**: Supabase (auth, Postgres, RLS, edge functions, Storage)
- **Data**: `@tanstack/react-query` · **Form**: `react-hook-form` + `zod`
- **Routing**: `react-router-dom` v6
- **Piattaforma**: **Lovable**, con commit automatici bidirezionali sul repo
- **Drizzle** (`drizzle-kit`, `drizzle-orm`, `postgres`, `drizzle.config.ts`):
  **aggiunto da Lovable** a ottobre 2026 per registrare le migration che
  applica (§13). Non lo usa il codice dell'app. ⚠️ Lovable aggiorna solo
  `bun.lock`, non `package-lock.json`: dopo un suo commit che tocca le
  dipendenze, `npm i` in locale.

```sh
npm i
npm run dev      # → http://127.0.0.1:8080   (vedi §10: NON localhost)
npm run build
npm run lint
```

## ⚠️ TYPECHECK — il comando ovvio non controlla niente

```sh
npx tsc --noEmit                       # ❌ compila ZERO file, esce in silenzio
npx tsc -p tsconfig.app.json --noEmit   # ✅ questo
npx tailwindcss -i src/index.css -o /dev/null   # il CSS il typecheck non lo vede
```

`tsconfig.json` ha `"files": []` e solo `references`. Quel silenzio è stato letto
come "tutto a posto" per ore, e sono passati due errori veri: un componente usato
senza import (crash della sezione Messaggi) e un `e.target` inesistente nei tipi
di react-map-gl.

---

# 4. Struttura

```
src/
  pages/          Index (mappa), Lista, Annunci, CreateJob, Messaggi, Profilo,
                  PublicProfile, Settings, EditProfile, Auth, ScegliRuolo,
                  Onboarding, NotFound
  components/
    map/          InteractiveMap, SearchBar, JobDetailsSheet,
                  EmployerJobsDrawer, EmployerGroupMarker, LocationMiniMap
    layout/       Header, MainLayout, PageTransition (solo i dettagli), BottomNav,
                  Schede (le pagine con la barra, montate una volta: §25),
                  SplashScreen (§17)
    bacheca/      employer: Bacheca, CartellinoCard, SchedaCartellino,
                  AggiungiCartellino, PromemoriaScadenza, SagomaCartellino ·
                  worker: BachecaWorker, LavoroCard, SagomaNegozio (§16)
    chat/         MessageBubble (§18)
    applications/ jobs/ profile/ onboarding/ reviews/ tags/ skeletons/
    auth/ icons/  ui/ (shadcn)
  hooks/          useAppTheme (dual-theme), useAuth, useChats, useJobs,
                  useCartellini, useLavoriWorker, useMisure, useMapboxToken,
                  useScheda (attiva/visibile, §25), useProfiloPubblico
  contexts/       UserContext (role: worker | employer) — il profilo dell'utente
                  sta QUI, già in memoria: non rileggerlo nelle pagine (§12)
  lib/            dates.ts, tagColors.ts, percorsoAccesso.ts, jobIcons.ts,
                  bacheca.ts (azioni e regole della bacheca, §16),
                  tratto.ts + formaCartellino.ts + formaNegozio.ts (le sagome
                  calcolate), recensione.ts (aprire la recensione a richiesta),
                  foto.ts (foto ridimensionate in upload e in lettura, §25)
  integrations/   supabase/ (client, types generati), lovable/ (auto-generato)
  assets/         politask-logo-animato.json — il Lottie dello splash (§17)
supabase/
  migrations/     SQL + RLS — le versioni COMMENTATE, scritte da noi
  functions/get-mapbox-token/
drizzle/
  migrations/     quello che Lovable ha davvero eseguito (§13)
public/
  images/cornici/ le sagome e i bordi disegnati (§6)
  fonts/          shinjo-v1.woff2 / .woff  (§13)
brand/            audit, specifiche disegni, guide, strumenti HTML
```

Rotte con bottom nav (`TAB_ROUTES` in `App.tsx`): `/ /lista /annunci /messaggi
/profilo`. Tutte tranne `/auth` sono dietro `ProtectedRoute`.

⚠️ **`PageTransition` mette `pb-16`** sulle pagine con tab: lo spazio per la
bottom nav è già riservato lì. Non ricompensarlo altrove — è successo due volte
con l'attribuzione Mapbox, finita a metà schermo.

⚠️ **`MainLayout` mette `overflow-hidden`**: una pagina con `min-h-screen` viene
**tagliata** invece di scorrere, e il bottone in fondo diventa irraggiungibile.
Le pagine lunghe usano `h-full overflow-y-auto` (Onboarding, ScegliRuolo).

---

# 5. Design system — la palette CARTA

Token in `src/index.css`, dual-theme in `src/hooks/useAppTheme.tsx`.

Le superfici sono **carta** (fondo) e **foglio** (le card, appena più chiare);
la gerarchia la fa il **bordo**, non un salto di tono. Il "nero" è un **bruno**.

| Token | Valore | Uso |
|---|---|---|
| `--paper` | `#F4EEE2` | fondo app |
| `--paper-sheet` | `#FAF5E9` | card |
| `--paper-sunken` | `#E8E1D1` | incavi, tab inattive |
| `--paper-line` | `#DACFB8` | bordi CSS da 1px |
| `--paper-edge` | `#9C8B74` | il filo **disegnato** delle card, 1,1px |
| `--field` | `#F7E7D6` / `#E4EBF5` | fondo dei campi, **segue il ruolo** |
| `--ink` | `#382D24` | testo — 11,6 su carta |
| `--ink-soft` | `#746759` | testo secondario — 4,9 |

## ⚠️ LA REGOLA CHE SPIEGA TUTTO IL RESTO

**Arancio e blu di brand sono pastello e non reggono testo bianco.** Bianco su
arancio = **2,07:1** (serve 4,5); bianco su blu = **3,03**. Con `--ink` sopra
danno **6,45** e **4,41**.

- colori pieni → **campiture con testo scuro**
- per testo e tratti sottili esistono `--brand-orange-ink` `#A7531B` (4,66) e
  `--brand-blue-ink` `#355D8D` (5,86)
- le campiture blu che portano testo o icone usano **`--employer-700`** `#4075B5`
  (bianco: 4,74), **non** il pastello

⚠️ **Nessuna scelta di fondo risolve il problema.** Desaturando la crema il
contrasto passa da 1,89 a 1,84. Provato anche a **scurire** il fondo (86%): il
margine tagliato delle card si vedeva, ma la carta si avvicinava in luminanza
all'arancione e i due si impastavano. È la luminanza dei colori di brand.
**`--paper` non si tocca.**

## 🧪 Esperimento in corso: la gerarchia SCURA (23 ottobre)

Tommaso: gli piacciono gli inchiostri di ruolo (`#A7531B`, `#355D8D`) e ha
chiesto di provare a **invertire la gerarchia**: pieni scuri col foglio
sopra (4,95 e 6,22:1), pastello come evidenza. Un interruttore solo:
`data-gerarchia="scura"` su `<html>` in `index.html` (toglierlo = si torna
com'era). Token in `index.css` («la gerarchia»): `--su-ruolo`,
`--evidenza-*`, `--su-evidenza`, `--letto-su-worker`, e `--secondary`
(l'ambra: barra in basso, «Registrati»). Ciò che è un FILE col colore
dentro ha la sua copia scura: il logo (`logo-*-scuro-v1.svg`, scelto da
`srcLogo` in `lib/gerarchia.ts`) e il tratto del campo attivo
(`bordo-campo-attivo*-scuro-v1.svg`, girato nel CSS). ⚠️ Avevo escluso i
profili leggendo «tieni i profili così» come «lasciali chiari»: voleva dire
che lì gli scuri sono GIÀ i colori principali. Rotellina e freccia del
profilo pubblico restavano pastello. Esclusione tolta. ⚠️ Non è
un'inversione pura: testi e icone su carta restano scuri, il pastello come
testo non si legge. Il Lottie dello splash è scuro anche lui dal 7 dicembre (§17).
**Committata e pushata il 24 ottobre** come base («si parte da qui»).

⚠️ **Google e Apple in Auth sono `ghost`, SENZA contorno**: a schermo non
l'hanno mai avuto (la classe c'era, ma senza `relative` il disegno non si
vedeva). Quando il contorno è diventato di serie sugli `outline` è comparso
anche lì, e Tommaso non l'aveva chiesto.

## Il bug ricorrente numero uno

**Il fondo segue il ruolo, il testo no.** Successo su: pulsante indietro, icona
mail in Impostazioni, marker della mappa, punta del pin, badge del gruppo, pin
del LocationPicker, tessere dei ruoli, sottotitolo e bottone in Onboarding.

Il sintomo è sempre lo stesso: `text-primary-foreground` (che è l'inchiostro)
su un fondo `employer-700` → nero su blu scuro. Quando si tocca un componente,
vale la pena controllare che la coppia fondo/testo segua entrambe il ruolo.

Aggiunti a settembre: la **freccia di invio** in Messaggi (`bg-employer-700`
scritto a mano, testo lasciato al `variant` → freccia bruna su blu) e lo stato
**evidenziato dei marker**, che è lo stesso difetto al rovescio — tratto da 3px
e icona in `primary`, cioè l'arancio pastello a **1,9:1** su `bg-card`, e
arancione anche in un'app blu.

**La regola pratica**: non scrivere `bg-<colore-ruolo>` in un `className`.
`theme.btnFilled` porta la coppia fondo+testo insieme ed è l'unico modo di non
rifare questo errore; sui fondi chiari vanno gli inchiostri
(`primary-strong` / `employer-800`), mai i pastelli.

## ⚠️ Il blu non è un colore libero: i tag di durata

I tag sono di due famiglie — **ruolo** ("Cameriere") e **durata** ("Una
tantum"). La durata era **blu**, e il blu in questa app è l'identità
dell'employer: un worker si trovava sulla stessa riga un chip arancione e uno
blu, cioè tutti e due i colori di ruolo insieme, su una schermata dove il blu
significa «l'altra parte». Una dimensione tassonomica si era presa un colore che
nel sistema ha già un significato.

Ora la distinzione la fa la **superficie**, non la tinta (`lib/tagColors.ts`):

| Famiglia | A riposo | Selezionato |
|---|---|---|
| Ruolo | `bg-accent` + `accent-foreground` — **segue il ruolo** | pieno di ruolo |
| Durata | `bg-paper-sunken` + `text-ink` — **10,3:1** | `bg-ink text-paper` |

Effetto collaterale utile: i chip adesso leggono uguale nei due temi, mentre
prima il blu restava blu anche in un'app tutta arancione.

## Stati = inchiostri, non semafori

Non seguono il dual-theme: un errore è terracotta per tutti.

| Stato | Token | Prima era |
|---|---|---|
| Assunto | `--success` `#337154` | `#22C55E` (1,87) |
| Rifiutato | `--danger` `#AD3E2A` | `#EF4444` |
| In attesa | `--warning` `#A57727` | `#FFC105` (1,45) |
| Concluso | `--neutral` `#8C7D69` | `#6B7280` freddo |

**`ui/StatusBadge.tsx` è la sorgente unica.** Regola: **pieno forte** = attivo,
**pieno tenue** = in sospeso o concluso. Erano a contorno, ma un filo da 1px
accanto a una card tagliata a mano era la cosa più "fatta col CSS" della
schermata: convertiti ai fondi `-soft`.

## Tipografia

- **Shinjo** (hand-drawn, un peso solo) su **titoli, etichette dei form e
  bottoni**. Mai sotto i ~18px: l'irregolarità diventa rumore.
- **Outfit** per il testo di lettura. ⚠️ Provato **Gabarito** al suo posto e
  riportato indietro: vince come display, ma sul testo minuto è meno neutro.
- Classi: `.titolo-sezione`, `.titolo-vuoto`, `.titolo-mini`, e
  `.nome-chat` per i nomi nelle chat (lista, testata, «Cerca nelle chat»).
- ⚠️ **Shinjo arriva da solo SOLO a `h1`–`h6` e `label`** (regola globale
  in `index.css`): cambiando il tag cambia il carattere senza che nessuno lo
  decida. Il nome nella testata della chat era un `h2`; il 23 ottobre è
  diventato un bottone e per sei settimane è stato Outfit (Tommaso, 7
  dicembre: «perché il nome è diventato Outfit?»). Dove Shinjo è una scelta,
  va una classe, non il tag.
- `font-synthesis: none` — con un peso solo, il finto grassetto imbratta.

## Altre regole

- **Niente colori Tailwind grezzi** (`orange-500`) né hex nei componenti. Solo
  token o `useAppTheme()`. ⚠️ Le varianti direzionali sfuggono ai grep:
  `border-t-employer` non compare cercando `border-employer`.
- Ombre **brune, corte, strette**. Il nero sfocato faceva sembrare le card
  rettangoli sospesi invece che fogli appoggiati.
- **Texture/grana: NO, decisione chiusa.** Cinque tentativi documentati nel
  commento in `index.css`. Il gancio `--grana` resta ma è `none`.
- `.card-tilt` sul contenitore di una lista, `.tilt-l`/`.tilt-r` sulla singola
  card: rotazione minima alternata. È una `transform` (GPU) e rispetta
  `prefers-reduced-motion`.

---

# 6. Le sagome disegnate — il cuore visivo

Tommaso disegna in Illustrator, Claude monta con **ritaglio a 9 sezioni**: i
quattro angoli restano in scala uniforme, solo le bande centrali si allungano.
**Un disegno copre tutte le larghezze.**

| File | Tavola | Dove |
|---|---|---|
| `sagoma-bottone.svg` | 323×99, pillola | bottoni pieni |
| `sagoma-chip.svg` | 161×49, pillola | chip, tag, badge di stato |
| `sagoma-tag.svg` | 120×100 | tessere quadrate con icona |
| `sagoma-quartiere.svg` | 250×56 | righe larghe e basse |
| `sagoma-card-{a,b,c,d}.svg` | 360×121 | oggi solo `.sagoma-foto` (le card: `CartaCard`, sotto) |
| `bordo-card-{a,b,c,d}.svg` | 360×121 | non più usati (erano il filo delle card) |
| `bordo-bottone.svg` | 323×99 | contorno dei bottoni **vuoti** |
| `bordo-campo*.svg` | 250×56 | tratto dei campi, riposo e attivo |
| `linea-divisoria.svg` | 241×3,5 | separatori |

## ⚠️ LA CARD È UN COMPONENTE: `CartaCard` (dal 18 novembre)

`.material-card` NON ESISTE PIÙ (tolta dal CSS). Tommaso: «le card devono
essere carta». La sagoma a 9 sezioni stirava la banda centrale dei lati e il
tremolio diventava un'onda molle; nessuno spessore. Ora ogni card è
`<CartaCard seme=…>`: contorno CALCOLATO sulla misura vera (`formaStampa`, lo
stesso tratto, su tutti i lati) + SPESSORE (la stessa forma 1,6 px più in
basso in `paper-line`). Angoli 20 (provati 12, 14 ± 2 e 20 a misura di
telefono: la differenza quasi non si vede, il «carta» lo fanno bordo e
spessore — scelta chiusa con Tommaso).
- `seme`: l'id dell'oggetto (in una lista ognuna diversa), o un nome fisso.
- `come="button"` per le card che sono bottoni.
- `fondo="fill-…"` per le card colorate (le tessere dei ruoli scelte, le
  opzioni dell'annuncio scelte). ⚠️ MAI `bg-…`: il disegno lo copre.
- `ritaglia` per le card con righe che toccano il bordo e si colorano
  premendole (Impostazioni, notifiche, il menu della pressione lunga):
  `clip-path` su forma + spessore, filo a 2,2 (ne resta la metà). ⚠️ Mai
  `overflow-hidden` su una CartaCard: taglierebbe lo spessore in basso.
- Il disegno è un SVG a `-z-10` in un contesto `isolate`; nessun `filter`.
- Dentro un `Foglietto` funziona (inoltra il ref e lo stile).
- La finestra di modifica annuncio (`EditJobDialog`) è tornata un Dialog
  normale: una card come finestra non ha senso.
- L'evidenza dell'annuncio potenziato è solo la TESSERA (non più il bordo
  arancio `card-evidenza`, tolto anche dal CSS; i PNG `bordo-card-*-evidenza`
  restano nel repo, non usati).

Le **foto** (carosello del profilo, griglia della gallery) non hanno un file
proprio: `.sagoma-foto` rilegge `sagoma-card-a.svg`, e `.sagoma-foto-b` la `c`
per alternare nelle griglie. Un secondo disegno solo per le foto darebbe due
angoli diversi a due oggetti che stanno uno sotto l'altro nella stessa
schermata. ⚠️ Sulle foto la maschera **è** il contenitore: niente `border`,
niente `rounded-*`, niente ombra.

⚠️ La maschera taglia anche l'**anello di focus** (è un `box-shadow`). Nella
griglia della gallery la maschera sta sul div interno e il focus sul bottone
esterno, se no il bersaglio da tastiera sparisce.

## Le FINESTRE sono un CARTELLO APPESO (dal 3 dicembre)

Tommaso: le finestre a metà schermo (Dialog, AlertDialog) erano «un
rettangolo non personalizzato» — quello di shadcn, bordo dritto da 1 px,
largo quanto lo schermo. Ora `ui/Cartello.tsx`, montato DENTRO
`ui/dialog.tsx` e `ui/alert-dialog.tsx`: tutte le finestre lo prendono.
- Carta di `CartaCard` (`formaStampa`, angoli 20, spessore 1,6), margini 16
  px, il FORO in alto al centro con l'anello del cartellino della bacheca,
  UNO spago (Tommaso: «2 sembra cartello», cioè un'insegna) che sale oltre il
  bordo dello schermo, in `paper-line` perché passa sul velo scuro.
  Lo spago e non lo scotch: lo scotch dice «attaccato, fisso»; la finestra
  arriva, chiede e se ne va.
- Lo spago è LEGATO (Tommaso: «non sembra legato, va in giù, è troppo
  dritto»): mosso piano (onda lunga ±1,3 px, dritto vicino al nodo), un
  nodino appena SOPRA la carta e da lì un cappio attorno alla parte alta
  dell'anello — un capo davanti che entra nel foro, uno dietro la carta che
  si vede sopra il bordo e attraverso il foro. Un nodo SULLA carta sembrava
  una perlina.
- ⚠️ FLUIDO, non a scatti (`index.css`, «IL CARTELLO APPESO»). La prima
  versione a 12 pose al secondo: «scattoso, non stop motion». Lo stop motion
  regge su pose piccole sul posto (puntina, scotch, post-it); una caduta
  lungo tutto lo schermo in 4 pose sono salti da 500 px e si legge come lag.
  Calato dall'alto (560 ms, si allunga un filo in fondo allo spago),
  oscilla e si smorza (1,3 s, 1,5° al massimo); chiudendo lo TIRANO SU:
  strattone corto, poi via sempre più veloce (460 ms), ondeggiando. Il velo
  sfuma negli stessi tempi.
- ⚠️ **Una finestra che si chiude SMONTANDOSI sparisce di colpo**: era il
  «quando esce è buggato». L'avviso dei documenti, i promemoria e la
  recensione toglievano la finestra dall'albero (`return null`) invece di
  `open={false}`, e Radix non ha più niente da far uscire. Ora si chiude con
  `open={false}` e si smonta dopo `dopoUscita` (`ui/Cartello`,
  `USCITA_CARTELLO`). Un contenuto che dipende da uno stato messo a null
  alla chiusura (la domanda del cartellino, il titolo in «Elimina
  annuncio») resta scritto con `useUltimoAperto`. Una finestra nuova va
  scritta così. Misurato: uscita in 28 fotogrammi, testo sempre dentro.
- ⚠️ Il contenitore di Radix è TUTTO lo schermo e non prende tocchi:
  `pointer-events: none` nello STILE, perché Radix scrive `auto` da sé e lo
  stile passato vince. Così il tocco fuori arriva al velo e chiude come
  prima (AlertDialog: resta aperta, come deve).
- ⚠️ Discesa e salita sul contenitore, oscillazione sul cartello: Radix
  aspetta la fine dell'animazione d'uscita solo sul SUO elemento.
- ⚠️ Il perno `50% calc(50% − 50dvh)` vale perché il cartello è centrato in
  verticale nel contenitore alto quanto lo schermo.
- ⚠️ **I LIVELLI** (23 dicembre): barra in basso 49 · pagine, chat, schede 50 ·
  schede aperte dalla chat (`sopraChat`) 70 · TUTTE le finestre 80 · foto a
  tutto schermo 82 · chiamata 83 · schermate dei documenti 85 · testi legali e timbri 90.
  `Dialog` era stato alzato a 80, `AlertDialog` era rimasto a 50: dalla scheda
  aperta in chat «Ho finito», «Assumi» e «Togli dalla bacheca» comparivano
  SOTTO la scheda, e lo schermo restava bloccato (Tommaso, dal telefono).
  Una finestra si prova da OGNI posto da cui si apre, guardando con
  `elementFromPoint` se il bottone è quello che il dito tocca: contare che
  esista non basta.
- Il `className` passato a `DialogContent` va al cartello. La galleria foto
  usa `aTuttoSchermo` (niente cartello).
- Provato sul banco col tocco vero: informativa (tocco fuori, «Ho capito»),
  Elimina account (fuori resta, «Annulla» chiude), le 11 pose a scatti.

## Le due forme piccole: il CERCHIO IMPERFETTO e la TESSERA (dal 20 ottobre)

Nate nella scheda del lavoro del worker, piaciute a Tommaso, estese al resto.

**Cerchio imperfetto — TUTTI gli avatar** (`ui/avatar.tsx` →
`hooks/useCerchioImperfetto` → `lib/formaCerchio.ts`). Un cerchio a mano con
lo stesso tratto delle sagome della bacheca (vertice ogni ~5,5 px, ±0,5 px;
lo scarto si riduce sotto i 40 px), calcolato dal diametro vero e applicato
con `clip-path: path()`. Prop **`seme`** sull'`Avatar`: in una lista ognuno
il suo (l'id della persona), se no tremolano tutti uguali.

- ⚠️ **Non `.sagoma-foto`**: quella ha angoli da 28 px e su 56 px sembra un
  cerchio solo perché i quattro angoli si toccano; da 80 px in su diventa un
  quadrato smussato. Verificato a 16, 44, 56, 80 e 128 px.
- ⚠️ **Niente `border`, `ring`, `shadow` sugli avatar**: il ritaglio li taglia
  a tratti. Tolti da Profilo pubblico (bordo bianco + ombra), Annunci, scheda
  annuncio, drawer dei gruppi, anteprima chat (anello di pressione).
- Il disegno `sagoma-cerchio.svg` che si aspettava da Tommaso **non serve
  più**; resta una possibilità se si vuole un tracciato disegnato invece che
  calcolato.

**Tessera — i contenitori di icone** (`ui/Tessera.tsx`: `Tessera` bottone,
`TesseraIcona` solo disegno, `TesseraIndietro` la freccia; misure `md` 48 e
`lg` 56). È `.sagoma-tag` su un quadrato PICCOLO: gli angoli del disegno sono
da 33 px, su 48–56 non ci stanno (33+33 = 66), il browser li riduce e il
quadrato diventa un «sasso». ⚠️ Sopra ~66 px compaiono i lati dritti: per
questo le misure sono solo due.

- ⚠️ **Classe `.sagoma-tessera`, non `.sagoma-tag`** (7 novembre): col 9
  sezioni i quattro angoli si toccano al CENTRO, e sul Pixel le giunture si
  vedevano come una croce sottile sull'icona («una griglia strana»).
  `sagoma-tessera-v1.svg` sono i quattro angoli di sagoma-tag già accostati
  (sovrapposti di 0,6): stessa forma, una maschera sola (`mask-image`).
- ⚠️ **Colori: PIENO CHIARO del ruolo + icona in INCHIOSTRO** (`bg-primary` /
  `bg-employer` + `text-ink`), come i giorni selezionati nella scheda lavoro.
  Prima era fondo `accent` con l'icona in `primary-strong` (`#A7531B`):
  Tommaso ha visto due arancioni nella stessa scheda e ha chiesto «tutto tono
  worker chiaro». L'arancio chiaro non può stare sull'icona (su accent ~1,6:1,
  sparisce), quindi va sul fondo. Inchiostro su arancio 6,45, su blu 4,41.
- **Una sola freccia indietro in tutta l'app**: `TesseraIndietro`, senza
  scritta. Erano sei diverse (chat, profilo pubblico con «Indietro» a pillola,
  Impostazioni, Modifica profilo, Crea annuncio, dettaglio Annunci). Resta a
  parte solo «Torna indietro» nella pagina d'errore del profilo, che è un
  bottone d'azione, non navigazione.
- **Invio in chat**: tessera con `InvioIcon` (con `Loader2` +
  `classeIcona="animate-spin"` durante l'invio), per worker ed employer.
- **Ruoli in MODIFICA profilo** (`TagSelector` con `roleLayout="grid"`): una
  tessera da 56 col nome sotto, 4 per riga — al posto dei «rettangolini
  storti» (la stessa sagoma stirata a ~100×95). Selezionata: pieno chiaro +
  inchiostro; no: `accent` + `ink-soft`. ⚠️ **In LETTURA i ruoli restano i
  chip di testo** (`TagBadges`): una prima versione li aveva fatti tessere
  anche lì, ed era sbagliato — Tommaso voleva la tessera solo in modifica.
  Dal 7 novembre quei chip hanno la `sagoma-chip` (prima erano pillole CSS da
  20 px), alti 33 px come i tag della scheda annuncio.
- Altri posti: anteprima profilo in chat (Messaggio/Profilo con didascalia),
  testa delle schede cartellino e lavoro (Chat/Profilo), ruolo nella scheda
  lavoro, icona in Impostazioni, icone degli stati vuoti (Lista ×3,
  Messaggi, bacheca worker). Restano tondi i contatori e la X di chiusura:
  sono segnali o comandi, non contenitori.

## Il PIN della mappa — disegnato (dal 22 ottobre)

`pinmappa2.svg` di Tommaso (la seconda versione, più tonda: la prima,
`pinmappa.svg`, era 48×64) al posto del cerchio + triangolo CSS, su **tutti e
quattro** i pin: annuncio, gruppo (`EmployerGroupMarker`), selettore di
posizione (`LocationPicker`) e minimappa della scheda (`LocationMiniMap`).
Forma in `lib/formaPin.ts`, componente `map/PinMappa.tsx` (la minimappa crea
il marker senza React e usa `pinSvg()`).

- **Solo la forma è cambiata**: colori, larghezze (48 / 40) e stati sono
  quelli di prima, tradotti da `bg-`/`border-` a `fill-`/`stroke-`. Alto 59,5
  su 48 (la proporzione della tavola, 447×554).
- **L'icona sta nel centro del cerchio superiore, calcolato**: il cerchio più
  grande inscritto nella forma, campionando il tracciato → (224, 220), raggio
  219. Non il centro della tavola, che cadrebbe più in basso. Se il disegno
  cambia, va ricalcolato (lo script è nella storia della sessione: campiona
  le curve e cerca il punto più lontano dal contorno).

## Le ZONE della mappa — annunci vicini in un pin solo (dal 22 ottobre)

Tommaso: «quando si fa dezoom… si sovrappongono creando un brutto effetto».
`lib/zoneMappa.ts` + `map/ZonaMarker.tsx` + `map/ZonaAnnunciDrawer.tsx`.

- **Due livelli.** Gli annunci dello stesso LOCALE restano un gruppo
  (`groupJobsByEmployer`, `EmployerGroupMarker`): hanno le stesse coordinate,
  nessuno zoom li separerebbe. I gruppi VICINI si uniscono in ZONE con
  **supercluster** (la libreria di Mapbox, 8.0.1 — era già dentro
  mapbox-gl, ora dichiarata con `@types/supercluster`).
- **Raggio 48 px = la larghezza di un pin**, sullo zoom INTERO per difetto.
  Oltre lo zoom 17 niente zone.
- ⚠️ **Il raggio da solo NON basta**: è un cerchio, il pin no (48 × 60, più
  6 px di numero in alto e a destra). Due pin uno sopra l'altro a 50–60 px
  si accavallavano (screenshot di Tommaso). Dopo supercluster c'è
  `separaSovrapposti`: confronta i RETTANGOLI veri a coppie (il numero solo
  dove c'è — darlo a tutti univa pin singoli a 55 px che non si toccavano) e
  unisce chi si toccherebbe, con 3 px d'aria. Misurato allo zoom intero per
  difetto, dove i pin sono più vicini: avvicinando le distanze crescono, quindi
  vale a ogni zoom. Verificato misurando i rettangoli a schermo su 14 livelli
  di zoom: zero coppie che si toccano, aria minima 4 px.
- **Pin di zona**: la VALIGETTA (`GenericoIcon`: dentro ci sono mestieri
  diversi) + il numero di ANNUNCI (non di locali). Toccandolo: la lista della
  zona, con le card della Lista (`JobsList`); se il quartiere è uno solo è il
  titolo, e sotto ogni annuncio c'è l'attività (`sottoTitolo="attivita"`)
  invece del quartiere ripetuto.
- **Con una ricerca o un filtro attivo**, nelle due liste che si aprono dalla
  mappa (zona e locale con più annunci) chi corrisponde va **in cima** (sort
  stabile: dentro i due gruppi resta l'ordine dal più recente) e la sua
  tessera è **evidenziata**: pieno `primary-strong` / `employer-800` con
  l'icona `paper-sheet` — i colori del pin evidenziato sulla mappa, così il
  legame tra mappa e lista si vede. `TesseraIcona evidenziata`. Il drawer del
  locale usava ancora l'icona pastello su `accent` (~1,6:1): ora è la tessera.
- **Il numero** è `NumeroPin`, in **Shinjo**, uguale per zone e gruppi di un
  locale: un numero sopra un pin vuol dire sempre «N annunci». Cifra a 18 px
  (la regola: Shinjo mai sotto i ~18), tondo da 26.
- **La chiave di un marker dipende dagli annunci che contiene** (primo id +
  numero), non dall'id di supercluster, che cambia a ogni livello di zoom:
  una zona con gli stessi annunci resta lo stesso marker e non si rianima.
- **Animazione: due metà che si incrociano**, 240 ms, curva ease-out
  «quint» (`DURATA_PIN`, `CURVA_PIN`), rispetta «riduci movimento».
  - chi ENTRA (`IngressoPin`) parte trasparente: zoom avanti → dal punto
    della zona da cui esce; zoom indietro → la zona nuova si gonfia da 0,8;
  - chi ESCE (`PinUscente`) resta per la durata dell'animazione: se si unisce
    scivola dentro la zona sfumando, se si divide sfuma sul posto.
  ⚠️ La prima versione animava solo chi entrava: i pin vecchi sparivano di
  colpo («scattosa», Tommaso). Gli uscenti nascono in un `useLayoutEffect`,
  non `useEffect`: così compaiono nello stesso fotogramma in cui spariscono
  quelli veri, mai un fotogramma vuoto. Da dove
  veniva un annuncio lo dice `posizioniPrima`, aggiornato in un EFFETTO e non
  nel `useMemo` (StrictMode calcola i memo due volte: al secondo giro il ref
  sarebbe già aggiornato). Verificato misurando le animazioni attive sui pin
  appena nati durante un pizzico vero, non a occhio.
- **Evidenziato** = `stroke` da 6 px con `vector-effect: non-scaling-stroke`,
  tagliato sulla forma con un `clipPath`: ne resta la metà interna, 3 px
  DENTRO il pin, come il `border` del cerchio di prima.
- L'ombra era un `box-shadow` sul cerchio: sulla forma è un `drop-shadow`.
- La punta è in basso al centro: l'`anchor="bottom"` dei Marker resta giusto
  senza spostamenti.
- La **minimappa** (23 ottobre) ha i colori del pin della mappa grande, per
  ruolo, passati come variabili CSS perché il marker nasce fuori da React.
  Prima: arancio scritto a mano con l'icona BIANCA (2,07:1) e arancione
  anche per l'employer. Il riquadro è ritagliato come le foto
  (`.sagoma-foto`), senza bordo CSS.

## Le schede dal basso: bordo a mano e FESSURA (dal 21 ottobre)

Ogni `DrawerContent` (scheda annuncio, cartellino, lavoro, gruppo, ricerca…)
disegna la sua carta con **`ui/SagomaScheda.tsx`** → `lib/formaScheda.ts`:
bordo in alto e angoli (18 px) con lo stesso tratto delle card
(`lib/tratto.ts`), e al posto della maniglia grigia una **fessura 56×12
tagliata nella carta**, come la presa di una scatola di cartone — vuota
davvero (`evenodd`): ci si vede la mappa sotto. Un'ombra sottile in
inchiostro sul bordo alto, dentro il buco, la fa leggere come un taglio.

- Il drawer ha `bg-transparent`, niente `border`/`rounded-t`: il disegno sta a
  `-z-10` dentro DrawerContent (che è `fixed z-50`, quindi fa da contesto).
- Si trascina dalla fessura come prima: l'elemento c'è, è il disegno a essere
  vuoto. Lo spazio in testa è `TESTA_SCHEDA` (28 px).
- ⚠️ Il tremolio spostava i lati fino a 1,1 px dentro lo schermo, e da lì si
  vedeva la mappa: due fasce piene sui lati (`fasce`) sotto gli angoli.
- ⚠️ vaul allunga la scheda in basso con un `::after` a `background:
  inherit`: con la scheda trasparente diventava trasparente anche lui. Regola
  in fondo a `index.css`, con un attributo in più del selettore di vaul.

## ⚠️ Le sagome si usano in PNG a 3× (dal 7 novembre)

Gli SVG in `public/images/cornici/` sono la SORGENTE (i disegni di Tommaso);
il CSS usa le copie `<nome>-3x.png`, fatte da `node brand/sagome-png.mjs`.
Un SVG come maschera o bordo si ridisegna come vettore a ogni ridisegno: era
il grosso del lag sul telefono (§25.6). ⚠️ Gli slice sono in pixel
dell'IMMAGINE, quindi nel CSS sono il triplo della tavola (28 → 84, 49 54 →
147 162). Chi aggiunge o cambia una sagoma: SVG, script, slice × 3, e nome
nuovo se il disegno cambia. `node brand/sagome-png.mjs <pezzo-del-nome>` rifà
solo quei file.

⚠️ **LE GIUNTURE — la toppa (7 novembre, sera).** Il 9 sezioni disegna i
nove pezzi uno accanto all'altro; in PNG ogni pezzo ha il bordo sfumato, e
dove due pezzi si toccano a metà di un pixel il pixel resta trasparente per un
quarto. Sul Pixel (2,625) erano linee chiare attraverso bottoni, chip, card e
toast: l'«impalcatura bianca» degli screenshot di Tommaso (anche su WebKit,
verificato con Quick Look). A 2× e 3× non si vede: per questo era sfuggita.
Misurato (pixel fuori colore dentro la forma, 8 bottoni a 2,625): PNG 11.990,
SVG 1.235, PNG + toppa 1.222 — il resto è il bordo curvo, non giunture.
**La toppa**: due fasce piene (`linear-gradient`) nella stessa maschera, che
si sommano al 9 sezioni e coprono le giunture DENTRO la forma; ogni sagoma
dichiara `--giunta-v` / `--giunta-o` (le misure dei suoi pezzi). Regola in
`index.css` dopo `.sagoma-quartiere`. ⚠️ Una sagoma nuova a 9 sezioni va
aggiunta a quella regola, con le sue due variabili. ⚠️ Resta un trattino da
1 pixel dove la giuntura incrocia il bordo: si vede solo ingrandito.
⚠️ Fuori da `@supports` la toppa NON deve esserci: da sola ritaglierebbe una
croce (Firefox desktop).

## Il punto che decide tutto: MASCHERA, non bordo

Il colore del componente viene **ritagliato** sulla forma
(`mask-border` / `-webkit-mask-box-image`). Il margine è tagliato a mano e **non
c'è nessuna linea sopra**. Il colore resta quello del tema, quindi hover e
dual-theme continuano a funzionare da soli.

Provato prima come `border-image`, cioè un contorno bruno: **bocciato**, leggeva
neobrutalista — tratto uniforme + riempimento piatto + niente ombra è
letteralmente la definizione di quello stile. Provato anche il filo tenue
nell'`-ink` del ruolo: bocciato uguale. **La forma va bene, la linea sopra no.**

## ⚠️ Trappole del montaggio

- **`fill` nello slice è obbligatorio**: senza, viene mascherato solo il bordo e
  il centro del componente sparisce.
- **La fetta verticale non può superare metà altezza** dell'immagine, se no il
  browser la ridimensiona da solo e la forma cambia.
- **`mask-border` è Blink/WebKit.** Tutto dentro `@supports`: altrove resta il
  raggio CSS e non si rompe niente. Con Despia si finisce su WebKit.
- **Niente `box-shadow` sui componenti mascherati**: la maschera taglia anche
  l'ombra. Coerente con la direzione outline-forte.
- **Su `<input>` e `<textarea>` la maschera NON viene dipinta** — sono elementi
  rimpiazzati. Serve un contenitore.
- **Quattro varianti ribaltate** per le card, alternate ogni quattro
  (`nth-of-type`): cinque copie identiche di fila leggono come fotocopia.
- Se il componente ha una maschera, un `::after` con `border-image` viene
  **tagliato a metà**: resta solo la metà interna del tratto. È voluto — serve a
  ottenere un filo sottile da un disegno più spesso.

## Regola generale: OGGETTI disegnati, INCAVI lisci… con un'eccezione

Card, bottoni, chip e tessere hanno il margine tagliato. I campi **all'inizio
no**, poi Tommaso ha voluto riprovare e con un tratto **molto sottile** funziona:
adesso i campi hanno il contorno disegnato su un **guscio sovrapposto**
(`.campo-guscio`, generato da `ui/input.tsx`, `ui/textarea.tsx`, `ui/select.tsx`).

⚠️ Il bordo va sul guscio e non sul campo: su un `<input>` alto 48px servirebbero
24px di bordo per rendere l'angolo alla misura vera, e non resterebbe spazio per
il testo. Primo tentativo fatto così → rettangoli squadrati.

⚠️ Il guscio è `position: relative`, quindi entra nello strato degli elementi
posizionati e **copre le icone `absolute` messe prima nel DOM**. A quelle serve
`z-10` (è successo in Auth e nella barra di ricerca).

## Il filo delle card: conta lo spessore più della tinta

Quattro giri. A **2,3px** un tratto chiaro è troppo largo per leggere come linea
e troppo chiaro per leggere come contorno → qualunque colore sembra beige o
grigio. A **1,1px** il problema sparisce e resta solo da tarare il buio:
`#CBB284` beige, `#7C6A55` troppo scuro, **`#9C8B74` quello attuale**. Il colore
sta nei file e nel token `--paper-edge`, **da tenere in sincrono**.

---

# 7. Bottoni, campi, chip

- **`ui/button.tsx` è la sorgente unica.** Raggio `xl` come i campi, altezze
  36/44/56 con `default` a 44 (minimo per un bersaglio di tocco).
- Sagoma solo su `default` e `destructive` — i pieni. Su `ghost` e `link` non
  c'è niente da ritagliare; su `outline` c'è invece il **contorno disegnato**
  (`bordo-bottone.svg`), perché senza linea un bottone vuoto non esisterebbe.
  ⚠️ **Fino al 23 ottobre questo era vero solo sulla carta**: il contorno
  ce l'avevano i due bottoni di Auth, con le classi scritte a mano; gli
  altri 15 `outline` avevano il bordo CSS da 1 px. Ora sta nei
  `compoundVariants` (`default` → `bordo-btn-md`, 21 px; `lg` →
  `bordo-btn`, 27 px). Su `sm` no: su 36 px il tratto sparisce. Un
  `border-*` passato nel `className` rimette il bordo CSS SOTTO il disegno:
  non passarlo. Fuori da `@supports` (Firefox desktop) il bottone vuoto
  resta senza contorno: accettato, l'app gira su WebKit.
- **Cancellate `.material-btn*` e `.material-input`**: non le usava nessuno ed
  erano un secondo sistema con raggi diversi, pronto a essere ripreso per errore.
- I campi usano `Input` / `Textarea` / `SelectTrigger`, che si generano il guscio
  da soli: i campi nuovi ereditano tutto senza toccare nulla.
- `senzaTratto` sull'`Input` toglie il contorno dove l'altezza non è quella
  standard (nessuno lo usa più, ma resta come via d'uscita).
- **Date → `ui/CampoData.tsx`**, mai `<Input type="date">` nudo. Il calendario
  «spostato a destra» che si vedeva era l'**indicatore nativo** del browser,
  non il nostro: `.campo-data::-webkit-calendar-picker-indicator` (in fondo a
  `index.css`, fuori dai layer) lo rende trasparente ma lo lascia cliccabile,
  sopra c'è la nostra `CalendarioIcon` a `right-4`, allineata al padding del
  campo. Su Safari/WebKit l'indicatore nativo non c'è e resta solo la nostra.

---

# 8. Icone

Set custom in `components/icons/uiIcons.tsx` e `roleIcons.tsx`, mono e
`currentColor`, quindi seguono il tema da sole.

Aggiunte a settembre: `GloboIcon`, `InstagramIcon`, `HashtagIcon`, `PiuIcon`.

**Le uniche icone non nostre sono i marchi Google e Apple** nei bottoni di
accesso: vanno riprodotti come sono, ridisegnarli nel nostro stile sarebbe un
uso scorretto.

⚠️ Un simbolo dev'essere **lo stesso ovunque**: il pin generico di lucide era
rimasto in cinque punti diversi mentre altrove c'era il nostro. Se cambia
disegno da una schermata all'altra smette di essere un simbolo.

Ripescate dopo: la **`Briefcase`** nel marker di gruppo (un locale con due
annunci mostrava un'icona di libreria mentre quello con un annuncio mostrava la
nostra — il simbolo cambiava in base al *numero* di annunci) e l'**orologio** nel
drawer del gruppo. Il marker di gruppo ora mostra l'icona del mestiere se i
lavori sono tutti uguali, il generico se sono mischiati.

⚠️ Restano lucide in `MapPlaceholder.tsx`, che però si vede solo se il token
Mapbox non arriva.

**La SPUNTA (30 novembre)**: `SpuntaIcon` e `DoppiaSpuntaIcon` in
`uiIcons.tsx`, dalla spunta della casella disegnata (`ui/checkbox`). Hanno
preso il posto di `Check`/`CheckCircle`/`CheckCheck` di lucide in 9 punti
(pillole di stato, «Candidatura inviata», Accetta, Assumi, Concludi, filtri,
quartieri, opzioni dell'annuncio, menu a tendina, «letto» in chat). Tommaso:
«non avevi setacciato…?» — a ottobre le avevo lasciate di proposito (§21,
nessun disegno), ed era sbagliato lasciarle così in vista.
✅ **30 novembre, i disegni di Tommaso per le ultime** (originali in
`brand/icone/`): `RispondiIcon`, `CopiaIcon` (menu del messaggio, bolla),
`AvvisoIcon` (fuori Genova in `LocationPicker`), `ManigliaIcon` (riordino
foto), più `SegnalaIcon` (bandierina) e `BloccaIcon` (divieto). Le tavole
non quadrate stanno centrate in un `viewBox` quadrato. Di lucide restano
solo `Share` (BannerIphone, ChiediPermesso: il simbolo di Apple, di
proposito, come i marchi Google e Apple), `MapPlaceholder` (si vede solo
senza token) e i componenti shadcn che nessuno usa.
L'icona dell'app a 1000×1000 (fondo `#F4EEE2`, tentacolo `#A7531B`, alto il
77,5% del lato come nella 512): `brand/_logo/politask-icona-1000.png`, fuori
dal repo, rifatta dal tracciato 7 di `logo-worker-scuro-v1.svg`.

Aggiunte a ottobre: **`EuroIcon`** (in `uiIcons.tsx`) e le **tre puntine**
della bacheca in `icons/puntine.tsx` (§16). Le puntine non sono mono: la testa
è `currentColor`, l'**ago resta in inchiostro**. Poi **`SalvaIcon`** (il
dischetto) accanto a ogni «Salva»: Profilo, Modifica profilo, cartellino.
`CuoreIcon` e `CalendarioIcon` sono già i disegni di Tommaso (confrontati
con gli SVG che ha mandato il 21 ottobre: identici).

---

# 9. `data-ruolo` sulla radice — e la trappola del ripiego

`UserContext` scrive `document.documentElement.dataset.ruolo`, e `index.css`
ribalta `--ring`, `--accent` e `--field` sotto `[data-ruolo="employer"]`. Serve
per i token che non passano dal tema JS.

⚠️ **`UserContext` riscrive solo QUANDO IL RUOLO CAMBIA.** Quindi chiunque altro
scriva quell'attributo con un valore di ripiego lo rompe in modo permanente:
`Auth` faceva `= selectedRole ?? "worker"`, e in accesso (o al ritorno da Google,
dove nessun ruolo è stato scelto lì) sovrascriveva il ruolo vero. Il ruolo non
era cambiato → nessuno rimetteva a posto → campi arancioni in un'app blu per
tutta la sessione.

Regola attuale: `Auth` e `ScegliRuolo` scrivono **solo dopo una scelta
esplicita**; `Auth` rimette `worker` **solo a sessione chiusa** (se no chi era
employer si ritrova la schermata di accesso in blu).

---

# 10. Accesso — email, Google, Apple

## Il percorso

Con OAuth **entrare e iscriversi sono la stessa chiamata**: Supabase crea
l'utente se non c'è. La differenza la fa il profilo.

**`src/lib/percorsoAccesso.ts` è la sorgente unica** dello smistamento, usata da
`Auth`. Tre uscite: `/scegli-ruolo`, `/onboarding`, `/`.

## ⚠️ Perché non basta guardare il ruolo

Nel database c'è un trigger **`handle_new_user`** che crea la riga in `profiles`
appena nasce l'utente e, se nei metadati non trova un ruolo, ci mette
**`'worker'` d'ufficio**. Con l'email il ruolo lo passiamo noi; con Google non
arriva mai. Quindi chi entra con Google si ritrova già etichettato worker senza
aver scelto niente, e un controllo del tipo "manca il ruolo?" non scatta mai.

Il segnale vero è il **quartiere**: viene chiesto sia nell'iscrizione via email
sia in `ScegliRuolo`. Se un utente arrivato dai social non ce l'ha, quella
schermata non l'ha mai vista.

## ⚠️ NON aggiungere la guardia in `ProtectedRoute`

Provato e rimosso subito: mandava alla scelta ruolo **tutti**, anche chi entrava
con email e aveva il profilo completo da mesi. In `UserContext`, `hasLoaded`
diventa `true` anche senza utente e da lì resta `true` per sempre, mentre
`profile` torna `null` a ogni cambio di sessione finché la nuova lettura non
finisce. La coppia "caricato sì, profilo nullo" sembra "non ha un profilo" ma
vuol dire "sto aspettando".

## ⚠️ Chiamata diretta a Supabase, non l'helper di Lovable

`src/integrations/lovable/index.ts` è auto-generato e **non va usato**:

1. porta il browser su `/~oauth/initiate`, un endpoint dei server di Lovable: in
   locale non esiste → 404 dopo un accesso riuscito;
2. il giro passa da `oauth.lovable.app`, quindi l'utente vede un dominio Lovable
   durante l'accesso. In un prodotto che deve sembrare suo, no.

Per lo stesso motivo in Lovable va scelto **«Your own credentials»** e non
«Managed by Lovable»: con le credenziali di Lovable, Google mostra il nome di
*Lovable* nella schermata di consenso.

## Configurazione — guida in `brand/POLITASK-guida-accesso-social.md`

I punti che fanno perdere tempo:

- **Il callback da registrare su Google è quello di Supabase**:
  `https://cggwpktrbsphwvkrnrvj.supabase.co/auth/v1/callback`. Il pannello
  Lovable mostra `oauth.lovable.app/callback`, che vale solo con le credenziali
  condivise. Se sbagli: `redirect_uri_mismatch`.
- **Lovable rifiuta `localhost`**: negli indirizzi ammessi va `127.0.0.1`, e
  l'app va aperta su `http://127.0.0.1:8080` — se apri `localhost` l'origine non
  combacia e Supabase **ripiega sul Site URL**, che è l'anteprima di Lovable. È
  la causa del "dopo l'accesso mi riporta alla versione di Lovable".
- Per pubblicare l'app su Google servono home page, privacy e termini su un
  **dominio verificato**. Finché non ci sono, si resta in **Test** — che funziona
  benissimo, fino a 100 account.
- Il logo caricato su Google **obbliga alla verifica** e blocca la pubblicazione.
- Finché l'app non è verificata, la schermata di consenso mostra il dominio
  tecnico (`cggwpktrbsphwvkrnrvj`) invece di «Politask». Normale, si risolve al
  lancio con la verifica del marchio.

---

# 11. La mappa

Base **`streets-v12` standard**. Nessuno stile custom.

## ⚠️ Due tentativi di "mappa disegnata", entrambi abbandonati

1. **Ricolorazione nella palette carta** → grigia e triste; e i sentieri chiari
   annerivano ogni caruggio, perché a Genova il centro storico è classificato
   `path` da Mapbox.
2. **Motivi disegnati come `fill-pattern`** (onde, alberelli, casette registrate
   a runtime con `addImage`) → «fa schifo».

**La lezione:** una mappa vera è **densa di informazione** — strade, nomi, POI.
Riempirla di motivi decorativi la rende illeggibile senza renderla più bella. Il
carattere hand-drawn va messo in ciò che sta **sopra** la mappa: marker, sheet,
bottoni. `src/lib/mapPaperStyle.ts` resta nel repo ma non è importato da nessuno.

⚠️ Se si riprova: **non leggere `e.target`** in `onLoad`/`onStyleData` — i tipi
di react-map-gl non lo dichiarano e il typecheck fallisce (successo due volte).

## Altre cose imparate sulla mappa

- **`initialViewState` vale solo al primo montaggio.** La posizione GPS arriva
  dopo, e la mappa è già disegnata su Genova: per questo spesso non era centrata.
  Ora c'è un `easeTo` quando la posizione arriva, **una volta sola** — se
  l'utente ha già trascinato, un secondo aggiornamento non deve riportarlo
  indietro sotto le dita.
- **Tornando sulla mappa si riparte da DOVE SI ERA** (`vistaRicordata` in
  `InteractiveMap.tsx`, 23 ottobre). Ogni cambio di pagina rimonta la mappa:
  tornando dalla scheda o dal profilo di chi aveva pubblicato, ripartiva dal
  centro di default e saltava sul GPS — chi esplorava un'altra zona si
  ritrovava a casa. Ora a ogni `onMoveEnd` si salvano centro e zoom in una
  variabile del modulo (non `window`, §2 lezione 8), e al ritorno si parte da
  lì senza il salto sul GPS. Solo la prima apertura della sessione si centra
  sull'utente. Verificato rimontando la mappa: il punto «tu sei qui» torna
  allo stesso pixel, ferma, trascinata e allontanata col pizzico.
  - ⚠️ Anche `zoomIntero` nasce dalla vista di partenza: partendo da
    `initialZoom` (13) con una vista ricordata a 14, le zone erano calcolate
    come a 13 finché non si toccava la mappa.
  - ⚠️ Il centramento sul GPS si tenta anche in `onLoad`: se il GPS
    rispondeva PRIMA che la mappa esistesse (prima apertura, token ancora in
    arrivo), lo spostamento non trovava la mappa e nessuno lo ritentava.
  - `reuseMaps` riapplica `initialViewState` quando riusa la mappa: letto nel
    sorgente di react-map-gl 7.1.9 (`mapbox.js`, `static reuse`).
- **L'attribuzione Mapbox non va spostata**: `PageTransition` riserva già `pb-16`,
  quindi la nav non la copre. Provato due volte a compensare e ogni volta il logo
  finiva a metà schermo.
- **Il font della mappa lo disegna Mapbox**, non il browser: per usare Shinjo
  bisogna caricarlo su Mapbox Studio, cioè su server di terzi. **Bloccato dalla
  licenza** — vedi §13.
- ✅ **Le scritte della mappa sono in OUTFIT** (23 novembre; licenza OFL,
  caricarlo è permesso). Tommaso l'ha caricato nell'account Mapbox
  `tommybds` (lo stesso del token: i caratteri valgono solo per l'account
  che li ha) in Regular, Medium, SemiBold, dai file `static/`, non il
  variabile. Si tiene `streets-v12`: `hooks/useStileMappa` lo scarica come
  JSON una volta per sessione e `lib/stileMappa.ts` (`conOutfit`, con i
  test) cambia `glyphs` → `mapbox://fonts/tommybds/…` e DIN Pro → Outfit
  dello stesso peso (Italic → Regular, Bold → SemiBold; Arial Unicode resta
  di riserva). ⚠️ I NOMI DELLE VIE (`road-label`) in **Outfit Light**
  (caricato apposta): sono in nero pieno, e in Regular leggevano più scuri
  di prima (Tommaso: «danno leggermente fastidio»). Provato prima a
  schiarire il colore: al 30% di grigio non si distingueva dal nero, lo
  scuro lo fa lo spessore del tratto. Tutte e quattro le mappe aspettano lo stile come il token; se
  lo stile non arriva in 5 s, ripiegano sull'indirizzo normale (DIN Pro), mai
  una mappa vuota. Misurato a 390 px ×2,625 sugli stessi punti: caruggi 50 →
  49 scritte, centro 26 → 25, città 30 → 30 (Outfit è largo quasi come DIN).
  ⚠️ Se si cambia account Mapbox, i caratteri vanno ricaricati lì e
  `ACCOUNT_CARATTERI` aggiornato.
- **Niente nuvoletta sull'annuncio.** Il `Popup` di Mapbox è stato tolto: il pin
  apre direttamente la scheda, che si ferma bassa. Vedi §15.
- Marker con prezzo (stile Airbnb): **proposto e bocciato**, giustamente. Il
  campo della paga è libero ("9€/h", "150/settimana"), quindi la larghezza del
  marker sarebbe imprevedibile. Airbnb può farlo perché il prezzo ha un formato
  imposto.

---

# 12. Trappole tecniche ricorrenti

- **`.single()` su zero righe → 406.** Usare `.maybeSingle()`. Incontrato quattro
  volte: storico candidature, `useChats`, profilo in `EditProfile`, e il
  controllo dopo il login (dove per un utente Google la riga non c'è ancora).
- **Tailwind elimina le classi che non trova nei sorgenti.** Le classi iniettate
  a runtime dalle librerie (`.mapboxgl-ctrl-*`) dentro `@layer components`
  **spariscono in silenzio**. Vanno scritte **fuori da ogni `@layer`**, in fondo
  al file. Stesso trucco per vincere sulle utility senza `!important`: gli stili
  non incapsulati in un layer battono i layer per costruzione.
- **In `.gitignore` i commenti stanno solo su una riga propria**: in fondo alla
  riga vengono presi come parte del percorso e la regola non fa niente.
- **React propaga gli eventi lungo l'albero dei componenti, non del DOM**: un
  portal non isola i click.
- ⚠️ **`AnimatePresence mode="wait"` fa SFARFALLARE il cambio pagina.** Con
  `wait` la pagina vecchia completa l'uscita (opacità → 0) e solo *dopo* monta
  la nuova: fra le due c'è un fotogramma in cui non c'è nessuna pagina, si vede
  il fondo nudo di `MainLayout` e poi ricompare tutto. Due dissolvenze in fila
  con un buco in mezzo, a 0,1s l'una: l'occhio legge un lampo, non una
  transizione. Senza `mode` (default `sync`) le due pagine si incrociano.
  Qui è sicuro perché `PageTransition` è `absolute inset-0`. `wait`
  contraddiceva anche le varianti di swipe, scritte perché una esca *mentre*
  l'altra entra.
  ⚠️ **Da ottobre il tap sulla bottom nav non anima più niente**: anche la
  dissolvenza incrociata `sync` da 0,1s era un difetto, perché a metà ci sono
  DUE pagine intere al 50%, cioè due header e due contenuti sovrapposti, e il
  browser compone due schermate mentre React monta la nuova. Ora il cambio è
  istantaneo, come nelle tab bar native (iOS, WhatsApp, Instagram). Restano
  animati solo lo swipe tra tab e i dettagli che entrano da destra, dove
  l'animazione accompagna un gesto.
- **vaul e `shouldScaleBackground`**: non fa niente se nel DOM non c'è un
  elemento `[data-vaul-drawer-wrapper]` — c'è un `if (!wrapper) return;` nel
  suo sorgente. Qui non c'è, quindi non è mai stato lui a far lampeggiare
  niente. Verificato leggendo `node_modules/vaul/dist/index.mjs`, non dedotto.
- **`{n && ...}` con `n = 0` stampa lo zero.** Serve `n > 0`.
- ⚠️ **UN ERRORE NON È UNA RISPOSTA, soprattutto con `staleTime:
  Infinity`** (14 dicembre). `useSonoModeratore` trasformava ogni errore in
  `false`, tenuto per tutta la sessione: una domanda fatta con la rete
  addormentata e la voce «Moderazione» spariva (Tommaso: «è scomparsa la
  sezione moderazione»). Stesso schema nel token Mapbox (`retry: false`:
  «Mappa non disponibile» per tutta la sessione) e nei tag dell'annuncio in
  chat (valigetta generica). Da quando l'app resta viva per ore, congelata e
  ripresa, «per tutta la sessione» vuol dire ore. Regola: nella `queryFn`
  l'errore si RILANCIA (react-query riprova e non tiene in memoria un
  risultato falso); solo l'assenza certa (es. `PGRST202`, funzione che non
  c'è) diventa un valore. I tentativi scritti nella query (`retry: 3`): il
  banco ha `retry: false` per tutte, l'app no, e la prova ingannava.
- **`.safe-top` annulla `pt-*`**: imposta `padding-top: env(safe-area-inset-top)`,
  che nel browser vale 0 e arriva dopo nel CSS. Usare
  `pt-[max(1rem,env(safe-area-inset-top))]`.
- **`preserveAspectRatio="none"`** sulle linee da stirare: senza, allungando la
  divisoria da 241 a 390px il browser la ingrassa da 3,5 a 5,7px.
- **Deadlock auth Supabase**: mai chiamate supabase dentro il callback di
  `onAuthStateChange` — tiene un lock e l'app si freeza in silenzio. Le chiamate
  vanno differite con `setTimeout(..., 0)`. Test: `await navigator.locks.query()`
  da freezata mostra `held`/`pending` popolati.
- **Lovable committa da solo.** Se ricompare un difetto già chiuso, spesso è un
  suo commit. Prima di dare la colpa a un bug, rileggere i file.
- ⚠️ **Il rettangolo azzurro intorno ai drawer è l'outline di sistema.** Radix
  sposta il fuoco sul contenuto appena il drawer si apre e Chrome ci disegna
  intorno il suo anello. Non è un bordo nostro: si toglie con `outline-none` su
  `DrawerContent` (shadcn ce l'ha di serie sul Dialog, sul Drawer no).
- ⚠️ **Un tratteggio col ritaglio a 9 sezioni non regge in verticale.** Il
  bordo tratteggiato delle card (360×121) montato su un rettangolo verticale
  176×248: **i lati sparivano**, sia con `stretch` sia con `round`. Provato a
  390px, non dedotto. Prima soluzione: un disegno alla proporzione vera
  (176×248) scalato in modo uniforme. Dal 20 ottobre, con la forma a
  cartellino da pacco, anche quello è stato sostituito da un tracciato
  calcolato in pixel (§16). Vale per qualunque tratteggio: il 9 sezioni va
  bene solo per tratti continui.
- **Radix `Select` dentro un drawer vaul**: combinazione nota per problemi di
  tocco e scorrimento. Nella scheda del cartellino l'unità di paga è fatta con
  chip, non con un menu.
- **I `Dialog` di Radix si chiudono al `pointerdown` sul document** («clic
  fuori») e mettono `pointer-events: none` sul `body`. Qualunque strato
  sopra un dialog aperto (lo splash, §17) deve fare `stopPropagation` sul
  `pointerdown` e dichiarare `pointer-events: auto`, se no il suo tocco
  chiude il dialog sotto, o non arriva affatto.
- **StrictMode chiama due volte l'inizializzatore di `useState`** (in
  sviluppo). Niente scritture lì dentro: lo splash col video (prima del
  Lottie) scriveva la data di «visto oggi» nell'inizializzatore, e la seconda chiamata leggeva «già
  visto» → in locale non compariva mai. Le scritture vanno in un effetto.
- **Chromium mette in pausa i video senza audio nelle schede non visibili**
  (`play()` → `AbortError: video-only background media was paused to save
  power`). Nel pannello browser di Claude, se è nascosto, il video del
  vecchio splash non partiva mai: non era un bug dell'app. Stesso motivo per cui lì
  `requestAnimationFrame` non scatta: per misurare usare i timer.
- ⚠️ **Un flexbox a altezza fissa non fa uscire il contenuto: lo SCHIACCIA.**
  Nel cartellino a proporzione fissa, aggiungendo 44 px sopra, nome e mestiere
  si sono ristretti fino a sparire, e la misura «l'ultimo elemento sta dentro?»
  diceva sì. Per sapere se un testo entra si confronta `offsetHeight` con
  `scrollHeight` di ogni testo, non la posizione dell'ultimo figlio.
- **Screenshot a misura vera**: Chrome headless su Mac non scende sotto ~500 px
  di finestra, quindi `--window-size=390,…` non dà 390 — e fissare la
  larghezza del contenitore non basta per drawer e overlay, che prendono
  tutta la finestra. Si usa **`node brand/scatta-telefono.mjs <url>
  <file.png>`**: pilota Chrome via DevTools Protocol ed emula un telefono
  vero (390×844, 2×, touch). Per pagine dietro login si monta un'anteprima
  temporanea con dati finti, fuori da `ProtectedRoute`, e poi si toglie.
  ⚠️ Lanciava Chrome con `--disable-gpu`: niente WebGL, quindi **Mapbox non
  partiva** e la mappa restava vuota. Ora usa SwiftShader (WebGL software).
  Opzioni: `POSIZIONE=lat,lng` finge il GPS (la mappa worker si centra
  sull'utente), `PIZZICO=0.74` fa un pizzico vero col dito (anche in fila:
  `PIZZICO=0.55,1.9 ATTESA_DOPO=5000,600`), `PRIMA="js"` esegue codice prima
  dei pizzichi (es. un registratore di eventi), `ESEGUI="js"` dopo, e ne
  stampa il risultato (anche una Promise).
  `CPU=4` rallenta il processore come un telefono di fascia media;
  `IPHONE=1` si presenta come Safari su iPhone (per le librerie che si
  comportano diversamente lì). Per misurare un'animazione: in `PRIMA` un
  ciclo `requestAnimationFrame` che registra posizione o durata di ogni
  fotogramma, in `ESEGUI` la lettura.
  Il pannello browser di Claude, se nascosto, non scarica le piastrelle:
  per la mappa usare questo.
- ⚠️ **`<AnimatePresence initial={false}>` in App.tsx spegne le animazioni
  d'ingresso di TUTTI i `motion.*` dentro le pagine.** Serve a non animare
  la pagina al primo caricamento, ma framer passa quell'`initial={false}`
  per contesto a ogni discendente: un `motion.div` con `initial`/`animate`
  nasce già alla fine. Successo coi pin della mappa: componente montato, zero
  animazioni, `transform: none`. Per animare un ingresso dentro una pagina:
  `element.animate()` nativo in un `useLayoutEffect` (vedi `IngressoPin`),
  o un `AnimatePresence` nuovo attorno.
- ⚠️ **`duration-[240ms]` e `ease-[cubic-bezier(…)]` NON vengono generate**:
  `tailwindcss-animate` usa anche lui `duration-` ed `ease-` (per le
  animazioni), Tailwind le trova ambigue, avvisa in console e non scrive la
  classe. Il valore va scritto come proprietà: `[transition-duration:240ms]`,
  `[transition-timing-function:cubic-bezier(…)]`. L'avviso si vede con
  `npx tailwindcss -i src/index.css -o /dev/null`.
- ⚠️ **L'HOVER APPICCICATO sul telefono.** Dopo un tocco l'elemento resta in
  `:hover` finché non si tocca altrove. Il `variant="default"` del Button
  aveva `hover:bg-primary/90`, e `theme.btnFilled` nel className cambiava il
  fondo ma non l'hover: «Accetta» blu diventava ARANCIONE mentre caricava
  (30 novembre). Ora `future.hoverOnlyWhenSupported` in `tailwind.config.ts`
  (gli `hover:` solo dove c'è un puntatore) e l'hover del default è
  `opacity-90`, che non cambia colore.
- **Nel pannello browser con l'emulazione mobile i clic a coordinate
  sbagliano bersaglio** (il viewport emulato viene rimpicciolito per entrare
  nel pannello). Se un clic «non fa niente», riprovare senza emulazione prima
  di cercare il bug nel codice.
- ⚠️ **Il simulatore iOS NON si usa più di serie** (Tommaso, 1° dicembre:
  «l'ho arrestato perché andava male, preferivo come stavamo lavorando
  prima, ci perdevi troppo tempo»). Si lavora come prima: banco in Chrome
  (per il riquadro sicuro dell'iPhone basta
  `Emulation.setSafeAreaInsetsOverride`, §25.10) e il suo telefono
  sull'indirizzo pubblicato. Il simulatore solo se lo chiede lui. Gli
  appunti qui sotto restano per quel caso.
- **Il SIMULATORE iOS (dal 1° dicembre, Xcode, iPhone 17)**: è il vero
  WebKit, quindi il posto per ciò che su iPhone esce diverso (riquadro
  sicuro, maschere, date, tastiera); NON per la fluidità (gira sul
  processore del Mac). Server acceso (`.claude/launch.json`, «politask»),
  poi `http://127.0.0.1:8080` — «localhost» senza porta non risponde. Se
  `open_url` lascia lo schermo nero: tasto Home e di nuovo. Il testo dal Mac
  non entra (niente incolla): si scrive toccando i tasti. Installata dalla
  schermata Home è l'unico modo di vedere la barra di stato sopra la pagina
  (§25.10). Nel simulatore ci sono due icone: «Politask» (l'app vera) e
  «Banco» (il banco: si apre solo a banco montato).

---

## ⚠️ Prestazioni: il conto lo fa il RIMONTAGGIO

`PageTransition` smonta e rimonta la pagina intera a **ogni cambio di tab**.
Quindi qualunque `useEffect` che va in rete riparte da zero ogni volta, e
l'utente rivede lo spinner e il salto del contenuto su una schermata che ha
appena visto. **Ogni lettura da Supabase va in react-query**, che ha già
`staleTime: 60s` globale: dalla seconda visita entro un minuto il contenuto c'è
al primo fotogramma.

Casi chiusi a settembre, con i numeri:

- **Token Mapbox** (`hooks/useMapboxToken.ts`): lo chiedevano `InteractiveMap`
  e `LocationMiniMap`, ognuno per conto suo, senza cache. Ogni ritorno sulla
  home = una invocazione della edge function **prima** che la mappa potesse
  disegnarsi, cioè il quadrato grigio «Caricamento mappa...» ogni volta. Ora
  `staleTime: Infinity`, una volta per sessione.
- **Storico lavori del worker**: era un **N+1** — una query per le candidature
  più **due per ognuna** dentro un `Promise.all`. Con 5 lavori completati sono
  **11 giri di rete**, rifatti a ogni apertura del profilo. Ora sono **3 fisse**
  (`.in()` sugli id) e zero se la cache è calda.
- **Media recensioni** in Profilo: stessa storia in piccolo, il numero compariva
  in ritardo e spostava la riga sotto il nome.
- **`backdrop-blur-md` tolto da tutti e 7 gli header e barre fisse.** Stava
  sotto `bg-background/95`, cioè un fondo opaco al 95%: si pagava un filtro a
  tutto schermo **a ogni fotogramma di scorrimento** per un effetto visibile al
  5%. Su mobile è una delle cose più care che esistano.

Casi chiusi a ottobre (Tommaso: «glitcha e lagga ogni volta che cambio
pagina»):

- **Lista rileggeva il profilo dal database a ogni visita**, con `useProfile()`
  (uno `useState` + `useEffect` senza cache). Intanto mostrava lo scheletro, e
  la query dei lavori — che dipende dai tag del profilo — partiva solo dopo.
  Ora legge da `UserContext`, che ce l'ha già. **`useProfile` è stato
  cancellato**: il profilo dell'utente si prende da `useUser()`.
- **Annunci faceva 1 + N query a ogni visita**: gli annunci, poi un conteggio
  per ognuno. Ora è **una query** con `applications(count)`, in react-query,
  con chiave sotto `['jobs', …]` (così la invalida anche chi crea un annuncio
  o assume) e `refetchOnMount: 'always'`: la lista compare subito dalla cache
  e si rilegge in background, perché le candidature le mandano altri in
  qualunque momento.
- **Il cambio tab non anima più** (vedi §12, `AnimatePresence`).

✅ **Chiuso il 3 novembre**: le pagine con la barra in basso non si smontano
più (`layout/Schede.tsx`), e `returnJob` e `?chat=` reagiscono al cambio di
indirizzo. Vedi §25.

---

# 13. Licenze, sicurezza, account

## Font Shinjo — da chiudere prima del deposito EUTM

Creative Market permette l'uso di un font in un logo **solo se** l'asset è
modificato **e** non è dominante, e in caso di marchio impone di **disconoscere
il font**. In un wordmark le lettere *sono* dominanti → la condizione non è
soddisfatta. Via d'uscita: ridisegnare le lettere finché sono originali.

⚠️ Negli USA il disegno di un carattere non è protetto da copyright, **nell'UE
sì** (design comunitario anche non registrato, 3 anni, senza depositi). Il
"ricalco in Illustrator" è molto più rischioso qui che nella giurisdizione da cui
viene quella prassi.

✅ **7 dicembre: la mail non serve più** (`brand/POLITASK-mail-licenza-shinjo.md`,
riscritto). Tommaso ha comprato la licenza **App** (Despia); il web lo copre
la **Webfont** (la App da sola no: le FAQ escludono web app e siti); Mapbox è
superato (scritte in Outfit, §11). Da controllare sullo scontrino: Webfont e
App ci sono, e i limiti (visualizzazioni al mese, utenti attivi al mese).
Resta solo il caso del LOGO depositato come marchio UE: le FAQ chiedono di
«disconoscere» il font, ma l'EUIPO i disclaimer non li accetta più dal 23 marzo
2016 (Reg. 2015/2424). Il marchio denominativo (la parola) non ha il problema.
Mail corta pronta nel file, solo per quel caso.

## Sicurezza

- ✅ **Il token di GitHub NON è nel remote** (verificato il 4 dicembre:
  qui c'era scritto il contrario, e l'avevo ripetuto a Tommaso senza
  controllare). L'indirizzo è quello pulito e il token sta nel Portachiavi
  del Mac (`credential.helper = osxkeychain`); nessun token nel repo né
  nella sua storia. Resta buona regola non condividere `.git/config`.
- ⚠️ `.env` È NEL REPO (corretto il 30 novembre: qui c'era scritto «non
  committato»): lo scrive Lovable, e ci stanno solo chiavi PUBBLICHE (la
  publishable key di Supabase e il token pubblico di Mapbox, che finiscono
  comunque nel bundle). Il 30 novembre Lovable ha cambiato la publishable
  key in un suo commit «Work in progress». Non modificarlo a mano e non
  stamparne i valori; le chiavi segrete stanno nel pannello di Lovable.
- I font **sono committati di proposito** perché il repo è **privato** e senza i
  file Lovable non li ha al build. ⚠️ Se il repo torna pubblico vanno tolti
  **prima**, e non basta cancellarli: restano nella storia.

## Account e infrastruttura

- GitHub: `tommybds06`, repo `genoa-gigs-map-40` (**privato**).
- ⚠️ **Il progetto Supabase è di Lovable, non di Tommaso.** È
  `cggwpktrbsphwvkrnrvj`, creato da **Lovable Cloud**: non compare nel suo
  pannello Supabase e non dà service role key né accesso diretto. Per questo le
  migration si applicano da Lovable. Si può migrare su un progetto proprio dalle
  impostazioni Lovable — **il momento buono è adesso**, con pochi dati dentro.
  ⚠️ **Cosa comporta (letto il 2 dicembre, guide di terzi e la copia della
  doc Lovable «self-hosting»)**: nessun passaggio automatico. Esportazione
  del database da Lovable (file Postgres, max 5 GB, una ogni 24 h; le guide
  discordano sulle password: se non passano, recupero per tutti), poi a mano
  file dello Storage, funzioni (`supabase functions deploy`), segreti,
  impostazioni di accesso, `.env` e callback di Google. Il progetto Lovable
  RESTA collegato a Lovable Cloud: il suo agente lavorerebbe sul database
  vecchio. Lovable Cloud si mette in PAUSA (Advanced settings), «Remove»
  cancella tutto senza ritorno. ⚠️ Il servizio email di serie di Supabase
  spedisce solo ai membri del progetto: insieme serve Resend col dominio
  verificato (§24). Migration poi con `supabase db push` e tipi con
  `supabase gen types`, niente più drizzle. Serve anche per l'accordo art. 28
  (il DPA di Lovable vale solo per Business, §31). Proposto a Tommaso come
  fase a sé prima del lancio.
- Deploy: `git push origin main` → Lovable ricostruisce.
- ⚠️ **L'indirizzo pubblicato è https://politask.app** (politask.lovable.app
  ci rimanda). Il push aggiorna il PROGETTO di Lovable, non il sito:
  per metterlo online serve «Publish → Update» in Lovable. Il 3 dicembre
  politask.app era fermo al 30 novembre (niente Segnala, niente correzioni
  dell'iPhone): l'amico di Tommaso vedeva il logo sotto la barra di stato,
  difetto già corretto il 1° dicembre. Per sapere che versione è online:
  scaricare il CSS da politask.app e cercarci una classe nuova.

## ⚠️ Ordine di deploy obbligatorio per le migration

**Prima la migration su Supabase, poi il push del codice.** Il codice scrive
colonne che devono già esistere: al contrario, l'operazione fallisce in
produzione (successo con lo snapshot di `applications`).

## Come si applica una migration (da ottobre 2026)

1. Claude la scrive in `supabase/migrations/`, **commentata** e
   **rieseguibile** (`IF NOT EXISTS`, `CREATE OR REPLACE`, `DROP … IF
   EXISTS`, `ON CONFLICT DO NOTHING`).
2. ⚠️ **Lovable non legge i file del Mac**: legge solo il repo su GitHub. Il
   testo SQL va **incollato** nella sua chat («Esegui questa migration così
   com'è»), oppure il file va pushato da solo prima del codice. La prima volta
   è stato incollato solo il messaggio senza l'SQL, e Lovable ha risposto che
   il file non c'era.
3. Lovable la esegue e la **registra a modo suo** in
   `drizzle/migrations/NNNN_nome.sql`: lo stesso SQL senza commenti, a volte
   con aggiunte (per `cartellini`, due `GRANT` espliciti). **Riportare le
   aggiunte nel file commentato**, così il repo dice cosa c'è nel database.
4. Lovable rigenera `types.ts` e committa. Prima di committare sopra:
   `git pull --rebase`. Se avevamo scritto i tipi a mano, si tiene il suo file.
5. **Verificare che la tabella esista davvero**, senza fidarsi del «fatto»:
   una GET a `<VITE_SUPABASE_URL>/rest/v1/<tabella>?select=id&limit=0` con la
   chiave pubblica del `.env` risponde **404 `PGRST205`** se la tabella non
   esiste e **401** se esiste (all'anonimo è negata, come deve).

---

# 14. Stato attuale — ottobre 2026

**Piano a 10 fasi:**

1. ✅ Bug fix
2. ✅ Logo e brand identity
3. ✅ Icone custom
4. 🔄 **Applicazione brand identity / UX — IN CORSO**
5. Illustrazioni custom (empty state, splash, onboarding)
6. Miglioramenti UX/UI
7. Animazioni (Framer Motion → After Effects + Lottie)
8. Pagamenti Stripe
9. Gamification
10. App nativa con Despia

## Fase 4 — fatto

- **Blocco funzionale** dell'audit (punti 1-7): anteprima messaggi, badge zero,
  date, storico, affordance, doppio Esci.
- **Palette carta** applicata ovunque: zero colori Tailwind grezzi rimasti.
- **Audit punti 8-25**: chiusi tutti tranne il 22 (sezioni del profilo tutte
  uguali), che Tommaso ha bocciato.
- **Sagome disegnate** su card, bottoni, chip, tessere, righe e campi.
- **Accesso con Google e Apple** + schermata `ScegliRuolo`.
- **Onboarding** rifatto: icone custom, titoli in Shinjo, tag durata rimossi,
  avviso foto riscritto, colori employer corretti.
- **Linea divisoria disegnata** sopra la bottom nav.
- **Scheda annuncio (`JobDetailsSheet`) rifatta** — vedi §15.
- **Bacheca dell'employer** in Messaggi, con migration `cartellini` applicata
  — vedi §16. È una **funzione nuova**, non solo restyling.
- **Splash d'apertura** col logo animato in Lottie (prima era un video) — vedi
  §17. Anticipa un pezzo della Fase 5.
- **Cambio tab più leggero**: istantaneo, Lista e Annunci senza ricaricare a
  ogni visita (§12, Prestazioni).

## Da fare

⚠️ **AL LANCIO: togliere il `noindex`** (`<meta name="robots">` in
`index.html`, 8 dicembre). Fino ad allora politask.app sta fuori dai motori
di ricerca (Tommaso: cercando «Politask» su Google usciva il sito e l'AI
Overview). `robots.txt` resta tutto `Allow`: con un `Disallow` Google non
rilegge la pagina, non vede il `noindex` e l'indirizzo può restare nei
risultati. Per toglierlo subito senza aspettare: Search Console →
Rimozioni (temporanea, ~6 mesi; il `noindex` lo tiene fuori dopo).

⚠️ **PRIMA DEL LANCIO: togliere i dati di esempio.** Il 21 ottobre sono stati
preparati 12 annunci finti (12 account employer senza password, email su
`@demo.politask.invalid`, tutto `is_demo = true`) per una presentazione.
Stanno in `supabase/demo/` — **fuori dal repo** di proposito (`.gitignore`):
`dati-demo.json` (i dati), `genera-demo.mjs` → `carica-demo.sql`, e
**`cancella-demo.sql`** (toglie account, annunci e tutto ciò che vi è
collegato a cascata, poi le colonne `is_demo`). Si eseguono incollandoli in
Lovable: `LC_ALL=en_US.UTF-8 pbcopy < supabase/demo/cancella-demo.sql` (⚠️ senza `LC_ALL` pbcopy legge il file come MacRoman e «Caffè» arriva a Lovable come «Caff√®»: successo il 22 ottobre). Provati su PGlite
(Postgres vero): caricare due volte dà sempre 12 e 12, e la pulizia toglie
anche la candidatura di un utente vero a un annuncio demo senza toccare
l'utente. Se la cartella va persa: basta `DELETE FROM auth.users WHERE email
LIKE '%@demo.politask.invalid'` (cascata) e togliere le colonne `is_demo` da
`profiles` e `jobs`. ⚠️ Se Lovable ha registrato il caricamento in
`drizzle/migrations/`, cancellare anche quel file.
- La mappa mostra solo annunci **non scaduti** (`scade_il > adesso`, §19).
  Prima della migration della scadenza i demo duravano ~1–2 giorni (48 ore
  da `created_at`, che è «adesso meno 1–30 ore»); dopo, `carica-demo.sql`
  non scrive `scade_il`, quindi prende il default: **48 ore dal
  caricamento**. ⚠️ Per rimetterli freschi usare **`rinfresca-demo.sql`**
  (24 ottobre): aggiorna solo date e stato. `carica-demo.sql` invece
  cancella e ricrea, e porta via in cascata candidature e chat fatte sugli
  annunci demo.
- Nomi delle attività cercati sul web: nessuna attività con quei nomi a
  Genova («Bar Il Gozzo Blu» scartato: esiste «Il Gozzo» al Porto Antico).
  Coordinate: strade vere geocodificate da Mapbox col solo nome della via.

0. **Applicare in Lovable, PRIMA del push**: `20261021120100_cron_chiusura_lavori.sql`
   (la `assunzione_cuore` è già applicata e verificata) e verificare che
   pg_cron ci sia (`select * from cron.job`); poi
   `20261023120000_scadenza_annunci.sql` (§19) — ⚠️ il codice nuovo filtra
   su `scade_il`: pushato prima, mappa e Lista restano VUOTE. Verifica: GET
   `/rest/v1/jobs?select=scade_il&limit=0` → 200, non 400/42703. Poi provare
   il flusso intero con dati veri.
   **Applicata il 23 ottobre** la scadenza (verificata via REST, pushato il
   codice). La vista del titolo in chat è applicata (drizzle 0004).
   ✅ **Il cron applicato il 7 dicembre**, in un colpo solo con la funzione a
   7 giorni (§16): drizzle 0030, identica al carattere alle nostre due
   migration messe in fila. `cron.job` letto da Lovable: tutti `active`.
1. **Bacheca, employer e worker**: provarle con dati veri (appendere,
   assumere, terminare, l'avviso di scadenza; lato worker gli stati e la
   recensione dalla card) — scritte e verificate solo con dati finti.
2. ✅ **Pagine montate una volta sola** (3 novembre, §25). Da provare a
   mano sul Pixel: swipe, ritorno dal profilo, chat aperta e gesto
   «indietro» di Android.
3. **Revisione schermata per schermata** (in corso): fatte accesso,
   registrazione, onboarding, home, scheda annuncio, messaggi e chat (§18).
   Restano lista, annunci, crea annuncio, profilo, profilo pubblico, modifica profilo,
   impostazioni.
4. ✅ **Le due migration rimandate** (7 dicembre). Il trigger su
   `chats.updated_at` c'era GIÀ dall'8 agosto (`touch_chat_updated_at`):
   questa voce era vecchia. L'altra è
   `20261207130000_lista_chat_messaggi_automatici.sql`: la vista
   `chat_overview` porta in fondo `last_message_is_system` e `job_tags`.
   ⚠️ Riconoscere i messaggi automatici DAL TESTO era una falla piccola: chi
   scriveva a mano «Assunzione confermata per questo incarico.» faceva
   leggere all'altro, in lista, «Complimenti! Hai ottenuto questo lavoro.».
   Ora decide `is_system` (`anteprimaMessaggio`, 5° argomento); il testo
   solo se la colonna manca. I tag danno l'icona della striscia della chat
   senza la lettura `tag-annuncio`, che resta come ripiego. Le colonne si
   leggono con un tipo a parte in `useChats` (`ColonneNuove`), non dai tipi
   generati: il codice regge col database di prima e di dopo, ordine
   indifferente. Provata su PGlite (12 casi, sopra la vista di drizzle 0026,
   due giri) e sul banco col tocco (8 casi; col codice di prima ne falliscono
   2). Il banco ha `window.__richieste = []` per sapere quali letture partono
   e `window.__senzaColonneNuove` per fingere la vista di prima.
5. **Disegni mancanti** (avatar e pin non più: §6): cornici di chip e contenitore, eventuali
   illustrazioni per gli empty state.
6. ~~**Licenza Shinjo** — mail da mandare~~: non serve più (7 dicembre, §13).
7. **Landing/waitlist** su `politask.app`, con privacy e termini (servono anche
   per pubblicare l'app Google e per il GDPR).

## Punti aperti minori

- Contrasti al limite: ink su blu employer **4,41** e tessera accent **4,24**
  (serve 4,5).
- Focus arancione dei campi a **2,46** contro i 3:1 raccomandati — limite dei
  colori di brand, compensato con un tratto più spesso.
- Soglia mezza stella recensioni: 0.5.
- In alto a destra nella home ci andrà qualcosa (premium?), da decidere.
- Higgsfield: disdire il trial.

---

# 14b. L'ATLANTE — la revisione di tutte le schermate (17 novembre)

Per chiudere l'app «fino all'ultimo pixel» (Tommaso) non si rivede più a
memoria: si fotografano TUTTE le schermate, nei due ruoli e negli stati
(vuoto, pieno, schede aperte), e Tommaso annota sopra come al solito.
- `node brand/scatta-atlante.mjs [filtro]` → `atlante/<data>/` (fuori dal
  repo: `.gitignore`), JPEG a 390×844 ×2,625 (il Pixel), pagine lunghe in
  più parti numerate, `indice.json`. Banco montato (`banco.sh su`) e server
  di sviluppo su 8080. ⚠️ Col filtro la numerazione riparte da 1 e
  l'indice si sovrascrive: per l'Atlante vero, senza filtro.
- `node brand/provino-atlante.mjs <cartella> <da> <a>` → un provino a
  contatto, per controllare in un colpo che ogni scatto sia la schermata
  giusta (finiscono in `00-panoramica-*.png`).
- Stati VUOTI: il banco non ha permessi per riga (tutti vedono tutto), quindi
  le scene con `svuota: [tabelle]` svuotano le tabelle finte nel momento in
  cui il banco le espone (`window.__db`), prima di ogni lettura.
- ⚠️ Lo splash va saltato (`politask.salta-splash` in sessionStorage, a ogni
  caricamento: lo script lo fa in `addInitScript`), se no le pagine della
  barra aspettano lui e non si montano (§17).
- Primo Atlante: 17 novembre, 51 scene, 77 immagini.
- Le PROVE di poche scene: `ATLANTE_OUT=<cartella> node brand/scatta-atlante.mjs
  lista-esplora,profilo-worker` (filtri separati da virgola, cartella a parte:
  l'Atlante del giorno non si tocca).
- **Secondo giro (17 novembre, sera)**:
  - **`FreccettaIcon`** (disegno di Tommaso, `brand/icone/freccetta.svg`) al
    posto di TUTTI i chevron di lucide; le altre direzioni con `rotate-*`.
  - **Paga in Shinjo 18 px** nelle card: PROVATA E BOCCIATA (Tommaso:
    «stavano meglio prima in Outfit su una riga»; in Shinjo «60€ forfait
    netti» andava a capo). Resta Outfit 15 semibold nell'inchiostro del
    ruolo, anche nella lista del locale sulla mappa (era un badge pieno).
  - **Lo storico lavori** (`profile/RigheStorico.tsx`, una forma per Profilo
    e Profilo pubblico): righe con la tessera del mestiere, titolo su due
    righe, «Attività · 23 ott» (l'anno solo se non è quello in corso), il
    cuore solo come icona; le prime tre, poi «Mostra tutti». Via la
    fisarmonica, le card dentro la card, «Concluso» e la parola «Cuore».
    `TesseraIcona ruolo="worker"`: lo storico di un worker visto da
    un'attività resta arancione. ⚠️ Il worker non legge gli annunci chiusi:
    nel suo profilo molte righe avranno la valigetta.
  - **I menu della pressione lunga APPUNTATI** (`ui/MenuContestuale`): una
    puntina della bacheca in alto al centro, nel colore del ruolo, che si
    pianta a 12 fps mentre il foglietto entra; il foglietto pende di 1° verso
    la cosa premuta (`rotate`, non `transform`). Sotto la cosa premuta lo
    stacco è 16 px: la testa della puntina sporge. Piantata la puntina, il
    foglietto DONDOLA attorno a lei e si ferma (pose del pendolo dello scotch,
    più piccole, 12 fps, mezzo secondo: un menu che continua a muoversi fa
    sbagliare il tocco). Misurato: 0 → 1,8 → −1,4 → 0,9 → −0,5 → 0,2 → fermo.
  - **La PUNTINA anche sulle card** (`Foglietto puntina="sopraSx|sopraDx"`):
    sulle sezioni che si TOCCANO — Interessi e Storico del proprio Profilo.
    Senza niente erano un buco nel ritmo fra fogli attaccati. Lo storico nel
    profilo PUBBLICO si legge soltanto (righe non toccabili): lì lo scotch.
  - **La card di carta** (`ui/CartaCard.tsx`): vedi «LA CARD È UN
    COMPONENTE» in §6. Provata il 17 in Lista e Profilo, passata a tutta
    l'app il 18 novembre.
  - Le sezioni del profilo pubblico hanno i titoli in Shinjo (`titolo-mini`).
- **IL POST-IT (18 novembre)** — `ui/PostIt.tsx`, disegno di Tommaso
  (`brand/icone/post-it.svg` → `icons/postit.ts`: ombra, contorno, foglio,
  angolo, tavola 90,86 × 91,18).
  - **La regola** (Tommaso): post-it = una NOTA o una COSA DA FARE,
    provvisoria. Solo dove l'app ha già un consiglio/nota o dove serve
    davvero un promemoria: «non ne creerei di inutili per mettere i post-it».
    Scotch = attaccato, da leggere; puntina = appeso, si tocca; post-it =
    ricordati di questo.
  - **Dove** (6 punti): configurazione → «Carica fino a 10 foto…» /
    `testi.testoFoto`; area del privato → «Non mostreremo mai il tuo
    indirizzo» SULLA mappa (fuori dal ritaglio, `pointer-events-none`);
    annuncio passato con candidature da vedere → «Non è più sulla mappa…»;
    Profilo incompleto → «Manca la foto» / «Scrivi due righe su di te» /
    «Racconta la tua attività», sull'angolo dell'intestazione, porta a
    Modifica profilo; bacheca worker → «Recensisci» (al posto dell'etichetta
    «Da recensire» sulla foto); bacheca employer → «Finito?» sul cartellino
    con la data di fine passata (`eScaduto`).
  - **NON post-it**: gli stati («anteprima del tuo annuncio», «scaduto»), i
    dati («Posizione approssimativa»), «Resta visibile 48 ore» sotto
    «Pubblica» (sembrerebbe un bottone), i suggerimenti dei campi.
  - **Colori come scotch e toast**: foglio = pastello del ruolo al 55% sul
    foglio (opaco), risvolto all'85%, contorno l'inchiostro del ruolo al 75%,
    ombra `paper-line`, testo inchiostro in Shinjo 16 (era 18: «un po' grossi»,
    Tommaso, 18 novembre; 16 è il minimo per Shinjo, sotto il tratto fa rumore).
  - **La misura la fa il testo**: l'altezza dà la scala; se il testo è più
    largo del quadrato il disegno si allunga in TRE FETTE (0–38 e 52–90,86
    in scala, la centrale stirata: lì il bordo è quasi dritto). ⚠️ Ogni
    fetta `overflow="hidden"`: con `visible` quella stirata disegnava tutta
    la tavola allargata 16 volte (fasce larghe quanto lo schermo). Mai più
    stretto del quadrato (`minWidth` dopo la misura).
  - `misura="piccolo"` (parole sole sulle card) / `"grande"` (frasi in
    riga) / `"quadrato"` (larghezza fissa `w-…`, altezza dalla proporzione
    della tavola): i margini lasciano libero l'angolo arricciato. ⚠️ Il
    quadrato non usa il `minWidth` calcolato: dipenderebbe dalle righe, che
    dipendono dalla larghezza, e potrebbe rimbalzare.
  - ⚠️ **Una nota non deve spingere giù il contenuto** (Tommaso, 18
    novembre): il consiglio delle foto in configurazione in riga faceva
    slittare la griglia. Ora è un QUADRATO (120 px, poi 108 col testo a 16) fuori dal flusso, in
    alto a destra della sezione, nello spazio vuoto fra le due sezioni
    (`-top-10`): sotto finisce prima della griglia (a 136 copriva la X della
    terza foto), sopra entra solo nel margine (a `-top-9` copriva la fine del
    suggerimento sotto la mappa del privato, ora `max-w-[60%]`). Righe a 1,05
    e Shinjo 17 (`titolo-mini`); il testo del worker è diventato «Fino a 10 foto per mostrarti al meglio» («Carica» ripeteva «Aggiungi» sotto) perché ci stia: misurato `scrollHeight`
    contro `clientHeight` nelle tre versioni.
  - Due post-it nella stessa schermata (il privato in configurazione: area
    e foto) restano tutti e due, ma MAI dallo stesso lato con la stessa
    inclinazione (Tommaso): l'indirizzo a sinistra a −3°, le foto a destra a
    +3° (prop `gradi`).
  - ⚠️ Un post-it sull'angolo di una card non deve uscire dallo schermo:
    «Manca la foto» a `-right-2` perdeva l'angolo arricciato oltre il bordo.
  - Storto dal seme ±3° (`rotate`), entrando «si attacca» (3 pose, 12 fps).
  - Sul banco: `ritocco` dei dati finti nel setter di `window.__db` (lo
    stesso trucco di `svuota`) per i casi che il banco non ha (cartellino
    scaduto, candidature da vedere su un annuncio passato, privato).

# 15. La scheda annuncio — la gerarchia, e perché

`components/map/JobDetailsSheet.tsx`. Aperta dal pin sulla mappa, dalla lista e
dal profilo pubblico: è **la schermata su cui si decide**, quindi l'ordine degli
elementi non è una questione di gusto.

## L'ordine

Segue le domande che uno studente si fa, nell'ordine in cui se le fa:

1. **che lavoro è** → titolo, `titolo-sezione` 24px, riga intera
2. **quanto paga** → Shinjo 28px nell'inchiostro del ruolo
3. **quando** → orario, una riga con l'orologio
4. **che tipo è** → i tag, chip con la sagoma
5. **chi lo offre** → una riga alta 68px: avatar 44, nome in Shinjo, chevron
6. **i dettagli** → descrizione
7. **dove esattamente** → minimappa + indirizzo

Prima l'employer stava **in cima**, con un avatar da 56px: l'elemento più grande
della schermata era la risposta alla domanda che si fa per ultima. Indeed, Subito
e Airbnb mettono tutti l'oggetto prima di chi lo offre.

## Le quattro correzioni che contano

1. **La paga non è più un badge pieno.** Usava `theme.btnFilled`, cioè lo stesso
   riempimento del bottone «Candidati» sulla stessa schermata: sembrava
   premibile. Ora è un numero grande in `--brand-orange-ink` / `-blue-ink`
   (4,66 e 5,86) — peso visivo massimo, zero affordance. E avendo la riga tutta
   per sé regge i formati liberi («150/settimana»), che accanto al titolo
   mandavano a capo entrambi: era la causa delle «scritte che volano».
2. **Separatori → `.linea-divisoria-sopra`.** Erano quattro `border-t` da 1px,
   la cosa più «fatta col CSS» di una schermata in cui ogni altro margine è
   tagliato a mano.
3. **Le intestazioni erano illeggibili**, non solo brutte: `DESCRIZIONE` e
   `POSIZIONE` erano 14px in `text-primary`, cioè l'arancio pastello a **1,9:1**
   su carta — e in Shinjo sotto i 18px, che è l'altra regola violata. Ora sono
   `titolo-mini` (17px) in inchiostro, **11,6:1**, in tondo: «Descrizione»,
   «Dove».
4. **Due altezze, e la nuvoletta non c'è più.** Era `h-[90vh]` fissa con il
   footer in `absolute`: un annuncio da tre righe occupava comunque il 90% dello
   schermo, con ~350px di vuoto in fondo. Vedi la sezione qui sotto.

## I due agganci — e perché la nuvoletta è sparita

Sulla mappa c'era un `Popup` di Mapbox che mostrava titolo, paga, orario e tag;
toccandolo si apriva la scheda, che mostra le stesse cose **più** employer,
descrizione e posizione. Era l'anteprima di una cosa che stava a un tocco di
distanza: **due tocchi per lo stesso contenuto**, più un elemento in più da
mantenere e da disegnare.

Ora il pin apre direttamente la scheda, che si ferma bassa — **esattamente la
testa, bottone e il suo spazio sotto compresi, e niente dell'employer**
(Tommaso: «nell'anteprima non si deve intravedere l'employer») — la mappa resta visibile sopra,
il pin non viene coperto, e per il resto si trascina in su. È Apple Maps e
Google Maps.

Conseguenze strutturali, tutte obbligate:

- **Il bottone «Candidati» sta nella testa, non in fondo.** Con gli agganci il
  fondo della scheda è sotto la piega: un footer là sotto sarebbe invisibile
  finché non trascini, e l'azione principale non si merita un trascinamento.
- **L'aggancio basso si MISURA** (`refTesta` + ResizeObserver →
  `altezzaAggancio`), non si stima. Lo spazio sotto il bottone è il `pb-` del
  blocco azione (24 px + safe area), dentro la misura; l'arrotondamento è
  per difetto, così non spunta nemmeno un pixel della divisoria. L'indizio
  che sotto c'è dell'altro lo dà la fessura in testa, non un pezzo di riga.
  ⚠️ Era fisso a **320px**, contato sul caso peggiore, e il «Candidati» toccava
  il bordo **anche col titolo su una riga**: vaul trasla la scheda di
  `finestra − aggancio`, ma la scheda è alta **92vh**, quindi se ne vede
  `aggancio − 8vh` = 320 − 68 = **252px** su un 844. Qualunque aggancio in px
  su una scheda non a tutta altezza va sommato a quella differenza.
  Misurato a 390×844, titolo su una o due righe.
- ⚠️ Per questo l'aggancio attivo è uno stato **alta / bassa**, non il valore:
  il valore cambia con la misura e vaul vuole che `activeSnapPoint` sia uno
  degli `snapPoints`. Il ref è a callback (`useCallback`) perché il contenuto
  sta nel portal e nasce solo a scheda aperta: `useMisure` misurerebbe al
  montaggio, quando il nodo non c'è.
- ⚠️ **Gli agganci vaul si calcolano sull'altezza della FINESTRA**, non su quella
  della scheda: vaul trasla di `finestra × (1 − aggancio)`. La scheda è
  `h-[92vh]` (in cima resta un po' di mappa), quindi **l'aggancio alto è 1**,
  non 0,92 (`AGGANCIO_ALTO`). Con 0,92 la scheda «aperta tutta» scendeva
  dell'8%: fondo a 912 su 844, e negli annunci corti l'ultima parte era fuori
  schermo e non scorreva, perché entrava giusto nell'area (Tommaso, 22
  ottobre). Era lo stesso errore di conto dell'aggancio basso, corretto lì due
  giorni prima e non qui. Verificato trascinando col dito: scheda da 68 a 844,
  e il contenuto lungo scorre fino in fondo.
- **Anche l'aggancio alto si MISURA** (`refContenuto` → `fondoContenuto`):
  se il contenuto finisce prima della scheda, l'aggancio alto si ferma lì
  (con la stessa correzione degli 8vh); se è più lungo resta 1 e scorre. Un
  annuncio corto tirato su lasciava mezza scheda di carta vuota (Tommaso, 22
  ottobre). Misurato: annuncio corto → fine contenuto esattamente sul bordo,
  0 px di vuoto; medio e lungo → aperta tutta, scorre. ⚠️ `setActiveSnapPoint`
  confronta col valore dell'aggancio alto di quel giro, non con la costante.
- ⚠️ **Gli agganci vanno passati come LO STESSO array** (`useMemo` sui due
  valori). vaul, a ogni ridisegno con un array nuovo, rimette la scheda
  sull'aggancio corrente: alla chiusura la pagina ridisegna la scheda, e la
  scheda trascinata giù a 823 px saltava indietro a 568 in un fotogramma
  prima di scendere (Tommaso, 24 ottobre: «c'è un lag»). Misurato
  registrando la posizione a ogni fotogramma; ora scende dritta.
  Scartata prima un'altra ipotesi: su Safari vaul fissa il `body` in
  `position: fixed`, ma solo per le schede aperte da un SUO trigger
  (`hasBeenOpened`): le nostre le apre il codice, quindi non succede.
- ⚠️ **L'aggancio va CONTROLLATO** (`activeSnapPoint` + `setActiveSnapPoint`).
  Lo stato interno di vaul vive nella Root, che qui non si smonta mai: chi
  apriva la scheda, la trascinava in alto e la chiudeva, la ritrovava già aperta
  tutta al giro dopo. Si rimette basso a ogni chiusura.
  ⚠️ **Ma dopo la discesa** (18 dicembre, Tommaso: «il profilo da un
  annuncio ti ci porta in maniera scattosa»). Rimesso basso nell'istante
  della chiusura, vaul portava la scheda all'aggancio basso in UN fotogramma
  (da 68 a 567 px, il velo da 1 a 0) e solo da lì la faceva scendere:
  «Vedi profilo» e tocco fuori a scheda alta. Ora dopo 500 ms
  (`DISCESA_SCHEDA_MS`, la durata di vaul).
- ⚠️ **Trascinata giù con calma si CHIUDE** (18 dicembre). Con gli agganci
  vaul chiude solo con un colpo veloce: lasciata piano tornava all'aggancio
  più vicino, anche tirata giù fino a lasciarne fuori 20 px. Ora, a scheda
  bassa, oltre un quarto della parte visibile si chiude (`lasciata`, la
  regola di vaul per le schede senza agganci), e la si manda giù DA DOVE È
  (stile scritto sulla scheda): chiamando solo `onClose` risaliva di colpo
  all'aggancio e poi scendeva. Da alta, giù porta alla bassa.
- ⚠️ **La mappa piccola nasce quando si vede** (18 dicembre). Era creata a
  ogni apertura, anche a scheda bassa dove il «Dove» non si vede: una mappa
  Mapbox intera nello stesso istante in cui la scheda doveva partire.
  Misurato col processore 4× più lento: partenza a 250 ms dal tocco e 7–12
  fotogrammi persi; senza, 1–2. Ora nasce a scheda tirata su, a salita
  finita (`conMappa`, prop `crea` di `LocationMiniMap`), e muore alla
  chiusura. Una «map load» in meno per ogni annuncio solo sbirciato. Prima
  c'è il riquadro vuoto della stessa forma.
- vaul inietta da sé il CSS degli agganci, quindi l'overlay nero è trasparente
  all'aggancio basso e sfuma entrando in quello alto: non serve aggiungere nulla.
- Vale anche in Lista e Profilo pubblico, dove una mappa dietro non c'è. È una
  scelta di coerenza — lo stesso oggetto si apre nello stesso modo — ma è
  discutibile e si può differenziare con un prop.

## Trappole incontrate qui

- ⚠️ **`DrawerTitle` porta di suo `text-lg leading-none font-semibold`**, e le
  utility di Tailwind battono `@layer components`: la sola classe
  `.titolo-sezione` restava a 18px. Le misure sono ripetute come utility di
  proposito.
- ⚠️ **`DrawerHeader` ha `p-4` suo**: sommato al `px-4` del contenitore faceva
  40px da sinistra, fuori dalla griglia a 16 del resto dell'app. Azzerato.
- ⚠️ **`LocationMiniMap` stampa quartiere e indirizzo CENTRATI** sotto la mappa.
  Non le si passano più: l'indirizzo lo stampa la scheda, allineato a sinistra.
- ⚠️ **Niente `.safe-bottom` sul footer**: azzera il `pb-3` nei browser dove
  l'inset vale 0, esattamente come `.safe-top` con `pt-*`. Si usa
  `pb-[max(0.75rem,env(safe-area-inset-bottom))]`.
- Il bottone usa `size="lg"`, non `h-14 rounded-xl` scritto a mano: è la **size**
  che accende la sagoma disegnata (`compoundVariants` in `ui/button.tsx`).
- ⚠️ `variant="default"` è **arancione anche per l'employer** — `--primary` non
  è ribaltato sotto `[data-ruolo]`. Serve `theme.btnFilled` nel `className`, che
  sovrascrive il fondo lasciando la sagoma.
- Tolto il ripiego con `theme.primary` + `text-primary-foreground` (inchiostro su
  blu scuro: il bug ricorrente numero uno) e il codice morto `categoryLabels` /
  `categoryColors`, calcolati e mai usati.

## La card in Lista — un indice, non un'anteprima

La card della Lista (`JobsList` in `pages/Lista.tsx`) ripeteva la scheda:
tag, orario, data, paga in un badge (con un «€» doppio: «€ 9€/h»). Tutto già
nella scheda che si apre al tocco. Ora: **tessera col mestiere + titolo + una
riga «zona · paga»**, la paga in `primary-strong`.

⚠️ La paga sta **a destra, in colonna sua**: con titolo e «zona · paga» tutti
a sinistra la card era piena da un lato e vuota dall'altro (Tommaso:
«sbilanciato»). A destra è anche dove l'occhio la cerca scorrendo, e i valori
si confrontano in colonna. Titolo fino a due righe, paga fino a due righe in
un massimo del 38% della larghezza («150/settimana» ci sta su una).

La stessa riga sta negli **Annunci attivi del profilo pubblico** (23
ottobre): prima erano card grigie con un bordo CSS da 1 px DENTRO la card
disegnata, l'icona in un quadratino pastello e «€ 9€/h». Lì la riga sotto il
titolo è l'orario (la zona è quella del locale, uguale per tutti), e le righe
sono divise dalla linea sottile — anche le recensioni sopra, che avevano un
`border-b` liscio: due separatori diversi nella stessa schermata non vanno.

Perché queste due e non solo il titolo: in una **lista**, senza mappa, il
«dove» non si vede altrimenti, e la paga è il dato con cui si sceglie se
aprire o no (Indeed, Subito, InfoJobs la tengono tutti nella riga). L'orario
e i tag di durata si leggono nella scheda; il mestiere lo dice già l'icona.

## Ancora da decidere

- **La paga in Shinjo**: è un valore, e la regola dice che i valori stanno in
  Outfit (il select del quartiere). Qui è però un uso da *display* a 28px, che è
  esattamente ciò per cui Shinjo esiste. Se stona, è una riga da cambiare.
- ~~La **distanza** («a 800 m da te»)~~: **SCARTATA** (Tommaso, 7 dicembre:
  «io non la metterei»; d'accordo). A Genova la distanza in linea d'aria
  inganna: con salite, crêuze e ascensori 800 m possono essere 5 minuti o
  20. Per i privati la posizione è spostata fino a 100 m dentro un'area di
  300, quindi il numero sarebbe falso proprio lì. Il «dove» lo dice già la
  mappa col punto «tu sei qui», e la Lista è già ordinata per vicinanza.
  Non riproporla.

---

# 16. La bacheca — employer e worker, ottobre 2026

**Cos'è.** In Messaggi, per l'employer, due schede **Chat | Bacheca** (le
stesse linguette di Lista). La bacheca mostra chi lavora con lui, o chi sta
provando, come **cartellini appesi**: due per riga, con una puntina, un po'
storti. Toccando un cartellino si apre una scheda con gli accordi e le azioni.
Il **«+»** (tratteggiato, sempre l'ultimo posto) appende una persona di cui ha
accettato la candidatura. Sotto, chiusa, la sezione **Conclusi**.

Idea e decisioni sono di Tommaso; la **versione worker** («al contrario») è il
prossimo passo e la tabella è già pronta per lei.

## Il modello — e le decisioni che lo reggono

- **Tabella `cartellini`**, una riga per persona appesa. Migration in
  `supabase/migrations/20261006120000_cartellini.sql` (commentata) e
  `drizzle/migrations/0000_cartellini.sql` (quella eseguita da Lovable).
- ⚠️ **Lo stato NON sta sul cartellino: si legge dalla candidatura.**
  `accepted` = in prova, `hired` = assunto, `completed` = concluso
  (`STATO_DA_CANDIDATURA` in `lib/bacheca.ts`). Così bacheca e chat non possono
  contraddirsi.
- **Il «+» appende IN PROVA, non assume.** Tommaso ha voluto poter appendere
  anche chi non è assunto (il turno di prova al bar). La candidatura resta
  `accepted`; dalla scheda si può poi **Assumere** (stesso effetto del bottone
  in chat, messaggio automatico compreso) o **Togliere dalla bacheca** (stacca
  solo il cartellino: candidatura e chat restano).
- **Chi viene assunto compare da solo**: trigger `appendi_assunto` sul
  passaggio a `hired`, da qualunque parte arrivi.
- **`employer_id`, `worker_id`, `job_id` li scrive il database** (trigger
  `compila_cartellino`), leggendoli dalla candidatura: il client non può
  appendere alla propria bacheca la candidatura di un annuncio altrui.
- **Permessi**: l'employer fa tutto sui suoi cartellini, il worker li **legge**
  soltanto (gli accordi li ha scritti l'employer).
- **Nella stessa migration è stata chiusa una falla**: la policy «Workers can
  update own applications» lasciava al worker **qualsiasi** colonna, `status`
  compreso — poteva darsi `hired` da solo. Ora il trigger
  `proteggi_candidatura` gli lascia solo `is_reviewed`, e una candidatura
  nasce sempre `pending`.

## Gli accordi NON sono un contratto

Tommaso: «sono cose che non influiscono un contratto reale, segnano solo
all'interno dell'app questi dati». Quindi:

- tutto **facoltativo**, nessuna validazione oltre il minimo (paga ≥ 0, fine
  dopo l'inizio);
- la sezione si chiama **«Accordi»**, mai «Contratto»;
- ⚠️ data di fine vuota = **«Nessuna data di fine»**, mai «a tempo
  indeterminato»: in Italia è un tipo di contratto preciso;
- niente riga di avviso «non ha valore di contratto»: proposta e scartata da
  Tommaso («anche senza»).

Campi: date di inizio e fine, **paga** come importo + unità (ora, giorno,
settimana, mese, forfait), **giorni** della settimana, **orari** in testo
libero.

- **I giorni sono uno SCHEMA settimanale, non un calendario.** Tommaso temeva
  non funzionassero per lavori di mesi: valgono uguale per due settimane o sei
  mesi. Il loro vero limite sono i turni variabili, per cui sono facoltativi
  e affiancati dal campo «Orari e turni».
- **Tre modi dei giorni, senza colonne nuove** (`modoGiorni` in `lib/bacheca.ts`):
  - **fissi** — i chip L…D (`giorni` = i giorni scelti, `null` se nessuno);
  - **«Variabili»** — `giorni = []` (array vuoto ≠ null: è una risposta);
  - **«Un giorno solo»** — `data_inizio = data_fine`: la sezione Date diventa
    «Il giorno» con un campo solo e spariscono +1 settimana / +1 mese.
  Lo leggono cartellino («Il 21/10», «Turni variabili») e scheda del worker.
- **La paga si precompila dal testo dell'annuncio** («9€/h» → 9, ora) con
  `leggiPagaDaTesto`, ma **non si salva** finché l'employer non preme Salva.
- **Nessun totale della paga**: servirebbero le ore a settimana, che non
  chiediamo. Mostrarlo sarebbe un numero inventato.

## Il flusso dell'assunzione (deciso da Tommaso il 21 ottobre)

annuncio → candidatura → l'employer **accetta** (si apre la chat) → accordi
in chat → l'employer **assume** → **compila il cartellino** → lavoro →
fine → recensione del worker + **cuore** dell'employer.

- **«Compila il cartellino» subito dopo «Assumi»**, dalla chat
  (`handleHireWorker` in Messaggi) e dal cartellino in prova. È
  `SchedaCartellino` con `compila`: titolo, invito, «Salva il cartellino», e
  in fondo l'interruttore **«Togli l'annuncio dalla mappa»** (acceso di
  default) — prima era una finestra separata dopo l'assunzione. Dalla chat
  si apre con `sopraChat` (drawer e overlay a `z-[70]`: la chat è
  `z-[60]`). ⚠️ L'assunzione dalla chat ora è **aspettata**, non più «fire
  and forget»: il cartellino lo crea il trigger proprio su quel cambio di
  stato, e il modulo deve trovarlo.
- **Data di fine, anche indicativa.** Dal giorno dopo, `PromemoriaScadenza`
  chiede estendi / concludi. Per gli **assunti** c'è il conto alla rovescia:
  **7 giorni pieni** (erano 5 fino al 7 dicembre, Tommaso: «una
  settimana»), poi il lavoro **si chiude da solo** (fine 10 → domanda
  l'11 → chiusura la notte del 18). ⚠️ Il numero sta in DUE posti da
  cambiare insieme: `GIORNI_PER_DECIDERE` in `lib/bacheca.ts` (il testo
  «si chiude da solo il …») e `data_fine + 7` in `chiudi_lavori_scaduti`
  (migration `20261207120000_chiusura_dopo_una_settimana.sql`, provata su
  PGlite: 12 casi, con la versione a 5 ne falliscono 2). La chiusura la fa
  il **server**: `chiudi_lavori_scaduti()` ogni giorno alle 03:15 UTC con
  **pg_cron** (migration `20261021120100_cron_chiusura_lavori.sql`, a parte
  apposta; ⚠️ applicata solo il 7 dicembre: fino ad allora nessun lavoro si
  è mai chiuso da solo), e scrive in chat «Il lavoro si è chiuso automaticamente». I
  cartellini «in prova» non si chiudono da soli: non sono ancora un lavoro.
- **Senza data di fine: ogni 3 mesi dalla data di ASSUNZIONE** l'app chiede
  «è ancora attivo?». `assunto_il` lo scrive il trigger all'assunzione, non
  si vede in interfaccia; `ultimo_controllo` ricorda solo l'ultima risposta.
  ⚠️ **Senza risposta NON si chiude**: un lavoro può durare più di tre mesi.
- ⚠️ **IL CUORE NON C'È PIÙ (1° dicembre)**: tolto su indicazione dei legali
  (un giudizio pubblico di chi offre lavoro su chi lo fa). L'app non lo
  chiede e non lo mostra (via `useCuoriWorker`, la domanda in
  `PromemoriaScadenza`, il segno nello storico, il timbro); la migration
  `20261201120000_via_i_cuori.sql` cancella i cuori già messi, le notifiche
  «Lavoro confermato» e la funzione `cuori_del_worker` (ordine
  indifferente rispetto al codice). Le colonne restano, vuote. Quello che
  segue è la storia.
- **Il cuore** (storia): a lavoro concluso (da lui, dalla chat, o automaticamente)
  l'employer vede «Com'è andata con…?» → **Metti il cuore** o **Salta**.
  `cuore` true/false + `esito_il`; la card resta finché `esito_il` è NULL. I
  lavori già conclusi prima della migration non la chiedono (recupero).
  **Pubblico**: nello storico del worker, nel suo profilo e in quello
  pubblico, solo quando c'è (nessun cuore ≠ voto negativo). Si legge con la
  funzione `cuori_del_worker`, che restituisce solo gli id — il cartellino
  ha anche la paga, e le policy RLS sono per riga, non per colonna.
- L'employer può **concludere in qualunque momento** (chat, scheda).
- ⚠️ **I messaggi automatici si scrivono PER CHI LEGGE**
  (`lib/messaggiSistema.ts`). Quello d'assunzione era salvato con la voce
  del worker («🎉 Complimenti! Sei stato assunto…») e la chat lo stampava
  uguale per tutti: l'employer leggeva i complimenti per un'assunzione fatta
  da lui (Tommaso, 22 ottobre). Ora nel database va un testo NEUTRO
  («Assunzione confermata per questo incarico.») e chat e anteprima lo
  riscrivono: worker «Complimenti! Hai ottenuto questo lavoro.» (niente
  «assunto» al maschile), employer «Hai assunto {nome} per questo lavoro.».
  I vecchi con l'emoji si riconoscono e si mostrano uguale. Niente emoji nei
  messaggi automatici né nella finestra di recensione (Tommaso: via i
  coriandoli).
- `PromemoriaScadenza` mostra **una domanda alla volta**: scadenza → cuore
  → trimestrale (`prossimoPromemoria` in `lib/bacheca.ts`). La finestra è
  `FinestraPromemoria`, separata per poterla vedere con dati finti.
- Pallino sulla scheda «Bacheca» finché c'è una scadenza da decidere.

## Il disegno — cartellino da pacco (dal 20 ottobre)

Tommaso: «devono sembrare cartellini da pacco, in cartoncino con il foro e lo
spago». Cambiati solo contorno, foro e puntina; colori, contenuti, griglia e
dimensioni restano.

- **Forma**: angoli in alto **smussati in diagonale** (26×26 px), angoli in
  basso arrotondati (18 px, il raggio del disegno precedente), **foro** in alto
  al centro (centro a 22 px dal bordo, Ø 12) con **anello di rinforzo** (Ø 26).
  Costanti in `lib/formaCartellino.ts`.
- ⚠️ **Non è più `.material-card` né il ritaglio a 9 sezioni**: il 9 sezioni
  stirerebbe il foro (sta al centro di una banda) e fa sparire i tratteggi sui
  lati lunghi (§12). Il tracciato è **calcolato in pixel** dalle misure vere
  della card (`SagomaCartellino.tsx`, `offsetWidth/Height` + ResizeObserver —
  non `getBoundingClientRect`, che sul cartellino ruotato dà il riquadro
  ruotato).
- **L'irregolarità è quella del disegno di Tommaso, misurata** su
  `sagoma-card-a.svg`: un vertice ogni ~5,5 px spostato di ±0,5 px (dev 0,33).
  Rumore in pixel lungo il perimetro, **seme dall'id**: stesso disegno a ogni
  render, e una card più larga ha più vertici, non un tratto più slabbrato.
- ⚠️ **Il foro è vuoto davvero**: riempimento della card e dell'anello con
  `fill-rule: evenodd` che include il cerchio del foro. Verificato sui pixel:
  dentro il foro c'è `#F4EEE2`, la bacheca, non `#FAF6EB` della card.
- ⚠️ **Tinta dell'anello al 35% foglio / 65% incavo (~`#EEE8DA`)**. Al 60%
  veniva `#F3EDE1`, cioè il colore della BACHECA: anello e foro identici, il
  foro si leggeva solo dal tratto.
- **Contenuto da 44 px** (l'anello finisce a 35). ⚠️ Con la proporzione fissa
  questo toglie ~34 px all'interno, cioè tutto lo spazio libero che c'era:
  la **foto non ha più una proporzione sua**, prende lo spazio che resta
  (`flex-1 min-h-0`, ~137×67 a 360 px, ~152×88 a 390, `object-[center_30%]`
  per non tagliare i volti). I testi sono `shrink-0`, e la seconda riga ha
  **altezza fissa** (`h-4`) anche vuota, se no le foto di due card vicine
  avrebbero altezze diverse.
- **Puntina**: l'ago entra **esattamente nel centro del foro**. Le punte dei tre
  disegni sono misurate (`PUNTE_PUNTINE` in `icons/puntine.tsx`: punto più
  basso dell'ago, getPointAtLength in Chrome) e la puntina si posiziona da lì,
  larga 21 px come prima. Tolto lo spostamento casuale orizzontale. Testa nel
  colore del ruolo, ago in inchiostro; provate a 390px: arancio pastello e
  `employer-700` reggono. Stanno fuori dalla sagoma, sopra il contenuto.
- **«Aggiungi»**: stessa forma, **tratteggiata** (2,2 px, trattini 11/11, la
  cadenza del disegno di prima), col foro e l'anello, **senza puntina**: è un
  posto libero. `cartellino-tratteggiato.svg` è stato cancellato.
- **Inclinazione** fino a ±1,9°, più delle liste (±0,5°): una bacheca non è un
  elenco ordinato. Inclinazione e puntina derivano dall'**id** (`varieta`),
  così riordinare non le rimescola. Rispetta `prefers-reduced-motion`.
- **Il chip «In prova» sta in basso al centro della foto**: negli angoli la
  maschera della foto lo tagliava.
- **Unità di paga a chip, non un menu**: Radix `Select` dentro vaul, vedi §12.

## Codice

- `lib/bacheca.ts` — **sorgente unica delle azioni**: `assumi`,
  `terminaLavoro`, `appendi`, `stacca`, `salvaAccordi`, più date, paga e
  varietà. La chat usa le stesse funzioni.
- ⚠️ **`chiudiAnnuncioSeNessunoResta`**: prima «Concludi» in chat chiudeva
  SEMPRE l'annuncio — con due persone assunte, terminarne una lo toglieva di
  mezzo anche per l'altra. Ora lo chiude solo se non resta nessuno assunto o
  in prova.
- ⚠️ **Le date sono colonne `DATE`**: si confrontano come stringhe locali
  (`oggiISO`), mai con `new Date("2026-10-06")`, che le legge come mezzanotte
  UTC e a Genova sposta il giorno.
- `hooks/useCartellini.ts` — letture in react-query: la bacheca e i candidati
  da appendere (accettati non ancora appesi). La chat per il tasto «Chat» si
  legge con una query sola per tutti i cartellini, non una a testa.
- La scheda attiva sta nell'URL (`/messaggi?vista=bacheca`): tornando da un
  profilo aperto dal cartellino si ritrova la bacheca.

## La versione worker — «al contrario» (dal 20 ottobre)

In Messaggi anche il worker ha **Chat | Bacheca**. Ci vede i lavori in cui è
stato preso: **solo** quelli che un employer ha appeso alla sua bacheca. Le
candidature restano in Lista → Candidature.

- **Legge gli stessi cartellini** dell'employer (`hooks/useLavoriWorker.ts`,
  RLS: il worker legge, non scrive). Tre query fisse: cartellini con
  candidatura, annuncio e attività dentro; recensioni; chat.
- **Gli stati, tutti da dati esistenti** (`statoLavoro` in `lib/bacheca.ts`),
  nessuna colonna nuova:

  | Stato | Regola | Badge |
  |---|---|---|
  | In prova | candidatura `accepted` + cartellino | `warning-soft` |
  | Assunto | `hired` | `success` pieno |
  | Finito | `accepted`/`hired` ma `data_fine` passata | `paper-sunken` + ink |
  | Da recensire | `completed`, nessuna recensione | **pieno di ruolo** (l'unico che chiede un'azione) |
  | Concluso | `completed`, recensione fatta | `neutral-soft`, card al 60% |

- ⚠️ **«Recensito» = esiste una riga in `reviews`** per quel lavoro e quel
  worker, **non** `applications.is_reviewed`: quel campo `ReviewPrompt` lo
  mette a `true` anche quando la finestra viene chiusa o saltata senza
  recensire. Usarlo avrebbe mostrato «Concluso» a chi non ha mai recensito.
- **La card dice poco, la scheda dice tutto** (Tommaso, 20 ottobre). Fuori
  solo foto con lo stato, attività e ruolo. Toccandola si apre
  **`SchedaLavoro`** (drawer, sola lettura): attività con lo stato, due
  tessere-icona (**Messaggi** → chat diretta con l'attività, **Profilo** →
  profilo dell'attività), il **ruolo con l'icona del mestiere** (dai tag
  dell'annuncio, `getJobIconFromTags`), poi righe con linea disegnata:
  **Paga**, **Periodo** (dal–al + quanto manca, solo se il lavoro è in
  corso), **Giorni e orari** (le 7 lettere come chip, quelle concordate piene
  nel colore del ruolo). In fondo «Recensisci …» se è da recensire, o una
  nota se è finito o concluso.
- ⚠️ **Il tocco sulla card NON apre la chat.** Era così nella prima versione:
  bocciato («non ha senso, è un bottone di distanza»). La chat è la tessera
  Messaggi dentro la scheda.
- ⚠️ **Card DRITTE**, non storte come i cartellini: un cartellino è appeso e
  può pendere, una vetrina no (non si imposta `--storto`).
- **«Recensisci»** apre la **stessa** finestra di `ReviewPrompt` per quel
  lavoro (`apriRecensione` in `lib/recensione.ts`, un evento che
  ReviewPrompt ascolta) — niente seconda schermata di recensione. La scheda
  si chiude prima, perché la recensione è un Dialog. Dopo l'invio
  ReviewPrompt invalida `['applications']`, e la chiave della bacheca worker
  sta lì sotto: la card passa a «Concluso» da sola.
- **Ordine**: le attive nell'ordine di arrivo, le concluse in fondo.
- ⚠️ **Le due schede (`SchedaCartellino`, `SchedaLavoro`) restano MONTATE**
  con l'ultimo oggetto (`hooks/useUltimoAperto`), e chiudere vuol dire solo
  `open={false}`. Prima il genitore passava `null` e la scheda si smontava:
  vaul non la faceva scendere, spariva in UN fotogramma, anche a metà di un
  trascinamento («va a scatti rispetto alle altre», Tommaso, 7 novembre).
  Misurato: scheda annuncio 32 fotogrammi di discesa, cartellino 1 → ora 32.
  Il modulo del cartellino si riazzera a ogni APERTURA, non più allo
  smontaggio. Una scheda che si apre su un oggetto si scrive così.
- ⚠️ `DrawerDescription asChild` sopra un `<p>` fonde le sue classi
  (`text-sm text-muted-foreground`) con quelle del figlio: il ruolo usciva
  piccolo e grigio. La descrizione accessibile è un `sr-only` a parte.
- **Pallino sulla scheda Bacheca** se c'è almeno un lavoro da recensire.
- **Vuota**: «Qui troverai i lavori in cui sei stato preso» + «Vai alla mappa».

### La forma a NEGOZIO

È la sagoma di `AnnunciIcon`, il negozio della barra in basso
(`lib/formaNegozio.ts`, `SagomaNegozio.tsx`): **tenda** con bordo alto dritto
e angoli arrotondati (8 px), **4 festoni** sotto (3 se la card è sotto i
150 px), che **sporge di 4 px** oltre i lati; sotto il **corpo**, angoli in
basso da 18 px. Solo contorno, niente strisce. Stesso tratto delle card
employer: `lib/tratto.ts`, condiviso col cartellino (stessi numeri casuali:
verificato che il cartellino è rimasto identico su 16 combinazioni).

- **Due tracciati**: il corpo prima, chiuso; la tenda sopra, riempita, gli
  copre il lato alto e il pezzo dei fianchi sopra i festoni — così i fianchi
  «escono» da sotto la tenda senza calcolare gli incroci.
- ⚠️ **Festoni profondi 12 px, non 9.** A 9 px su archi da ~43 la tenda
  leggeva come il coperchio di un barattolo; a 12 come una tenda (confronto
  fatto a 390 px). Fondo della tenda a 32 px, contenuto da **43 px**: la foto
  parte 11 px sotto i festoni.
- Il contenuto è lo stesso del cartellino (foto che prende lo spazio che
  resta, testi `shrink-0`, seconda riga a altezza fissa). Verificato senza
  testi schiacciati a 360, 390 e 430 px.
- Niente puntine, niente «Aggiungi»: da qui il worker non appende niente.

---

# 18. I messaggi — ottobre 2026

Tommaso (22 ottobre): «poco responsiva e poco caratteristica», lista e chat.
Rifatti in tre fasi, tutte e tre approvate.

## Reattività
- **Invio istantaneo** (`handleSendMessage` in `Messaggi.tsx`). Prima il
  messaggio compariva dopo DUE viaggi di rete (salvataggio + ritorno col tempo
  reale), col testo fermo nel campo e la rotellina. Ora compare subito,
  il campo si svuota, l'orologio sulla bolla dice «in invio». ⚠️ **L'id lo
  genera il client** (`crypto.randomUUID()`): quando il messaggio torna col
  tempo reale ha lo stesso id e prende il posto di quello istantaneo invece di
  raddoppiarlo (`inserisciMessaggio`). La policy di insert controlla solo
  mittente e partecipanti, quindi l'id scelto da noi passa. Se fallisce:
  «Non inviato · Tocca per riprovare»; un 23505 al secondo tentativo vuol dire
  che il primo era arrivato, e conta come riuscito.
- **Messaggi in react-query** (`hooks/useMessaggi.ts`), il tempo reale scrive
  nella cache. Prima la chat si svuotava e si ricaricava a ogni apertura.
- ⚠️ Riga che torna dal database senza `stato`: lo spread lascerebbe il
  vecchio «in invio» appiccicato, quindi `stato` si riscrive esplicito.
- **La chat è un pannello SOPRA la lista** (che resta montata), entra da
  destra (280 ms, decelera) ed esce dallo stesso lato (200 ms, accelera).
  Animazione nativa: framer qui non anima gli ingressi (§12). Misurato: 390 →
  0 px in entrata, 0 → 339 in uscita, lista ancora lì sotto.
- ~~Conversazione in fondo (`mt-auto`)~~ — dal 30 novembre la conversazione
  parte dall'ALTO (Tommaso: «i messaggi quando la chat è vuota vengono
  scritti in basso invece che in alto»). In fondo è WhatsApp e Telegram,
  dall'alto iMessage; quando i messaggi riempiono lo schermo non cambia
  niente. Si scorre in fondo anche quando l'ultimo messaggio NON parte, se no
  la riga «Non inviato» restava sotto il bordo.

## Struttura
- **Lista: righe piatte, non card**, divise dalla linea disegnata in versione
  SOTTILE (`.linea-divisoria-sottile`, 2,5 px invece di 4: a 4 px, ripetuta
  ogni riga, era «cicciona»). Il disegno si stira libero in altezza, quindi
  schiacciarlo assottiglia il tratto senza cambiarlo. Tre righe:
  nome + stato + ora · **titolo dell'annuncio** (l'unica cosa che distingue
  due chat con la stessa persona) · ultimo messaggio + non letti. Ora dei non
  letti nell'inchiostro del ruolo; il contatore era `text-white` sull'arancio
  pastello (2,07:1), ora inchiostro.
- **In chat: separatori di giornata** («Oggi», «Ieri», giorno della settimana,
  poi la data: `etichettaGiorno`) e **solo l'ora** sulle bolle. **Gruppi**:
  stessa persona, stesso giorno, meno di 5 minuti → bolle strette.
- ⚠️ **Il titolo in lista viene dalla vista `chat_overview`, che legge coi
  permessi di chi guarda** (`security_invoker`). Il worker non legge gli
  annunci CHIUSI (la policy che glielo permetteva è stata tolta ad aprile
  per una ricorsione RLS fra `jobs` e `applications`), quindi nelle chat dei
  lavori conclusi la riga del titolo era vuota. Migration
  `20261023130000_titolo_chat_annunci_chiusi.sql`: `COALESCE(j.title,
  a.job_title)`, il titolo salvato nella candidatura. Provata su PGlite.
- **Testata**: il titolo dell'annuncio sotto il nome riapre la scheda
  (`JobDetailsSheet sopraChat`, a `z-[70]`: la chat è `z-[60]`).

## Carattere
- **Bolle a mano** (`lib/formaBolla.ts`): rettangolo arrotondato col tratto
  delle card, come RITAGLIO (`clip-path`), niente filo (§6). Scarto dimezzato
  (±0,3 px): sulle bolle piccole quello delle card si leggeva come sporco.
  Angolo dal lato di chi parla piccolo sull'ultima del gruppo, e in alto su
  quelle che lo continuano. La citazione di una risposta sta DENTRO la bolla.
- **Messaggi automatici = timbri**, non bolle (`tipoDiSistema`): l'assunzione
  nel verde di «Assunto» con la valigetta, la chiusura con l'orologio. Testo
  scritto per chi legge (§16).
- **Doppia spunta «letto» nel colore dell'ALTRO ruolo** (Tommaso): blu sulla
  bolla arancione del worker, arancio su quella blu dell'employer. Tinte
  scelte sul contrasto da icona (3:1): `employer-800` sull'arancio fa 3,29,
  il blu pastello 1,46; sul blu `employer-700` l'arancio di brand fa solo
  2,30, quindi c'è un token nuovo, `--brand-orange-chiaro` (#FBCB94, 3,18).
  Non letto: la spunta tenue nel colore del testo.
- **Allegato e invio, due tessere gemelle** ai lati del campo. L'invio a campo
  vuoto è `Tessera spenta` (carta incavata + icona tenue), non il pastello al
  40% che sembrava rotto.

## La chat migliorata — il piano a fasi (12 novembre)

Tommaso: «non si può eliminare o fissare una chat se tieni premuto, non si
può rispondere a un proprio messaggio, non si può mandare foto scattandole
sul momento, non si può allegare cose che non siano immagini, non si possono
fare vocali, non si può cercare nella chat e vedere i media inviati».

**Decisioni di Tommaso** (12 novembre):
- «Elimina chat» = **NASCONDI PER ME**: sparisce dalla propria lista, i
  messaggi restano, ricompare se l'altro scrive. Non si cancella per
  entrambi: la chat è la traccia degli accordi di un'assunzione.
- Allegati: oltre alle foto **SOLO PDF** (il caso vero è il CV), 10 MB.
- **Vocali per ultimi**, si decide dopo le altre fasi (Android e iPhone
  registrano in formati diversi: è la parte lunga e fragile).

**Fase 1 — FATTA (nessuna migration):**
- **Rispondere anche ai PROPRI messaggi**: il trascinamento verso destra era
  acceso solo sulle bolle dell'altro (`drag={!isOwn ? "x" : false}`).
- **Pressione lunga su un messaggio** (450 ms, annullata se il dito si sposta
  di 10 px; anche `contextmenu`, che su Android è la pressione lunga di
  sistema) → Rispondi, Copia (dal 15 novembre nel menu accanto alla bolla,
  vedi sotto).
  Per questo sul telefono il testo della bolla non si seleziona più
  (`select-none`, col mouse sì).
- **`chat/SchedaAllega.tsx`**: il bottone a sinistra del campo apre una
  scheda con Scatta una foto (`capture="environment"`), Galleria, Documento.
  ⚠️ Il selettore foto di Android 13+ NON offre la fotocamera: per questo
  «non si poteva scattare». ⚠️ I tre `<input type="file">` stanno fuori dalla
  scheda, sempre montati: un input smontato col selettore aperto perde il file.
- **Documenti** (`lib/allegati.ts`, test in `allegati.test.ts`): NESSUNA
  colonna nuova. Il tipo si legge dall'estensione del percorso, il nome dal
  file (`<chat>/<utente>/<ora>-<nome-pulito>.pdf`), e un messaggio fatto solo
  del documento ha come testo «📄 nome.pdf» (come «📷 Foto»), così notifica
  e anteprima in lista dicono cos'è senza toccare il trigger.
  Nella bolla è un `<a>` vero con l'indirizzo firmato già pronto: una
  `window.open` dopo un'attesa su iPhone viene bloccata come popup.
- La riga «Rispondi a…» sopra il campo e la citazione nella bolla dicono
  «Foto» / «Documento» invece del segnaposto con l'emoji.
- Provato sul banco coi tocchi veri (CDP): trascinamento su un mio messaggio
  → risposta; pressione lunga → menu, Copia negli appunti; uno scorrimento
  non apre il menu; PDF caricato e mandato; un `.exe` rifiutato.

**Il trascinamento prende TUTTA LA RIGA** (13 novembre, Tommaso: «funziona
solo se trascini esattamente sopra il messaggio»): il `drag="x"` sta su un
contenitore largo quanto la riga, non sulla bolla; la riga ha `-mx-4 px-4`
e arriva ai bordi dello schermo. La pressione lunga resta sulla bolla.

**Fase 2 — FATTA (13 novembre), migration
`20261113120000_chat_fissate_nascoste.sql`** (provata su PGlite, 9 casi,
due giri). ⚠️ DA APPLICARE in Lovable: finché non c'è, la lista funziona
uguale (la lettura di `chat_utente` fallisce e lo dice in console), ma
Fissa e Nascondi danno «Non sono riuscito…».
- Tabella **`chat_utente`** (chat, utente, `fissata_il`, `nascosta_il`):
  una riga per utente e chat, RLS solo le proprie e solo se si è nella chat.
  Tipi scritti a mano in `types.ts`: al commit di Lovable si tiene il suo.
- ⚠️ **Le due date le scrive il DATABASE** (trigger `prepara_chat_utente`):
  l'app manda una data qualunque per dire «sì». Con l'orologio del telefono
  avanti, una chat nascosta «nel futuro» non tornerebbe più.
- **Nascosta = l'ultimo messaggio è più vecchio di `nascosta_il`**
  (`eNascosta` in `lib/chatLista.ts`, test in `chatLista.test.ts`): nessun
  trigger sui messaggi, la chat torna da sola al primo messaggio nuovo.
  `useChats` restituisce TUTTE le chat (una nascosta si apre ancora da
  bacheca e notifiche); la lista mostra `chatInLista(chats)`, fissate in cima.
- Pressione lunga su una riga (`hooks/usePressioneLunga`, un timer per tutta
  la lista; ⚠️ il `click` che segue va fermato in CATTURA, se no si apre
  anche la chat) → «Fissa in alto» / «Togli dall'alto» (la puntina della
  bacheca, che compare anche nella riga prima dell'ora) e **«Elimina»**
  (Tommaso, 15 novembre: la parola è Elimina, la funzione resta nascondere;
  è anche ciò che fa WhatsApp, dove la chat eliminata torna se l'altro
  scrive). Dopo: toast «Chat eliminata · Torna se arriva un messaggio
  nuovo» con «Annulla». ✅ Migration applicata da Lovable il 14 novembre
  (drizzle 0013).
- ⚠️ Il banco: l'upsert finto (`postgrest.ts`) non capiva `on_conflict` con
  due colonne e univa tutto nella prima riga. Corretto nel banco.

**Fase 3 — FATTA (13 novembre, nessuna migration):** la lente nella testata
della chat → `chat/CercaInChat.tsx`, una scheda alta fissa (88dvh).
- Campo vuoto: linguette **Foto** | **Documenti** (dal più recente). Si
  scrive: i messaggi col testo, senza badare ad accenti e maiuscole
  (`cercaMessaggi`; `senzaAccenti` tiene UN carattere per carattere, così la
  posizione trovata vale nel testo vero e si evidenzia il pezzo giusto).
  Si cerca anche nel nome dei documenti; i messaggi automatici no.
- I messaggi sono già tutti in memoria (`useMessaggi`): niente rete.
- Foto o risultato → la scheda si chiude e la chat scorre al messaggio
  (`data-messaggio` sulla riga), che lampeggia nella tinta tenue del ruolo.
  Un documento invece si apre.
- La tastiera non si apre da sola. ⚠️ Con la lente, nella testata il titolo
  dell'annuncio si tronca prima («Cameriere per s…») quando c'è «Assumi».
- Non fatto allora: la foto a tutto schermo (fatta il 7 dicembre, sotto) e
  la ricerca fra TUTTE le chat dalla lista.

**Il secondo giro, 15 novembre** (Tommaso, dal Pixel con dati veri):

- ⚠️ **LA CHAT SI APRIVA A METÀ.** Si andava in fondo in un
  `requestAnimationFrame` (dopo il primo disegno: un fotogramma in alto,
  poi il salto) e soprattutto le FOTO arrivano dopo (prima l'indirizzo
  firmato, poi l'immagine): ognuna allungava la conversazione sopra il
  punto in cui si era, e il fondo scappava giù. Ora la chat è **incollata
  al fondo** (`incollato` in Messaggi) finché chi legge non sale oltre
  80 px: un ResizeObserver su contenuto e area la rimette in fondo a ogni
  cambio di misura, prima del disegno; all'apertura in un layout effect.
  Misurato sul banco con 7 foto che arrivano dopo 1,2 s: 160 fotogrammi,
  sempre a 0 px dal fondo.
- ⚠️ **LA CHAT RESTA SOTTO IL PROFILO.** Stava a z-[60], sopra le pagine di
  dettaglio: aprendo un profilo si chiudeva, e tornando rientrava scorrendo
  da destra MENTRE il profilo usciva a destra, con lo scorrimento da capo
  («molti scatti»). Ora è a **z-50** come i dettagli ma PRIMA nel documento
  (le schede stanno prima di `AnimatePresence` in App): il profilo le scorre
  sopra e al ritorno la scopre ferma. Si chiude solo quando Messaggi non è
  più `visibile` (un'altra scheda della barra), non più quando non è
  `attiva`. Per starci sopra, **la barra in basso e `BannerIphone` sono
  scesi a z-[49]** (a pari z-50 la barra, dopo nel documento, copriva la
  chat). Verificato: stesso pannello, zero animazioni al rientro, stesso
  scorrimento. Le schede aperte dalla chat restano a z-[70].
- **I MENU DELLA PRESSIONE LUNGA sono accanto alla cosa premuta**
  (`ui/MenuContestuale.tsx`), non più schede dal basso con le righe divise
  dalla linea (Tommaso: «ripetitiva, imita una gestualità già vista molto
  nell'app»). È il menu di iOS e Telegram: un velo `ink/35` con un BUCO
  (`clip-path: path(evenodd, …)`) sulla cosa premuta, che resta chiara, e
  un foglietto `.material-card` sotto (o sopra se non c'è posto),
  allineato al lato della bolla. Righe da 48, icone da 20 tutte in
  inchiostro, niente linee, niente intestazione (la cosa premuta si vede).
  ⚠️ **Il dito che si alza dalla pressione lunga genera un `click`** che
  cade sul velo appena comparso: lo richiudeva all'istante (sul banco il
  menu «non si apriva»). Valgono solo i tocchi COMINCIATI dopo l'apertura
  (`toccatoDopo`). Cancellati `MenuChat` e `MenuMessaggio`.
- ⚠️ **LA RICERCA «FA SPARIRE TUTTO»** (cercando, schermo tutto color
  carta). NON riprodotta: sul banco con la tastiera simulata in tutti e due
  i modi (copre / rimpicciolisce la finestra) la scheda reggeva. Tolto il
  sospettato principale: vaul, con un campo a fuoco, RIDIMENSIONA e SPOSTA
  la scheda seguendo la tastiera con conti che dipendono dal telefono. Ora
  `repositionInputs={false}` (anche in `NeighborhoodSelect`, stesso
  schema) e la lista prende sotto lo spazio della tastiera
  (`hooks/useTastiera`: altezza della pagina meno la parte visibile). E
  andando al risultato: prima si chiude la tastiera (`blur`) e si scorre
  SOLO l'area dei messaggi, non con `scrollIntoView` (che scorre tutti i
  contenitori sopra e la parte visibile della pagina). Da riprovare sul
  Pixel; se succede ancora, serve sapere il momento esatto.
- **Foto di «Cerca in chat» come STAMPE** (`ui/FotoStampata`, come in
  Modifica profilo), lo scotch nel colore del ruolo di chi l'ha mandata.
  Prima `sagoma-foto` e `-b` alternate: due forme diverse vicine.
- **LA TESTATA: un modulo da 48** (Tommaso: «la lente piccolina, il tasto
  indietro gigante, la foto più piccola, bisogna trovare una quadra»).
  Freccia (tessera 48), foto 48 (era 40), nome in una riga; la lente come
  la campanella delle altre pagine (28 px nel colore del ruolo, bersaglio
  44). Sotto, la **STRISCIA DEL LAVORO**: l'icona del MESTIERE
  (`getJobIconFromTags`: tag da cartellino/lavoro, se no dall'annuncio in
  una query in cache; il worker non legge gli annunci chiusi → valigetta) +
  titolo su due righe e a destra Assumi / Concludi / lo stato, come in
  Vinted, Subito, Airbnb. **Toccandola** (Tommaso): se c'è un cartellino
  (in prova, assunto, concluso) la sua scheda della bacheca — l'employer
  `SchedaCartellino`, il worker `SchedaLavoro`, tutte e due `sopraChat` —
  con orari e paga; se no l'annuncio. Prima stava tutto in una riga e al titolo
  restavano ~120 px. «Assumi» ora con `theme.btnFilled` (era
  `bg-employer-700` scritto a mano). In basso: allega 48, campo 48, invio 48.
- **Per il VOCALE non serve un bottone in più**: come WhatsApp, Telegram e
  Messenger, a campo vuoto la tessera dell'invio diventa il microfono (oggi
  è la tessera «spenta», cioè un bottone morto: è proprio quel posto).

## UNA CHAT PER COPPIA attività–studente (15 novembre)

Tommaso: «se un employer assume per una seconda volta lo stesso worker si
aprono due chat, confusionario». Nella sua lista «Masetto» compariva tre
volte. Decisione (sua, su mio parere): una chat sola per coppia, che passa al
lavoro nuovo. Il rapporto qui SI RIPETE (il bar che richiama lo studente è il
successo dell'app), e gli accordi stanno nel cartellino, non in chat: non c'è
niente da tenere separato. Vinted e Subito fanno una chat per oggetto perché
lì la vendita fra sconosciuti è una volta sola.

Migration `20261115120000_una_chat_per_coppia.sql` (provata su PGlite, 17
casi, due giri):
- ⚠️ **Le righe di `chats` restano una per LAVORO**; una per coppia è la
  PRINCIPALE (`unita_in` NULL), le altre ci puntano (`unita_in`) e non hanno
  messaggi. NON si cancellano: gli allegati stanno in cartelle col nome della
  chat (`<chat>/<utente>/…`) e le regole dello Storage controllano che quella
  chat esista. E tutto ciò che cerca «la chat di un annuncio» continua a
  trovare la sua riga: nell'app si legge `unita_in ?? id`
  (`useChatForApplication`, `useCartellini`, `useLavoriWorker`).
- **`lavoro_corrente`** sulla principale: la striscia, lo stato, «Assumi».
  `chat_overview` dà `coalesce(lavoro_corrente, job_id)` come `job_id` e
  mostra solo le principali.
- **Timbro «Nuovo lavoro: <titolo>»** quando il lavoro corrente cambia
  (`cambia_lavoro_chat`, solo database). In chat ha l'icona del negozio
  (`tipoDiSistema` → `lavoro`). Non fa notifica (`is_system`).
- **`apri_chat(candidatura)`**: l'unico modo in cui l'app apre una chat
  (Annunci → «Accetta»). Solo il proprietario dell'annuncio.
- **I deviatori**: `aggancia_chat` (una chat nuova per una coppia che ne ha
  già una diventa agganciata, anche da una versione vecchia dell'app),
  `reindirizza_messaggio` (un messaggio scritto su una riga agganciata va
  nella principale: per questo `chiudi_lavori_scaduti` non è stata
  riscritta), `reindirizza_notifica` (idem per le notifiche «chat»: per
  questo «ti ha scelto» non è stata riscritta).
- ⚠️ **Eliminare un annuncio NON cancella più la chat**: era `ON DELETE
  CASCADE`, e con una chat per coppia avrebbe portato via la storia degli
  altri lavori. Ora `SET NULL` e `job_id` può essere vuoto.
- **Le doppie di prima si uniscono**: principale la più vecchia, lavoro
  corrente quello della più recente, messaggi spostati, un timbro al momento
  in cui era nata ogni chat in più, notifiche ripuntate, «fissata» passata.
  Durante l'unione `update_chats_updated_at` e `touch_chat_updated_at` sono
  spenti, se no ogni chat unita salirebbe in cima con la data di oggi.
- Nella striscia, cartellino e lavoro si cercano per chat **e** lavoro
  corrente: la stessa chat ha anche quelli dei lavori di prima.
- ⚠️ **L'UNIONE AVEVA NASCOSTO LE CHAT** (Tommaso, account worker: «mi sono
  scomparse tutte le chat col Masetto»). La principale teneva il SUO stato
  «nascosta»: chi aveva eliminato proprio quella durante le prove si è
  ritrovato nascosta la chat unita, cioè tutte le conversazioni con quella
  persona (torna solo con un messaggio più recente, e quelli uniti erano
  tutti più vecchi). Correzione `20261115130000_chat_unite_visibili.sql`:
  toglie «nascosta» alle principali con chat agganciate, solo se messa
  PRIMA dell'unione (15 novembre, 00:52 UTC). Riprodotto e provato su
  PGlite. La lezione: unendo dei dati, lo STATO dell'utente legato a uno dei
  pezzi (nascosta, fissata, letta) non vale per l'insieme.
- Due lavori aperti insieme con la stessa persona: la striscia mostra il più
  recente, l'altro si raggiunge dalla bacheca. Caso raro, accettato.

**La linea sopra e sotto i messaggi è A CAVALLO del bordo** (15 novembre,
Tommaso: «sembra mal ritagliata, si vede il bordino bianco»). Era una
striscia di 4 px fra testata e messaggi: dove il tratto a mano è più sottile,
fra il tratto e la bolla tagliata dritta restava la carta della striscia.
Ora `.linea-a-cavallo` (index.css) la disegna sopra il bordo, metà di qua e
metà di là, sopra i messaggi: le bolle passano sotto il tratto. Dopo la
testata (un `div` alto zero), sulla barra della risposta, dell'allegato e
del campo. Verificato ingrandendo a 2,625.

**Fase 4 — I VOCALI, fatta (15 novembre, nessuna migration)** —
`components/chat/Vocale.tsx`:
- **Il gesto di WhatsApp e Telegram**: a campo vuoto la tessera dell'invio
  diventa il MICROFONO (prima era l'invio spento, un bottone morto).
  **Tocca → registra già BLOCCATO** (Tommaso: «le app più funzionanti ti
  fanno registrare semplicemente toccando»; prima il tocco dava solo un
  toast): cestino, tempo, onda dal vivo, e l'invio a destra. **Tieni
  premuto** → registra; lasci → parte; scorri a sinistra oltre 110 px →
  annullato; scorri in su oltre 70 px → bloccato. Tocco = lasciato entro
  350 ms. Tenuto e lasciato sotto 1 s → «Vocale troppo breve». Massimo 3
  minuti, poi parte da solo.
  ⚠️ Il dito che si alza dal tocco genera un `click`, e dove c'era il
  microfono compare l'INVIO: mandava subito un vocale vuoto. Per 450 ms
  dopo il blocco l'invio non ascolta (`bloccatoIl`). ⚠️ Il microfono è un `button` suo con `touch-action:
  none` e `setPointerCapture`: senza, il telefono prende il gesto per uno
  scorrimento.
- **Il permesso** si chiede al primo tocco; mentre il telefono chiede il
  dito di solito si alza, e appena il permesso arriva si registra bloccato.
  L'AudioContext nasce DENTRO il tocco (su iPhone fuori da un gesto resta
  sospeso).
- ⚠️ **IL FORMATO**: il primo che il telefono sa registrare fra
  `audio/mp4;codecs=mp4a.40.2`, `audio/mp4`, `audio/webm;codecs=opus`,
  `audio/webm`. MP4/AAC si ascolta ovunque; Chrome lo registra se il
  sistema ha l'encoder (verificato: Chrome 157 sul Mac sì), Safari sempre.
  WebM/Opus su iPhone si ascolta solo da iOS ~17.4 (fonti discordanti): se
  un telefono non riesce, la bolla scrive «Non si riesce ad ascoltare su
  questo telefono» invece di restare muta. 32 kbit/s: ~240 KB al minuto.
- **Nessuna colonna**: durata e forma d'onda (40 cifre 0–9, il massimo di
  ogni tratto normalizzato sul più forte) stanno nel NOME del file,
  `<ora>-vocale-12s-0135….m4a` (`percorsoVocale` / `leggiVocale` in
  `lib/allegati.ts`, con i test). La bolla si disegna senza scaricare
  l'audio, e un WebM di Chrome la sua durata non la dichiara nemmeno.
  Segnaposto «🎤 Vocale», etichetta «Vocale».
- **L'invio**: la bolla compare SUBITO con la rotellina mentre il file sale;
  l'indirizzo si firma solo quando il file c'è (`stato` del messaggio). Il
  file resta in memoria finché non è salito: «Tocca per riprovare» lo
  ricarica (`vocaliDaCaricare`).
- **La bolla**: play/pausa (il colore del testo della bolla, icona nel colore
  della bolla), la forma d'onda che si colora ascoltando e si tocca per
  saltare, il tempo. Un vocale alla volta.
- Provato sul banco col microfono finto di Chrome (che suona un bip) e i
  tocchi veri: tenere/lasciare, annullare, bloccare e inviare, tocco breve,
  ascolto fino alla fine, microfono → invio scrivendo.
- **Icone di Tommaso** (15 novembre, originali in `brand/icone/`):
  `MicrofonoIcon`, `PlayIcon`, `PausaIcon` (il simbolo è un BUCO nel
  cerchio). Nella bolla il bottone è il **cerchio imperfetto** degli avatar
  (`useCerchioImperfetto`, seme = il percorso) col solo simbolo dentro
  (`PlaySimbolo`, `PausaSimbolo`: i buchi dei suoi disegni nella stessa
  tavola, così restano al loro posto e alla loro misura).

**ELIMINARE UN PROPRIO MESSAGGIO (7 dicembre)**, come Telegram (Tommaso:
«si elimina per entrambi senza tracce»). Migration
`20261207150000_elimina_messaggio.sql` (PGlite, 26 casi, due giri). ✅
Applicata il 7 dicembre (drizzle 0033, identica), prima del push.
- Pressione lunga su un PROPRIO messaggio → «Elimina» →
  `chat/FinestraEliminaMessaggio` («Sparisce anche dalla chat di …»), che
  aspetta il database. Nessun limite di tempo, mai i timbri. Un messaggio
  «Non inviato» si toglie subito, solo dal telefono, senza cartello (il suo
  menu: Copia ed Elimina, niente Rispondi).
- **Decide `elimina_messaggio`** (sulla tabella nessuna regola di DELETE):
  cancella la RIGA (niente scritta al suo posto), le risposte perdono la
  citazione (`reply_to_id` ON DELETE SET NULL), e nel centro notifiche
  dell'altro toglie quella col testo, o scala di uno il gruppo non letto
  (tornato a uno, riprende il testo del messaggio che resta). Restituisce il
  percorso dell'allegato: il FILE lo toglie l'app dallo Storage.
- ⚠️ **Le cancellazioni in tempo reale arrivano SENZA filtro e col solo id**
  (Supabase non può valutare filtri e regole su una riga che non c'è più):
  le ascolta il canale di TUTTI i messaggi in Messaggi, non quello della
  chat aperta, e `togliMessaggio` la cerca per id in tutte le chat in
  memoria. Le riceve chiunque sia collegato: solo un id, niente contenuto.
- Restano, di proposito: la copia in una SEGNALAZIONE già fatta (se no si
  insulta e si cancella) e il PUSH già arrivato (ritirarlo vorrebbe dire
  mandarne un altro, §28).
- **L'USCITA** (Tommaso: «scompare in un millisecondo, nessuna
  microanimazione»): `useMessaggiUscenti` tiene in vista per 320 ms il
  messaggio tolto, al suo posto, e `chat/UscitaMessaggio` lo fa sfumare
  rimpicciolendolo verso il suo lato mentre il suo spazio si chiude (curva
  dolce ai due capi: con un ease-out chi stava vicino si muoveva di 16 px in
  un fotogramma). Liscia, non a scatti (lo scotch del toast insegna, §30).
  Vale anche per l'eliminazione dal vivo e per «Non inviato»; non per un
  cambio di chat né per più di 3 messaggi insieme; con «riduci movimento»
  niente.
  - Eliminato da qui, esce DOPO il cartello (`togliMessaggioDopo`, 460 +
    40 ms): a metà si vedeva sotto il velo, e perdeva tre fotogrammi
    proprio quando la finestra si smonta. La cancellazione che intanto
    torna col tempo reale viene ignorata (`tolgoDopo`).
  - Chi resta prende subito la forma finale (i gruppi si calcolano senza
    chi esce), e il suo margine SCIVOLA (`transition` su `margin-top` in
    `MessageBubble`): senza, un sobbalzo di 10 px all'inizio. Il separatore
    del giorno resta fermo se il giorno ha altri messaggi, se no esce col
    messaggio.
  - Misurato a ogni fotogramma (390 × 2,625, GPU vera): nessun salto, un
    solo fotogramma lungo (32 ms) al primo passo dell'uscita, a bolla
    ancora ferma. Prova col tocco: 37 casi; tre controprove (senza margine
    che scivola, senza uscita, separatore sempre dentro) falliscono.
- Informativa: una riga alla prossima versione (chi scrive può eliminare un
  suo messaggio, per tutti e due). Non cambia cosa si raccoglie.
- Banco: `elimina_messaggio` finta, cancellazioni senza filtro in
  `__tempoReale(…, "DELETE", { id })`, file tolti in `window.__rimossi`,
  una funzione che rifiuta risponde 400 come PostgREST. Prova col tocco: 30
  casi; senza l'ascolto senza filtro l'anteprima in lista resta vecchia.

**LA FOTO A TUTTO SCHERMO (7 dicembre)** — `chat/FotoATuttoSchermo.tsx`.
Prima una foto in chat non si poteva aprire. Si apre toccandola nella bolla
o in «Cerca in chat» (lì SOPRA la scheda, che resta).
- La foto INTERA (`object-contain`, misura grande), non la Polaroid
  quadrata: in chat si mandano turni, documenti, scontrini, che vanno letti
  fino al bordo. Fondo d'inchiostro, testata (chi, quando, «1 di 3») e
  didascalia su due sfumature; «Mostra nella chat» chiude tutto e scorre al
  messaggio, come un risultato della ricerca.
- Gesti lisci (è il dito): a lato → la foto dopo/prima di QUESTA chat
  (elastico sulla prima e sull'ultima); giù → si chiude, il fondo sfuma col
  dito; due dita → ingrandisce attorno al punto fra le dita (max 4×); doppio
  tocco → 2,5× sul punto o di nuovo intera; ingrandita, un dito la sposta
  senza uscire dai bordi VERI della foto (calcolati dalla misura naturale);
  un tocco → nasconde e mostra testata e didascalia. Trasformazioni negli
  stili, mai nello stato.
- Nella bolla il tocco apre il visore, la pressione lunga il menu: niente
  apertura se il dito si è mosso o se il menu si è appena aperto.
- ⚠️ Portal a `z-[82]` sopra vaul: ferma il `pointerdown` e dichiara
  `pointer-events: auto` (§12), se no il tocco chiudeva la scheda sotto.
- ⚠️ Alzando le dita dopo un pizzico, l'ultimo dito valeva come un TOCCO e
  nascondeva la testata: il gesto «sposta» nato da un pizzico non conta come
  tocco (`dopoPizzico`).
- Una foto eliminata mentre la si guarda: si resta sulla vicina; finite le
  foto, si chiude. Cambiando chat si chiude.
- ⚠️ Il banco firmava gli allegati senza `signedURL`: ogni foto della chat
  era un'immagine rotta (anche nell'Atlante), e la prima prova passava
  muovendo un `<img>` vuoto. Ora la firma finta restituisce un indirizzo e la
  prova lo serve con `page.route`, e controlla `naturalWidth`. Prova col
  tocco: 36 casi.
- ⚠️ «Cerca in chat» mostrava ancora le foto dei messaggi TOLTI dalla
  moderazione (e ne trovava il testo), mentre in chat al loro posto c'era
  «Messaggio tolto…». Ora li esclude; senza la correzione 2 casi falliscono.

**CERCA NELLE CHAT (7 dicembre)** — la lente in Messaggi, accanto alla
campanella (in tutte e due le linguette: la testata non cambia), apre
`chat/CercaNelleChat.tsx`. Come WhatsApp e Telegram, due sezioni:
- **Chat**: nome della persona o titolo dell'annuncio (`cercaChat` in
  `lib/chatLista.ts`; il nome vince). Le chat sono già in memoria.
- **Messaggi**: il testo di TUTTE le chat, dal database
  (`hooks/useCercaMessaggi` → `cerca_messaggi`, migration
  `20261207160000_cerca_messaggi.sql`, PGlite 17 casi, due giri, 4
  controprove; ✅ applicata il 7 dicembre, drizzle 0034, identica), 250 ms
  dopo l'ultima lettera. La funzione è SECURITY
  INVOKER: valgono le regole di lettura dei messaggi. L'app rifiltra col
  testo di adesso (`cercaMessaggi` + `testoDaCercare` in `lib/allegati.ts`,
  le stesse regole di «Cerca in chat») e toglie le chat ELIMINATE dalla
  propria lista.
- Senza accenti e maiuscole: `testo_per_cercare` nel database e
  `senzaAccenti` nell'app sono la STESSA regola (da tenere uguali); l'
  apostrofo curvo dell'iPhone vale come quello dritto, anche in «Cerca in
  chat». ⚠️ Il database piega solo le lettere accentate di italiano,
  francese e spagnolo; l'app tutte.
- ✅ Ordine indifferente: senza la funzione (PGRST202) si ripiega su
  `ilike` (`perLike`: `%` e `_` restano caratteri), che non ignora gli
  accenti. Nessun tipo scritto a mano in `types.ts`: la funzione si chiama
  con un tipo generico, SUL client (§2, lezione 13), così una migration di
  Lovable applicata prima non rompe il build (§35).
- Toccando un messaggio si apre la sua chat già SU di lui (`daMostrare` in
  Messaggi aspetta i messaggi, poi `mostraMessaggio` senza scorrere: si
  arriva da fuori), che lampeggia come da «Cerca in chat». La tastiera si
  apre subito (su iPhone dopo un tocco sul campo).
- Banco: `cerca_messaggi` finta, `ilike` in `postgrest.ts`,
  `window.__senzaCercaMessaggi` (il database di prima) e
  `__erroreCercaMessaggi`. Prova col tocco: 38 casi; tolto il filtro delle
  chat eliminate la scheda va in errore, tolto l'effetto la chat resta in
  fondo (4 casi falliscono).

# 17. Lo splash d'apertura — ottobre 2026

⚠️ **UN RITORNO NON È UN'APERTURA (13 dicembre)** — `eUnRitorno` in
`lib/splash.ts`. Tommaso: «tengo l'app aperta, faccio altro, ci torno dopo
un po': schermo bianco e fa fatica ad attivarsi». Android CHIUDE la pagina
mentre si usano altre app e Chrome la ricarica al ritorno: per lo splash era
un'apertura, e il logo (che parte da carta vuota) ripartiva. Lo splash si
salta se la pagina è `wasDiscarded` o la navigazione è `reload` /
`back_forward`; dalla schermata Home (navigazione nuova) c'è sempre.
Misurato col banco del ritorno (l'app VERA dal server di sviluppo, rete
verso il database tutta finta, CPU 4×, 390 × 2,625): ricaricata, app coperta
5,5 s → mappa con i pin in 1,1–1,5 s. Gli altri due ritorni erano già
buoni: congelata e ripresa col token scaduto (rinnovo lento di 1,5 s), tocco
sulla barra in 160 ms; scheda grafica persa (`WEBGL_lose_context`), mappa
ridisegnata in 0,2 s. Resta il bianco PRIMA dell'HTML: `index.html` è
`no-cache` (i file in `/assets` sono `immutable`, in memoria), quindi una
ricarica aspetta un giro di rete; si toglierebbe solo con la cache nel
service worker, che oggi di proposito non c'è (§28).

⚠️ **NON È BASTATO (14 dicembre)**. Tommaso, dal Pixel con la correzione
online: «se entro nell'app dopo un po' che non ci entravo, con l'app non
chiusa, schermo bianco». Il bianco PURO (il fondo del manifest è
`#F3EFE3`, non bianco) è Chrome prima che arrivi la pagina: il giro di rete
di `index.html` col telefono appena risvegliato. Due cose:
- **LA COPIA DELLA PAGINA** in `public/sw.js` (§28): prima la rete; se il
  server tarda più di 1,5 s, o non c'è rete, la copia dell'ultima pagina
  arrivata. Banco di produzione (`vite preview` dietro un ponte con le
  intestazioni di politask.app, pagina rallentata a 6 s): primo disegno da
  6,1 s a 1,6 s; senza rete l'app si apre (prima: pagina d'errore); rete
  normale → sempre la pagina del server. Col service worker di prima: 3 casi
  su 11 falliscono.
- **IL REGISTRO DEGLI AVVII** (`lib/diagnosiAvvio.ts`): solo sul telefono
  (localStorage, niente in rete), le ultime 25 aperture e ritorni coi tempi
  (tipo di navigazione, scartata, service worker, attesa della pagina, dalla
  copia, primo disegno; ritorni dopo più di 10 s: primo fotogramma e
  fotogramma più lungo; congelata/ripresa; mappa pronta). Si legge in
  Impostazioni toccando **5 volte il logo** (`diagnosi/FinestraDiagnosi`,
  «Copia» per incollarlo). Se dice `tipo: navigate` sui ritorni, Android ha
  chiuso l'app intera e dall'icona riparte lo splash (che è voluto: «ad ogni
  entrata»); allora la leva è una finestra di tempo (es. vista meno di 30
  minuti fa = ritorno), da decidere con Tommaso.

⚠️ **NEMMENO LA COPIA DA SOLA (14 dicembre, sera).** Seconda prova di
Tommaso: un'ora di altre app, telefono bloccato, poi l'icona di Chrome,
l'icona del tentacolo (Android aveva chiuso l'app intera) e SOLO IL FONDO,
per sempre, finché non chiudeva e riapriva. Nel registro, dalle 01:56,
nessuna riga: il codice non era mai partito (con l'accesso appeso si
sarebbero viste le ventose). E nella prima prova (app congelata 19 minuti)
il logo in alto a sinistra era l'icona dell'immagine rotta.
- **Logo, sagome, caratteri, icone arrivano da politask.app SENZA
  `cache-control`**, solo l'ETag (curl): per Chrome vanno riconfermati col
  server ogni volta che non li ha in memoria. Il codice in `/assets` invece
  è `immutable`.
- **Chrome sul telefono tiene in memoria pochi file**, e il codice è uno da
  3 MB: senza di lui la copia della pagina non si poteva usare (aprirebbe
  un'app vuota) e si aspettava la rete APPESA (una connessione morta nel
  sonno: niente errore, niente risposta).
- Quindi `public/sw.js` tiene **una sua copia di tutto ciò che apre l'app**
  (§28): codice, logo, sagome, caratteri, più le due ultime pagine.
- Banco di produzione rifatto (`prova-guscio`): un server che serve la build
  con le intestazioni di politask.app, la memoria di Chrome svuotata
  (`Network.clearBrowserCache`) e la rete «appesa» (riceve e non risponde
  mai). L'app si apre in 1,6 s; logo e sagome arrivano con la rete appesa o
  spenta; una versione nuova arriva subito con la rete buona; con la copia
  nuova incompleta si apre la precedente; la potatura lascia due versioni.
  11 casi. Col service worker di prima: «l'app si apre» MAI in 8 s.
  ⚠️ Nel banco, le richieste appese occupano tutte e 6 le connessioni che
  Chrome apre verso un sito: quando la rete «torna» vanno chiuse (come fa
  Chrome quando se ne accorge), se no anche la prova dopo resta appesa.
- **Il registro ora scrive PRIMA**: la riga «pagina» la scrive un pezzo di
  codice dentro `index.html`, prima del codice dell'app, e dopo 12 s scrive
  «codice non partito» se l'app non è partita (col segno
  `window.__politaskPartito` di `avviaDiagnosi`); anche i file che non
  arrivano e gli errori. Poi «codice partito» subito, «primo disegno»,
  «accesso letto» (`useAuth`), «mappa pronta». Fino a 60 righe (numero in
  due posti, `index.html` e `diagnosiAvvio.ts`).

⚠️ **IL BIANCO NON È UN CARICAMENTO (14 dicembre, mattina).** Terzo registro
di Tommaso: dalle 10:37 l'app non si è MAI ricaricata, ogni ritorno è
«ripresa» (congelata e ripresa), col codice vivo e i fotogrammi in tempo
(il più lungo 250 ms). Anche il ritorno col SOLO FONDO (11:18, uscito e
rientrato alle 11:19:35/37) era una ripresa. Quindi le due correzioni
precedenti curavano un altro caso (quello vero quando Android chiude
l'app intera, e restano utili), non questo. Lezione 4: niente terzo
rimedio alla cieca.
- **La sonda** (`sonda()` in `diagnosiAvvio.ts`): 3 s dopo ogni ritorno il
  registro scrive cosa c'è NELLA PAGINA: elemento al centro e in alto,
  figli della radice, percorso, contesto grafico della mappa («ok» /
  «contesto perso»). Se Tommaso vede il fondo vuoto e la sonda trova
  testata e mappa, è il disegno di Chrome (la pagina non viene ridipinta),
  non un nostro strato.
- Il passo dopo, se serve: il Pixel via USB (debug USB acceso) e
  `adb forward` + Chrome DevTools Protocol dal Mac, per vedere DOM, console
  e schermo del telefono mentre è bloccato.
- **L'icona «quadratino con gli occhi a X»** in alto a sinistra, per un
  secondo, al ritorno: NON è nostra (il ripiego della mappa non ha icone).
  Da identificare con uno screenshot.
⚠️ Il banco del ritorno: Supabase oggi risponde da un dominio
`*.lovable.cloud`, NON `*.supabase.co`: un `ctx.route` sul solo
`supabase.co` lascia passare tutto al database vero (successo: 401 col
token finto, nessun dato toccato). Prendere l'host dal `.env`.

⚠️ **Dal 19 novembre di nuovo A OGNI APERTURA** (Tommaso: «rimetti
l'animazione del logo ad ogni entrata»). Tolta solo la regola del giorno
(`splashDaMostrare` guarda il salto della registrazione e basta); resta
tutto il resto del 15: l'app sotto aspetta, il Lottie caricato subito. La
chiave `politask.splash-visto-il` non la legge più nessuno.

**Dal 15 al 19 novembre: UNA VOLTA AL GIORNO, e l'app sotto aspetta.**
Tommaso: «sul telefono è scattosa… te la mostra tutte le volte… prima il
logo per qualche secondo, poi l'animazione: un'attesa infinita».
- ~~**Una volta al giorno**~~ (tolta il 19) (`politask.splash-visto-il` in localStorage,
  `lib/splash.ts`): «a ogni avvio a freddo» (9 ottobre) voleva dire ogni
  volta la schermata di Android con l'icona (resta finché l'app non disegna
  qualcosa di non vuoto, cioè finché non è scaricata) + 4,5 s di animazione.
  Quella schermata con l'icona è il «logo per qualche secondo»: è di
  Android, non nostra, e c'è a ogni avvio dell'app installata.
- **Scattava per l'avvio dell'app, non per il Lottie.** Misurato coi
  fotogrammi che arrivano a schermo (screencast di Chrome), processore 4×
  più lento: l'animazione restava ferma 1050, 450 e 430 ms mentre sotto si
  montavano le pagine e la mappa, sullo stesso thread. Ora le pagine della
  barra (`layout/Schede`) si montano solo a logo COMPLETO (`fineSplash`,
  `useSplashInCorso`), coperte dal logo fermo; la dissolvenza parte quando il
  thread è calmo da 8 fotogrammi (al massimo 1,5 s). Misurato dopo:
  animazione e dissolvenza senza buchi sopra i 50 ms; il blocco del
  montaggio (~630 ms) cade a logo fermo, dove non si vede.
- Libreria e file del Lottie partono appena si carica l'app (prima: al primo
  disegno dello splash).
- ⚠️ **PROVATO E SCARTATO: `lottie_worker`** (l'animazione su un canvas in un
  worker, fuori dal thread principale). Due problemi: dentro il bundle di
  Vite il codice copiato nel worker si rompe («module is not defined», va
  caricato com'è da `public/`); e soprattutto il disegno su CANVAS non sa
  fare la maschera del tentacolo: la «P» del logo spariva.

Il **logo animato in Lottie** all'apertura (a **ogni avvio a freddo**,
tranne dal 15 al 19 novembre).
`components/layout/SplashScreen.tsx`, file in
`src/assets/politask-logo-animato.json`: 1080×1920, **16 fps, 64 fotogrammi
= 4 s**, 74 KB, senza immagini né font né espressioni, fondo `#F3EFE3`. Parte
da carta **vuota**: le lettere scorrono nelle loro finestre da sinistra a
destra (l al fotogramma 19 … k al 25, tutte a posto entro il 39), poi la «o» a
pin cade al suo posto (36 → 44, con un piccolo rimbalzo).

⚠️ **Il 9 ottobre ha sostituito lo splash col video** (`.webm`/`.mp4`,
cancellati). Cambiato anche il «quando»: prima **una volta al giorno**
(`localStorage`), ora **a ogni avvio a freddo**, come da richiesta di Tommaso.
Il parametro `?splash` non c'è più: basta ricaricare.

- **Libreria: `lottie-web`, renderer SVG**, importata come
  `lottie-web/build/player/lottie_light` — stesso pacchetto, senza motore
  delle espressioni (il file non ne usa), circa metà del peso. ⚠️ **Verificato
  che è identico al lottie completo**: su tutti i 64 fotogrammi l'SVG prodotto
  dalle due versioni coincide. Se un file futuro usasse espressioni, va
  cambiato l'import con `lottie-web`. **Niente altre librerie Lottie senza
  chiedere a Tommaso.**
- **Libreria e JSON in import dinamico**: nella build finiscono in pezzi
  propri (48 KB e 10 KB compressi) e non pesano sul bundle principale.
- ⚠️ **Solo all'APERTURA dell'app** (Tommaso, 26 ottobre). La registrazione
  ricarica la pagina tre volte (Auth → /onboarding, Onboarding → /, ritorno
  da Google/Apple), e lo splash ripartiva a ogni passaggio. Prima di quei
  ricaricamenti `saltaProssimoSplash()` (`lib/splash.ts`) lascia un segno in
  `sessionStorage`; lo splash lo legge, lo cancella e non parte. Se
  l'accesso social fallisce prima di uscire, il segno si cancella subito.
  Chi aggiunge un altro `window.location.replace/reload` dentro un flusso
  deve chiamarlo anche lui. Verificato nel browser: apertura → c'è; dopo il
  segno → non c'è e il segno è sparito; ricaricando di nuovo → c'è.
- **È uno strato sopra l'app, non un cancello prima**: montato per ultimo in
  `App.tsx`, fuori dal router, vive una volta per caricamento della pagina —
  cambiare pagina o tornare indietro non lo rifà comparire (verificato).
- **Dimensioni**: `preserveAspectRatio: "xMidYMid meet"`, cioè contain. Sui
  telefoni (più alti di 9:16) occupa tutta la larghezza e resta centrato in
  verticale, senza tagli. Su schermi più larghi (desktop) si ferma all'altezza
  invece di uscire.
- **Si chiude**: fine animazione + **0,5 s** di logo fermo · al **tocco** ·
  **logo statico per 1 s** se libreria o file non arrivano entro 2,5 s o danno
  errore · comunque dopo **7 s** (verificato: chiuso a 7,4 s). Dissolvenza di
  300 ms.
- **Con «riduci movimento»**: `goToAndStop` sull'ultimo fotogramma, fermo 1 s.
- **Il ripiego** è `logo-worker-v2.svg` al **79% della larghezza**: misurato,
  è quanto occupa il logo nell'ultimo fotogramma (852 su 1080, centrato a metà
  altezza). ✅ **Il Lottie è nell'arancio SCURO del logo, `#A7531B`**
  (Tommaso, 7 dicembre: quello dell'icona dell'app e del logo della
  gerarchia scura, §5). Era `#E9A55C`; un primo giro l'aveva messo al
  pastello `#F6A24D`, ma «quello del logo» voleva dire questo. I 23 colori
  del file (riempimenti e tratti) cambiati a mano nel JSON, nient'altro
  toccato. Il ripiego (logo fermo) ora è `srcLogo(false)`, cioè lo stesso
  logo scuro. Confrontato l'ultimo fotogramma col logo: uguali.
- ⚠️ **Il tocco non deve chiudere i dialog sotto**: all'avvio si aprono proprio
  lì il promemoria recensioni e l'avviso di fine lavoro. `stopPropagation` sul
  `pointerdown` + `pointer-events: auto` esplicito (§12). Verificato: si chiude
  in ~315 ms e il tocco non arriva al document.
- **`index.html`**: `theme-color` e fondo di `html, body` a `#F3EFE3`, in uno
  `<style>` nell'head, così non c'è lampo bianco prima del primo fotogramma.
  Dopo, `index.css` riporta il `body` su `--paper` (`#F4EEE2`): una unità per
  canale, invisibile. **`--paper` non è stato toccato.**
- **Schermata nativa di Despia**: deve avere lo **stesso fondo `#F3EFE3` e
  nessun logo**, perché il Lottie parte vuoto. ⚠️ La configurazione di Despia
  **non sta nel repo** (vive nel suo pannello): va impostata e controllata lì.
- **Nel pannello browser di Claude**, se è nascosto, `requestAnimationFrame` non
  scatta e l'animazione resta al primo fotogramma fino alla rete di sicurezza
  (§12): non è un bug dell'app.

---

# 19. La scadenza degli annunci — 23 ottobre 2026

✅ **Dal 13 dicembre: 7 GIORNI per tutti, niente allungamento** (decisione
di Tommaso). L'allungamento lo comprava solo chi non sapeva di poter
ripubblicare gratis, e con 48 ore la mappa restava vuota: a parità di
annunci pubblicati, 7 giorni la riempiono 3,5 volte. Migration
`20261213120000_annunci_sette_giorni.sql` (PGlite: 14 casi, due giri;
senza, 8 falliscono): `proteggi_scadenza_annuncio` dà 7 giorni a ogni
annuncio nuovo, traduce «allungamento» → nessuna e «pacchetto» →
potenziamento (un'app vecchia rimasta aperta), default della colonna a 7
giorni, e gli annunci ATTIVI arrivano a 7 giorni dalla pubblicazione (gli
scaduti NON tornano). ⚠️ ORDINE: prima la migration, poi push e Publish. Il
numero sta in due posti: `GIORNI_ANNUNCIO` (`lib/scadenzaAnnunci.ts`) e la
funzione. `testoScadenza` sopra le 24 ore dice i giorni. Via «Estendi a 7
giorni · presto» dall'avviso di scadenza. Quello che segue è la storia.

Decisa da Tommaso: **48 ore gratis, nessuna ripubblicazione gratuita**. Allo
scadere l'employer riceve l'avviso e gli si chiede di **pagare per estendere
a 7 giorni** (Fase 8, Stripe), altrimenti l'annuncio resta scaduto. Proposta
mia «48+48 con un tocco», bocciata: «rende un annuncio pubblicabile per 4
giorni».

- **Colonna `jobs.scade_il`** (migration `20261023120000_scadenza_annunci.sql`).
  Prima la scadenza era `created_at` + 48 ore calcolata in ogni query: per
  estendere bisognava falsificare la data di creazione. Ora l'estensione sarà
  solo spostare `scade_il`.
- ⚠️ **La scadenza la decide il DATABASE**: trigger
  `proteggi_scadenza_annuncio`. Alla creazione da utente `scade_il` = adesso
  + 48 h qualunque cosa mandi il client; in modifica da utente non cambia.
  Senza, la policy «Owners can update» permetteva di ripubblicare gratis da
  sé. Il server (auth.uid() NULL: SECURITY DEFINER, pg_cron, il pagamento)
  può spostarla.
- **Candidature rifiutate dal database** su un annuncio scaduto o chiuso
  (trigger `candidatura_su_annuncio_attivo`, errore `annuncio_non_attivo`):
  la scheda si apre ancora da chat e profili, e il bottone si potrebbe
  chiamare a mano.
- **`lib/scadenzaAnnunci.ts` è la sorgente unica**: `annuncioScaduto`,
  `testoScadenza` («Scade tra 5 ore»), `adessoISO` per le query,
  `ORE_GRATUITE`, `GIORNI_A_PAGAMENTO`. Un oggetto senza `scade_il` né
  `created_at` (select parziale) NON è dato per scaduto.
- **Dove si vede**:
  - mappa, Lista, profilo pubblico → filtrano `scade_il > adesso`;
  - **Annunci** (chi l'ha pubblicato) → TUTTI i suoi annunci, con
    `StatusBadge` «Scaduto» (`warning-soft`) o «Chiuso» (`neutral-soft`),
    oppure «· scade tra N ore» accanto a quelli attivi;
  - **scheda annuncio** → al posto di «Candidati», «Annuncio scaduto»;
  - **Crea annuncio** → «Resta visibile sulla mappa per 48 ore» sotto
    «Pubblica»: detto prima, non scoperto dopo;
  - **l'avviso** → in `PromemoriaScadenza`, PRIMA dei promemoria della
    bacheca: «"X" è scaduto», «Estendi a 7 giorni · presto» SPENTO (la
    scelta che verrà si vede già) e «Ho capito», che scrive
    `scadenza_vista = true`. Chiuso col tocco fuori = rimandato a questa
    sessione. Gli annunci già scaduti prima della migration hanno
    `scadenza_vista = true`: niente raffica di avvisi vecchi.
- ⚠️ **I bottoni di STATO** nella scheda (verifica, «Candidatura inviata»,
  «Annuncio scaduto») sono `STATO_SPENTO`: incavo + inchiostro pieno,
  `disabled:opacity-100`. Col grigio e l'opacità 50% del `disabled` il
  testo stava a ~2:1 — difetto che c'era già su «Candidatura inviata».
- Quando arriva Stripe: una funzione SECURITY DEFINER (o un webhook) che
  porta `scade_il` a adesso + 7 giorni e rimette `scadenza_vista = false`;
  il bottone spento diventa vero. Niente altro da cambiare.
- ⚠️ **NIENTE «Ripubblica» (decisione di Tommaso, 11 novembre).** La
  notifica «Il tuo annuncio è scaduto. Vuoi ripubblicarlo?» faceva una
  domanda a cui l'app non sapeva rispondere: toccandola si finiva sulle
  candidature senza poter fare niente. Ora dice solo com'è andata («Il tuo
  annuncio è scaduto» · «cameriere sabato · 2 candidature in attesa») e
  porta alle candidature, a cui si può ancora rispondere. Il mio parere,
  messo agli atti: il divieto di ripubblicare gratis non protegge niente,
  perché un annuncio NUOVO è gratis e si ricopia a mano; se un giorno si
  vuole proteggere l'allungamento, la leva è un limite sugli annunci
  gratuiti, non un bottone che manca. Tommaso: limitare gli annunci degli
  employer è controproducente, sono la cosa che serve di più all'app.

---

# 20. I link social del profilo — 23 ottobre 2026

Prima si scrivevano **solo nell'onboarding** (poi non si potevano più
cambiare), si vedevano **solo nel proprio Profilo** (icone lucide, «Sito
Web» generico) e il profilo pubblico non li mostrava affatto — proprio dove
servono: per un'attività sito e Instagram sono il modo di capire chi è
prima di candidarsi.

- **`lib/social.ts` è la sorgente unica**: `leggiSocial` pulisce e controlla
  i due campi; nel database va la forma pulita — Instagram solo il nome
  («@mario», «instagram.com/mario/?igsh=…» → «mario»), il sito con
  `https://`. ⚠️ Prima si salvava il testo così com'era e il profilo apriva
  `instagram.com/` + quel testo: chi incollava il link intero finiva su un
  indirizzo rotto. `linkInstagram` / `etichettaSito` reggono anche i dati
  vecchi non puliti.
- Un sito senza punto nel dominio («ciao») o con un altro protocollo
  (`javascript:`) è un errore sotto il campo, non viene salvato in silenzio.
- **`components/profile/LinkSocial.tsx`**: icone nostre, testo
  nell'INCHIOSTRO del ruolo del profilo mostrato (non di chi guarda), il
  sito col suo dominio, bersagli da 44 px. In Profilo allineati a sinistra,
  nel profilo pubblico centrati sotto l'indirizzo.
- **Modifica profilo**: i due campi in fondo. Nello stesso giro il bottone
  «Salva» era `bg-employer` (blu PASTELLO) con testo bianco, 3,03:1: ora
  `theme.btnFilled` + `size="lg"`, e via `safe-bottom` (§15).

---

# 21. La pulizia del 23 ottobre — cosa è cambiato e perché

Dall'audit «difetti evidenti» (punti 5–8), dopo scadenza, titolo in chat e
link social.

- **Icone lucide → nostre** dove il disegno c'è: orologio del caricamento
  mappa, euro in Crea annuncio, fumetto in candidature e recensioni vuote,
  profilo e «+» nella galleria, «+» in Annunci, e tutte le X (`XIcon`).
  Restano lucide di proposito: rotelline (`Loader2`), frecce di navigazione
  (`Chevron*`), spunte (`Check`, `CheckCheck`), `Reply`, la maniglia della
  galleria, `AlertTriangle`, `Users`: non abbiamo un disegno per loro.
- **Pastelli come testo o icona → inchiostri del ruolo**: le icone delle
  etichette di Crea annuncio (blu pastello, 2,6:1 sulla carta, sotto il 3:1
  di un'icona) e tutto il profilo pubblico (badge del ruolo, iniziali,
  stelle, icone delle sezioni: 1,8 e 2,6:1). Il badge «Concluso» del
  profilo pubblico ora è `StatusBadge`.
- **Maiuscole all'italiana**: 37 scritte in «Title Case» all'inglese
  («Pubblica Annuncio», «Storico Lavori», «Sono uno Studente») → maiuscola
  solo all'inizio. In italiano la maiuscola a ogni parola non si usa.
- **Via i coriandoli** da `ReviewPrompt` (Tommaso li aveva bocciati; usavano
  i colori Tailwind grezzi). ⚠️ Il pacchetto `canvas-confetti` resta in
  `package.json`: toglierlo cambia anche `bun.lock`, che aggiorna Lovable.
- **«Concludi» in chat** gemello di «Assumi»: chip ritagliato, pieno tenue
  nel verde di «Assunto». Era un contorno CSS verde accanto a un chip
  disegnato.

---

# 22. Lo scotch — 23 ottobre 2026 (pushato il 24)

Idea di Tommaso: pezzetti di scotch disegnati sulle card che NON si toccano,
come se tenessero su dei foglietti, con un easter egg al tocco.

- **Il significato**: puntina = appeso, si stacca, interattivo (cartellini
  della bacheca); scotch = attaccato fisso, da leggere (sezioni del
  profilo). Per questo non va sulle card cliccabili.
- **Disegni di Tommaso**, quattro (originali in `brand/scotch/`, tracciati in
  `icons/scotch.tsx`): `corto`, `cortoB`, `lungo`, `strappato`, disegnati a
  grandezza reale. **Semitrasparente ma disegnato** (Tommaso): il pastello
  del ruolo al 50% con il contorno nel suo inchiostro al 75%, 1,1 px. Si
  vede il bordo della card sotto, come su uno scotch vero. Il colore segue
  il ruolo del PROFILO mostrato, non di chi guarda.
- **`ui/Foglietto.tsx`**: avvolge UNA card e restituisce due fratelli, uno
  `span` alto zero con lo scotch e la card. ⚠️ Non dentro la card (la
  maschera lo taglierebbe proprio dove esce dal bordo) e non un contenitore
  attorno (le sagome si alternano con `nth-of-type` fra i `div` fratelli:
  tornerebbero tutte uguali; uno `span` non conta).
- **Posizioni**: `centro` (in alto, quasi dritto) o `sx`/`dx` (in diagonale
  a ±38°, centro a 18 px dentro e 6 px giù). ⚠️ Misurato a 390 px: conta
  l'ingombro del pezzo ruotato (~55 px), non il centro. A 10 px dentro
  arrivava al bordo dello schermo.
- **L'oscillazione**: attorno allo scotch (`transform-origin` lì), spinta
  dal lato in cui si tocca. Con uno scotch è un pendolo (2,4° → −1,8° → …,
  7 pose); con due il foglio non può girare e si solleva dal basso (scala
  verticale 0,972 → …). **Stop motion vero**: 12 fps, ogni posa ferma per un
  fotogramma (`steps(1, end)` su ogni chiave), 500 ms in tutto. Anima le
  proprietà `rotate`/`scale`, separate da `transform`: si sommano
  all'inclinazione `.tilt-l`/`.tilt-r` invece di cancellarla.
- **Cautele, verificate**: niente effetto «premuto»; non parte se il dito
  si sposta oltre 8 px, su `pointercancel` (lo scorrimento sul telefono),
  su link e bottoni dentro la card, con del testo selezionato, con «riduci
  movimento».
- **Dove**: Profilo (la card con nome e foto a sinistra, Presentazione/
  Descrizione al centro, Esperienze/Chi cerco sugli angoli, Informazioni lo
  strappato a destra), Profilo pubblico (Presentazione, Esperienze, Chi
  siamo, Chi cerchiamo, il riquadro delle foto, le recensioni, un
  pezzettino al centro sull'avatar), Impostazioni (il riquadro della mail).
- ⚠️ **LE REGOLE DELL'ORDINE** (Tommaso, 23 ottobre: con due pezzi per
  card e le diagonali sugli angoli il profilo era «troppo incasinato»):
  - **UN pezzo per oggetto**, sempre sul bordo ALTO e quasi dritto (±4°);
  - **foto** → il pezzo `lungo`, al centro (sulle miniature a scala 0,6);
  - **card** → `corto`/`cortoB` alternati `sopraSx` / `sopraDx` (al 22% e al
    78% del bordo) scendendo la pagina: il ritmo della bacheca, ma ordinato;
  - **oggetti piccoli** (avatar, riquadro della mail) → lo `strappato`, al centro;
  - **niente diagonali sugli angoli**: escono dalla sagoma e pesano più di
    tutto il resto. Le posizioni `sx`/`dx`/`…Basso` restano nel codice ma
    non le usa nessuno;
  - le sezioni con bottoni dentro (Interessi) e lo storico: niente scotch;
  - **un'eccezione voluta**: la card Descrizione/Presentazione del Profilo
    ha il pezzo sull'ANGOLO in alto a destra (`dx`), su richiesta di Tommaso.
  - Esperienze (Profilo) ha il pezzo DRITTO (`dritto: true`, 0°) e
    Informazioni il pezzo al CENTRO del bordo alto: scelte di Tommaso (24 e
    26 ottobre; a destra faceva coppia con quello delle recensioni sopra).
- **`ui/Scotch.tsx`** è il pezzo da solo (va in un genitore `relative`),
  con gli angoli anche in basso (`sxBasso`, `dxBasso`) e una `scala` per le
  foto piccole. `Foglietto` lo usa per le card. ⚠️ Sull'avatar è un fratello
  del cerchio: il cerchio imperfetto è un ritaglio e lo taglierebbe.

## Le FOTO STAMPATE (23 ottobre)

Tommaso: le foto come stampe fisiche, stile Polaroid (reference: polaroid
con due pezzi di scotch agli angoli), angoli arrotondati come le card e il
bordo con lo stesso tratto. **`ui/FotoStampata.tsx`** + `lib/formaStampa.ts`.

- Cornice di carta `--carta-foto` (#FDFCF6, più bianca del foglio: le foto
  stanno anche DENTRO le card, e col colore del foglio la cornice si
  leggerebbe solo dal filo), margine basso più alto. Lì vanno la didascalia
  («Foto profilo» in Modifica profilo), i pallini del carosello, «1 / 5»
  nella galleria.
- ⚠️ La cornice è un SVG calcolato SOTTO il contenuto, non una maschera né il
  9 sezioni: gli angoli delle card (28 px) su una miniatura da ~110 px
  taglierebbero la foto, che sta a 5 px dal bordo; e una maschera
  taglierebbe lo scotch. Raggio 9 px sulle miniature, 16 sulle grandi.
- La finestra della foto ha gli angoli vivi, con un filo appena più scuro:
  in una stampa vera è la carta ad essere arrotondata.
- Storte dal seme (±1,8° piccole, ±0,8° grandi), con `rotate` e non
  `transform`, così dentro un `Foglietto` le oscillazioni si sommano.
- **Tutte QUADRATE**, come una Polaroid (Tommaso): il carosello del Profilo
  era 4:3, la galleria a tutto schermo mostrava la foto intera. Ora la
  galleria la RITAGLIA al centro (`object-cover`): il prezzo della
  Polaroid, una foto molto larga o molto alta perde i bordi.
- Dove: carosello del Profilo, griglia del profilo pubblico, galleria a
  tutto schermo, Modifica profilo («Aggiungi» è una stampa VUOTA
  tratteggiata). Su tutte il pezzo lungo in alto al centro.
- ⚠️ Modifica profilo: la X per togliere una foto era `opacity-0
  group-hover:opacity-100`, cioè sul telefono non si vedeva. Ora è sempre
  visibile.
- **IL RIORDINO COL DITO (1° dicembre)** — `PhotoGalleryManager` (Modifica
  profilo e configurazione), conti in `lib/riordino.ts` con i test.
  Tommaso: «c'è scritto trascina per riordinare ma non te lo fa fare… è
  come spiccicarla da un punto per attaccarla in un altro». Era il drag and
  drop HTML5: col dito non esiste.
  - Tieni premuto 350 ms → la stampa SI STACCA a scatti (si alza, si
    inclina dal lato da cui la tieni, ombra lunga: `[data-staccata]` in
    `index.css`); segue il dito liscia; le altre si fanno da parte in tre
    pose; lasciata scivola al posto e SI RIATTACCA (pose da puntina). Col
    mouse niente attesa. Su Android una vibrazione da 8 ms.
  - Il dito che si muove PRIMA dei 350 ms scorre la pagina. Staccata, lo
    scorrimento si ferma: `touchmove` NON passivo, a mano, sulla GRIGLIA
    (sulla finestra farebbe aspettare il codice a ogni scorrimento).
  - Vicino al bordo dell'area che scorre la pagina scorre da sola, ma solo
    finché c'è griglia da raggiungere (se no correva fino in fondo al
    modulo, oltre la griglia).
  - Niente ridisegni durante il gesto: `translate`/`scale`/`rotate` negli
    stili; l'ordine si scrive alla fine e gli stili si azzerano nello
    stesso commit (`useLayoutEffect`). `-webkit-touch-callout: none` e
    `contextmenu` fermato: la pressione lunga su un'immagine apre il menu
    del telefono.
  - Provato col tocco vero (CDP) in Modifica profilo e configurazione:
    0→4, ultima→prima («Foto profilo» la segue), colpo veloce = scorre,
    tenuta e lasciata = torna, scorrimento automatico su e giù; processore
    4× più lento: 105 fotogrammi, il più lungo 16,8 ms. Col codice vecchio
    la prova fallisce (ordine invariato). Poi sul simulatore iPhone.
  - ⚠️ Sul banco le foto finte NEL SETTER di `window.__db`: StrictMode lo
    chiama due volte, quindi il ritocco dev'essere idempotente (la prima
    versione al secondo giro produceva `undefined#0`: foto rotte).
- ⚠️ Galleria: il `DialogContent` di shadcn aggiunge sempre la sua X, e la
  galleria ne disegnava un'altra: se ne vedevano due sovrapposte. Ora
  `DialogContent` ha `senzaChiudi`.

## I TOAST — lo scotch lungo, allungato (24 ottobre)

- Il riquadro di ogni toast è il pezzo `lungo` come MASCHERA a 9 sezioni
  (`public/images/cornici/scotch-lungo-v1.svg`, fette `0 48`, rese `0 28px`):
  le estremità strappate restano in scala, si allunga solo il nastro. Regole
  in fondo a `index.css` («I TOAST»), fuori dai layer: lo stile di sonner
  arriva a runtime e vincerebbe.
- Colore dello scotch delle card (pastello del ruolo al 55%) ma su fondo di
  FOGLIO, opaco: il toast passa sopra mappa e foto. Inchiostro sopra (8,7 /
  7,3), anche la descrizione (in grigio stava a ~3:1). Errori in terracotta
  per tutti (7,8).
- Il filo è il CONTORNO dello stesso scotch (`bordo-scotch-{worker,
  employer}-v1.svg`, inchiostro del ruolo al 70%) come `border-image` sul
  toast, tagliato come la maschera: ne resta la metà interna, come per le
  card. ⚠️ Fino al 7 novembre era un `filter` con cinque `drop-shadow` sul
  CONTENITORE: a ogni toast il browser rifaceva lo strato filtrato e
  l'entrata scattava («alcuni toast sono scattosi»). Misurato con la GPU
  lenta su una pagina ferma: col filtro un fotogramma da ~480 ms in ogni
  serie, senza zero fotogrammi persi in 20 prove su 20. Non su `::before` /
  `::after`: sonner li usa per le sue aree di tocco. Persa l'ombra morbida
  sotto il toast: il filo basta a staccarlo.
- ⚠️ sonner impone il carattere di sistema: `body [data-sonner-toaster] {
  font-family: inherit }` rimette Outfit.
- **Durate −25%** (Tommaso: «leggermente» più brevi): di serie 3 s invece di
  4; nelle chiamate 2000 → 1500, 2500 → 1900, 3000 → 2300, 4000 → 3000.
- L'unico toast dell'altra libreria (Radix, in `ApplicationCard`) è passato a
  sonner: tutti i toast hanno lo stesso nastro. `ui/toaster.tsx` resta
  montato in App ma non lo usa più nessuno.

## Scorrere le foto col dito (24 ottobre)

Tommaso: «non c'è un movimento naturale per scorrere», si cambiava foto solo
coi pallini (Profilo) o con le frecce (galleria del profilo pubblico).

- (Dal 19 novembre sostituito da `profile/PilaPolaroid.tsx`, §30.)
  **`profile/CaroselloFoto.tsx`** (Profilo): una striscia che segue il
  dito; al rilascio va alla foto accanto se spinta oltre un quinto della
  larghezza o con un colpo veloce (400 px/s), se no torna. A molla, fluida:
  è un gesto. `touch-action: pan-y`, quindi la pagina scorre ancora in
  verticale. Verificato con tocchi veri: un trascinamento → foto 2, due →
  foto 3, uno da 40 px → resta.
- **Galleria**: la stampa intera si trascina e, lasciata oltre 80 px, vola
  via e arriva la prossima. Prima c'era uno swipe a soglia senza che la foto
  si muovesse.
- ⚠️ **Lo swipe fra le schede** (`layout/Schede.tsx`, §25; era
  `SwipeNavigator`) ascolta i tocchi con listener NATIVI: uno
  `stopPropagation` di React arriverebbe tardi. Ignora i gesti che partono
  dentro `[data-senza-swipe-tab]` (il carosello, la chat aperta) o sulla
  mappa. Chiunque aggiunga un gesto orizzontale in una pagina con le schede
  deve mettere quell'attributo.
- I colori di card e campi NON sono cambiati con la gerarchia scura
  (misurati: card `#FAF5EC`, campo `#F3EADD`): sembrano più bianchi per
  contrasto con i pieni scuri. La Polaroid invece è davvero più chiara
  (`--carta-foto` `#FDFCF6`), scelta apposta.

## Le recensioni dell'attività (24 ottobre)

- **Tre alla volta** (Tommaso): `reviews/RecensioniRicevute.tsx` mostra le
  ultime tre, «Mostra altre N recensioni» ne aggiunge tre, alla fine «Mostra
  meno». Prima il profilo pubblico di un'attività recensita era un lungo
  scorrimento.
- **Anche nel proprio profilo dell'employer** («Le tue recensioni», dopo
  «Chi cerco»): prima non poteva vederle. I worker no: ricevono i cuori.
- **`hooks/useRecensioni.ts`**, una lettura sola per i due profili (chiave
  `['recensioni', id]`, invalidata da ReviewPrompt dopo l'invio).
  ⚠️ Prende TUTTE le recensioni: il profilo pubblico ne leggeva 10 e da
  quelle calcolava media e numero in testa al profilo, sbagliati oltre la
  decima. Quante se ne mostrano lo decide l'elenco.

## L'intestazione del profilo pubblico: tre righe (24 ottobre)

Erano cinque righe centrate, una per dato (nome, pillola del ruolo,
indirizzo, sito, cinque stelle): un elenco, non un'intestazione (Tommaso).
Ora: **nome** · **«★ 3,5 (6) · zona»** in una riga (come Airbnb e Google
Maps) · **i link**.
- Via la pillola «Employer»/«Worker»: a un profilo si arriva da un annuncio
  o da una candidatura, il ruolo lo si sa già, e lo dice il colore.
- Una stella sola col numero: la fila di cinque ripeteva il dato. Il voto è
  un bottone che scorre alle recensioni (`#recensioni`).
- Decimali con la virgola («3,5»), anche nel proprio profilo.

## Le tessere dei ruoli in registrazione (24 ottobre)

- **`auth/TesseraRuolo.tsx`**, una sola per Auth e Scegli ruolo (erano due
  copie). Contorno disegnato delle card (`.material-card`) al posto del
  bordo CSS; scelta, il fondo tenue del ruolo (`employer-50` / `accent-worker`).
- ⚠️ La tessera scelta aveva un fondo grigio-verde: `bg-employer/15` con la
  gerarchia scura è il 15% del blu SCURO sulla carta. Anche il pastello
  velato si spegneva in grigio: servono le tinte pensate per i fondi.
- ⚠️ **`--accent-worker`**: la stessa tinta di `--accent` ma FISSA. `--accent`
  sotto `[data-ruolo="employer"]` diventa azzurro, e scegliendo «Offro
  impiego» la valigetta del worker diventava blu.
- Al posto del pallino, le **puntine della bacheca**, fuori dalla maschera:
  grigie (`paper-line`) finché la tessera non è scelta; scelta, nel colore
  del ruolo, e si piantano con uno scatto a 12 fps (si alza, si pianta, torna).
- In Annunci il titolo è «I tuoi annunci» (era «I Tuoi Annunci Pubblicati» e
  toccava il bottone «Crea»), con `gap-4` e il bottone `shrink-0`.

## La scelta del quartiere: una scheda con la ricerca (24 ottobre)

`ui/NeighborhoodSelect.tsx` (registrazione, Scegli ruolo, Modifica profilo).
Era il menu a tendina generico di Radix: riquadro col bordo CSS e l'ombra di
serie, e su 39 quartieri si scorreva con la freccetta in fondo (Tommaso:
«poco personalizzata e responsiva»).
- Ora il campo apre una **scheda dal basso** (quella dell'app, bordo a mano
  e fessura), come Google Maps e le app di consegna: ricerca in cima, righe
  da 44 px che scorrono col dito, lettere dell'alfabeto come titoletti,
  scelta nell'inchiostro del ruolo con la spunta. Si chiude da sola alla
  scelta.
- La ricerca ignora accenti, apostrofi e maiuscole: «sant i» trova
  Sant'Ilario, «pra» trova Prà.
- La tastiera NON si apre da sola: coprirebbe mezzo elenco.
- Le righe hanno `sagoma-quartiere`, tarata proprio su 44 px (22 + 22).
- Il campo è un bottone con `campo-guscio`, come gli altri campi; l'icona è
  la nostra `MappaIcon` (era il pin di lucide, §8).

---

# 23. Attività o privato, età, verifiche — 24 ottobre 2026

Specifica di Tommaso. Migration `20261024120000_attivita_privato.sql`
(provata su PGlite, 12 casi), edge function `verifica-partita-iva`. **Applicata
il 25 ottobre** (verificato via REST; `profili_riservati` all'anonimo
risponde 200 ma con `[]`: le RLS non gli danno righe).

## Il modello
- `profiles.tipo_employer` ('attivita' | 'privato'; NULL per i worker). Gli
  employer di prima → 'attivita', nessun altro dato toccato.
- ⚠️ **`profili_riservati`, letta SOLO dal proprietario**: data di nascita,
  conferma dei 18 anni, partita IVA (e il nome su VIES), il centro VERO
  dell'area del privato e lo spostamento. Le policy di `profiles` fanno
  leggere ogni colonna a qualunque utente autenticato: lì questi dati
  sarebbero pubblici.
- **L'area del privato**: si sceglie un cerchio (300 m, `RAGGIO_AREA`) in
  configurazione; il centro va nei riservati, e il trigger
  `pubblica_riservati` scrive in `profiles.lat/lng` (e negli annunci) il
  centro SPOSTATO: fino a 100 m, uniforme sul disco (`sqrt(random())`),
  generato una volta e poi fisso (`prepara_riservati` lo protegge anche da
  chi provasse a scriverlo). Così anche un cerchio centrato su casa non dice
  dov'è la casa.
- ⚠️ **Protezioni nel database** (`proteggi_profilo`): l'utente non si dà i
  badge, non cambia il tipo una volta scelto, e per un privato non può
  scrivere `lat`/`lng`/`area_raggio` in `profiles`. Gli annunci di un privato
  prendono SEMPRE l'area pubblica (`posizione_annuncio`), qualunque cosa
  mandi l'app; quelli delle attività hanno `area_raggio` NULL. I trigger
  riconoscono il database stesso da `set_config('politask.server','on')`.
- **Età**: `prepara_riservati` rifiuta una data di nascita da minorenne
  ('minorenne'); l'app lo dice prima con `MESSAGGIO_MINORENNE`.

## Le verifiche (facoltative, anche dopo da Modifica profilo)
- **Partita IVA** → edge function `verifica-partita-iva`: controlla le 11
  cifre e la cifra di controllo, poi VIES (REST, provato: Poste valida,
  12345678903 non valida). Accende `piva_verificata` con la chiave di
  servizio. ⚠️ VIES dice che la partita IVA ESISTE, non che è di chi la
  scrive: una partita IVA già verificata su un account non ne verifica un
  altro, e il nome VIES si salva nei riservati per i controlli a mano.
  VIES a volte non risponde: «riprova», non «non valida». Cambiando la
  partita IVA il badge si spegne.
- **Identità del privato**: solo interfaccia e stato
  (`identita_verificata`, lo accende solo il server). Il bottone apre una
  scheda «Arriva presto». Il servizio si sceglie con l'avvocato.
- Etichette in `StatusBadge`: `attivita_verificata` (verde tenue),
  `privato_non_verificato` (neutra). Nel profilo pubblico sotto il nome.
  Nella scheda annuncio SOLO «Attività verificata» (Tommaso, 25 ottobre:
  «Privato non verificato» sotto il nome pesava come un avvertimento; lo si
  legge entrando nel profilo).
- Il selettore del pin dell'attività (`LocationPicker`) e l'avviso «fuori
  Genova» hanno la stessa veste dell'area del privato: mappa `.sagoma-foto`
  senza bottoni dello zoom, avviso `sagoma-quartiere` + `danger-soft`.

## Dove nell'app
- Registrazione (Auth) e Scegli ruolo: «Offro impiego» → seconda scelta
  `SceltaTipoEmployer` (tessere piccole con puntina). Privato: niente
  indirizzo, «Nome e cognome», «In che zona ti trovi?». TUTTI (dal 1°
  dicembre, Termini art. 3.1; prima solo i worker): `CampoMaggiorenne`
  (data + «Confermo di avere almeno 18 anni»); agli employer dopo la scelta
  del tipo, all'Attività con la nota «di chi gestisce l'account». Testi in
  `lib/registrazione.ts` (`testiEmployer`).
- Configurazione (Onboarding): titolo per tipo; riquadro colorato con il
  bordo basso tagliato a mano (`IntestazioneAMano`: tratto calcolato sulla
  larghezza vera, seme fisso, scarto 1,1 px perché su un bordo pieno senza
  filo ±0,5 non si vedrebbe); privato: `AreaPicker` (cerchio trascinabile,
  «Non mostreremo mai il tuo indirizzo»); foto con le stampe di Modifica
  profilo (`PhotoGalleryManager`) per tutti; sezione «Verifica (facoltativa)».
- Mappa: gli annunci dei privati sono **PIN come gli altri**, sul centro già
  spostato. ⚠️ Prima versione: cerchi sempre visibili — bocciati (Tommaso:
  «occupano troppo spazio e rendono la mappa confusionaria»). Ora il cerchio
  (tratteggiato, bordo a mano col seme del privato) compare sulla mappa SOLO
  a scheda aperta (`areaAperta` in `InteractiveMap`), e la scheda dice
  «Posizione approssimativa, entro 300 m». Minimappa (Lista, chat): il
  cerchio al posto del pin, niente indirizzo.
- ⚠️ Codice nuovo + database vecchio = **mappa VUOTA**: le letture degli
  annunci chiedono `profiles(tipo_employer, …)`, e una colonna che non c'è
  fa fallire tutta la lettura (42703). Successo il 24 ottobre in locale prima
  di applicare la migration: niente era stato cancellato.
- ✅ **La zona si cambia anche da Modifica profilo** (7 dicembre): la mappa
  della configurazione (`AreaPicker`) con sotto «Gli annunci già pubblicati
  restano dove sono: la zona nuova vale per i prossimi». Decisione di
  Tommaso: la zona è del profilo, non del singolo annuncio (un trasloco, la
  babysitter dai nonni), e chi si è candidato l'ha fatto per quel posto.
  ⚠️ Nel database succedeva il contrario: `pubblica_riservati` spostava
  TUTTI gli annunci del privato, e `posizione_annuncio` (BEFORE UPDATE) li
  rimetteva sulla zona attuale a OGNI modifica, anche la chiusura di notte.
  Migration `20261207140000_annunci_del_privato_fermi.sql` (PGlite: 11
  casi; coi trigger di prima ne falliscono 4): la zona passa a un annuncio
  solo quando nasce. Il quartiere del campo si calcola dal centro SPOSTATO
  (centro vero + `spostamento_*` dai riservati), come fa il database. Sul
  banco col tocco (Caffè Marea fatta privato nei dati finti): 8 casi. Il controllo dei 18 anni per chi non manda la data: ✅
  4 dicembre (§36).

---

# 24. Password: occhio, minimo 8, recupero — 26 ottobre 2026

- **`auth/CampoPassword.tsx`** — il campo password unico (accesso,
  registrazione, reimpostazione): lucchetto a sinistra, **occhio** a destra
  (bottone da 44 px, `aria-pressed`). Icone disegnate da Tommaso:
  `OcchioIcon`, `OcchioChiusoIcon` (originali in `brand/icone/`).
- **Minimo 8 caratteri** (`PASSWORD_MINIMA`, `controllaPasswordNuova` in
  `lib/registrazione.ts`), niente regole su maiuscole e simboli. ⚠️ Solo per
  le password NUOVE: per entrare basta che non sia vuota, chi si è iscritto
  coi 6 di prima deve ancora poter accedere. ⚠️ Il minimo va messo anche
  nelle impostazioni di accesso del backend (Lovable Cloud), se no lo si
  salta chiamando il server a mano.
- **«Password dimenticata?»** sotto il campo, solo in accesso: usa l'email
  già scritta sopra (se manca, lo dice sul campo email) →
  `resetPasswordForEmail` con `redirectTo` = `/reimposta-password`. Il
  messaggio è lo stesso che l'account esista o no (non si rivela chi è
  iscritto).
- **`pages/ReimpostaPassword.tsx`**, fuori da `ProtectedRoute`: il link apre
  una sessione di recupero (evento `PASSWORD_RECOVERY`), il modulo fa
  `updateUser({ password })` e porta alla mappa. Link scaduto o già usato
  (errore nell'indirizzo, o nessuna sessione dopo 1,5 s) → «Torna
  all'accesso».
  ⚠️ **`/reimposta-password` va aggiunto agli indirizzi ammessi** (per
  `127.0.0.1:8080` e per il dominio pubblicato): se no Supabase rimanda al
  Site URL, cioè all'anteprima di Lovable (§10).
- **«Attività verificata» è un SEGNO accanto al nome, non una pillola**
  (Tommaso, 26 ottobre): `ui/SegnoVerificato.tsx`, solo `VerificatoIcon`
  (il suo disegno) nell'inchiostro del ruolo del profilo MOSTRATO
  (`employer-800` / `primary-strong`), con `aria-label`. In Profilo (prima
  mancava del tutto: Tommaso verificava Masetto e non lo ritrovava), Profilo
  pubblico e riga di chi offre nella scheda annuncio — lì è blu anche
  nell'app arancione del worker: è l'altra parte, il blu è giusto.
  «Privato non verificato» resta la pillola scritta. In Modifica profilo,
  sotto il campo della partita IVA, resta la pillola `StatusBadge`: lì è
  l'esito della verifica, non un'etichetta accanto a un nome.
  Il nome si legge TUTTO, anche su più righe (`NomeConSegno`): il segno è
  attaccato all'ultima parola (`nowrap`), se no a 390 px restava da solo su
  una riga. ⚠️ In Profilo il nome usciva dalla card: al contenitore del
  testo mancava `min-w-0 flex-1`, e il `truncate` non poteva funzionare.

## Il secondo giro del recupero (27 ottobre) — `lib/recuperoPassword.ts`

Tommaso ha provato con un'email «non registrata» e si è trovato a scegliere
la password senza riuscire a salvarla, e intanto a completare un account.

- ⚠️ **Il link dell'email È UN ACCESSO.** Supabase apre la sessione appena
  lo si tocca. Se il salvataggio falliva, cambiando pagina si era già dentro;
  un account mai completato (entrato una volta con Google, il trigger lo fa
  worker) finiva nella scelta del ruolo. Ora fino al salvataggio c'è un segno
  in `sessionStorage`, e ProtectedRoute e Auth rimandano a
  `/reimposta-password`. «Annulla» chiude la sessione. Dopo il salvataggio si
  va dove dice `doveMandare`, non per forza alla mappa.
- ⚠️ **Se arriva l'email, l'account ESISTE.** `resetPasswordForEmail` su un
  indirizzo sconosciuto risponde «ok» e non manda niente. Il caso di
  Tommaso era quasi certamente un account nato con un accesso Google.
- **Il server ha le sue regole sulla password** (lunghezza, caratteri
  obbligatori, password finite in furti di dati: impostate in Lovable
  Cloud). Le rifiuta con `weak_password` e i `reasons`, e
  `messaggioErrorePassword` le traduce, in registrazione e in
  reimpostazione. Prima ogni rifiuto diventava «Non sono riuscito a
  salvarla». Il motivo vero va in console (`[Politask] nuova password
  rifiutata`).
- `mailer_autoconfirm` è **true** (letto da `/auth/v1/settings`): chi si
  iscrive con l'email non la conferma. Apple risulta **spento**.
- **L'email arriva da `no-reply@auth.lovable-app.email`, in inglese.** Per
  il mittente proprio e il testo in italiano c'è «Custom emails» in Lovable
  Cloud, ma serve un dominio verificato (DNS). ⚠️ **Rimandato** (28
  ottobre): Tommaso ha `politask.app`, ma probabilmente cambierà nome
  all'app, quindi dominio, mittente e testi delle email si fanno dopo la
  scelta del nome.
  ✅ **Fatto il 4 dicembre** (il nome resta Politask): vedi §37.

---

# 25. La fluidità — 3 novembre 2026

Tommaso: «ogni tocco, slide, interazione deve essere animata e responsiva».
Prova l'app su un **Pixel 9a** (Chrome), aperta da Lovable.

⚠️ **L'anteprima di Lovable gira in modalità SVILUPPO** (React di sviluppo,
StrictMode che disegna tutto due volte, codice non compresso): lì l'app è
2–3 volte più lenta di quella vera. La fluidità si giudica sull'indirizzo
PUBBLICATO.

## Prima si è misurato

Pagina di misura a parte (un `misura.html` con dati finti, mai importato da
App.tsx), compilata in PRODUZIONE, tocchi veri via CDP a 390×844, processore
rallentato 4×. Lo script registra i fotogrammi, gli eventi (dal tocco allo
schermo) e la CPU. ⚠️ **Va lanciato con la GPU vera** (`--use-angle=metal`):
con SwiftShader (quello di `scatta-telefono.mjs`) quasi tutto il tempo era
rasterizzazione software, e i numeri dicevano il falso. ⚠️ E con la mappa
già ferma: le piastrelle che arrivano occupano la GPU e gonfiano qualunque
misura nei primi secondi.

Cosa è venuto fuori — e cosa NO:
- le **sagome disegnate non c'entrano**: spegnendo maschere, ritagli e ombre
  una alla volta, i tempi non cambiavano;
- il JavaScript di un cambio scheda era ~80 ms rallentato (~20 veri): poco;
- il lag vero veniva da: **foto intere**, **rimontaggio delle pagine**,
  **swipe a dito staccato animato sul thread principale**, **40 elementi
  toccabili senza risposta**.

Dopo: in tutte le fasi del percorso (tap sulle schede, swipe, pin → scheda,
scorrimento, scheda annuncio) **il fotogramma più lungo è 17 ms**, zero
fotogrammi persi; dal tocco allo schermo 24–56 ms (prima 40–96, con picchi).

## 1. Le foto leggere — `lib/foto.ts`

- ⚠️ Andavano su Supabase come uscivano dal telefono (3–8 MB, 12+ MP): un
  avatar da 44 px scaricava 4 MB e decodificava 12 milioni di pixel.
- **Upload**: `ridimensionaFoto` nel telefono, prima di partire — lato lungo
  1600, JPEG 0,82, rotazione EXIF rispettata. Misurato: 6,9 MB → 390 KB (con
  una foto di solo rumore, il caso peggiore). Il limite dei 5 MB vale sul
  file ridimensionato. In tutti e tre i punti: galleria, onboarding, chat.
- **Lettura**: `urlFoto(url, MISURA_FOTO.x)` chiede la misura giusta alle
  trasformazioni di Supabase (`/render/image/`): avatar 256, miniature 480,
  grandi 1080. Anche per le foto caricate prima. Gli allegati della chat con
  `createSignedUrl(…, { transform })`.
- ✅ **Le trasformazioni ci sono** sul piano di Lovable Cloud (viste nel
  video di Tommaso). ⚠️ Ma **mai la sola larghezza col ritaglio di serie
  (`cover`)**: Supabase ritagliava una striscia centrale invece di ridurre la
  foto, e negli avatar si vedeva solo la bocca. Avatar: `width=height=256` +
  `cover` (lo stesso ritaglio di `object-cover`); tutto il resto:
  `resize=contain` sulla larghezza, che non ritaglia mai. C'è il ripiego: se la versione piccola non arriva si prova
  l'originale, e **se l'originale arriva** si spengono per la sessione. Una
  foto che manca del tutto non le spegne (provati tutti e due i casi). Se in
  console compare «trasformazioni delle foto non disponibili», sul piano di
  Lovable Cloud non ci sono: allora restano leggere solo le foto nuove. Sul
  piano Pro di Supabase costano per foto d'origine al mese (100 incluse).
- `decoding="async"` sulle foto: la decodifica non blocca il disegno.

## 2. Le schede montate una volta — `layout/Schede.tsx`

- Le 4 pagine della barra si montano la prima volta e RESTANO: tap
  istantaneo, mappa che non si ricarica (verificato: stesso elemento), la
  Lista ritrova lo scorrimento. Le vicine di quella in vista si preparano a
  app ferma (`requestIdleCallback`).
- Una scheda non attiva vede l'indirizzo **congelato** (si ridà
  `UNSAFE_LocationContext` col valore di quando era attiva) e il suo
  contenuto è un elemento memorizzato: non si ridisegna a ogni navigazione.
- **`useScheda()`** → `{ attiva, visibile }`. `attiva` = l'indirizzo è il
  suo; `visibile` = è lei sullo schermo, anche sotto un dettaglio.
- ⚠️ **Schede dal basso e finestre si chiudono da sole** quando la loro
  pagina non è più attiva (`useApertaSoloInScheda` dentro `ui/drawer`,
  `ui/dialog`, `ui/alert-dialog`): stanno in un portal, e restavano aperte
  sopra la pagina nuova (gesto «indietro» di Android). Fuori dalle schede il
  contesto vale tutto vero: niente cambia.
- ⚠️ **`ProtectedRoute` in una scheda non attiva non rimanda mai**: un
  `<Navigate>` lì porterebbe via chi guarda un'altra pagina.
- ⚠️ **Gli effetti «al montaggio» ora reagiscono a `location.key`**:
  `returnJob` (InteractiveMap, Lista), `?chat=` (Messaggi). Annunci rilegge
  a ogni ritorno (`useAllaRiattivazione`, era `refetchOnMount: 'always'`), e
  a ogni cambio di scheda si rileggono le query scadute
  (`refetchQueries({ type: 'active', stale: true })`), come faceva il
  rimontaggio.
- ⚠️ **La chat aperta è `fixed` a `z-[60]`, sopra i dettagli (`z-50`)**: si
  chiude quando Messaggi non è attiva, in un `useLayoutEffect` (se no un
  fotogramma sopra la pagina nuova). Il profilo aperto dalla chat lascia
  `?chat=` nell'indirizzo, così «indietro» la ritrova aperta (verificato).
- Sotto un dettaglio resta visibile l'ultima scheda: il dettaglio che esce
  verso destra la scopre, ed è ancora lì com'era.
- ⚠️ **`transition-all` comprende `visibility`**, e da visibile a nascosto
  il CSS tiene l'elemento VISIBILE fino alla fine della transizione:
  nascondendo Messaggi, le sue linguette (`transition-all duration-200`)
  restavano disegnate 200 ms sopra la pagina nuova (video di Tommaso). Le
  schede nascoste hanno `.scheda-nascosta`, che spegne le transizioni dentro
  di loro (in fondo a `index.css`).

## 3. Lo swipe che segue il dito

- Le due pagine si spostano con `transform` a ogni movimento; al rilascio
  WAAPI (compositor) con la curva che parte alla velocità del dito. Avanti
  oltre **un terzo** della larghezza o con un colpo **> 0,35 px/ms** nello
  stesso verso, se no torna. Elastico sulla prima e sull'ultima. A riposo
  nessuna trasformazione (un `fixed` dentro un antenato trasformato si
  misurerebbe su di lui). Verificato: lento 40 e 110 px → resta; veloce →
  avanti; verticale, sulla mappa, dentro la chat → niente.
- ⚠️ **PROVATO E SCARTATO: `scroll-snap`** (le pagine affiancate in un
  contenitore che scorre). Sembrava il meglio (scorrimento nativo, sul thread
  del browser), ma a fine gesto Chrome aggancia SEMPRE nella direzione del
  dito: 25 px lenti portavano alla scheda dopo. Correggerlo al `touchend` non
  basta (il suo aggancio arriva dopo e lo sovrascrive), e nemmeno dopo (ha
  ri-agganciato una seconda volta). Due tentativi, poi cambiato strumento.

## 4. Le pagine di dettaglio sul compositor — `PageTransition`

- ⚠️ framer manda al compositor solo `transform`, `opacity`, `filter`,
  `clipPath` (motion-dom, `acceleratedValues`): con `x` l'ingresso da destra
  girava sul thread principale mentre React montava la pagina.
- ⚠️ **Dal 7 novembre niente framer: `element.animate` nativo** (vedi §25.6,
  il fotogramma sbagliato a fine corsa). Ingresso `fill: "backwards"` (a fine
  corsa resta lo stile dell'elemento, nessuna trasformazione), uscita `fill:
  "forwards"` + `usePresence` di framer per dire ad AnimatePresence quando
  toglierla. `initial={false}` si legge da `PresenceContext`.
- ⚠️ **IL BLOCCO DELL'ACCESSO (7 novembre, sera) — colpa di questa riscrittura.**
  Le pagine che escono SENZA animazione (accesso, onboarding, «riduci
  movimento») chiamavano `rimuovi()` dentro il loro layout effect. Ma
  AnimatePresence segna una pagina «in uscita» nel SUO layout effect, e i
  layout effect girano dai figli ai genitori: il segnale arrivava prima, lui
  lo ignorava (`exitComplete.has(key)` falso, in
  `AnimatePresence/index.mjs`) e la pagina non veniva tolta MAI. Dopo
  l'accesso la schermata di login restava sopra la mappa; «l'app si blocca,
  bisogna chiuderla» (Tommaso). Ora `rimuovi` parte in un `queueMicrotask`,
  a commit finito; la pagina che esce si nasconde subito e non prende più
  tocchi (`pointer-events: none`: un tocco durante i 300 ms dell'uscita è
  per la pagina che si scopre). Se torna mentre esce, l'uscita si annulla.
  ⚠️ Regola: con `usePresence`, MAI `safeToRemove` nello stesso commit in
  cui la presenza diventa falsa.
- **Profilo pubblico** in react-query (`useProfiloPubblico`): le tre letture
  partono INSIEME (erano in fila), e la scheda dell'annuncio lo precarica
  dopo 400 ms; la chat precarica quello dell'altra persona.
- **Messaggi di una chat** precaricati al `pointerdown` sulla riga.

## 5. La risposta al tocco

Tutti gli elementi toccabili hanno uno stato premuto: icone e tessere
`active:scale-95`, link di testo `active:opacity-60`, righe un fondo appena
più scuro. Restano senza, di proposito: gli strati che raccolgono il tocco
fuori (sfondo dell'anteprima avatar, contenitore della galleria), le mezze
stelle della recensione, il carosello del Profilo (litigherebbe col
trascinamento) e il «rispondi» della bolla, nascosto sul telefono.

## 6. Il video del 7 novembre — cosa c'era davvero

Tommaso, dal Pixel sull'app PUBBLICATA: «lag ogni volta che si clicca
impostazioni, notifiche, o si va in un profilo e si torna indietro»; «le
icone delle preferenze hanno una griglia strana sopra e laggano».

**Come si legge un video così** (`brand/video/`): il registratore di Android
scrive un fotogramma SOLO quando lo schermo cambia, a 60 al secondo. Quindi
nei tempi dei fotogrammi (`tempi.swift`: tempo + differenza dal precedente)
un BUCO durante un movimento è il telefono che non disegna: è il lag,
misurato. `fotogrammi.swift` estrae i fotogrammi esatti. ⚠️ Chrome headless
su quel mp4 di WhatsApp restituiva sempre lo stesso fotogramma: AVFoundation
no. Nel video: le animazioni scorrevano a 60, i difetti erano altri tre.

1. **Un fotogramma SBAGLIATO alla fine di ogni ingresso e uscita.** Entrando
   Impostazioni ricompariva il Profilo per un fotogramma; uscendo,
   Impostazioni ricompariva intera. Causa in motion-dom (`NativeAnimation`,
   `onfinish`): framer cancella l'animazione e scrive il valore finale nel
   motion value, che arriva al DOM al fotogramma DOPO; in mezzo si vede lo
   stile di partenza. `PageTransition` ora è nativa (§25.4). Misurato
   leggendo la posizione a ogni fotogramma: prima «… 1 0 390 0 …», ora
   nessun salto.
2. **Il DISEGNO, non il JavaScript.** Col processore rallentato 4× il codice
   di un tocco sta sotto i 20 ms; i 300 ms del telefono sono
   rasterizzazione. ⚠️ `setCPUThrottlingRate` NON rallenta il disegno: per
   confrontare si usa la GPU software (`--use-angle=swiftshader
   --enable-gpu-rasterization`), che esagera ma ordina giusto. Lì una
   tessera degli interessi faceva 320 ms come nel video. Il grosso erano le
   **sagome SVG**: ogni maschera e ogni bordo ridisegna il vettore, 9
   sezioni per elemento, decine di elementi. **Ora sono PNG a 3×**
   (`brand/sagome-png.mjs`, slice triplicati nel CSS, §6): tessera 320 →
   160 ms, «Modifica» 130 → 56, ingranaggio 105 → 64, campanella 56 → 28.
   A schermo identiche: ≤0,03% di pixel diversi su 8 schermate, solo
   antialiasing dei bordi.
3. **La «griglia strana» erano le giunture del 9 sezioni** sulle tessere da
   56 px, dove i quattro angoli si toccano al centro: una croce sottile.
   Ora `.sagoma-tessera`, la stessa forma in un pezzo solo (§6).

## 9. Avanti e indietro fra due dettagli (30 novembre) — `PageTransition`

Tommaso (video): fra Impostazioni e Modifica profilo «leggermente scattoso
e con una logica strana». Ogni dettaglio entrava SEMPRE da destra e usciva
SEMPRE verso destra: andando avanti la vecchia se ne andava a destra mentre
la nuova entrava, e a metà corsa si vedeva il Profilo sotto (misurato sul
banco: fino a 186 px scoperti); tornando, Impostazioni rientrava da destra
come se si andasse avanti. Ora, come nelle app native:
- AVANTI verso un altro dettaglio: la nuova copre, la vecchia resta sotto e
  scivola a −25%; INDIETRO o verso una scheda: quella in cima esce a destra
  SOPRA (`z-index 51`) e la precedente rientra da −25%. 0 px scoperti.
- ⚠️ `useNavigationType()` DENTRO `<Routes location={…}>` dice sempre «POP»
  (react-router 6 forza il tipo quando la location è esplicita): il tipo vero
  e «verso una scheda» li calcola App e li passa col contesto `Navigazione`
  (`layout/versoScheda.ts`), che arriva anche alla pagina che esce.
- Misura: `requestAnimationFrame` che registra a ogni fotogramma la
  posizione delle pagine e quanta larghezza non è coperta da nessun
  dettaglio; la versione vecchia la faceva fallire (184–186 px).

## 10. La barra di stato dell'iPhone (1° dicembre) — il riquadro sicuro

Tommaso, dall'app INSTALLATA sul simulatore (iPhone 17): l'accesso si apriva
col logo sotto l'isola. Su Pixel e in DevTools non succede: lì
`env(safe-area-inset-top)` vale 0. Sull'iPhone installato (e con Despia,
stesso WebKit) vale ~62 sopra e 34 sotto, perché `index.html` ha
`viewport-fit=cover` + `black-translucent`: la pagina va SOTTO la barra.
- Prima c'era un `.safe-area-wrapper` attorno all'app (padding tutto
  intorno): spingeva giù `MainLayout`, alto `100dvh`, che così sforava in
  basso di 62 px (fondo delle pagine irraggiungibile), e non valeva per gli
  strati `fixed`, che finivano sotto l'isola. Tolto.
- **Ora il margine alto lo mettono i due contenitori delle pagine**:
  `Schede` e `PageTransition` (`pt-[env(safe-area-inset-top,0px)]`). Le
  pagine dentro non fanno niente: `pt-8` resta 32 px SOTTO la barra.
- **Gli strati `fixed inset-0` si arrangiano da soli**: accesso, chat
  aperta, crea annuncio, opzioni → `pt-[env(…)]` (l'accesso `calc(2rem+…)`).
  Uno strato nuovo così deve farlo anche lui.
- ⚠️ **Mai `min-h-screen` su una pagina dentro i contenitori**: è 100vh,
  più alta dello spazio sotto la barra → sfora in basso. Impostazioni,
  Modifica profilo, Profilo pubblico ora sono `flex min-h-0 flex-1
  flex-col`.
- **L'accesso** (3 dicembre): centrato in verticale con `my-auto` dentro la
  colonna che scorre (`justify-center` taglierebbe la cima della
  registrazione), margini `1.25rem + riquadro` sopra e `max(1.5rem,
  riquadro)` sotto, card un po' più stretta in verticale: con la riga
  «Termini d'uso · Informativa privacy» sta tutto su un iPhone 393 × 852 e
  390 × 844 senza scorrere (prima sforava di 117 px).
- **Il fondo**: la barra delle schede cresce di `max(inset, 8px)` (era già
  così); `Schede` riserva `4rem + max(inset, .5rem) − .5rem`: identico a
  prima su Android, +26 px sull'iPhone. Le pulsantiere fisse in fondo
  (configurazione, crea annuncio) ora hanno `pb-[max(1rem,env(…))]` come
  Modifica profilo e Opzioni, e il contenuto sopra riserva la differenza
  (`calc(Xrem + max(inset,1rem) − 1rem)`): identico a prima su Android.
- **Configurazione**: il riquadro colorato in cima va SOTTO la barra di stato
  (`mt-[calc(env(…)*-1)]` sul contenitore, `pt-[calc(2rem+env(…))]` sul
  riquadro): una striscia di carta sopra un blocco blu sembrava un errore.
- ⚠️ `-mt-[env(…)]` Tailwind NON lo genera: `mt-[calc(env(…)*-1)]`.
- **Profilo pubblico** ha una SUA barra in basso (`<BottomNav />` dentro la
  pagina, a z-50): il `pb-20` non bastava più sull'iPhone e «Segnala il
  profilo» finiva sotto. Stesso conto di `Schede` (`5rem + max(…) − .5rem`).
  ⚠️ La misura l'aveva SEGNALATO e io l'avevo scartato come falso allarme
  («la pagina sta sopra la barra»): non era vero. Ora la prova guarda con
  `elementFromPoint` chi sta davvero sopra, e l'ho rivista fallire col
  codice vecchio prima di fidarmi.
- **Scheda annuncio**: lo spazio sotto «Candidati» per la lineetta (34 px)
  serve solo a scheda BASSA; a scheda alta era un buco fra il bottone e chi
  offre, e allungava il contenuto. Un annuncio che su Android si fermava
  senza scorrere, sull'iPhone scorreva (Tommaso). Ora è un distanziatore
  che si chiude quando la scheda sale (`alta`), con la curva di vaul;
  basso = testa + lineetta, alto = testa + contenuto (spazio chiuso), così
  gli agganci non cambiano durante l'animazione. In fondo al contenuto
  `max(1.5rem, lineetta)`, non più la somma. Misurato: sotto il bottone 24
  px su tutti e due; un annuncio corto si ferma dove finisce (0 px di
  vuoto, non scorre) sia con la barra sia senza; quelli lunghi scorrono
  sull'iPhone solo 10 px più che su Android (erano 68).
- **La prova**: in Chrome `Emulation.setSafeAreaInsetsOverride` (CDP) finge
  la barra (62/34) sul banco; lo script misura cosa resta sotto la barra di
  stato, sotto la barra delle schede o della pulsantiera a fine corsa, e se
  la pagina intera scorre. 14 schermate, con e senza barra: tutto a zero.
  Poi sul simulatore vero: il banco installato come app (servono in
  `guida.html` le due meta `apple-mobile-web-app-*` e il salto dello
  splash in `sessionStorage`, aggiunti a mano: `banco.sh giu` li butta).

## 11. La griglia delle testate (1° dicembre)

Tommaso: «il logo in Messaggi e Profilo è qualche pixel più a sinistra…
controlla bene gli allineamenti in tutte le pagine». Messaggi e Profilo
avevano una testata COPIATA a mano (logo `-ml-1`, niente margine sotto la
riga); misurate tutte le pagine nei due ruoli, le regole ora sono:
- **Margine laterale 16 px ovunque** (`px-4`). Crea annuncio, Opzioni e il
  contenuto della Configurazione erano a 24 (`px-6`), con la pulsantiera in
  fondo a 16: due margini nella stessa pagina.
- **Schede** (Mappa, Lista, Annunci, Messaggi, Profilo, profilo pubblico):
  SOLO `layout/Header` (la rotellina del Profilo è `azioni`). Il DISEGNO del
  logo comincia a 16 (`-ml-0.5`: nel file c'è ~1,7 px vuoto a sinistra; era
  a 17,7 nelle schede e a 13,7 in Messaggi/Profilo); riga da 32, alta 56,
  centro a 60; il contenuto parte a 112 senza altro margine (la ricerca
  della Mappa aveva `pt-2`, Messaggi `pt-2`). Il Profilo ha `pt-5`: lo
  scotch e il post-it sporgono ~17 px sopra la prima card, e `main` (che
  scorre) li TAGLIA se non c'è posto (provato a `pt-3`: tagliati).
- **Dettagli** (Impostazioni, Notifiche, Modifica profilo, Moderazione,
  Crea annuncio, Opzioni, chat): la riga è la STESSA delle schede, `min-h-14`
  da 32, centro a 60; la freccia (tessera 48) a 16, il titolo a 76, il logo
  di Impostazioni a 32 come in Profilo (`-ml-0.5`, niente `-my-1`).
  ⚠️ Il primo giro (1° dicembre) li aveva messi col centro a 56: passando da
  Profilo a Impostazioni il logo saliva di 4 px e la freccia non stava sulla
  riga del logo da cui si arriva (Tommaso: «non sono ancora perfettamente
  allineati… perché cambia in base a dove la guardi?»). Non cambiava col
  posto: erano due righe diverse. UNA riga per tutte le pagine.
- Le pulsantiere fisse in fondo hanno `z-20`: il post-it della
  configurazione (`z-10`) scorrendo ci passava SOPRA.
- La prova (`allinea.mjs` nella sessione): inchiostro del logo letto da un
  canvas, icone dai tracciati, primo contenuto sotto la testata; con le
  linee guida a 16 e 112 sovrapposte agli scatti.

## 13. Il giro della fluidità (18 dicembre)

Tommaso: «verifica tutte le interazioni, se la logica è coerente e scorre
tutto bene». Il banco della guida COMPILATO in produzione (in sviluppo è 2–3
volte più lento), GPU vera, processore 4×, 390 × 2,625, tocchi veri; a ogni
fotogramma dove stanno pagine, schede, velo e chat. Strumenti e istruzioni in
`supabase/demo/guida/schermate/fluido/` (fuori dal repo, `LEGGIMI.md`).
- Senza fotogrammi persi, nei due ruoli: barra in basso, swipe, linguette,
  chat (apri, profilo, ritorno), Impostazioni e Modifica profilo, notifiche,
  bacheca e cartellino, annunci dell'attività e profilo del candidato
  (ritorno sull'annuncio, scorrimento conservato), Crea annuncio, la lettera.
- Corretti: il salto della scheda dell'annuncio chiudendola da alta, la
  scheda che non si chiudeva trascinata piano, la mappa piccola creata a
  ogni apertura (§15), e Indietro dalla chat aperta dalla BACHECA che
  portava alle Chat (`chiudiChat` e `apriProfiloDallaChat` tengono
  `?vista=bacheca`).
- Da sapere: «Accetta» cambia scheda di colpo e la chat entra da destra
  sopra la lista delle chat (per un attimo si vede la lista). Il gesto
  «indietro» di Android sul banco non si prova (navigazione dentro la
  pagina): va provato sul telefono.

## 8. L'uscita che non usciva (15 novembre) — `lib/uscita.ts`

Tommaso: «quando esci carica, ti porta un attimo al login e poi torna sulla
mappa». ⚠️ `supabase.auth.signOut()` toglie la sessione dal telefono SOLO se
il server conferma: con un errore di rete o del server (non 401/403/404)
restituisce `{ error }` e la sessione RESTA (auth-js 2.91, `_signOut`). Il
nostro `signOut` non guardava l'errore: la pagina di accesso trovava ancora
l'utente e rimandava alla mappa. La causa sul telefono di Tommaso non la
conosciamo (non si vede la console del Pixel); il difetto si riproduce
identico con un 500 sull'uscita.
- Ora `esciSempre`: notifiche scollegate (max 3 s), poi il server (max
  6 s); se non conferma, la sessione si toglie come fa Supabase quando
  riesce (`_removeSession`: storage + SIGNED_OUT) e lo stato si azzera.
  Funzione pura con i test (`uscita.test.ts`, verificato che falliscono
  senza la correzione).
- **Il banco per l'accesso vero**: il server di sviluppo con TUTTA la rete
  verso Supabase finta (Playwright `ctx.route` sull'host `supabase.co`), una
  sessione inventata in `localStorage` (`sb-<ref>-auth-token`, JWT non
  firmato), profilo finto. Nessuna richiesta arriva al database, nessuna
  credenziale vera. Provati: uscita con 500 e con 204, poi accesso con un
  altro account → mappa. Col codice vecchio e il 500: si tornava sulla mappa.

## 7. Il banco per il cambio account (7 novembre)

Il blocco dell'accesso (§25.4) si è riprodotto sul banco della guida
(`supabase/demo/guida/schermate/banco.sh`) con un `Guida.tsx` modificato:
l'utente sta in uno `useState` e `signIn` / `signOut` finti lo cambiano dopo
300 ms, come fa supabase; montati anche ReviewPrompt, PromemoriaScadenza,
ChiediPermesso, BannerIphone come in App. Il giro: Profilo → ingranaggio →
Esci → accesso con un altro → mappa, e si controlla che nel DOM non resti
`input[type=email]`. Non entra nessuna credenziale vera: niente va a
Supabase. ⚠️ `banco.sh giu` copia `src/guida/Guida.tsx` indietro nel banco:
prima di smontare rimettere l'originale, se no il banco resta modificato.

## Resta

- Provare sul Pixel, sull'indirizzo pubblicato.
- Se resta lag all'APERTURA di una pagina: è il disegno della pagina nuova
  prima che parta lo scorrimento. Prossimo passo, misurare sul telefono vero
  (chrome://inspect via USB, debug USB acceso sul Pixel).
- Il pacchetto `react-swipeable` non lo usa più nessuno: toglierlo cambia
  `bun.lock`, che aggiorna Lovable.
- ~~Spezzare le pagine rare~~: MISURATO e scartato (14 dicembre). Con la
  mappa delle sorgenti della build: su 3124 KB, mapbox-gl 1647 (52,7%),
  react-dom 196, le icone 169 (5,4%: i tracciati disegnati a mano), le
  pagine rare (accesso, configurazione, crea annuncio, impostazioni…) 87
  KB, il 2,8%. Un 3% in cambio di un rischio sui flussi d'accesso (lezione
  12): non vale. Mapbox serve alla prima schermata.

## 12. La mappa e le foto entrano PRONTE (14 dicembre)

Tommaso: «la mappa si carica a blocchi», foto e messaggi «a pezzi».
- **La mappa**: la prima volta per sessione è coperta dalla carta
  (`bg-background`, sopra anche i pin) finché Mapbox non ha disegnato tutto
  (`onIdle`), poi la carta sfuma in 300 ms. Al massimo 2,5 s DA QUANDO LA
  MAPPA ESISTE (⚠️ non dal montaggio: prima c'è il segnaposto «Caricamento
  mappa…», e il limite scadeva prima che la mappa nascesse). Le volte dopo
  niente copertura (`mappaGiaVista`, variabile del modulo).
- **Le foto** (`lib/fotoMorbide.ts`, avviato in `main.tsx`): le immagini
  da Supabase Storage (indirizzo con `/storage/v1/`) restano trasparenti
  finché non sono scaricate E decodificate, poi sfumano in 250 ms. Un
  ascoltatore solo in cattura sul documento: nessun componente toccato.
  ⚠️ Solo sotto `html.foto-morbide`, la classe che mette lui: il banco ha un
  suo ingresso (`src/guida/main.tsx`) e senza la classe aveva le foto
  invisibili per sempre. Il banco ora lo avvia come l'app.
  ⚠️ Una foto GIÀ PRONTA quando entra nella pagina si mostra subito
  (MutationObserver, prima del disegno): l'avatar di Radix inserisce l'img
  solo a caricamento finito, e sfumandola fra le iniziali e la foto c'era
  un cerchio vuoto. Controprova: senza quel ramo la prova fallisce.
- Prova col tocco: 15 casi sul banco più 5 su Polaroid e avatar veri del
  Profilo (foto di Caffè Marea puntate per la prova su `/storage/v1/`
  serviti con 1,5 s di ritardo).
- Corretti anche 16 attributi SVG scritti alla maniera HTML
  (`stroke-width` → `strokeWidth`) in sette icone di `uiIcons.tsx`: React
  li segnalava in console a ogni avvio.

---

# 26. Le opzioni a pagamento degli annunci — fase di prova (5 novembre 2026)

✅ **Dal 13 dicembre l'opzione è UNA, il potenziamento** (§19): una card
sola, «Pubblica con il potenziamento» / «Pubblica gratis», «Resta visibile
sulla mappa per 7 giorni». `calcolaPrezzi` dà solo `potenziamento`; tolti
`quotaAllungamento` e `scontoPacchetto`. Nel database colonne e valori di
allungamento e pacchetto restano per gli annunci di prima (`potenziato()`
conta ancora «pacchetto»). La simulazione della visibilità (13 dicembre,
regole prese dal codice, abitudini ipotizzate): in centro ×1,2 con 5
annunci, ×1,9 con 40, ×2,4 con 100; in periferia (Pegli, Bolzaneto) ×4–5
perché la Lista ordina per distanza. Il potenziamento vale per chi riceve
poche candidature. ⚠️ Nel testo della card (di Tommaso) c'è «ragazzi»: da
rivedere con §1.

Specifica di Tommaso. Tra il form (`CreateJob`, ora con «Prosegui») e la
pubblicazione c'è **`pages/OpzioniAnnuncio.tsx`** (`/create-job/opzioni`):
riepilogo, tre card (potenziamento, allungamento, pacchetto) col prezzo
calcolato, «Pubblica gratis». Migration
`20261105120000_opzioni_annuncio.sql` (provata su PGlite, 10 casi, applicata
due volte). ⚠️ **Va applicata PRIMA del push**: il form scrive colonne nuove.

- **I numeri in `config/prezzi.ts`**, la logica in `lib/prezzi.ts`
  (`valoreAnnuncio`, `calcolaPrezzi`), i test in `lib/prezzi.test.ts`:
  **`npm test`** (`node --test`, Node 24 esegue il TypeScript da solo:
  nessuna dipendenza in più, quindi `bun.lock` non cambia). ⚠️ Per questo
  `lib/prezzi.ts` importa con percorsi relativi e l'estensione `.ts`:
  Node non conosce l'alias `@/`. Verificato che i test sanno fallire.
- **Al centesimo**, mai all'euro. Allungamento e pacchetto partono dal
  potenziamento GIÀ arrotondato: i conti sulle card tornano (2,51 → 1,51 →
  3,22).
- **I tag di durata non sono stati rinominati**: «Una tantum, Giorni,
  Settimane, Mesi, Continuativo» = occasionale, giornaliero, settimanale,
  mensile, continuativo (`durataDaTag`). I nomi della specifica
  («Occasionale», «Settimanale», «Mensile») sono proprio i LEGACY di
  `constants/tags.ts`.
- **La paga ora è strutturata** (all'ora/forfait, importo, netto/lordo):
  il testo libero `price` lo scrive l'app (`testoPaga`: «10€/h netti»,
  «150€ forfait lordi»), e card e scheda lo mostrano come prima.
  `leggiPagaDaTesto` (bacheca) lo rilegge giusto. Le **ore** compaiono solo
  con la paga oraria e solo quelle della durata (`ORE_PER_DURATA`): col
  forfait il valore è l'importo.
- **Al giorno, a settimana, al mese** (7 novembre, migration
  `20261107130000_paga_giorno_settimana_mese.sql`). Le unità dipendono
  dalla durata (`UNITA_PER_DURATA`): Una tantum ora/forfait; Giorni + al
  giorno; Settimane + al giorno, a settimana; Mesi e Continuativo + al
  giorno, a settimana, al mese. «Al giorno» anche sui lavori lunghi («60 €
  a serata, 2 sere a settimana»), con la colonna nuova `giorni_settimana`.
  Le quantità da chiedere le decide `campiQuantita(durata, unità)`. Valore:
  paga × giorni (o × giorni a settimana × settimane), × settimane, × 1 mese,
  sempre col tetto di 4 settimane; una combinazione che il form non offre
  dà `null`. **Durata ora sta SOPRA Paga** nel form, e cambiando durata
  un'unità che lì non c'è torna «all'ora». Testi: «70€/giorno lordi»,
  «300€/settimana», «1200€/mese» (it-IT non separa le migliaia a 4 cifre).
- **Bozza** tra le due rotte in `lib/bozzaAnnuncio.ts` (variabile del modulo):
  tornando indietro il form ritrova tutto; dopo la pubblicazione si cancella.
- ⚠️ **La scadenza la decide ancora il DATABASE**: `proteggi_scadenza_annuncio`
  dà 7 giorni con allungamento o pacchetto SOLO se `prova_gratuita()` è
  vera, altrimenti 48 ore. In modifica da utente non cambiano né scadenza
  né opzione né prezzi. L'interruttore lato app (`pagamentiAttivi`) e la
  funzione del database **vanno cambiati insieme**.
- **Si salvano la scelta (`opzione`) e i tre prezzi MOSTRATI**
  (`prezzo_potenziamento`…), non ricalcolati: servono a capire dopo il test
  cosa avrebbero comprato.
- Gli effetti del potenziamento: §27. Descrizioni di allungamento e
  pacchetto ancora provvisorie.
- Con un'opzione scelta i bottoni sono due, della **stessa misura**: «Pubblica
  con il …» e «Pubblica gratis» (contorno). Senza, uno solo, pieno.

---

# 27. Gli effetti del potenziamento — 5 novembre 2026

Il principio (Tommaso): **il potenziamento non mostra mai a uno studente
annunci che non ha cercato**, fa solo passare avanti l'annuncio tra quelli già
pertinenti per lui. Migration `20261105130000_potenziamento.sql` (provata su
PGlite, applicata due volte dopo la `opzioni_annuncio`). ⚠️ Prima le due
migration, poi il push.

## L'ordine — `lib/potenziamento.ts` (test in `potenziamento.test.ts`)
- **Pertinente** = il suo ruolo è tra i tag dello studente (le durate non
  contano) E corrisponde ai filtri attivi. Senza tag, o da employer, niente
  passa avanti.
- `ordinaAnnunci`: potenziati pertinenti → chi corrisponde alla ricerca →
  tutti gli altri; dentro, l'**ordine normale**.
- ⚠️ **L'ordine normale ora è distanza, poi data** (prima la Lista era solo
  per data): distanza dal **quartiere del profilo** (non il GPS), a passi di
  500 m, perché tra annunci vicini decida la data. Centri dei quartieri in
  `constants/quartieri.ts`, da OpenStreetMap (Mapbox ne riconosceva 4 su 39);
  gli stessi nella tabella `quartieri`, da tenere in sincrono.
- Vale in Lista, nella lista di una zona e in quella di un locale con più
  annunci (mappa). Il pin resta uguale.
- **Dura quanto l'annuncio**: uno scaduto non è in nessuna lista.

## L'aspetto
- `.card-evidenza`: lo stesso filo delle card nelle copie
  `bordo-card-*-evidenza-v1.svg`, arancio di brand (`#F6A24D`, l'accento
  worker) a 3,4 invece di 1,1. Regole in fondo a `index.css`.
- `EtichettaInEvidenza` (in `pages/Lista.tsx`): chip arancio pieno con
  l'inchiostro (6,45), nell'angolo in alto, SOPRA la paga (stessa colonna:
  non la copre mai).
- ⚠️ **«In evidenza» solo se passa avanti per chi guarda** (`inEvidenza`):
  un potenziato non pertinente resta al suo posto e senza bordo,
  evidenziarlo lo promuoverebbe lo stesso.

## La notifica
- «Nuovo lavoro vicino a te» (2 km dal quartiere, ruolo tra i tag, max 2 al
  giorno) è diventata una delle notifiche del sistema generale: §28. La
  versione provvisoria (trigger `notifica_lavoro_potenziato`, silenzio
  21–9, `profiles.notifiche_lavori_vicini`, `NotificheInApp`) non esiste più.
- ⚠️ Il bottone dei toast era bianco di serie: lo shadcn usava
  `group-[.toast]:`, che non combacia mai. Ora è un chip in inchiostro.

## I dati del test
- **Viste**: card sullo schermo per più di metà, una volta per sessione, a
  gruppi ogni 4 s (`lib/statisticheAnnunci.ts` → `registra_viste`). ⚠️ Solo
  se la scheda è in vista (`useScheda().visibile`): una scheda nascosta
  resta al suo posto e per l'IntersectionObserver le sue card «si vedono».
- **Aperture**: ogni apertura della scheda (`registra_apertura`).
- Solo studenti; chi ha pubblicato non conta (lo esclude il database).
- Si leggono dal pannello SQL: `SELECT * FROM statistiche_annunci_test`
  (opzione, prezzi, viste, aperture, candidature). Niente accesso dall'app.

---

# 28. Le notifiche — 5 novembre 2026

Specifica di Tommaso. Migration `20261105140000_notifiche.sql` (provata su
PGlite: raggruppamenti, preferenze, silenzio, RLS, due giri), edge function
`invia-notifiche`. ⚠️ Ordine: `120000` → `130000` → `140000`, POI il push.

## Chi decide cosa: il DATABASE
- **`notifiche`** = storico (centro notifiche) + POSTA IN USCITA. Colonne:
  tipo, categoria, titolo, testo, `azione` + `riferimento` (dove porta),
  `chiave` (una per evento, e per raggruppare), `conteggio`, `canali`,
  `mostra_dal` (silenzio), `letta_il`, `push_inviata_il`, `email_dopo`,
  `email_inviata_il`. L'utente cambia SOLO `letta_il` (`proteggi_notifica`,
  ⚠️ guarda `current_user`, non `auth.uid()`: dentro un trigger partito da
  un utente `auth.uid()` è suo, e annullava il raggruppamento).
- **`crea_notifica`** (solo server): preferenze per categoria, canali e
  email per tipo (tabella nel commento della funzione), **silenzio 24–7**
  (ora di Genova → alle 7) solo per vicini, promemoria, in scadenza,
  lavoro finito; **raggruppamento**: candidature dello stesso annuncio entro
  un'ora («5 nuove candidature per Cameriere»), messaggi della stessa chat
  non letti («3 nuovi messaggi da X»).
- Eventi: trigger su `applications`, `cartellini`, `messages`, `reviews`,
  `jobs` (potenziati vicini); `notifiche_a_orario()` ogni ora (pg_cron) per
  in scadenza (6 h), scaduto senza nessuno scelto, lavoro finito, promemoria
  del primo giorno di lavoro.
- ⚠️ **Il promemoria viene dal CARTELLINO, non dall'annuncio** (7 novembre,
  migration `20261107120000_promemoria_da_cartellino.sql`): «Quando inizia»
  è stato tolto dal form (Tommaso: la data si decide dopo l'assunzione,
  nella bacheca). Il giorno prima di `cartellini.data_inizio`, dalle 18 di
  Genova, «Domani inizi a lavorare da X» (o «Domani lavori da X» se è un
  giorno solo), con gli `orari` concordati come testo. Il cartellino ha la
  data ma non l'ora: per questo non più «24 ore prima». `jobs.inizio_il`
  resta nel database, vuota e inutilizzata.
- **Email** (Resend) solo per «ti ha scelto» e «nuova candidatura» se
  ANCORA NON LETTE dopo 2 ore, e per l'esito della verifica (subito, la
  scrive `verifica-partita-iva`).
- **Invio**: `invia-notifiche` (segreto `x-politask-chiave`) svuota la posta:
  la chiama pg_net subito (trigger `invio_subito`) e pg_cron ogni minuto.
  URL e segreto in `impostazioni_server` (il segreto va inserito a mano).
  Senza pg_cron/pg_net: l'app funziona, push/email/a orario no.
- **Preferenze** `preferenze_notifiche` (riga che manca = di serie: tutto
  acceso tranne i promemoria). Recensione ricevuta ed esito verifica
  (categoria `account`) non si spengono.

## L'app
- **Installabile**: `public/manifest.webmanifest`, icone `public/icons/*-v2`
  (⚠️ PROVVISORIE, il tentacolo del logo: da ridisegnare). Le v1 erano
  spostate di ~20 px a destra e alte metà icona (Tommaso: «decentrato e
  piccolino»). Le v2 sono rigenerate dal VETTORE (il tracciato del
  tentacolo in `logo-worker-scuro-v1.svg`), centrate sul riquadro del
  disegno e misurate sul raggio: la `maskable` sta in un cerchio di raggio
  0,34 del lato (Android ritaglia a cerchio, la zona sicura è 0,40), le
  `any` a 0,40, il badge bianco a 0,46.
  `public/sw.js`, cioè il service worker: push e tocco, e dal 14 dicembre
  le COPIE per aprire l'app senza rete (§17). Fino ad allora nessuna
  cache, apposta («niente versioni vecchie servite per giorni»): per questo
  la PAGINA segue la regola PRIMA LA RETE. Solo le navigazioni dello stesso
  sito senza estensione; se il server risponde entro 1,5 s si usa la sua
  pagina e se ne tiene la copia (`politask-pagina-v1`: `/` l'ultima,
  `/prima` la versione precedente); se tarda o non c'è rete, la prima delle
  due copie i cui file ci sono tutti, e la risposta vera la aggiorna per la
  volta dopo. Il caso peggiore è una sessione con la versione di prima.
  I FILE (`politask-file-v1`): `/assets/…` prima la copia (il nome cambia a
  ogni versione: non può essere vecchio, lo sceglie la pagina); `/images/`,
  `/fonts/`, `/icons/` la copia subito e intanto la riconferma col server
  (nomi fissi: si RINOMINANO quando cambiano, §2 lezione 3, se no si vede
  una volta il vecchio). A una versione nuova si cancellano i file del
  codice che nessuna delle due copie nomina (né il loro codice principale,
  che nomina i pezzi caricati dopo). I dati (Supabase) non passano di qui.
  Navigation preload acceso. La copia porta `<meta name="politask-copia">`.
  ⚠️ `copiaUsabile` cerca i file anche nella memoria di Chrome
  (`only-if-cached`), il che funziona solo perché politask.app NON manda
  `Vary: Origin` sui file in `/assets` (`vite preview` sì: nelle prove va
  tolto).
  Registrato da `main.tsx`, mai dentro l'iframe di Lovable.
- **`lib/notifiche/canale.ts`**: l'interfaccia `CanalePush` (stato, attiva,
  sincronizza, scollega). Oggi `web` (VAPID, chiave pubblica in
  `config/notifiche.ts`, la privata in `supabase/segreti/`, FUORI dal repo).
  **Despia**: scrivere un `canaleDespia` che passa il token del dispositivo a
  `registra_dispositivo('despia', token)` e `inviaDespia` nella funzione
  server. Nient'altro cambia. `registra_dispositivo` è SECURITY DEFINER:
  stesso telefono, altro account → l'iscrizione passa a lui.
  All'uscita (`signOut`) il dispositivo si scollega PRIMA della chiusura
  della sessione.
- **Permesso**: mai a freddo. Dopo la prima candidatura e il primo annuncio
  (`chiediPermessoDopo`), una scheda con una riga sul perché; «Non ora» →
  di nuovo dopo 7 giorni. iPhone nel browser: niente push, la scheda e il
  **`BannerIphone`** (sopra la barra, finché non è installata) spiegano
  «Condividi › Aggiungi a schermata Home».
- **Aprire il centro notifiche le segna lette** (30 novembre, Tommaso: «non
  basta aprirle e vederle?»): come Instagram e Facebook la campanella si
  spegne entrando; le nuove restano evidenziate per quella visita
  (`nuoveVisita`). Via «Segna tutte come lette».
- **Centro notifiche** `/notifiche` (`pages/Notifiche.tsx`), **campanella**
  (`Campanella`) in Header, Messaggi e Profilo. `hooks/useNotifiche`: le
  ultime 100, rilette ogni 5 minuti e al ritorno in primo piano (⚠️ quelle
  rimandate dalla notte diventano visibili alle 7 per RLS, il tempo reale
  non lo dice).
- **`GestoreNotifiche`** (in App, nel router): tempo reale → cache + toast
  (stesso id = il raggruppamento aggiorna il toast); il messaggio della chat
  aperta si segna letto e basta (`impostaChatAperta`); `/?notifica=<id>`
  (push con app chiusa, link delle email) e il messaggio del service worker
  (push con app aperta) → `apriNotifica`.
- **`lib/notifiche/link.ts` → `apriNotifica`**, l'unico posto che decide
  dove porta una notifica: chat, scheda dell'annuncio, Annunci
  (`?annuncio=`, nuovo), recensione, bacheca, profilo, modifica profilo.
- ⚠️ **OGNI push deve mostrare una notifica**, se no Chrome ne mette una sua:
  «Questo sito è stato aggiornato in background», col logo di Chrome,
  SILENZIOSA e senza testo (Tommaso, 7 novembre: «notifiche silenziose col
  logo di Chrome, senza anteprima»). Chrome la risparmia solo se il sito è la
  scheda attiva e visibile, e sul telefono, con l'app aperta dalla schermata
  Home, non la riconosce. Prima il service worker non mostrava niente con
  l'app in vista (c'era il toast). Ora (`public/sw.js`):
  - **Android**: sempre la nostra; con l'app in vista SILENZIOSA
    (`data.inVista`), e `GestoreNotifiche` la toglie dopo 2 s — non prima:
    Chrome controlla che ci sia DOPO che il service worker ha finito.
  - **Safari** (iPhone, Mac): sempre, normale (toglie l'iscrizione a chi
    riceve push senza mostrarli).
  - **Chrome sul computer**: in vista niente, solo il toast (lì l'eccezione
    di Chrome funziona).
  «In vista» lo dice la PAGINA (11 novembre): il service worker chiede
  `sei-in-vista` con un `MessageChannel`, `GestoreNotifiche` risponde
  (`visibilityState === "visible"` e `hasFocus()`), senza risposta in
  400 ms vale «no». Prima leggeva `visibilityState` da `clients.matchAll()`,
  che per una pagina congelata in background può non essere aggiornato
  (ipotesi, non verificata sul telefono): la notifica partiva silenziosa e
  veniva tolta, cioè per chi guardava non arrivava. Provato col service
  worker vero e push simulati da DevTools
  (`ServiceWorker.deliverPushMessage`; per fingere Android serve
  `--user-agent` sul browser intero, quello del contesto non arriva al
  service worker): in vista → silenziosa, tolta dopo 2 s; pagina nascosta
  (risponde no) e pagina che non risponde → normale, resta; app chiusa →
  normale; la prova → normale anche in vista.
- ⚠️ **L'ESITO DEL PUSH E LA PROVA (11 novembre).** Tommaso: «non arrivano
  proprio mai, né Android né iOS». Nel centro notifiche c'erano, quindi il
  database le crea; tra lì e il telefono ci sono cinque anelli (segreto in
  `impostazioni_server`, pg_net, la funzione con le chiavi VAPID, il
  servizio di Google/Apple, il dispositivo iscritto) e un errore in uno
  qualunque non lasciava traccia: la funzione segnava «inviata» comunque.
  Migration `20261111120000_notifiche_esito_e_prova.sql`:
  - `notifiche.push_esito`, scritto dalla funzione dispositivo per
    dispositivo: «google: 201», «apple: 403 …», «nessun dispositivo
    iscritto…», «configurazione: …». ⚠️ In un update A PARTE da
    `push_inviata_il`: con la funzione pubblicata prima della migration
    fallisce solo lui, se no la stessa notifica ripartirebbe ogni minuto.
  - `notifica_di_prova()` (tipo `prova`, solo push, una ogni 15 s): in
    Impostazioni, «Mandami una notifica di prova» (`ProvaNotifiche.tsx`)
    rinnova l'iscrizione del telefono, la chiede, legge `push_esito` e lo
    dice in una frase, con la riga grezza sotto. ⚠️ La prima versione non
    partiva affatto (lezione 13, §2). Provata sul banco col tocco vero, con
    la funzione finta che scrive «google: 201», «apple: errore 403…» e
    «nessun dispositivo»: le tre frasi giuste. Il telefono la mostra
    anche con l'app aperta; nel centro notifiche non c'è.
  - Verificato dall'esterno: la funzione è pubblicata e risponde il suo
    401 senza segreto (non il 404 di Supabase); pg_cron gira (gli avvisi
    «scade tra poche ore» arrivano a :05). Il resto si legge con
    `supabase/diagnosi-notifiche.sql` (UNA query, solo letture, regge anche
    senza pg_net e pg_cron), da incollare in Lovable.
- ⚠️ **LA CAUSA: pg_net NON ERA INSTALLATO** (11 novembre, dalla diagnosi
  eseguita da Lovable). `chiama_invio_notifiche()` intercettava l'errore
  (`EXCEPTION WHEN undefined_function … THEN NULL`) per non rompere chi crea
  le notifiche, e così la funzione d'invio non è MAI stata chiamata: nessun
  push è mai partito, dal 5 novembre. È la lezione 7 in un'altra forma: un
  ripiego silenzioso nasconde il guasto per una settimana. Migration
  `20261111130000_pg_net.sql`: installa pg_net; segna «non mandate» le
  notifiche rimaste in coda (dovevano partire da più di 10 minuti), se no
  arrivavano tutte insieme; e quando l'invio non può partire (pg_net o
  segreto mancanti) il database scrive il motivo in `push_esito`
  (`segna_invio_impossibile`, «server: …»), che la prova mostra subito.
  Provata su PGlite: coda vecchia segnata, rimandate alle 7 e fresche
  lasciate; senza segreto e senza pg_net il motivo giusto; con un pg_net
  finto la chiamata parte col segreto; rieseguita senza danni.
- ⚠️ **Mai `navigator.serviceWorker.ready` senza limite di tempo**: se il
  service worker non c'è (anteprima di Lovable, registrazione fallita) non
  risponde MAI. L'uscita dall'account lo aspettava («Esci» girava
  all'infinito). Ora `scollega` legge `getRegistration()`, l'iscrizione
  aspetta al massimo 5 s (`entro` in `lib/notifiche/canale.ts`), e `signOut`
  dà alle notifiche al massimo 3 s.
- ⚠️ **I canali del tempo reale hanno un nome NUOVO a ogni abbonamento**
  (`nomeCanale` in `lib/tempoReale.ts`). realtime-js 2.91 restituisce il
  canale esistente con lo stesso nome anche mentre si sta chiudendo
  (`removeChannel` è asincrono): un effetto che ripartiva subito (cambio
  utente, rinnovo del token, chat chiusa e riaperta) riceveva quello vecchio,
  e il tempo reale smetteva in silenzio. In `GestoreNotifiche` gli effetti
  dipendono da `user?.id`, non da `user`, che cambia a ogni evento della
  sessione (rinnovo del token ogni ora, ritorno in primo piano).
- **Impostazioni**: «Su questo telefono» (stato + Attiva) e un interruttore
  per categoria, diverse per ruolo. Via l'interruttore «Notifiche» finto.
- **`ui/switch.tsx` ridisegnato** (7 novembre): binario `sagoma-chip` alto
  32 px (la maschera vuole più di 30), acceso nel pieno del ruolo, spento
  `paper-line`; pomello a cerchio imperfetto col filo delle card, senza
  ombra. La maschera sta su uno span interno, non sul bottone, se no
  taglierebbe pomello e anello del fuoco. Vale anche per «Togli l'annuncio
  dalla mappa» nel cartellino.
- Il toast vecchio «Nuovo messaggio da…» in Messaggi è stato tolto.

## Da fare / da decidere
- Resend: account, `RESEND_API_KEY`, dominio verificato per il mittente
  (rimandato con il nome dell'app, §24).
- ✅ **I push arrivano** (11 novembre, confermato da Tommaso sul telefono
  dopo la migration `pg_net`, eseguita da Lovable identica: drizzle 0012).
  ✅ Anche su iPhone, dall'app aggiunta alla schermata Home (Tommaso, 3 dicembre).
- Testi e icona definitivi.

---

# 29. La pagina Annunci dell'employer — 11 novembre 2026

Tommaso: «un listone poco differenziato, con due tipi di tag poco utili, la
possibilità di modificare quelli chiusi (con tanto di "Salva modifiche"),
nomi tagliati, informazioni gestite male, poca importanza al tasto per
creare annunci nuovi»; e «la lista dei vecchi annunci può servire per
ripescare qualche candidato passato». `pages/Annunci.tsx`, rifatta.

- **«Pubblica un annuncio»**: bottone pieno `lg` a tutta larghezza in cima
  (era una pillolina «Crea» accanto al titolo).
- **«Sulla mappa»** (aperti e non scaduti), il più vicino alla scadenza
  per primo: card con la tessera del mestiere, il titolo intero su due
  righe, l'orologio con quanto manca (sotto le 6 ore in ocra scuro,
  `warning-soft-foreground`: il `--warning` pieno fa 3,45:1, poco per testo
  da 13 px), «N da vedere» (candidature `pending`) nell'inchiostro del
  ruolo, e a destra il NUMERO delle candidature, grande in Shinjo.
  Era «1 candidatura · scade tra 44 minuti» su una riga, che a 390 px si
  spezzava in due colonne storte.
- **«Passati»** (scaduti o chiusi): righe leggere in UN riquadro, divise
  dalla linea sottile, cinque alla volta («Mostra altri N»). Sotto il
  titolo una riga che scorre: «Scaduto l'8 nov · 1 candidatura · 1 da
  vedere» (⚠️ «l'8», «l'11»: `ilGiorno`). ⚠️ Testo che scorre, non
  colonne: con «da vedere» in una colonna a destra la riga si spezzava a
  metà.
- Via le etichette «Scaduto»/«Chiuso» su ogni riga (le dice la sezione) e
  le tre icone per riga (matita, cestino, freccia): Modifica ed Elimina
  stanno nella pagina dell'annuncio. **Modifica solo se è sulla mappa.**
- **La pagina dell'annuncio**: titolo intero, «Sulla mappa · scade tra…» o
  «Scaduto l'8 nov», Modifica (solo attivi) ed Elimina a 44 px (sotto, il
  bottone vuoto non ha il contorno disegnato), «Non è più sulla mappa, ma
  a chi si è candidato puoi ancora rispondere», le candidature. I profili
  dei candidati in UNA query (era una per candidato). «Accetta» con
  `theme.btnFilled` (era `bg-employer-700` scritto a mano).
- Una query sola per l'elenco: `applications(status)` dentro i jobs, da
  cui totale e «da vedere».
- Verificato sul banco a 390 px e 2,625: un attivo che scade tra 44 minuti
  e nove passati con titoli simili (il caso degli screenshot di Tommaso).


---

# 30. Il branding — le decisioni prese (dal 17 novembre)

Solo ciò che Tommaso ha DECISO; le proposte in discussione non stanno qui.
- **Niente mascotte.** «La mascotte del polpetto… banale e scontata»
  (Tommaso, 17 novembre). Il polpo entra nel brand, ma non come personaggio.
- Il polpo va unito al linguaggio già costruito: carta, contorni imperfetti,
  inchiostro, oggetti fisici (scotch, puntine, post-it, cartellini, Polaroid).
- **Tono**: più informale per il worker, normale per l'employer.
- Gli piacciono: illustrazioni personalizzate, un caricamento col tentacolo,
  gli easter egg (lo scotch che oscilla, il menu che dondola).
- **Gamification «ventose»**: idea approvata, per DOPO (Fase 9).
- **Il nome RESTA Politask** (Tommaso, 19 novembre: «mi sa che non lo
  cambio»). Quindi si sbloccano dominio, mittente e testi delle email (§24).
- **Shinjo nel logo**: Tommaso ha modificato le lettere «abbastanza» e non
  manda la mail per il logo. Le altre due ragioni sono chiuse: il 7 dicembre
  ha la licenza App, il web lo copre la Webfont (§13).

## Le regole (decise il 19 novembre)
- **Il polpo per tracce, mai il corpo**: il TENTACOLO (un gesto: entra dal
  bordo, uno alla volta, tiene/indica/tira/si arrotola/si ritira), le
  VENTOSE, l'INCHIOSTRO (del polpo e della penna: coerente con la carta).
  Personalità senza farla vedere, simpatico e abituale anche se è solo un
  tentacolo. Mai faccia, mai corpo intero.
- **Il movimento: la carta va a scatti (12 fps, pose ferme), il dito va
  liscio** (`lib/aScatti.ts`: `FOTOGRAMMA`, `POSE_PENDOLO`, `dondola`,
  `movimentoRidotto`). Da applicare DI PIÙ (Tommaso).
- **Illustrazioni semplici e adattabili, col tentacolo**, NON a tema Genova
  per forza; Genova sta negli easter egg.

## Fatto il 19 novembre
- **Caricamento = tre VENTOSE** (`ui/Ventose.tsx`) al posto della rotellina
  di lucide in TUTTA l'app (25 file). Tommaso: niente tentacolo grande per le
  attese, «solo la prima per tutto». A scatti (250 ms per ventosa, `steps`),
  cerchi imperfetti, `currentColor`. L'altezza dalla classe (`h-4`…), la
  larghezza dalla proporzione: il `w-…` di chi la usa viene ignorato (era la
  misura del cerchio della rotellina e schiaccerebbe la fila). CSS «LE
  VENTOSE» in fondo a `index.css`.
- **Il cartellino DONDOLA quando si chiude la sua scheda** (Bacheca →
  `dondola`, dopo 140 ms, verso dal seme). Il cartellino ora pende dal FORO
  (`transform-origin: 50% 22px`), non dal centro: come uno appeso vero.
  Misurato: 0 → 3,1 → −2,3 → 1,4 → −0,8 → 0,3 → fermo.
- **Le NOTE post-it si staccano toccandole** (`staccabile`): si sollevano e
  CADONO SVOLAZZANDO fino al fondo dello schermo (12 pose: ondeggiano e
  girano, accelerando). «Letto»: per la sessione non tornano. Solo le note
  (foto in configurazione, indirizzo del privato, annuncio passato); i
  post-it che chiedono di fare qualcosa restano.
- **Le foto si sfogliano come POLAROID vere** (`profile/PilaPolaroid.tsx`,
  Profilo e galleria del profilo pubblico; `CaroselloFoto` cancellato): una
  pila, ogni foto una stampa sua, sotto i bordi delle due dopo; quella in
  cima segue il dito liscia e, lasciata oltre un quinto o con un colpo, vola
  via; è un giro. Con più foto niente scotch (una pila che si sfoglia non è
  attaccata). Provato col tocco vero: sinistra → la dopo, destra → quella
  prima, trascinamento corto → resta.

- **Altre quattro chicche a scatti** (approvate da Tommaso il 19), tutte
  provate sul banco col tocco vero:
  - **La Polaroid che si sviluppa**: una foto appena CARICATA (solo quelle,
    non quelle del profilo) parte da un velo grigio-bruno senza colore e
    l'immagine affiora in 4 pose (`.velo-sviluppo`, `.foto-si-sviluppa`).
  - ~~Lo scotch del toast si stacca~~: PROVATO E TOLTO lo stesso giorno
    (Tommaso, provato sul telefono: «sembra un bug da mobile»). Il toast
    esce come lo fa sonner. (Nota: sonner smonta il toast 200 ms dopo
    `data-removed`, `we=200` nel suo codice.)
  - **Il cartellino nuovo** (dal «+» o da un'assunzione) arriva con la
    puntina che si pianta e poi dondola (`nuovo`; Bacheca ricorda i
    cartellini già «visti» all'apertura).
  - **La barra in basso**: l'icona scelta fa una POSA (si gonfia, rimbalza,
    si assesta) invece di sfumare e ingrandirsi liscia. Solo cambiando
    scheda, non all'apertura. Pose comuni in `lib/aScatti.ts`
    (`POSE_PIANTA`, `POSE_POSA`, `pianta`, `posa`).
- **Altri due post-it** (Tommaso, 19 novembre; io li avevo esclusi):
  «La prima foto sarà la tua immagine profilo» (staccabile, a sinistra a
  −2,5°). «Resta visibile sulla mappa per 48 ore» nelle opzioni
  dell'annuncio: PROVATO come post-it sul bordo del fondo e TOLTO (Tommaso:
  «non mi piace, fallo tornare come prima»). Resta la riga di testo.

## Correzioni dal telefono (19 novembre, sera)
- **La pila di Polaroid all'indietro** era «un po' buggata»: la stampa in
  cima volava a destra e la precedente, che stava in FONDO alla pila (non
  si vedeva), compariva di colpo in cima. Ora quella in cima torna al suo
  posto e la precedente ARRIVA DA SINISTRA e le si posa sopra. ⚠️ La
  posizione della stampa nuova si imposta in un `useLayoutEffect` sul
  cambio d'indice (prima del disegno), non subito dopo `onIndice`: lì in
  cima c'era ancora la vecchia, e per un fotogramma tornava al centro.
- **Lo storico lavori: righe toccabili e no.** L'attività veniva solo
  dall'annuncio, e il worker non legge gli annunci chiusi. Ora anche dal
  cartellino (per candidatura) e dalla chat (per annuncio). Provato sul
  banco nascondendo gli annunci chiusi: 3 righe, 3 toccabili.
- **Le «impalcature» dei bottoni aprendo l'app**: le sagome PNG (§6) le
  chiedeva il CSS solo quando il primo bottone compariva; per quel tempo
  restava la sola toppa delle giunture (una croce). Ora sono `<link
  rel="preload" as="image">` in `index.html` (17, ⚠️ da tenere in sincrono
  con le `url(...-3x.png)` di `index.css`). Misurato su una build vera con
  la rete di un 4G: senza, il bottone a 4,9 s e la sua sagoma a 5,15 s
  (~250 ms di impalcatura); con, la sagoma a 0,9 s e il bottone a 5,3 s.

## Le animazioni: POSE in Illustrator, non After Effects (19 novembre)
Tommaso non sa fare animazioni complesse; il Lottie del logo l'ha pagato 50 €
su Fiverr, e non si può per ogni microanimazione. Ma la regola «a scatti»
rende inutile After Effects: un'animazione a 12 fps è una SEQUENZA DI
DISEGNI FERMI. Tommaso disegna le pose (3–8 tavole uguali in Illustrator, lo
stesso punto d'appoggio), il codice le cambia a 12 al secondo o, per il
tirare giù, secondo quanto si tira. GIF e video (ChatGPT, Seedance) NO
nell'app: niente trasparenza vera (bordo seghettato sulla carta), pesanti,
sfocati a 2,625, non si ricolorano per ruolo, non si comandano col dito. Sì
fuori dall'app (social).

## Il tentacolo si muove: la prima animazione (24 dicembre)
**Il logo toccato 5 volte (entro 3 s) spruzza l'inchiostro**
(`layout/LogoTestata` → `SpruzzoLogo`, `lib/spruzzo.ts`), nelle pagine con la
testata. In Impostazioni no: lì i 5 tocchi aprono il registro (§17).
- **Le pose non sono disegnate a mano**: il tentacolo del logo ha uno
  SCHELETRO (`brand/animazioni/inchiostro/strumenti/`, `rig.mjs`: asse
  centrale + distanza di ogni punto dall'asse); piegando l'asse si piega il
  disegno di Tommaso. La posa ferma differisce dal logo dello 0,1% dei
  pixel. Una posa sono 15 numeri in `coreografia.mjs`: lo stesso scheletro
  serve per il polpo del golfo e servirà per il tirare giù. Rifà tutto
  `genera.mjs`: gli SVG per Illustrator, `anteprima.html`, e
  `icons/tentacolo.ts` (GENERATO: non si tocca a mano).
- **16 pose al secondo, non 12** (scelta di Tommaso: «un po' stop motion, ma
  comunque fluida»; è il ritmo del Lottie d'apertura). In una frustata la
  punta fa 22 px a posa a 12, 17 a 16. Il resto della carta resta a 12.
- **Inchiostro bruno** (`--ink`) per i due ruoli: nel colore del tentacolo
  si confonderebbe. La macchia è uno dei tre schizzi, a caso.
- Le pose (26 KB compressi) si scaricano al terzo tocco. La macchia non
  prende tocchi; cambiando pagina lo spruzzo finisce (senza, al ritorno
  ripartiva: controprova fatta).
- Prova col tocco: `supabase/demo/guida/schermate/fluido/logo.mjs` (46 casi,
  `PARTI=worker|attività|pagine|ridotto|rete|misure`).

## Il polpo del golfo (24 dicembre) — `map/PolpoDelGolfo`
Il tentacolo del logo che esce dal mare, davanti a Genova. Scelte di Tommaso:
**piccolo** (50 px allo zoom 12, quello del suo screenshot; raddoppia a ogni
livello, come una cosa che sta lì davvero), **al largo** (aprendo la mappa non
si vede, si scorre un po'), **una volta per apertura** dell'app, e **resta
finché non lo si tocca**. Punto, misura e quando esce: `lib/polpo.ts`.
- **I disegni vengono dal suo schizzo**: esce prima la PUNTA, dritta, e si
  arriccia nel logo solo alla fine; toccato si srotola e scivola giù.
  ⚠️ Il tentacolo non si allunga e non si schiaccia mai: SCORRE attraverso il
  pelo dell'acqua. Srotolandosi la testa sale: senza un tetto all'altezza
  arrivava al 113% del logo prima di andarsene (bocciato: «quell'allungamento
  che fa prima di andarsene»). La prova in `polpo.test.ts` lo controlla.
- `brand/animazioni/polpo/strumenti/`: `coreografia.mjs` (ogni disegno = quanto
  ne è fuori + che direzione ha dal pelo dell'acqua alla punta), `genera.mjs` →
  gli SVG per Illustrator, `icons/polpo.ts` (GENERATO, 33 KB, un pezzo a parte
  chiesto solo avvicinandosi). L'acqua è `lib/acquaPolpo.ts`, la stessa per
  l'app e per chi genera.
- ⚠️ Con lo zoom si cambiano larghezza e altezza del disegno, non `scale`: i
  marker di Mapbox hanno `will-change: transform`, e verrebbe sfocato.
- Provati e bocciati: 120 px davanti alla Foce, il saluto con la punta, il
  tuffo tutto arricciato.
- Prova col tocco: `supabase/demo/guida/schermate/fluido/polpo.mjs` (56 casi,
  `PARTI=worker|attività|zoom|riscarica|ridotto|misure`). ⚠️ Per Mapbox un
  trascinamento subito dopo un tocco è uno ZOOM: nelle prove aspettare 700 ms.
  ⚠️ `page.evaluate(() => mappa.jumpTo(…))` restituisce la mappa intera e
  Playwright la copia: centinaia di ms a passo. Sempre fra graffe.

## Decisi, da fare (servono i disegni di Tommaso)
- **Tirare giù per aggiornare** col tentacolo della P del logo.
- **Timbri d'inchiostro** al posto dei toast: candidatura inviata,
  assunzione, cuore.
- **Il logo che cambia con l'ora**: dall'1 alle 7 in pigiama, dalle 7 alle 8
  fa colazione col cappuccino (scelto da Tommaso al posto dell'«ottavo
  lavoro»).
- **Fuori dall'app**: il cartellino da pacco con lo spago sulle vetrine dei
  locali che cercano (QR all'annuncio), cartellini e post-it sulle bacheche
  dell'università, social con gli stessi componenti.

---

# 31. Elimina account e Termini d'uso — 21 novembre 2026

**Termini d'uso**: bozza in un documento Claude (scritta in prima persona,
per «voi» generico: Tommaso la manda a persone che conosce, NON «note per
gli avvocati»). Dentro: le 13 questioni aperte e una prima ricerca
sull'intermediazione (D.lgs. 276/2003: i siti a scopo di lucro che fanno
«incontro tra domanda e offerta» servono l'autorizzazione; Politask oggi sta
dal lato bacheca — le linee da non superare: niente ricerca dei lavoratori
da parte delle attività, niente candidati suggeriti, niente compensi legati
alla persona, niente annunci anonimi). Verifica identità dei privati:
**Yoti** (app Yoti ID), non ancora collegata.

**Elimina account** — decisione di Tommaso: chat e recensioni RESTANO,
anonime, come su WhatsApp.
- Migration `20261121120000_elimina_account.sql` (provata su PGlite, 28
  casi, due giri): il profilo diventa una LAPIDE («Account eliminato»,
  `profiles.eliminato_il`); per questo è stato tolto il vincolo
  profiles → auth.users (cancellava tutto a cascata). `elimina_dati_account`
  (solo service_role) cancella riservati, push, notifiche, preferenze,
  chat_utente, candidature in attesa/rifiutate senza cartellino, annunci
  senza candidature; chiude gli altri. Trigger: a una lapide non si scrive
  (`account_eliminato`) e non nascono notifiche.
- Edge function `elimina-account`: dati → foto di `profile-photos/<id>/`
  (gli allegati della chat restano) → `auth.admin.deleteUser`.
- App: Impostazioni (finestra che aspetta il server, errore se fallisce),
  profilo pubblico «Account eliminato», in chat la riga al posto del campo.
- ⚠️ Ordine: migration in Lovable, POI il push (la funzione la pubblica
  Lovable dal repo, ma va chiesto: dopo il push restava 404 finché Tommaso
  non gliel'ha detto). ✅ Provata dal vero il 21 novembre con un account
  di prova: funziona.
- ⚠️ Non verificato: se `deleteUser` fallisce per file dello Storage
  intestati all'utente (allegati della chat). Se succede, la funzione
  risponde `utente` e lo scrive nel registro.

**Termini d'uso v0.9 (1° dicembre)** — il testo dei legali, rivisto con
Tommaso sull'app vera: sorgente `brand/legale/termini.html` (con `<ins>` e
`<del>`), PDF finale e PDF con le modifiche evidenziati nella stessa
cartella (`node` + Playwright, `page.pdf`). Decisioni prese leggendolo:
- **Provvisoria (0.9)**: la S.r.l. si costituisce a gennaio; l'art. 1.1 dice
  che i dati della società arriveranno a breve. Va bene per provare
  l'implementazione; per aprire al pubblico serve il gestore identificato
  (da chiedere ai legali se prima di gennaio: Tommaso + subentro).
- **Via i cuori** (§16) e **via la zona del worker dal profilo pubblico**
  (`PublicProfile`, `luogo` null per i worker): il quartiere del worker
  serve solo a ordinare e alle notifiche (art. 6.3). ⚠️ Nel database
  `profiles.neighborhood` lo legge ancora chiunque sia iscritto (le RLS sono
  per riga): da chiudere con l'informativa privacy.
- **L'età a tutti** (art. 3.1).
- Nessun limite di account («un solo account» tolto: nessuno lo vieta).
- Informativa privacy SEPARATA (non «fa parte dei Termini»); la seconda
  casella per le Attività con le clausole elencate per esteso accanto.
- Le opzioni (art. 7.5) sono gratuite in fase di avvio: le Condizioni di
  vendita servono solo con Stripe.
- Aggiunte che descrivono l'app com'è: la modifica di un annuncio con
  candidature (4.5), il messaggio segnalato che vede chi modera (8.4), la
  misura automatica delle tre segnalazioni e l'avviso/la contestazione
  (11.4–11.5), Yoti «quando sarà disponibile» (9.2), la licenza anche dopo
  la chiusura per messaggi e recensioni (10.1), le foto della chat che
  restano (13.2). Refusi e il rimando del foro (art. 15, comma 3).
- Prossimi passi decisi: informativa privacy, poi nell'app spunte, avvisi e
  pagine leggibili (Termini e privacy) tutto insieme; dopo, Blocca.

**Informativa privacy, bozza 0.9 (1° dicembre)** — documento Claude
https://claude.ai/artifact/QiQSWBRU8MHjrZHoNYn4iQ (per i legali: si
commenta lì). Ricostruita dal CODICE, non da come dovrebbe essere. In
fondo «Punti aperti», da chiudere prima di pubblicarla; i lavori nell'app:
- ~~`profiles.neighborhood` dei worker leggibile via API da ogni iscritto~~
  → FATTO (1° dicembre): migration `20261201130000_quartiere_worker_riservato.sql`
  (il quartiere dei worker in `profili_riservati.quartiere`, un trigger lo
  sposta quando l'app lo scrive in `profiles`; «lavoro vicino» lo legge da
  lì; provata su PGlite, due giri) + `lib/quartiereWorker.ts`
  (`conQuartiereRiservato`) dove l'app rilegge il PROPRIO quartiere:
  `UserContext`, Modifica profilo, percorso dopo l'accesso (Auth,
  ReimpostaPassword). ⚠️ ORDINE AL CONTRARIO: prima il codice (che se la
  colonna non c'è si arrangia), POI la migration. E «il codice» vuol dire
  il SITO PUBBLICATO, non il push: la migration svuota
  `profiles.neighborhood` dei worker, e la versione vecchia di politask.app,
  che il quartiere lo cerca lì, li manderebbe tutti a Scegli ruolo (§10: il
  quartiere è il segnale di chi l'ha già vista). Quindi Publish → Update,
  poi la migration. ⚠️ Il banco non passa da
  `UserContext` (dà il profilo già fatto): quel ramo va visto coi dati veri
  (Profilo «Genova, quartiere», ordine della Lista);
- ~~Outfit da Google Fonts~~ → FATTO (1° dicembre): `public/fonts/outfit-v1-latin*.woff2`
  (i file di Google v15, variabili, licenza OFL in `OFL-outfit.txt`),
  `@font-face` in cima a `index.css` dichiarati per 400/500/700 come
  prima (così il 600 cade ancora sul 700), preload del latino in
  `index.html`. Verificato: larghezze del testo identiche al centesimo nei
  quattro pesi, zero richieste a Google. ⚠️ Mai più link a
  fonts.googleapis.com;
- ~~nessuna cancellazione automatica~~ → FATTO (1° dicembre), tempi decisi da
  Tommaso (informativa sez. 11): migration `20261201140000_pulizia_automatica.sql`,
  `pulizia_dati()` ogni notte alle 03:30 UTC (pg_cron): notifiche 12 mesi;
  segnalazioni decise 24 mesi; candidature 12 mesi dopo `scade_il` TRANNE
  quelle diventate lavoro (hired/completed o col cartellino: lo storico);
  annunci 24 mesi dopo `scade_il` TRANNE quelli con lavoro, cartellino o
  recensione. ⚠️ `reviews.job_id` e `applications.job_id` sono ON DELETE
  CASCADE: cancellare un annuncio porterebbe via recensioni e storico.
  I MESSAGGI: quando anche la seconda persona elimina l'account,
  `elimina-account` (passo 2b) toglie gli allegati dallo Storage e la chat
  (`chat_da_cancellare`). Provata su PGlite, due giri. ✅ Applicata da
  Lovable il 1° dicembre (drizzle 0022, identica). La funzione va
  ripubblicata da Lovable dopo il push del 3 dicembre (`344d562`);
- email di accesso da `no-reply@auth.lovable-app.email` finché manca il
  dominio verificato. DA FARE DOPO (Tommaso, 2 dicembre): prima del lancio,
  quando Termini e privacy vanno online su politask.app. Senza, Resend non
  spedisce a nessuno tranne il titolare dell'account.
**Fornitori, controllati il 2 dicembre** (fonti nella tabella in fondo
all'informativa): Mapbox DPF + SCC, dati in USA non limitabili all'UE;
Resend DPF + SCC, DPA automatico; Supabase SCC (Pte. Ltd. Singapore), niente
DPF, regione del progetto — ma il cliente di Supabase è LOVABLE; ⚠️ il DPA
di Lovable vale solo per i piani Business/Enterprise: con un altro piano
manca l'accordo art. 28 (strade: Business, chiederlo a privacy@lovable.dev,
o progetto Supabase nostro — §13 lo suggeriva già). ✅ **Ricontrollato il
2 dicembre (DPA web del 6 nov. 2025, trust.lovable.dev/subprocessors)**:
col Business l'accordo copre gli «End users of published Lovable
applications» (allegato 1), Supabase è sub-responsabile per «Customer
databases, user authentication data» (EU), e l'art. 10.1 vieta di
addestrare modelli sui dati personali. La sez. 9 («Service Data») riguarda
l'uso di Lovable da parte NOSTRA, aggregato: non contraddice il 10.1 (lo
avevo letto male). DECISO: piano Business (costa quanto Pro + Supabase),
l'informativa è scritta così. ⚠️ Lovable, come hosting, conta le visite
all'app pubblicata (Analytics: senza cookie, niente IP, dettagli 90 giorni,
ClickHouse nel Regno Unito): descritto nella sezione 10. Il tracciamento dei
CLIC (registra la scritta dei bottoni) va spento in Lovable, Impostazioni del
progetto → Generale → Pubblicazione: l'informativa lo dà per spento.
Fatti utili verificati: le statistiche degli annunci sono SOLO totali per
annuncio (`statistiche_annunci`, nessun utente); la posizione del telefono
resta in memoria (Index, `getCurrentPosition`, solo per centrare);
mapbox-gl 3.18 manda `map.load`, `style.load` e turnstile a events.mapbox.com
con un codice casuale in localStorage (`mapbox.eventData.uuid:`, rinnovato
ogni 24 ore), non disattivabile: Tommaso (2 dicembre) lo tratta come DATO
TECNICO, senza consenso. La parte facoltativa (`gljs.performance`: schermo,
GPU, zoom) è SPENTA su tutte e quattro le mappe con `OPZIONI_MAPPA`
(`hooks/useStileMappa.ts`, spread nelle prop: i tipi di react-map-gl non la
dichiarano). Verificato sul banco registrando le richieste: senza, parte;
con, no. Una mappa nuova deve avere `{...OPZIONI_MAPPA}`.
`invia-notifiche` cancella le iscrizioni push 404/410.

---

# 32. Giro del 29 novembre — difetti e modifica degli annunci

**Fase 1 (pubblicata, 672b74c):**
- `ui/checkbox.tsx` disegnata: quadrato 22 px col tratto delle card
  (`formaStampa`, raggio 4: a 6 sembrava un cerchio), piena dell'inchiostro
  del ruolo, la spunta si posa a scatti. Si spunta anche toccando la scritta.
- Campo data: su Android Chrome disegna il campo come un menu a tendina con
  una SUA freccetta sul bordo → `.campo-data { appearance: none }` (in fondo
  a `index.css`). Non riproducibile sul banco: da guardare sul Pixel.
- ⚠️ Eliminando un annuncio si invalidava solo `['jobs','annunci-employer']`:
  la mappa (`['jobs','map']`) teneva l'annuncio per un minuto. Ora `['jobs']`.
  `DeleteJobDialog` mostra l'errore e non si chiude prima della risposta.
- Annunci passati: niente «da vedere» (contava le `pending`, non le non
  viste); sugli attivi «N in attesa di risposta».
- La scheda del locale (`EmployerJobsDrawer`) usa `JobsList` con
  `sottoTitolo="orario"`, come la Lista; in testa nome + «indirizzo · N annunci».

**Fase 2 — la modifica di un annuncio (decisione di Tommaso):** migration
`20261129120000_modifica_annunci.sql` (PGlite, 18 casi, due giri; il testo
della paga di `testo_paga` identico a `testoPaga` in 110 combinazioni).
- «Modifica» = `/create-job?modifica=<id>`: lo stesso modulo della
  pubblicazione, già compilato (`EditJobDialog` cancellato: la paga era un
  testo libero che non aggiornava importo e unità).
- Senza candidature: tutto. Con candidature (trigger
  `proteggi_modifica_annuncio`, solo per gli utenti): titolo, tag, unità,
  lordo/netto e quantità restano; la paga solo in SU (`paga_solo_in_su`), e
  il testo `price` lo riscrive il database; descrizione e orario sì, con
  `jobs.modificato_il` → «Modificato il …» nella scheda.
- I candidati (pending, accepted, hired) ricevono `annuncio_modificato`
  (`avvisa_modifica_annuncio`, raggruppata se non letta). `crea_notifica`
  ridefinita IDENTICA a quella dell'11 novembre + una riga nel CASE.

**Decisi, da fare:** ~~Fase 3 «Stato candidature» come BUSTE con TIMBRO~~
(fatta in un altro modo: §33); Fase 4 Segnala + Blocca + nascondi dopo 3
segnalazioni + pagina di moderazione; Fase 5 privacy (dopo).

---

# 33. Le lettere e i timbri d'inchiostro — 29/30 novembre

**La busta postale è stata BOCCIATA** (francobollo dentellato, annullo, timbro
di gomma: «sembra una cartolina da viaggio»). Tommaso: «mi aspettavo uno
schizzo d'inchiostro… inchiostro della penna e del polpo», e «lo stato a mo'
di lettera, che se apri ti porta al profilo employer».

## Gli schizzi
Tre disegni di Tommaso (`brand/icone/inchiostro-{2,3,4}.svg` →
`icons/inchiostro.ts`, la macchia + le gocce come tracciati separati). Per
ognuno è misurato il **centro della macchia** e il raggio del cerchio che ci
sta tutto dentro (~0,22 della larghezza): lì va l'icona, e si gira attorno a
quel punto, non al centro della tavola (le gocce la sbilanciano).
`ui/Schizzo.tsx`: disegno e rotazione dal SEME, colore `currentColor`.

## Le candidature del worker (Lista → Candidature)
`components/applications/LetteraCandidatura.tsx`, logica in
`lib/statoCandidatura.ts` (con i test): lo stato conta anche l'annuncio (una
`pending` su un annuncio scaduto è «Scaduto», non «In attesa» per sempre).
- **`CartaCandidatura`**: tessera del mestiere, titolo, attività con foto e
  segno, paga · zona, e lo STATO in Shinjo 18 accanto a un piccolo schizzo del
  suo colore (verde «Ti ha scelto»/«Assunto», ocra «In attesa», terracotta
  «Non scelto», grigio le chiuse). Sezioni: Ti hanno scelto, In attesa, Chiuse
  (piegate dopo tre).
- **`LetteraRisposta`**: quando l'attività RISPONDE (scelto / non scelto),
  in cima («Ti hanno risposto») arriva una lettera piegata, sigillata con lo
  schizzo nell'inchiostro bruno. L'esito si legge solo aprendola. Aperta: un
  foglio con la PIEGA — carta intestata (tocco → profilo dell'attività), la
  risposta con lo schizzo dell'esito, il lavoro, «Scrivi a …» se scelto.
  - Apertura a scatti: il sigillo si crepa (le due metà si separano), la
    falda si stacca e si alza verso chi guarda (`rotateX` sulla piega in
    alto, con la sua OMBRA sulla carta sotto), quasi di taglio; dall'altra
    parte scende la carta intestata, che posandosi rimbalza (−7°). Poi i due
    pezzi diventano un foglio solo.
  - ⚠️ Il mezzo sigillo che resta aveva il taglio dritto: da aperta sembrava
    un errore di disegno. Nella lettera aperta non c'è.
  - ⚠️ La falda e la carta intestata sono `CartaCard` con angoli diversi in
    alto e in basso (`raggioBasso`, anche in `formaStampa`): la piega ha gli
    angoli vivi, il bordo libero quelli della card.
  - Una lettera per ogni risposta (chiave candidatura + stato), solo le
    risposte degli ultimi 14 giorni (`GIORNI_LETTERA`).
  - **«Aperta» sta nel DATABASE** (30 novembre, migration
    `20261130130000_lettere_viste.sql`): `applications.esito_visto`, lo
    STATO di cui il worker ha aperto la lettera. Chiusa = lo stato è una
    risposta e non è quello visto: se l'attività cambia esito arriva una
    lettera nuova. Un testo e non una data: una data andrebbe confrontata
    con `updated_at`, che si muove anche per altro. `proteggi_candidatura`
    ora lascia al worker `is_reviewed` ed `esito_visto`, e quest'ultimo lo
    riscrive sempre con lo stato vero (provata su PGlite, 9 casi). Il
    telefono (`lib/lettere.ts`, localStorage) resta come memoria immediata e
    di riserva.
- **«Accettato» o «Ti ha scelto»?** Il mio parere: tutti e due promettono più
  di quello che è (a quel punto c'è solo la chat aperta, l'assunzione viene
  dopo); proposto «Vuole conoscerti», bocciato («inquietante»). Restano «Ti ha
  scelto» per il worker e «Accettato» nella pillola lato employer.

## Il timbro al posto del toast
`ui/Timbratore.tsx` (montato in App e nel banco) + `lib/timbro.ts`
(`timbra(tipo, testo)`, un evento). Solo i momenti RARI che cambiano
qualcosa: candidatura inviata (inchiostro arancio, aeroplanino), assunzione
(blu, valigetta), cuore (blu, cuore — Tommaso: «meglio blu»); dal 30
novembre annuncio pubblicato (blu, negozio), recensione inviata (arancio,
stella), attività verificata (blu, il segno «verificato»; in configurazione
il ricaricamento aspetta che il timbro finisca). Restano toast: «Accetta»
(si fa tante volte, e il worker ha già la lettera), «Concludi» (subito dopo
c'è il cuore: due timbri di fila si annullano), salvataggi, errori.
Il banco della guida monta `Timbratore` e `ReviewPrompt` come App.
- Arriva a scatti: una goccia cade allungandosi, tocca e si schiaccia, la
  macchia si allarga oltre e le gocce volano più lontane del loro posto
  (sulla retta dal centro), rientra, si posa; l'icona per ultima. Resta un
  secondo. Se ne va COLANDO: scivola giù sempre più veloce, si allunga,
  escono due colature, sbiadisce.
- ⚠️ La prima versione «compare e va» (una scala sola): bocciata.
- ⚠️ Le colature erano bastoncini dritti allungati con `scaleY`: «una linea
  dritta brutta». Ora sono gocce che colano (gambo storto + goccia,
  `COLATURA`), che scorrono fuori da una finestra che parte da DENTRO la
  macchia (il taglio dritto resta coperto dall'inchiostro).
- Un alone di carta dietro: senza, sopra una lista o un modulo la scritta si
  impastava col testo.
- ⚠️ Con `steps(1, end)`, l'ULTIMA chiave arriva solo a fine animazione: una
  posa messa lì dura un istante. Ogni posa da vedere va seguita da un'altra
  chiave (l'ultima ripetuta, o lo stato naturale).

## Come si guarda un'animazione a scatti
Le pose sono ferme: si fotografano una per una. CDP
`Animation.setPlaybackRate` a 0,05 (ogni posa ~1,7 s), e si scatta ogni volta
che cambia la «firma» degli stili (transform, opacità, altezze) della zona.
Poi un FLIPBOOK HTML che le ripassa a 83 ms l'una: è esattamente l'animazione
(il registratore video di Playwright qui non è installato). Esempi in
`atlante/2026-11-29-lettera/`.

## I disegni che mancano (Tommaso li fa tutti insieme)
Rispondi, Copia, Avviso, Maniglia (§8), e per Segnala/Blocca: la
bandierina (segnala) e il divieto (blocca).

## Lo stesso giro (30 novembre)
- **Il quartiere lo dice il PIN** (`lib/quartiere.ts`, test; migration
  `20261130120000_quartiere_dalla_posizione.sql`, applicata: drizzle 0018).
  Un'attività «Oregina» col pin ad Albaro usciva col filtro Oregina. Ora: il
  quartiere il cui centro è più vicino, per annunci e profili degli
  employer (trigger `quartiere_annuncio`, `quartiere_profilo`), e nell'app per
  filtro ed etichette (`quartiereDi`). In Modifica profilo un employer col
  pin vede il quartiere in sola lettura. App e database: stesso risultato su
  403 punti. ⚠️ Vicino al confine fra due quartieri può prendere quello
  accanto (centri, non poligoni).
- Recensioni leggibili solo dagli iscritti (`20261129130000`, drizzle 0017).
- Menu della chat che si apriva scorrendo (`MessageBubble`: niente pressione
  lunga entro 250 ms da uno scorrimento; `MenuContestuale` si chiude se si
  scorre); card in cima tagliata nei cassetti della mappa (`pt-2`).

---

# 34. Segnala — Fase A di Segnala/Blocca (30 novembre)

Migration `20261130140000_segnalazioni.sql` (provata su PGlite, 31 casi,
due giri). ⚠️ **Prima la migration, poi il push**: mappa, Lista e profili
filtrano su `nascosto_il`; senza la colonna la lettura fallisce (mappa vuota).

- **Cosa si segnala e da dove**: l'ANNUNCIO (riga discreta in fondo alla
  scheda), il PROFILO (in fondo al profilo pubblico), il MESSAGGIO (pressione
  lunga, solo quelli dell'altro, non i timbri), la RECENSIONE (sotto
  ciascuna, sul profilo pubblico e su quello proprio dell'attività; non le
  proprie). Chiunque sia iscritto.
- **`components/segnala/SchedaSegnala.tsx`**: «Cosa non va?», sei motivi
  (`lib/segnalazioni.ts`, `MOTIVI`), nota facoltativa (obbligatoria per
  «Altro», ≥ 10 caratteri: lo controlla anche il database) (c'era «La
  segnalazione è anonima» — riga tolta il 30 novembre su richiesta di
  Tommaso). Toast, non timbro. `z-[80]`: sopra la scheda
  dell'annuncio e sopra la chat (provato col tocco: si apre sopra la
  scheda senza chiuderla).
- **Il database decide i fatti** (`prepara_segnalazione`): autore, persona
  segnalata e COPIA del contenuto (se poi cambia o sparisce, la prova
  resta); una per persona per oggetto; un messaggio solo da chi è nella chat;
  non sé stessi. Chi segnala legge solo le sue, il moderatore tutte.
- **Tre persone diverse** su un annuncio o una recensione → nascosti subito
  (`nascosto_il`), e l'autore dell'annuncio avvisato («in revisione»). Solo i
  contenuti PUBBLICI: un messaggio lo vede solo chi l'ha ricevuto, e
  nascondere un profilo per tre segnalazioni sarebbe un'arma per i dispetti.
- **Moderazione**: tabella `moderatori` (nessuna policy: la leggono le
  funzioni), `sono_moderatore()`, pagina `/moderazione` (voce in
  Impostazioni solo per i moderatori). Una card per oggetto con la copia, i
  motivi, le note e chi ha segnalato; «Va bene così» (ricompare) o «Togli»
  (annuncio chiuso e nascosto, recensione e messaggio nascosti; per un
  profilo «Avvisa»: solo una notifica), con conferma. `decidi_segnalazione`
  avvisa chi ha segnalato (esito) e, se si toglie, chi è segnalato.
- **In chat** un messaggio tolto diventa «Messaggio tolto dopo una
  segnalazione». Un annuncio nascosto aperto da chat o notifica ha il
  bottone spento «Annuncio in revisione»; in Annunci di chi l'ha pubblicato
  è fra i passati, «In revisione dopo alcune segnalazioni» o «Tolto dopo una
  segnalazione».
- Notifiche nuove (categoria `account`, non si spengono): `segnalazione`
  (ai moderatori, raggruppate), `segnalazione_esito`, `in_revisione`,
  `contenuto_tolto`. `crea_notifica` ridefinita identica + quattro righe.
- **Il moderatore lo aggiunge Tommaso** in Lovable, con la sua email scritta
  da lui (la riga è nel commento della migration): l'email non sta nei file.
- Sul banco: Caffè Marea è moderatore (`sono_moderatore`,
  `decidi_segnalazione` finti in `Guida.tsx`; FK di `segnalazioni` in
  `postgrest.ts`).
- **Il secondo giro (30 novembre, sera, Tommaso dal telefono):**
  - ⚠️ **«Si bugga l'annuncio e scorre in maniera sbagliata»**: vaul segue la
    tastiera di QUALUNQUE campo a fuoco, anche di un'altra scheda. Scrivendo
    la nota in «Segnala» (aperta sopra), la scheda dell'annuncio sotto si
    prendeva un'altezza in px e non la lasciava più. `repositionInputs={false}`
    su `JobDetailsSheet` (non ha campi). Riprodotto sul banco accorciando la
    finestra mentre si scrive (`page.setViewportSize`): prima 442 px dopo
    l'invio, ora torna a 776. ⚠️ Una scheda che ne può avere un'altra con
    campi sopra va spenta così. Anche «Segnala» ora sta FUORI dalla scheda
    dell'annuncio nell'albero React (§12), per sicurezza.
  - **Motivi diversi per tipo** (`MOTIVI[tipo]`): un profilo non è «lavoro
    irregolare». Una chiave nuova, `inappropriato` (migration
    `20261130150000_motivo_inappropriato.sql`, PRIMA del push).
  - **I pallini delle scelte disegnati**: `ui/SceltaTonda` (cerchio
    imperfetto col filo delle card, pieno dell'inchiostro del ruolo, la
    spunta della casella che si posa a scatti). Erano cerchi CSS.
    ⚠️ Il pieno arriva SUBITO, senza `transition-[fill]` (3 dicembre,
    «quando clicchi c'è un lag»): con 150 ms di sfumatura, e la spunta chiara
    su un fondo ancora chiaro, per ~100 ms dopo il tocco non si vedeva niente;
    in più `active:opacity-60` teneva la riga (e il pallino scelto) al 60%
    per ~150 ms. Misurato: pieno al primo fotogramma. Lo stesso nella
    casella (`ui/checkbox`).
  - **Lo spazio in fondo**: 16 px fra l'ultimo elemento e la barra, come in
    Profilo e Modifica profilo. Profilo pubblico ne aveva 36 (con «Segnala il
    profilo» ~60 a schermo), la configurazione 72. Misurati sul banco.
- ✅ Chiusi il 4 dicembre (§36): l'anteprima in lista di un messaggio tolto
  e le candidature a un annuncio nascosto chiamando il server a mano. La
  sospensione degli account è per dopo. **Fase B, Blocca**: fatta il 4
  dicembre (§38).

---

# 35. Termini e informativa nell'app — 3 dicembre 2026

Tommaso: «inserisci finalmente nell'app i termini e l'informativa… il sistema
di approvazione, di spunta, di avvisi e di lettura nelle impostazioni».

## I testi
- Sorgenti `brand/legale/termini.html` e `privacy.html` (quelle dei PDF).
  `node brand/legale/esporta-app.mjs` → `src/legale/<doc>-<versione>.json`
  (articoli, riga della versione, clausole delle Attività prese dalla
  `ul.elenco` dei Termini: così non possono divergere dal testo). Toglie
  `<del>` e le note di confronto, scioglie gli `<ins>`.
- ⚠️ **Una versione pubblicata NON si riscrive**: lo script rifiuta di
  cambiare il JSON di una versione esistente se il testo è diverso (solo
  `--forza`, per un refuso prima del rilascio). Chi l'ha accettata ha
  accettato QUEL testo. Una modifica = versione nuova.
- `src/legale/versioni.ts`: il registro (`VERSIONI_LEGALI`: versione,
  `inVigoreDal`, `novita` facoltative, il JSON in import dinamico). Una
  versione con `inVigoreDal` nel futuro è ANNUNCIATA. Nel commento in cima:
  come si pubblica una versione nuova.
- Le date: `dataLunga` / `dallaData` in `lib/documenti.ts` («1° dicembre»,
  «dall'8», «l'11»; i momenti nell'ora del telefono, non in UTC).

## Il registro — migration `20261203120000_accettazioni.sql`
- Tabella `accettazioni` (utente, documento `termini|clausole|privacy`,
  versione, azione `accettato|visto`, data DEL SERVER). Si scrive solo con
  `registra_accettazioni(voci)` (SECURITY DEFINER, una riga per voce, i
  doppioni ignorati); l'utente legge le sue. `REVOKE ALL` ad anon e
  authenticated (Supabase dà tutto alle tabelle nuove), poi `SELECT`.
- Collegata a `profiles` (la lapide resta dopo «Elimina account»): il
  registro serve a dimostrare l'accettazione, si tiene 10 anni dopo la
  chiusura (`pulizia_accettazioni`, pg_cron il 1° del mese). Scritto anche
  nell'informativa (artt. 2, 3, 11, 12). ⚠️ I 10 anni sono da confermare coi
  legali.
- Provata su PGlite, 20 casi, due giri. ✅ Ordine INDIFFERENTE rispetto al
  codice: se la tabella non c'è, la lettura fallisce e l'app NON blocca
  nessuno (fail-open, `useRegistroDocumenti` → `null`); la registrazione
  fallisce in silenzio e la richiederà la schermata dopo.

## Cosa vede chi usa l'app (`lib/documenti.ts` → `statoDocumenti`, test)
- **Registrazione** (Auth, Scegli ruolo): casella «Ho letto e accetto i
  Termini d'uso» obbligatoria; per le ATTIVITÀ una seconda casella con le
  clausole scritte per esteso (artt. 1341–1342 c.c.); l'informativa SENZA
  casella («Come trattiamo i tuoi dati lo spiega l'Informativa privacy»):
  dice lei che non richiede accettazione, una spunta la farebbe passare per
  un consenso revocabile. Si registra «vista». I nomi dei documenti aprono
  il testo in una scheda (`SchedaDocumento`, z-[90]) senza spuntare.
- **`CancelloDocumenti`** (in App): chi ha il profilo completo e NON ha
  accettato i Termini in vigore (gli iscritti di prima, una versione nuova
  entrata in vigore, un'Attività senza clausole) vede una schermata intera
  (z-[85]) finché non accetta; «Esci dall'account» o «Non sei d'accordo?
  Elimina l'account» (l'art. 14 lo promette, e da lì Impostazioni non si
  raggiunge). Non durante il recupero password.
- **Gli avvisi** (una finestra, «Leggi» / «Ho capito»): Termini ANNUNCIATI
  («Dal … cambiano i Termini d'uso», almeno 30 giorni prima: art. 14) e
  informativa nuova o aggiornata. Chiusa toccando fuori torna al prossimo
  avvio. Intanto recensioni e scadenze aspettano
  (`useDocumentiInPrimoPiano`).
- ⚠️ Più severo dell'art. 14 («continuare = accettare»): all'entrata in
  vigore si chiede la spunta. Serve comunque per le clausole delle Attività,
  e una spunta registrata si dimostra meglio di un silenzio.
- **Impostazioni → Supporto & info**: «Termini d'uso» («Accettati il … ·
  versione … · clausole approvate», o «Dal … cambiano») e «Informativa
  privacy» → `/termini` e `/privacy` (`pages/DocumentoLegale.tsx`, fuori da
  ProtectedRoute; con una versione annunciata, «leggi la nuova versione»).
  In accesso, in fondo, i due link. Assistenza ora scrive a
  politaskgenova@gmail.com (c'era support@politask.com, non nostro).
- Il testo (`components/legale/TestoLegale.tsx`, CSS `.testo-legale` in fondo
  a `index.css`): Outfit 15, titoli Shinjo 18, «Indice» richiudibile che
  scorre all'articolo (solo l'area della scheda, §18), tabelle
  dell'informativa a blocchi con l'etichetta della colonna e la linea
  disegnata fra le righe.
- ⚠️ `label { font-family: Shinjo }` è una regola GLOBALE: la frase lunga
  delle clausole è in `font-sans` apposta (Shinjo a 14 px su quattro righe).
- ⚠️ Le regole di `.testo-legale` valgono per TUTTO dentro l'articolo:
  l'indice è un `<ol>` e prendeva i numeri dei commi («4. 4 Gli annunci»,
  numeri tagliati fuori dalla card). `.indice-legale` li azzera. Un elenco
  nuovo dentro `.testo-legale` che non sia testo dei documenti va escluso
  così. (Lo screenshot dell'indice c'era, non l'avevo guardato.)
- **La casella segue il ruolo della PAGINA** (`--inchiostro-ruolo`, che si
  ribalta sotto `[data-ruolo="employer"]`): senza `employer` la
  `ui/checkbox` prende quella tinta. La casella dei 18 anni in registrazione
  era arancione anche per le attività (`CampoMaggiorenne` non passava il
  ruolo). `employer={true|false}` resta per forzarlo.

## Pubblicato il 3 dicembre (`344d562`) — ✅ tutto applicato
Tommaso, in quest'ordine: Publish → Update (politask.app era fermo al 30
novembre, §13); `via_i_cuori` (drizzle 0023), `accettazioni` (0024),
`quartiere_worker_riservato` (0025, DOPO il Publish: vedi «ORDINE AL
CONTRARIO» in §31); `elimina-account` ripubblicata. Le tre migration eseguite
sono identiche alle nostre (confrontate senza commenti). Verificato da fuori:
`accettazioni` 401 (c'è, negata all'anonimo), `registra_accettazioni` 401
per l'anonimo, `profili_riservati?select=quartiere` 200, `cuori_del_worker`
sparita (404), il CSS di politask.app ha le classi nuove. La funzione
ripubblicata non si distingue da fuori senza accesso.
- ⚠️ **I tipi scritti a mano si perdono alla prima migration di Lovable.**
  Avevo aggiunto a mano `accettazioni` in `types.ts`; Lovable ha applicato
  PRIMA `via_i_cuori`, ha rigenerato i tipi dal database (dove `accettazioni`
  non c'era ancora), il build si è rotto e ha messo `(supabase as any)` in
  `useDocumenti` — toccando il codice nonostante gli fosse stato chiesto di
  no. Tolto dopo la 0024. Regola: se il codice pushato usa tipi scritti a
  mano, la migration di QUEI tipi va applicata per prima.
- Lovable mostra «1 critical finding» del suo controllo di sicurezza: non
  premere «Fix» (cambia il codice da sé), leggerlo prima.

## Banco
- `?accettazioni=tutte` (di serie, così l'Atlante non si ferma) `|nessuna|
  termini|senza-privacy`; `registra_accettazioni` finta in `Guida.tsx`.
- Prove col tocco (390 × 844 × 2,625): 27 casi — schermata worker e
  Attività, solo clausole, errori, il link che non spunta, indice, avviso
  dell'informativa con «Leggi» e ritorno, Impostazioni, pagina, Auth.

## Termini 0.9.1 — preparati il 13 dicembre, NON pubblicati
⚠️ Tolti dal registro lo stesso giorno (Tommaso: fino al lancio l'app la
usano in pochi, un'accettazione in più pesa; tutto si fa chiaro coi Termini
1.0 della S.r.l.). Il JSON, i PDF e i segni in `termini.html` restano pronti
per la 1.0 (il numero lì andrà cambiato). Nell'app resta la 0.9, che dice
48 ore: l'app dà di più, ed è il verso giusto. Quanto segue è com'era la
versione annunciata.
Art. 4.4 (7 giorni invece di 48 ore) e art. 7.5 (solo il potenziamento).
30 giorni come chiede l'art. 14; l'app dà già i 7 giorni da subito (è più
di quanto promette la 0.9, e l'art. 14.3 lascia togliere funzioni). Prima
dei segni della 0.9.1 quelli della 0.9 sono stati ACCETTATI in
`termini.html` (come per l'informativa 0.9.2); il JSON nuovo differisce dalla
0.9 solo in quei due commi (confrontati). PDF finale e con le modifiche.
⚠️ Il 12 gennaio a tutti la spunta per accettarli: se i Termini 1.0 della
S.r.l. arrivano a ridosso, sono due accettazioni in un mese.
Banco: `?accettazioni=termini-vecchi` (accettata la 0.9: l'avviso della
0.9.1); di serie ora le versioni IN VIGORE oggi, non l'ultima (con una
versione annunciata il banco fermava ogni scena dell'employer davanti al
cancello). Prova col tocco: 9 casi.

---

# 36. Il giro di sicurezza — 4 dicembre 2026

Tommaso: «l'app è al 100% sicura? le app vibecodate prima o poi crollano».
Risposta: al 100% nessuna; qui il database ha le sue regole (RLS e trigger),
che è ciò che manca alle app che crollano. Cosa si è guardato e fatto:

- **Il token di GitHub**: non è nel remote, sta nel Portachiavi (§13).
- **Prova da ANONIMO** (chi ha solo la chiave pubblica del sito, cioè
  chiunque): una GET con `limit=0` e `Prefer: count=exact` su ogni tabella e
  vista (solo i conteggi, nessun dato). Tutte 401 o 0 righe; si legge solo
  `quartieri` (39, dati di riferimento). La funzione `get-mapbox-token`
  risponde anche senza account: va bene, il token è pubblico di suo.
- **I due avvisi di Lovable** («Some access rules let everyone through»):
  `profiles` leggibile da ogni iscritto (Critical) e `quartieri` da tutti
  (Info). Tutti e due VOLUTI: `profiles` è il profilo PUBBLICO (nome, foto,
  bio, tag, esperienze, indirizzo dell'attività), quello che si vede in
  app; i dati privati stanno in `profili_riservati` (data di nascita,
  partita IVA, area vera del privato, quartiere del worker). Nessuna email
  né telefono in `profiles` (colonne controllate in `types.ts`). In Lovable
  si segnano come «voluti», NON «Fix»: il «Fix» chiuderebbe i profili e
  romperebbe l'app.
- **`supabase/diagnosi-sicurezza.sql`**: UNA query di sola lettura che
  elenca le regole VERE del database (RLS, permessi di anonimo e iscritti,
  regole con le loro condizioni, funzioni SECURITY DEFINER e chi le chiama,
  bucket pubblici, trigger). Si incolla in Lovable; il risultato si
  analizza riga per riga. È il passo prima della prova con un account di
  prova.
- **Migration `20261204120000_chiusure_sicurezza.sql`** (PGlite, 16 casi,
  due giri; la falla riprodotta prima): candidature rifiutate su un
  annuncio NASCOSTO; l'anteprima in lista di un messaggio tolto è la frase
  della chat, senza allegato; candidarsi e PUBBLICARE richiedono data di
  nascita E conferma dei 18 anni (`richiede_maggiorenne`, errore
  `eta_non_dichiarata`; il database stesso, senza utente, passa).
  ⚠️ ORDINE: prima Publish, POI la migration: senza la schermata nuova chi
  non ha mai dato la data si vedrebbe rifiutare tutto senza sapere perché.
- **La lettura delle regole vere** (la diagnosi eseguita da Lovable il 4
  dicembre) ha trovato altre QUATTRO falle, chiuse nella stessa migration
  (PGlite: 36 casi, due giri):
  - **chat con chiunque**: la regola di insert su `chats` controllava solo
    `employer_id = me`, quindi un iscritto qualunque apriva una chat con
    chiunque e gli scriveva. Tolta: le chat le apre solo `apri_chat`;
  - **messaggi riscrivibili**: la regola «segna come letto» lasciava cambiare
    ogni colonna dei messaggi RICEVUTI, testo compreso. Ora solo `is_read`
    (`proteggi_messaggio`);
  - **recensioni finte**: bastava `worker_id = me` per recensire qualunque
    attività, più volte, e l'autore poteva rimettere visibile una recensione
    tolta. Ora solo con una candidatura CONCLUSA (`recensibile`), una volta
    (`gia_recensito`); dopo, solo voto e commento (`proteggi_recensione`);
  - **candidature spostabili**: l'attività poteva cambiare `applicant_id` e
    `job_id` delle candidature ai suoi annunci. Ora fissi
    (`candidatura_campi_fissi`);
  - in più: limiti dei file nello Storage (foto profilo solo immagini, 5 MB;
    allegati 10 MB; il TIPO negli allegati no, i vocali hanno il codec nel
    tipo) e `nome_di` / `preferenza_notifiche` non più chiamabili da fuori.
  ⚠️ I trigger nuovi NON sono SECURITY DEFINER apposta: `current_user` è il
  ruolo di chi scrive (`scrive_un_utente()`: `authenticated`/`anon` e
  `politask.server` spento). Dentro le funzioni del database (moderazione,
  `dopo_segnalazione`, pg_cron, le edge function col service role) è un
  altro ruolo e passano. Un trigger di protezione nuovo va scritto così.
- ✅ Applicata da Lovable (drizzle 0026) identica, TRANNE i due `UPDATE
  storage.buckets` (i limiti dei file): ripetuti nella migration dopo.
- **I quattro rischi bassi rimasti, chiusi anche loro** (Tommaso: «anche
  questi da risolvere»): migration `20261204130000_ultime_chiusure.sql`
  (PGlite, 26 casi, due giri; ordine indifferente, l'app non cambia):
  - gli annunci si leggono se ATTIVI (aperti, non scaduti, non nascosti),
    o se ci si è CANDIDATI (`ho_candidatura`, SECURITY DEFINER: una regola
    su `jobs` che legge `applications` girerebbe in tondo), o se sono
    propri. Prima bastava `status = 'open'`;
  - il RUOLO si sceglie finché `is_onboarded` è falso, poi resta, e
    `is_onboarded` non torna indietro; fissi anche `xp_points`, `level`,
    `is_demo`, `eliminato_il`, `created_at` (`profilo_campi_fissi`, come i
    trigger sopra). ⚠️ Auth e Scegli ruolo scrivono il ruolo con
    `is_onboarded: false`: un flusso nuovo che cambia il ruolo DOPO la
    configurazione verrebbe ignorato in silenzio;
  - le segnalazioni le legge il moderatore con `sono_moderatore()`, e
    `e_moderatore(id)` non la chiama più nessun iscritto;
  - le recensioni nascoste le legge solo chi le ha scritte (la bacheca del
    worker ne ha bisogno per sapere che il lavoro è già recensito).
  ✅ Applicata il 4 dicembre (drizzle 0027, identica tranne i due `UPDATE
  storage.buckets`: Lovable i limiti li ha messi «con lo strumento Storage»,
  di nuovo fuori dalla migration). Verificata da fuori: `ho_candidatura`
  risponde 401 all'anonimo. ⚠️ Lovable NON esegue gli `UPDATE` su
  `storage.buckets` dentro una migration: i limiti dei file si chiedono a
  parte.
- **La schermata dei 18 anni** (`CancelloDocumenti` → `SchermataEta`,
  `useEtaDichiarata` in `hooks/useDocumenti`): a chi non li ha mai
  dichiarati (worker iscritti prima del 24 ottobre, employer prima del 1°
  dicembre, o un salvataggio non riuscito), dopo i Termini e prima degli
  avvisi. Una volta sola; «Preferisci non darla? Elimina l'account». Le
  due schermate intere condividono `SchermataIntera`. Se il database
  rifiuta con `eta_non_dichiarata` (scheda annuncio, opzioni dell'annuncio)
  `etaDaDichiarare` la rilegge e la schermata compare. Banco: `?eta=nessuna`
  (di serie la data c'è). Provata col tocco, 15 casi.
- **Mapbox**: il token è pubblico e chi lo copia lo può usare sul suo sito
  (le visite le paghi tu). Mapbox: le «URL restrictions» guardano il
  Referer, i sottodomini sono compresi, niente IP e niente asterischi,
  localhost solo se aggiunto, fino a 100 indirizzi; limiti di spesa NO, solo
  avvisi per email (account → Usage thresholds). Siccome in locale l'app
  gira su `127.0.0.1` (§10) e Mapbox non accetta gli IP, in sviluppo si usa
  un SECONDO token in `.env.local` (`VITE_MAPBOX_TOKEN_SVILUPPO`, ignorato
  da git): `useMapboxToken` lo preferisce solo in `import.meta.env.DEV`, e
  il banco pure. ⚠️ Il token di sviluppo va creato nello STESSO account
  (`tommybds`): i caratteri Outfit valgono solo lì (§11). ⚠️ Con Despia
  (app nativa) va verificato che la WebView mandi il Referer.
  ✅ **Fatto il 4 dicembre**: token «Politask sito» (finisce `…wW88pQ`)
  limitato a `politask.app`, `politask.lovable.app` (e l'anteprima di
  Lovable, se aggiunta), nel segreto `MAPBOX_ACCESS_TOKEN` (cambiato dalla
  chat di Lovable, che apre un modulo: nella pagina dei segreti c'è solo
  «Delete»); vale subito, senza ripubblicare. Token «Politask Mac» senza
  limiti in `.env.local`. Il Default public token (`…0DzbKg`, quello di
  prima, scritto anche nel `.env` di Lovable ma non usato dal codice)
  rinnovato: risponde 401. Avvisi d'uso a 25.000 e 45.000 «map loads» al
  mese (50.000 gratis). ⚠️ COME SI PROVA: le PIASTRELLE nuove
  (`/v4/mapbox.mapbox-streets-v8/14/x/y.vector.pbf`, x/y mai chiesti) con
  `Referer` di politask.app → 200, di un altro sito o senza → 403. Stile,
  icone e caratteri rispondono 200 a tutti dopo la prima richiesta: la CDN
  di Mapbox li tiene per indirizzo e non riguarda il Referer. Non sono a
  pagamento, e senza piastrelle una mappa non si disegna.
  ⚠️ Ogni mappa creata è una «map load»: la minimappa della scheda annuncio
  nasce a ogni apertura. Se gli avvisi arrivano presto, si guarda lì.
- **Decisi da Tommaso**: niente limiti anti-spam per ora (c'è Segnala); il
  minimo di 8 caratteri della password è GIÀ impostato in Lovable Cloud;
  niente database di prova («nessun errore finora, l'app è quasi finita»:
  il rischio resta, accettato). Da fare: un sistema che raccolga gli errori
  dai telefoni (va scritto anche nell'informativa).

---

# 37. Le email di accesso dal nostro dominio — 4 dicembre 2026

Da `noreply@politask.app` (spedite da `notify.politask.app`, sottodominio
dato a Lovable con i suoi NS), in italiano, sulla carta dell'app. Il dominio
l'ha collegato Tommaso da More → Emails; Lovable ha creato la funzione
`auth-email-hook` e i modelli (commit `6795249`), poi li abbiamo riscritti.
- **Le email delle NOTIFICHE le spedisce Lovable** (deciso da Tommaso il 4
  dicembre; More → Emails → App emails, 50.000 al mese incluse, nessun
  account esterno). Resend non è mai stato aperto: dal 5 novembre nessuna
  email di notifica era partita. `invia-notifiche` usa `sendTemplateEmail`
  col modello `_shared/transactional-email-templates/notifica.tsx` (stessa
  cornice; titolo e testo della notifica + una riga d'invito per tipo) e ha
  il suo `deno.json` (importa un .tsx).
  - ⚠️ Le email rimaste indietro di più di un giorno si scartano (via
    `email_dopo`): se no al primo giro partiva l'arretrato dal 5 novembre.
  - ⚠️ Gli indirizzi `.invalid` (gli account della presentazione) si
    saltano: un'email che torna indietro rovina la reputazione del dominio.
  - ⚠️ Lovable mette in fondo «Disiscriviti» (non si toglie): chi lo tocca
    non riceve più NESSUNA email dell'app da politask.app; quelle di accesso
    sì. La risposta è `recipient_suppressed`, la notifica si dà per fatta.
  - Limiti d'invio: Pro 100 all'ora, Business 300. Registro in More →
    Emails → Analytics.
  - ✅ Provata dal vero il 4 dicembre (Tommaso: «andata, tutto ok»).
  - **Informativa 0.9.1, in vigore dal 4 dicembre** (nell'app e in PDF,
    finale e con le modifiche): via Resend, Lovable «invia le email, tramite
    Mailgun (Unione europea)» (dalla sua pagina dei sub-responsabili), il
    mittente e la disiscrizione nell'art. 7. Chi aveva visto la 0.9 riceve
    l'avviso «Abbiamo aggiornato…» con le `novita` (ora le mostra anche
    l'avviso dell'informativa, solo a chi ne aveva vista una versione).
    Una riga di tabella tolta si segna con `tr.riga-tolta` (un `<del>`
    dentro una tabella il browser lo sposta fuori); `esporta-app.mjs` la
    toglie. Il banco ha `?accettazioni=privacy-vecchia` e di serie prende le
    versioni ULTIME da `VERSIONI` (con «0.9» scritto a mano, ogni versione
    nuova fermava tutte le scene dell'Atlante con l'avviso).
- I modelli: `supabase/functions/_shared/email-templates/`, una cornice
  comune (`cornice.tsx`: carta `#F4EEE2`, foglio, filo, bottone
  `#A7531B` col bianco 4,66:1, niente blu: l'email non sa il ruolo) e sei
  messaggi; gli oggetti e il nome del mittente in `auth-email-hook/index.ts`
  (`SITE_NAME`). Si usa davvero solo la REIMPOSTAZIONE della password:
  «Confirm email» è spento (`mailer_autoconfirm`), e la scheda «Confirm
  signup» invita ad accenderlo. Non farlo senza deciderlo: cambia la
  registrazione per tutti.
- ⚠️ Il logo è un PNG su politask.app (`public/images/email/logo-email-v1.png`,
  dal logo scuro a 3×): Gmail e Outlook non mostrano gli SVG. Si vede solo
  dopo Publish → Update. Disegno nuovo = nome nuovo.
- ⚠️ Niente caratteri web nelle email (Gmail non li carica; Apple Mail li
  chiederebbe a politask.app senza permesso CORS): caratteri di sistema.
- ⚠️ Lovable pubblica le funzioni da sé solo quando le cambia LUI: dopo un
  nostro push va chiesto «ripubblica auth-email-hook».
- Provati in locale (deno non c'è): React Email 0.0.22 in una cartella a
  parte, `esbuild` con i pacchetti esterni, render e screenshot a 390 px.
- `setup_email_infra` non ha lasciato tabelle in `public` (prova da
  anonimo sui nomi probabili: tutte 404).

---

# 38. Blocca — 4 dicembre 2026 (Fase B di Segnala/Blocca)

Migration `20261204140000_blocchi.sql` (PGlite, 37 casi, due giri; il piano
è nel commento in testa). ⚠️ ORDINE: prima la migration, POI il push (il
codice usa tabella e funzioni nuove, e i tipi: §35, «i tipi scritti a mano
si perdono»).
- **Il database decide**: tabella `blocchi` (chi_blocca, bloccato, creato_il;
  `chi_blocca` e la data li riscrive `prepara_blocco`), ognuno legge solo i
  suoi. Le domande sull'altro verso passano da `blocco_con(altro)` e
  `stato_blocco(altro)` ('io' / 'altro' / NULL), SECURITY DEFINER che
  rispondono solo per `auth.uid()`. I trigger di controllo NON sono
  SECURITY DEFINER (`scrive_un_utente()`, §36): il database stesso passa.
- **Cosa ferma**: messaggi in tutte e due le direzioni
  (`messaggio_non_bloccato`, errore `bloccato`); candidature
  (`annuncio_bloccato`); «Accetta» e «Assumi» (`candidatura_non_bloccata`;
  «Concludi» e il rifiuto restano); gli annunci si nascondono nei DUE versi
  nella regola di lettura di `jobs`, tranne quelli a cui ci si era già
  candidati; nessuna notifica «lavoro vicino» fra i due
  (`notifica_non_bloccata`, la scarta). Le recensioni no: bloccare non deve
  servire a impedirne una. Eliminando un account i suoi blocchi spariscono.
- **Chi è bloccato non lo sa**: nessun avviso; in chat legge «Non puoi più
  scrivere in questa conversazione» (come una chat con un account
  eliminato); sul profilo vede «Blocca» come tutti. Gli errori dicono «Non
  puoi…», mai chi ha bloccato chi.
- **Nell'app**: `hooks/useBlocchi.ts` (letture, `blocca`, `sblocca`,
  `sbloccaEDillo`, `erroreBloccato`), `components/blocchi/FinestraBlocca`
  (il cartello di conferma: il testo cambia se si blocca un'attività o uno
  studente). Dove: profilo pubblico («Blocca» / «Sblocca» accanto a
  «Segnala il profilo»), pressione lunga sulla chat (Fissa / Blocca /
  Elimina), in chat la riga al posto del campo (con «Sblocca» per chi ha
  bloccato) e niente «Assumi», Impostazioni → «Account bloccati»
  (`/settings/bloccati`, col numero). Un rifiuto `bloccato` arrivato mentre
  la chat è aperta rilegge lo stato: compare la riga.
- Banco: `?blocco=io|altro` (fra chi guarda e l'altro della chat
  Marea–Marco), `stato_blocco` finto, i messaggi fra bloccati rifiutati come
  dal database. Prove col tocco: 32 casi; tolte le due correzioni della
  chat, 3 falliscono.
- **Informativa 0.9.2, in vigore dal 5 dicembre** (decisa da Tommaso:
  subito, non insieme alle modifiche dei legali): i blocchi negli artt. 2
  (dati), 3 (finalità, con le segnalazioni: legittimo interesse), 4 (mai
  visibili agli altri), 6 (cosa fa un blocco) e 11 (fino allo sblocco o
  all'eliminazione di uno dei due account). PDF finale e con le modifiche
  rispetto alla 0.9.1. ⚠️ Prima di aggiungere i segni della 0.9.2, quelli
  della 0.9.1 in `privacy.html` sono stati ACCETTATI (via i `<del>` e le
  righe tolte, sciolti gli `<ins>`): il confronto mostra solo l'ultimo
  passo. Se un giorno i messaggi di chi è bloccato si salvassero senza
  arrivare (come WhatsApp), l'art. 6 va riscritto.

---

# 39. Dal vivo e la memoria dello scorrimento — 5 dicembre 2026

Tommaso, provando il giro intero con due telefoni (candidatura → accetta →
assumi → blocca). Quattro difetti, tutti riprodotti sul banco col tocco vero
prima di correggerli (`prova-dal-vivo.mjs` nella sessione, 29 casi; col
codice vecchio la prova di Annunci fallisce).

- **Il worker accettato con l'app aperta non vedeva niente** finché non la
  chiudeva. Le pagine della barra restano montate (§25) e l'app non rilegge
  al ritorno in primo piano (`refetchOnWindowFocus: false`); in più
  sull'accettazione NON parte nessuna notifica (solo «ti ha scelto», cioè
  l'assunzione). Ora `notifiche/AggiornaDalVivo` (montato in App accanto a
  `GestoreNotifiche`): tempo reale su `applications` (le RLS valgono anche
  lì) → rilegge candidature, annunci dell'attività, chat, candidati della
  bacheca; al ritorno in primo piano rilegge le candidature e le letture
  scadute.
- **L'attività, tornando dalla chat, vedeva la candidatura ancora da
  accettare**: i candidati di un annuncio erano uno stato locale letto
  all'apertura. Ora in react-query (`['applications','annuncio',id]`), e
  Accetta/Rifiuta scrivono subito lo stato nella cache.
- **Il blocco non arrivava dall'altra parte**: chi è bloccato non può leggere
  la riga di `blocchi`, quindi il tempo reale non gliela porta. `stato_blocco`
  ora si rilegge a ogni apertura della chat (`staleTime: 0`) e ogni 20 s a
  chat aperta (`useStatoBlocco(id, { dalVivo })`); resta il rifiuto del
  database al primo messaggio, che rilegge lo stato.
- **La memoria dello scorrimento** (`hooks/useMemoriaScorrimento`): fra le
  schede della barra c'era già (pagine montate). Mancava DENTRO le pagine:
  Esplora | Candidature, Chat | Bacheca, elenco ↔ annuncio in Annunci. Il
  gancio dà un ref per l'area che scorre e ricorda una posizione per chiave.
  ⚠️ `TabsContent` di Radix monta il contenuto in un SECONDO giro: rimessa
  subito, la posizione veniva tagliata a 0 (misurato 329 → 0). Ora la si
  rimette appena l'area è lunga abbastanza (fotogramma per fotogramma, max
  20), senza registrare le posizioni tagliate; il dito che tocca vince.
- ⚠️ **Le linguette ora sono FISSE in alto** (Lista e Messaggi, `sticky` con
  il fondo della pagina): stavano dentro l'area che scorre, e chi era sceso
  doveva risalire in cima per cambiare linguetta — la memoria non sarebbe
  servita a niente. Come le linguette del profilo di Instagram.
- Banco: `AggiornaDalVivo` montato in `Guida.tsx` e `apri_chat` finto (una
  chat per coppia), così «Accetta» si prova fino alla chat.
- **«Ha risposto alla tua candidatura»** (decisa da Tommaso il 5
  dicembre). Migration `20261205120000_notifica_risposta.sql` (PGlite, 20
  casi, due giri; le due funzioni confrontate con quelle eseguite da Lovable,
  drizzle 0020 e 0008: nessuna riga tolta). `crea_notifica` identica + il
  tipo 'risposta' (categoria candidature, app + push, niente email);
  `notifiche_candidature` identica + accettata/non scelta → «<attività> ha
  risposto alla tua candidatura», col titolo dell'annuncio. ⚠️ L'ESITO NON
  C'È: lo tiene la lettera sigillata (§33). Una per risposta (chiave
  candidatura + stato). Il tocco (`azione` 'mie_candidature') porta a
  `/lista?vista=candidature`; icona la busta (`MailIcon`). Ordine
  indifferente rispetto al codice.
- **La linguetta di Lista sta nell'indirizzo** (`?vista=candidature`), come
  la Bacheca di Messaggi. ⚠️ La barra in basso e lo swipe portavano al
  percorso NUDO, cioè alla prima linguetta: lasciata la Bacheca, tornando su
  Messaggi c'erano le Chat. Ora `lib/schede.ts` ricorda `vista` per scheda
  (`ricordaVista` in Schede, `indirizzoScheda` nella barra e nello swipe;
  solo `vista`, non `?chat=` e simili; si dimentica all'uscita).
- **Toccare la scheda in cui si è già → in cima**, liscio (`tornaInCima`:
  ogni area che scorre dentro `[data-scheda]`), come Instagram; senza
  navigare. Dentro un annuncio di Annunci resta nell'annuncio.
- Prove sul banco col tocco vero: 23 casi (`prova-risposta-barra.mjs`), più
  i 29 di prima rilanciati. Sul banco Marco ha la notifica «ha risposto»
  (`momento=scelto`).
- **L'ASSUNZIONE vista dal worker** (Tommaso, sempre coi due telefoni): la
  lista diceva «Complimenti! Hai ottenuto questo lavoro», ma entrando nella
  chat il timbro non c'era; e la bacheca non diceva «Assunto».
  - ⚠️ **`refetchOnMount: "always"` vale solo quando l'osservatore NASCE.**
    `useMessaggi` nasce una volta (Messaggi resta montata) e aprendo una chat
    cambia solo la CHIAVE: react-query rilegge solo se i dati sono vecchi per
    lo `staleTime` (60 s di serie, `shouldFetchOptionally` in
    `queryObserver.js`). Una chat vista meno di un minuto prima si riapriva
    com'era. Ora `staleTime` 2 s sui messaggi (il precaricamento al tocco
    della riga legge sempre, `staleTime: 0`). Vale per ogni query di una
    pagina della barra che cambia chiave invece di montarsi.
  - Il canale di tutti i messaggi (quello della lista) mette il messaggio
    anche nella memoria della SUA chat, se c'è, e la segna vecchia: riaprendo
    è lì al primo fotogramma.
  - La striscia della chat aperta segue la candidatura dal vivo (tempo reale
    su `applications`, filtro `job_id`) e si rilegge tornando in primo piano;
    prima si leggeva solo aprendo la chat.
  - Tornando in primo piano `AggiornaDalVivo` rilegge anche messaggi e lista
    delle chat.
  - La bacheca era già a posto col codice non ancora pubblicato
    (`AggiornaDalVivo`): nel telefono di Tommaso c'era la versione di prima.
  - **Il banco ha il TEMPO REALE FINTO**: `supabase.channel` sostituito
    nell'effetto della rete finta (e rimesso nel cleanup); la prova spedisce
    un evento con `window.__tempoReale(tabella, evento, riga)` (filtro
    `colonna=eq.valore` compreso), dopo aver cambiato `window.__db`.
  - Prova `prova-assunzione.mjs`: 17 casi (chat vista e riaperta, chat aperta
    durante l'assunzione, telefono in tasca senza eventi); col codice di
    prima 4 falliscono. ⚠️ Il testo del timbro è anche nell'anteprima della
    lista SOTTO la chat: le ricerche vanno fatte nel pannello della chat, se
    no la prova passa per sbaglio (successo).

---

# 40. Dopo il primo lavoro vero — 23 dicembre 2026

Il primo annuncio di un'attività vera (16 dicembre) ha trovato la persona in un
giorno; tutto quello che viene DOPO si è perso: chi offriva non aveva visto
«Assumi», non sapeva come chiudere l'annuncio né rispondere agli altri, e chi
era stato scelto (iPhone in Safari, niente push) non sapeva dei messaggi. Sono
passati a WhatsApp e il lavoro non si è mai concluso nell'app. Migration
`20261223120000_dopo_il_primo_lavoro.sql`. ⚠️ ORDINE: migration → commit di
Lovable → push → Publish → «ripubblica invia-notifiche».

- ⚠️ **«Elimina» cancellava i lavori** (`applications`, `cartellini`, `reviews`
  sono ON DELETE CASCADE su `jobs`): un'attività poteva far sparire una
  recensione negativa eliminando l'annuncio, o rimettendo la candidatura a
  «rifiutata». Ora il database rifiuta (`annuncio_con_lavoro`, `gia_assunto`,
  `lavoro_concluso`). In Annunci «Elimina» c'è solo senza candidature, o due
  settimane dopo la scadenza se nessuno ci ha lavorato.
  - ⚠️ **Era già successo** sul primo lavoro vero: annuncio eliminato dopo
    l'assunzione, e nella chat niente titolo né «Concludi». Una chat senza
    `job_id` = annuncio eliminato: ora la striscia lo dice, senza freccetta. I
    codici originali di annuncio e candidatura restano nelle `notifiche`
    (`candidature:<annuncio>`, `scelto:<candidatura>`): da lì si ricostruisce
    (`supabase/demo/recupero/`, fuori dal repo; prova in
    `guida/db/prova-recupero.mjs`, 13 casi). Gli altri candidati no: sono persi.
- **«Ho trovato»** (`jobs/SchedaHoTrovato`, `ho_trovato` / `chiudi_annuncio`):
  sull'annuncio, chi hai scelto (solo fra chi è già accettato) → assume, toglie
  l'annuncio dalla mappa, risponde a TUTTI gli altri. Chi è in prova (ha un
  cartellino) non si tocca. «Assumi» in chat RESTA (Tommaso) ed è alto 44; il suo
  «Togli l'annuncio dalla mappa» ora risponde anche agli altri.
- **«Ho finito»**, lo dice chi ha lavorato (`FinestraHoFinito`, `segnala_fine`):
  - ASSUNTO: l'attività conferma o risponde «continua» (`rimanda_fine`); 7 giorni
    di silenzio e chiude `chiudi_lavori_scaduti`. Dopo un «continua», passata una
    settimana si può ridire e chiude subito.
  - SOLO ACCETTATO: serve sempre la conferma (chi è stato scartato al colloquio
    non può darsi un lavoro).
  - Nella scheda del lavoro c'è sempre e sempre PIENO (è l'unica azione), nella striscia della chat solo se la fine
    è plausibile (`finePlausibile`). I conti stanno in `lib/fineLavoro.ts` (test).
- **Concludere** è una finestra sola (`FinestraConcludi`) per chat, bacheca e
  domanda all'avvio (`PromemoriaScadenza`, prima di tutto il resto): dice che
  arriverà una recensione e chiede le date, facoltative.
- **Lo storico mostra il periodo** (`svolto_dal`, `svolto_al` sulla CANDIDATURA:
  il cartellino ha la paga e gli altri non lo leggono). Lo storico pubblico
  diceva «Lavoro · Attività» sugli annunci chiusi (gli altri non li leggono dal 4
  dicembre): ora usa i nomi salvati nella candidatura.
- **Un voto per persona**: chi lavora più volte nello stesso posto può recensire
  ogni volta, conta e si vede solo l'ultima (`useRecensioni`).
- **Email dopo 30 minuti senza lettura** per la risposta a una candidatura e per
  il primo messaggio di una persona; gli altri messaggi solo a chi non ha
  dispositivi iscritti, una al giorno per chat. Il TESTO dei messaggi non va mai
  nell'email (`perEmail`). Aprire la lettera o rispondere in chat segna letta la
  notifica. Informativa **0.9.3**, in vigore dal 23 dicembre.
- ⚠️ **`least(NULL, oggi)` in Postgres dà OGGI**, non NULL (ignora i NULL): un
  lavoro senza data di fine finiva «oggi». Trovato dalla prova, non leggendo.
- ⚠️ **PROVARE LE MIGRATION SUL DATABASE INTERO**: tutte le nostre migration, in
  ordine, girano su PGlite con poche tabelle finte per auth, storage, cron. Si
  provano i trigger veri insieme, non copie a mano delle tabelle. Lo script è in
  `supabase/demo/guida/db/` (`base.mjs`, `prova-dopo-lavoro.mjs [--senza]`).
- Prova col tocco: `schermate/fluido/dopo-lavoro.mjs` (parti in parallelo,
  `PARTI=1,4`).
- **Da mettere nei Termini 1.0** (oggi la 0.9 non lo dice): un annuncio con un
  lavoro non si elimina (art. 4 promette «in qualsiasi momento»), «ho finito» e
  l'ultima recensione che conta (art. 8).

---

# 41. Richiama, Da parte, il grazie agli altri — 24 dicembre 2026

Migration `20261224120000_richiama_da_parte_grazie.sql` (PGlite sul database
intero: 79 casi, due giri; senza, si ferma alla prima funzione). ⚠️ ORDINE:
migration → commit di Lovable → push → Publish → «ripubblica invia-notifiche».

- **Chi resta senza risposta la riceve sempre.** «Ho trovato» ha due passi: chi
  hai scelto → «E gli altri?», con due righe facoltative PER TUTTI
  (`applications.risposta_testo`) e chi tenere da parte. Se nessuno scrive
  niente ringraziamo noi. Tre giorni dopo la scadenza risponde l'app
  (`rispondi_annunci_scaduti`, ogni giorno 09:30 UTC): stato «Senza risposta»,
  NIENTE lettera («una risposta per te» sarebbe falso). ⚠️ Il numero 3 e l'ora
  stanno anche in `rispostaAutomatica` (`lib/scadenzaAnnunci.ts`).
  `esito_motivo` dice perché: `altra_persona`, `chiuso`, `scaduto`. Per chi
  offre l'etichetta è «Non scelta» / «Senza risposta», «Rifiutato» solo se l'ha
  rifiutata a mano.
- **Il profilo di chi si è candidato resta**, anche su un annuncio scaduto da
  settimane: «Ricontatta» riapre la chat, «Tieni da parte» la mette in bacheca.
  (Le candidature spariscono dopo 12 mesi, §31.)
- **La Bacheca dell'attività**: «Prossimi giorni» in cima (i turni dei cartellini
  e le proposte dei prossimi sette giorni, `prossimiGiorni`), i cartellini, «Da
  richiamare» in fondo (al posto di «Conclusi»): UNA riga per persona, chi ha
  lavorato e chi è da parte. Toccandola, `SchedaPersona`.
- **Una proposta** (`proposte`, `SchedaProponi`, `CartaProposta`) arriva in chat
  come card, precompilata con l'ultimo lavoro e il prossimo giorno uguale della
  settimana. «Ci sono» (con conferma) crea il lavoro: un annuncio già CHIUSO e
  mai sulla mappa (`jobs.su_proposta`: gli elenchi di annunci lo saltano), la
  candidatura assunta, il cartellino. Al massimo tre in attesa per persona.
  Chi lavora la trova anche in cima alla sua bacheca.
- **Da parte** (`da_parte`): la persona lo SA, glielo dice la lettera, e può
  dire «Non mi interessa» lì o da Impostazioni → «Chi ti tiene da parte». Dopo
  un no non la si rimette. ⚠️ I limiti legali: nessun nome suggerito, nessun
  voto o nota privata, nessuna ricerca fra gli iscritti; solo chi ha lavorato
  lì o si è candidato lì. Il testo per i legali
  (`brand/legale/domanda-da-parte-e-richiama.md`) va ancora mandato.
  L'informativa ne parla dalla 0.9.4 (§42), i Termini ancora no.
- **La scheda del cartellino**: «Assumi» largo sotto il nome; «Salva» in una
  barra fissa che compare solo se qualcosa è cambiato.
- Il timbro dopo la risposta a una proposta non c'è: lo dice già la card sopra
  (resta se in mezzo ci sono messaggi).
- ⚠️ `label` ha anche `letter-spacing: -0.04em`, tarato su Shinjo: un'etichetta
  in Outfit vuole `font-sans` E `tracking-normal`.
- Prove: `schermate/fluido/richiama.mjs` (48 casi, un minuto; `PARTI=lettere`),
  `banco` con `?richiama=1&proposta=attesa|accettata|rifiutata|nuova`;
  `provino.mjs` affianca le schermate. ⚠️ Ogni parte ha un tempo massimo: una
  pagina bloccata teneva appeso tutto.

---

# 42. Le chiamate vocali — 24 dicembre 2026

Solo voce, fra due persone che hanno una chat. ⚠️ ORDINE: migration
`20261224130000_chiamate.sql` (DOPO la 120000) → commit di Lovable → push →
Publish → «pubblica chiavi-chiamata e ripubblica invia-notifiche». Finché
mancano i due segreti di Cloudflare non compare niente.

- **La voce** va da un telefono all'altro con WebRTC, senza librerie, SOLO dal
  ponte (TURN) di Cloudflare (`iceTransportPolicy: "relay"`): nessuno dei due
  vede l'indirizzo di rete dell'altro, e `pulisciSdp` toglie ogni altro percorso
  dal testo scambiato. Cifrata, non registrata. Gratis fino a 1.000 GB al mese
  (~0,75 MB al minuto).
- **Trovarsi**: nessun servizio in più. La riga di `chiamate` fa da lavagna
  (offerta, risposta, `giro`: uno nuovo a ogni cambio di rete), il tempo reale
  avvisa, `batti_chiamata` ogni 2 s rilegge comunque. A fine chiamata i testi
  tecnici si cancellano; la riga sparisce dopo 30 giorni, il timbro in chat no.
- **Decide il database** (`chiama`): serve che l'altra persona abbia già scritto
  o un lavoro fra i due; niente fra bloccati; chi le spegne in Impostazioni non
  ne riceve; tre senza risposta in 10 minuti e basta. Chi viene rifiutato legge
  «Nessuna risposta», mai «ha rifiutato».
- **I numeri**: chi chiama smette dopo 45 s (`SQUILLA_SECONDI`), il database dà
  per morta una chiamata che squilla da 60 (`chiamata_aperta`): il primo deve
  restare più piccolo. Rete caduta: 20 s per ricollegarsi, poi si chiude.
- **Codice**: `lib/chiamate/chiamata.ts` (motore, fuori da React, una alla
  volta), `suoni.ts` (fatti al momento, niente file), `testi.ts` (con i test);
  `chiamata/GestoreChiamate` in App, `SchermataChiamata` (z 83; «Chat» la riduce
  a una pillola verde sopra la testata). Funzione `chiavi-chiamata`: segreti
  `CLOUDFLARE_TURN_ID` e `CLOUDFLARE_TURN_SEGRETO`.
- ⚠️ **Limiti del web**: ad app chiusa arriva una notifica, non uno squillo; lo
  schermo resta acceso all'orecchio (niente sensore); non si sceglie fra
  altoparlante e auricolare; su iPhone a schermo bloccato può cadere. Con Despia
  si riguardano.
- ⚠️ Il tempo reale non manda i testi lunghi NON cambiati (le colonne TOAST): in
  un aggiornamento `offerta` può mancare. Vale solo quella appena scritta; il
  resto si rilegge dal database.
- `TelefonoIcon` è provvisoria: aspetta il disegno di Tommaso.
- **Informativa 0.9.4** (24 dicembre): chiamate e Cloudflare, da parte, proposte,
  la risposta automatica, e due cose vere dal 14 dicembre e mai scritte (il
  registro degli avvii, la copia dei file nel service worker). I PDF ora li fa
  `node brand/legale/pdf.mjs privacy`.
- **Prove**: `db/prova-chiamate.mjs` (57 casi, due giri); `fluido/chiamate.mjs`
  (54): due pagine di Chrome col microfono finto, il database vero in PGlite e
  un ponte TURN fatto in casa (`ponte.mjs`, `giu = true` = la rete cade).
  `BANCO_DIR` = una cartella di build tutta sua: due sessioni sulla stessa
  cartella non si pestano. ⚠️ Non provate ancora su telefoni veri né col ponte
  vero di Cloudflare.
