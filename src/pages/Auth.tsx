import { useState, useEffect } from 'react';
import { consumaSaltoSplash, saltaProssimoSplash } from "@/lib/splash";
import { SceltaTipoEmployer } from "@/components/auth/SceltaTipoEmployer";
import { CampoPassword } from "@/components/auth/CampoPassword";
import { CampoMaggiorenne } from "@/components/auth/CampoMaggiorenne";
import { controllaEta, controllaPasswordNuova, MESSAGGIO_MINORENNE, PASSWORD_MINIMA, salvaRiservati, testiEmployer, type TipoEmployer } from "@/lib/registrazione";
import { TesseraRuolo } from "@/components/auth/TesseraRuolo";
import { srcLogo } from "@/lib/gerarchia";
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { useAuth } from '@/hooks/useAuth';
import { useUser } from '@/contexts/UserContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NeighborhoodSelect } from '@/components/ui/NeighborhoodSelect';
import { MailIcon, AnnunciIcon, ProfiloIcon, MappaIcon, FrecciaDestraIcon } from '@/components/icons/uiIcons';
import { GenericoIcon } from '@/components/icons/roleIcons';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { doveMandare } from '@/lib/percorsoAccesso';
import { messaggioErrorePassword, recuperoInCorso } from '@/lib/recuperoPassword';
import { CartaCard } from "@/components/ui/CartaCard";
import { Ventose } from "@/components/ui/Ventose";
import { conQuartiereRiservato } from "@/lib/quartiereWorker";
import { CaselleDocumenti } from "@/components/legale/CaselleDocumenti";
import { SchedaDocumento, type DaLeggere } from "@/components/legale/SchedaDocumento";
import { registraDocumenti, vociRegistrazione } from "@/hooks/useDocumenti";
import { inVigoreOggi } from "@/legale/versioni";

type UserRole = 'worker' | 'employer';
type Social = 'google' | 'apple';

/* I marchi vanno riprodotti come sono: Google e Apple hanno linee guida
   precise sui loro loghi, e ridisegnarli nel nostro stile hand-drawn sarebbe
   un uso scorretto. Sono le uniche due icone dell'app a non essere nostre. */
const LogoGoogle = () => (
  <svg viewBox="0 0 48 48" className="w-5 h-5" aria-hidden>
    <path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-2.8-.4-4H24v7.3h12.1c-.2 2-1.6 5-4.5 7l6.9 5.3c4.1-3.8 6.6-9.4 6.6-15.6z" />
    <path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.3l-6.9-5.3c-1.9 1.3-4.4 2.2-7.6 2.2-5.8 0-10.7-3.8-12.5-9.1l-7.1 5.5C8 41.4 15.4 46 24 46z" />
    <path fill="#FBBC05" d="M11.5 28.5c-.5-1.4-.7-2.9-.7-4.5s.3-3.1.7-4.5l-7.1-5.5C2.9 17 2 20.4 2 24s.9 7 2.4 10z" />
    <path fill="#EA4335" d="M24 10.6c3.2 0 5.4 1.4 6.7 2.6l6.1-6C33 3.9 29.9 2 24 2 15.4 2 8 6.6 4.4 14l7.1 5.5c1.8-5.3 6.7-8.9 12.5-8.9z" />
  </svg>
);

const LogoApple = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden>
    <path d="M16.4 12.8c0-2.4 2-3.6 2.1-3.6-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.1-.8-1.6 0-3.1.9-3.9 2.4-1.7 2.9-.4 7.2 1.2 9.6.8 1.2 1.7 2.4 3 2.4 1.2 0 1.6-.8 3.1-.8 1.4 0 1.8.8 3.1.8 1.3 0 2.1-1.2 2.9-2.3.9-1.3 1.3-2.6 1.3-2.7-.1 0-2.5-1-2.5-3.8zM14 5.6c.7-.8 1.1-2 1-3.1-1 0-2.2.7-2.9 1.5-.6.7-1.2 1.9-1 3 1.1.1 2.2-.6 2.9-1.4z" />
  </svg>
);

const emailSchema = z.string().trim().email('Email non valida').max(255, 'Email troppo lunga');
const nameSchema = z.string().trim().max(100, 'Nome troppo lungo').optional();

// Theme configuration for each role
const roleThemes = {
  worker: {
    bg: 'bg-accent/50',
    primary: 'bg-primary',
    primaryHover: 'hover:bg-primary/90',
    text: 'text-primary',
    border: 'border-primary',
    ring: 'ring-primary',
    cardSelected: 'bg-primary/10 ring-2 ring-primary',
    iconBg: 'bg-primary text-primary-foreground',
    inputFocus: 'focus:ring-primary focus:border-primary',
  },
  employer: {
    bg: 'bg-employer-50',
    primary: 'bg-employer-700',
    primaryHover: 'hover:bg-employer-800',
    text: 'text-employer',
    border: 'border-employer',
    ring: 'ring-employer',
    cardSelected: 'bg-employer/10 ring-2 ring-employer',
    iconBg: 'bg-employer-700 text-employer-foreground',
    inputFocus: 'focus:ring-employer focus:border-employer',
  },
  neutral: {
    bg: 'bg-background',
    primary: 'bg-primary',
    primaryHover: 'hover:opacity-90',
    text: 'text-foreground',
    border: 'border-muted',
    ring: 'ring-muted',
    cardSelected: '',
    iconBg: 'bg-muted',
    inputFocus: 'focus:ring-ring',
  }
};

const Auth = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, loading: authLoading, signUp, signIn } = useAuth();
  const { refetch: refetchProfile } = useUser();
  
  const [isLogin, setIsLogin] = useState(true);
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [address, setAddress] = useState('');
  // Chi offre lavoro: attività o privato (24 ottobre). Il worker: età.
  const [tipoEmployer, setTipoEmployer] = useState<TipoEmployer | null>(null);
  const [nascita, setNascita] = useState('');
  const [maggiorenne, setMaggiorenne] = useState(false);
  // Termini d'uso e, per le attività, le clausole (3 dicembre).
  const [termini, setTermini] = useState(false);
  const [clausole, setClausole] = useState(false);
  const [leggi, setLeggi] = useState<DaLeggere | null>(null);
  const [loading, setLoading] = useState(false);
  const [social, setSocial] = useState<Social | null>(null);
  const [errors, setErrors] = useState<{ email?: string; password?: string; name?: string; role?: string; neighborhood?: string; address?: string; tipo?: string; nascita?: string; conferma?: string; termini?: string; clausole?: string }>({});
  const privato = selectedRole === 'employer' && tipoEmployer === 'privato';
  const attivita = selectedRole === 'employer' && tipoEmployer === 'attivita';
  const testi = testiEmployer(tipoEmployer);

  // Get current theme based on selected role
  const currentTheme = selectedRole ? roleThemes[selectedRole] : roleThemes.neutral;

  /* Qui il ruolo non arriva ancora da UserContext — il profilo non esiste —
     quindi lo scriviamo noi sull'elemento radice appena viene scelto. Cosi'
     seguono anche i token che non passano dal tema JS: fondo dei campi,
     anello di focus, hover dei bottoni. Senza, scegliendo "Offro impiego" la
     pagina diventava blu ma i campi restavano arancioni. */
  useEffect(() => {
    if (selectedRole) {
      // Registrazione: il ruolo lo sta scegliendo qui, e il profilo non
      // esiste ancora, quindi UserContext non puo' saperlo.
      document.documentElement.dataset.ruolo = selectedRole;
    } else if (!user) {
      // Accesso a sessione chiusa: nessun ruolo scelto, quindi si torna al
      // neutro (arancione). Serve perche' il ruolo resta scritto sulla radice
      // fra una sessione e l'altra — chi era employer si ritrovava la
      // schermata di accesso coi campi blu.
      document.documentElement.dataset.ruolo = 'worker';
    }
    // ⚠️ Il terzo caso — sessione APERTA e nessun ruolo scelto qui, cioe' il
    // ritorno da Google — non scrive NIENTE di proposito. Prima il fallback
    // era `?? "worker"` e sovrascriveva il ruolo vero; siccome UserContext
    // riscrive solo QUANDO IL RUOLO CAMBIA, e il ruolo non era cambiato,
    // nessuno lo rimetteva a posto per tutta la sessione.
  }, [selectedRole, user]);

  useEffect(() => {
    const checkOnboarding = async () => {
      if (user && !authLoading) {
        if (recuperoInCorso()) {
          navigate('/reimposta-password', { replace: true });
          return;
        }
        // ⚠️ .maybeSingle() e non .single(): chi entra con Google o Apple NON
        // ha ancora una riga in `profiles`, e .single() su zero righe fa
        // rispondere 406 a PostgREST. E' lo stesso inciampo dello storico
        // candidature (vedi CLAUDE.md).
        const { data: letto } = await supabase
          .from('profiles')
          .select('is_onboarded, role, neighborhood')
          .eq('id', user.id)
          .maybeSingle();
        // Il quartiere di un worker sta nei dati riservati (lib/quartiereWorker):
        // senza, chi arriva da Google tornerebbe alla scelta del ruolo.
        const profile = await conQuartiereRiservato(user.id, letto);

        // La regola sta in lib/percorsoAccesso.ts, che e' la sorgente unica:
        // la usa anche ProtectedRoute per chi non passa di qui.
        const destinazione = doveMandare(user, profile);

        // Diagnostica di sviluppo: senza, "non funziona" resta un'ipotesi.
        // Dice cosa e' stato letto e cosa e' stato deciso, in una riga.
        if (import.meta.env.DEV) {
          console.log('[Politask] accesso →', destinazione, {
            provider: user.app_metadata?.provider,
            ruolo: profile?.role ?? '(nessun profilo)',
            quartiere: profile?.neighborhood ?? null,
            profiloCompletato: profile?.is_onboarded ?? null,
          });
        }

        if (destinazione) navigate(destinazione);
      }
    };
    
    checkOnboarding();
  }, [user, authLoading, navigate]);

  /**
   * Con OAuth non esistono "accedi" e "registrati" separati: e' una chiamata
   * sola, e Supabase crea l'utente se non c'e' gia'. Chi torna entra, chi e'
   * nuovo si ritrova senza riga in `profiles` e viene mandato a /scegli-ruolo
   * dallo smistamento qui sopra.
   *
   * ⚠️ Si usa `supabase.auth.signInWithOAuth` e NON l'helper di Lovable
   * (`src/integrations/lovable`). Due motivi, tutti e due verificati sul
   * campo:
   *
   *   1. l'helper porta il browser su `/~oauth/initiate`, che e' un endpoint
   *      dei server di Lovable: in sviluppo locale quel percorso non esiste e
   *      si finisce su una 404 dopo un accesso andato a buon fine;
   *   2. quel giro passa da `oauth.lovable.app`, quindi durante l'accesso
   *      l'utente vede un dominio Lovable. In un prodotto che deve sembrare
   *      suo, non va.
   *
   * Con la chiamata diretta il percorso e' app → Google → il nostro Supabase
   * → app. Nessun dominio di terzi.
   *
   * ⚠️ Stessa ragione per cui in Lovable va scelto "Your own credentials" e
   * non "Managed by Lovable": con le credenziali di Lovable, nella schermata
   * di consenso Google mostra il nome di LOVABLE, non Politask.
   *
   * ⚠️ Non funziona finche' non lo configuri: vedi
   * brand/POLITASK-guida-accesso-social.md.
   */
  const accediCon = async (provider: Social) => {
    setSocial(provider);
    // Il ritorno da Google o Apple ricarica l'app: non è un'apertura.
    saltaProssimoSplash();
    try {
      const result = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: `${window.location.origin}/auth` },
      });

      if (result.error) {
        consumaSaltoSplash(); // nessun ritorno da Google: il segno non serve più
        console.error(`Errore accesso ${provider}:`, result.error);
        const messaggio = String(result.error.message ?? '');
        toast.error(
          messaggio.includes('not enabled') || messaggio.includes('not configured')
            ? `Accesso con ${provider === 'google' ? 'Google' : 'Apple'} non ancora attivo`
            : 'Accesso non riuscito. Riprova.',
          { duration: 2300 }
        );
        setSocial(null);
        return;
      }

      // Se e' andata, il browser sta gia' uscendo dalla pagina verso Google:
      // non si spegne il caricamento, se no il bottone lampeggia un istante
      // prima che la pagina cambi.
    } catch (err) {
      console.error(`Errore accesso ${provider}:`, err);
      toast.error('Accesso non riuscito. Riprova.', { duration: 2300 });
      setSocial(null);
    }
  };

  const validateForm = (): boolean => {
    const newErrors: typeof errors = {};

    const emailResult = emailSchema.safeParse(email);
    if (!emailResult.success) {
      newErrors.email = emailResult.error.errors[0].message;
    }

    // Per ENTRARE basta che ci sia (chi si è iscritto con 6 caratteri deve
    // poter ancora accedere); per ISCRIVERSI almeno 8 (lib/registrazione.ts).
    if (isLogin) {
      if (!password) newErrors.password = 'Inserisci la password';
    } else {
      const erroreNuova = controllaPasswordNuova(password);
      if (erroreNuova) newErrors.password = erroreNuova;
    }

    if (!isLogin) {
      if (!selectedRole) {
        newErrors.role = 'Seleziona un ruolo';
      }
      
      if (fullName) {
        const nameResult = nameSchema.safeParse(fullName);
        if (!nameResult.success) {
          newErrors.name = nameResult.error.errors[0].message;
        }
      }

      // Neighborhood required for both roles
      if (!neighborhood) {
        newErrors.neighborhood = 'Seleziona il tuo quartiere';
      }

      if (selectedRole === 'employer' && !tipoEmployer) {
        newErrors.tipo = 'Scegli se sei un\'attività o un privato';
      }

      // L'indirizzo solo per le attività: un privato non lo dà mai.
      if (selectedRole === 'employer' && tipoEmployer === 'attivita' && !address.trim()) {
        newErrors.address = 'Inserisci l\'indirizzo della tua attività';
      }

      // L'età a TUTTI (1° dicembre, Termini art. 3.1), non solo ai worker.
      if (selectedRole === 'worker' || (selectedRole === 'employer' && tipoEmployer)) {
        Object.assign(newErrors, controllaEta(nascita, maggiorenne));
      }

      // I Termini a tutti, le clausole alle attività (3 dicembre).
      if (!termini) newErrors.termini = 'Per registrarti accetta i Termini d\'uso';
      if (attivita && !clausole) newErrors.clausole = 'Per le attività serve anche questa approvazione';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  /* «Password dimenticata?»: un'email con un link a /reimposta-password.
     La risposta è la stessa che l'email esista o no: dire «non c'è nessun
     account con questa email» farebbe scoprire chi è iscritto. */
  const [invioRecupero, setInvioRecupero] = useState(false);
  const chiediNuovaPassword = async () => {
    const ok = emailSchema.safeParse(email);
    if (!ok.success) {
      setErrors((e) => ({ ...e, email: 'Scrivi qui sopra la tua email, poi tocca di nuovo' }));
      return;
    }
    setInvioRecupero(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reimposta-password`,
    });
    setInvioRecupero(false);
    if (error && /rate|seconds/i.test(error.message)) {
      toast.error('Hai già chiesto un link da poco: aspetta un minuto e riprova', { duration: 3000 });
      return;
    }
    toast.success('Se c\'è un account con questa email, ti abbiamo mandato un link per scegliere una nuova password', { duration: 4000 });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setLoading(true);

    try {
      if (isLogin) {
        const { error } = await signIn(email, password);
        if (error) {
          if (error.message.includes('Invalid login credentials')) {
            toast.error('Email o password non corretti', { duration: 1500 });
          } else {
            toast.error(error.message, { duration: 1500 });
          }
        } else {
          toast.success('Bentornato!', { duration: 1500 });
        }
      } else {
        if (!selectedRole) {
          toast.error('Seleziona un ruolo');
          setLoading(false);
          return;
        }

        const { error, data } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/`,
            data: {
              role: selectedRole,
              full_name: fullName,
            }
          }
        });
        
        if (error) {
          if (error.message.includes('already registered')) {
            toast.error('Email già registrata.', { duration: 1500 });
          } else {
            toast.error(messaggioErrorePassword(error) ?? error.message, { duration: 3000 });
          }
        } else if (data.user) {
          const profileData: {
            id: string;
            role: 'worker' | 'employer';
            full_name: string | null;
            neighborhood: string | null;
            address_text: string | null;
            tipo_employer: TipoEmployer | null;
            is_onboarded: boolean;
          } = {
            id: data.user.id,
            role: selectedRole,
            full_name: fullName || null,
            neighborhood: neighborhood || null,
            address_text: selectedRole === 'employer' && !privato ? address.trim() || null : null,
            tipo_employer: selectedRole === 'employer' ? tipoEmployer : null,
            is_onboarded: false,
          };

          const { error: profileError } = await supabase
            .from('profiles')
            .upsert(profileData, { onConflict: 'id' });

          if (profileError) {
            console.error('Error creating profile:', profileError);
            toast.error('Errore nella creazione del profilo. Riprova.', { duration: 2300 });
            setLoading(false);
            return;
          }

          // La data di nascita sta nei dati RISERVATI (la legge solo lui).
          // Di tutti, non solo dei worker (Termini, art. 3.1).
          try {
            await salvaRiservati(data.user.id, {
              data_nascita: nascita,
              maggiorenne_confermato_il: new Date().toISOString(),
            });
          } catch (err) {
            const minorenne = String((err as { message?: string })?.message).includes('minorenne');
            toast.error(minorenne ? MESSAGGIO_MINORENNE : 'Errore nel salvataggio. Riprova.', { duration: 3000 });
            setLoading(false);
            return;
          }

          // Il registro dei Termini accettati e dell'informativa mostrata.
          // Se non riesce non si ferma niente: li chiederà la schermata dei
          // Termini a profilo completo (components/legale/CancelloDocumenti).
          try {
            await registraDocumenti(vociRegistrazione(attivita));
          } catch (err) {
            console.error('[Politask] accettazione dei Termini non registrata', err);
          }

          toast.success('Benvenuto! Reindirizzamento...', { duration: 800 });
          
          setTimeout(() => {
            // Un passaggio della registrazione, non un'apertura: niente splash.
            saltaProssimoSplash();
            window.location.replace('/onboarding');
          }, 800);
          
          return;
        }
      }
    } catch (err) {
      console.error('Signup error:', err);
      toast.error('Si è verificato un errore. Riprova.');
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Ventose className="w-8 h-8 text-secondary" />
      </div>
    );
  }

  return (
    <div 
      className={cn(
        "fixed inset-0 flex flex-col overflow-y-auto px-4 pt-[calc(1.25rem+env(safe-area-inset-top,0px))] pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] transition-colors duration-700 ease-in-out",
        !isLogin && selectedRole ? currentTheme.bg : 'bg-background'
      )}
      style={{ 
        touchAction: 'pan-y',
        WebkitOverflowScrolling: 'touch',
        overscrollBehavior: 'auto'
      }}
    >
      {/* `my-auto` in una colonna che scorre: centrata in verticale quando
          ci sta (l'accesso), dall'alto e scorrevole quando è più lunga (la
          registrazione). `justify-center` taglierebbe la cima (3 dicembre:
          sull'iPhone l'accesso «spostato in alto»). */}
      <div className="w-full max-w-md mx-auto my-auto">
        {/* Logo & Title */}
        <div className="text-center mb-6 animate-fade-in">
          <img
            src={srcLogo(selectedRole === 'employer')}
            alt="Politask"
            className={cn("h-20 w-auto mx-auto transition-all duration-500", !isLogin && "mb-3")}
          />
          {!isLogin && (
            <h1 className="titolo-vuoto">Crea il tuo account</h1>
          )}
        </div>

        {/* Main Card */}
        <CartaCard seme="accesso" className="px-8 py-7 animate-scale-in">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Role Selection (only for signup) */}
            {!isLogin && (
              <div className="space-y-3">
                <label className="text-sm font-medium text-foreground">Chi sei?</label>
                {errors.role && <p className="text-xs text-destructive">{errors.role}</p>}
                <div className="grid grid-cols-2 gap-3">
                  {/* Le tessere dei ruoli: componente unico con Scegli ruolo
                      (auth/TesseraRuolo), contorno disegnato e puntina. */}
                  <TesseraRuolo
                    ruolo="worker"
                    scelto={selectedRole === 'worker'}
                    onScegli={() => setSelectedRole('worker')}
                    icona={GenericoIcon}
                    titolo="Cerco impiego"
                    sotto="Sono uno studente"
                  />
                  <TesseraRuolo
                    ruolo="employer"
                    scelto={selectedRole === 'employer'}
                    onScegli={() => setSelectedRole('employer')}
                    icona={AnnunciIcon}
                    titolo="Offro impiego"
                    sotto="Privato o attività"
                  />
                </div>
                {selectedRole === 'employer' && (
                  <SceltaTipoEmployer valore={tipoEmployer} onScegli={setTipoEmployer} errore={errors.tipo} />
                )}
              </div>
            )}

            {/* Full Name (only for signup) */}
            {!isLogin && (
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">
                  {selectedRole === 'employer' ? testi.nome : 'Nome completo'}
                </label>
                <div className="relative">
                  <ProfiloIcon className="absolute left-4 top-1/2 -translate-y-1/2 z-10 w-5 h-5 text-muted-foreground" />
                  <Input
                    type="text"
                    placeholder=""
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className={cn(
                      "pl-12",
                      selectedRole === 'worker' && "focus:ring-2 focus:ring-primary",
                      selectedRole === 'employer' && "focus:ring-2 focus:ring-employer",
                      !selectedRole && "focus:ring-2 focus:ring-ring"
                    )}
                  />
                </div>
                {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
              </div>
            )}

            {/* Neighborhood (for both roles during signup) */}
            {!isLogin && selectedRole && (
              <div className="space-y-2 animate-fade-in">
                <label className="text-sm font-medium text-foreground">
                  {selectedRole === 'employer' ? testi.zona : 'In che zona abiti?'} <span className="text-destructive">*</span>
                </label>
                <NeighborhoodSelect
                  value={neighborhood}
                  onValueChange={setNeighborhood}
                  placeholder="Seleziona quartiere"
                  variant={selectedRole === 'employer' ? 'employer' : 'default'}
                  error={!!errors.neighborhood}
                />
                {errors.neighborhood && <p className="text-xs text-destructive">{errors.neighborhood}</p>}
              </div>
            )}

            {/* Worker: data di nascita e conferma dei 18 anni (24 ottobre). */}
            {!isLogin && selectedRole === 'worker' && (
              <div className="animate-fade-in">
                <CampoMaggiorenne
                  nascita={nascita}
                  onNascita={setNascita}
                  confermato={maggiorenne}
                  onConferma={setMaggiorenne}
                  errori={{ nascita: errors.nascita, conferma: errors.conferma }}
                />
              </div>
            )}

            {/* Address: solo per le ATTIVITÀ. Un privato non dà mai un
                indirizzo: in configurazione sceglie un'area (24 ottobre). */}
            {!isLogin && selectedRole === 'employer' && !privato && (
              <div className="space-y-2 animate-fade-in">
                <label className="text-sm font-medium text-foreground">
                  Indirizzo attività <span className="text-destructive">*</span>
                </label>
                <div className="relative">
                  <MappaIcon className="absolute left-4 top-1/2 -translate-y-1/2 z-10 w-5 h-5 text-muted-foreground" />
                  <Input
                    type="text"
                    placeholder="Via e numero civico"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="pl-12"
                  />
                </div>
                {errors.address && <p className="text-xs text-destructive">{errors.address}</p>}
              </div>
            )}

            {/* Employer: anche loro maggiorenni (1° dicembre, Termini art. 3.1).
                Dopo l'indirizzo: per un'attività è un dato di chi la gestisce. */}
            {!isLogin && selectedRole === 'employer' && tipoEmployer && (
              <div className="animate-fade-in">
                <CampoMaggiorenne
                  nascita={nascita}
                  onNascita={setNascita}
                  confermato={maggiorenne}
                  onConferma={setMaggiorenne}
                  errori={{ nascita: errors.nascita, conferma: errors.conferma }}
                  nota={tipoEmployer === 'attivita' ? "Di chi gestisce l'account: serve solo a confermare che è maggiorenne, non la vede nessuno." : undefined}
                />
              </div>
            )}

            {/* Email */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Email</label>
              <div className="relative">
                <MailIcon className="absolute left-4 top-1/2 -translate-y-1/2 z-10 w-5 h-5 text-muted-foreground" />
                <Input
                  type="email"
                  placeholder=""
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={cn(
                    "pl-12",
                    !isLogin && selectedRole === 'worker' && "focus:ring-2 focus:ring-primary",
                    !isLogin && selectedRole === 'employer' && "focus:ring-2 focus:ring-employer",
                    (isLogin || !selectedRole) && "focus:ring-2 focus:ring-ring"
                  )}
                />
              </div>
              {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
            </div>

            {/* Password */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Password</label>
              <CampoPassword
                value={password}
                onChange={setPassword}
                autoComplete={isLogin ? "current-password" : "new-password"}
                className={cn(
                  !isLogin && selectedRole === 'worker' && "focus:ring-2 focus:ring-primary",
                  !isLogin && selectedRole === 'employer' && "focus:ring-2 focus:ring-employer",
                  (isLogin || !selectedRole) && "focus:ring-2 focus:ring-ring"
                )}
              />
              {errors.password && <p className="text-xs text-destructive">{errors.password}</p>}
              {/* Il recupero della password (26 ottobre): prima non esisteva,
                  e chi la dimenticava perdeva l'account. */}
              {isLogin && (
                <button
                  type="button"
                  onClick={chiediNuovaPassword}
                  disabled={invioRecupero}
                  className="min-h-[44px] text-sm font-medium text-primary-strong transition-opacity active:opacity-60"
                >
                  {invioRecupero ? 'Invio in corso…' : 'Password dimenticata?'}
                </button>
              )}
              {!isLogin && !errors.password && (
                <p className="text-xs text-muted-foreground">Almeno {PASSWORD_MINIMA} caratteri</p>
              )}
            </div>

            {/* Termini e informativa (3 dicembre): subito sopra «Prosegui»,
                l'ultima cosa prima di creare l'account. */}
            {!isLogin && (
              <CaselleDocumenti
                attivita={attivita}
                termini={termini}
                onTermini={setTermini}
                clausole={clausole}
                onClausole={setClausole}
                errori={{ termini: errors.termini, clausole: errors.clausole }}
                employer={selectedRole === 'employer'}
              />
            )}

            {/* Submit Button */}
            <Button
              type="submit"
              disabled={loading}
              className={cn(
                "w-full h-14 rounded-xl font-semibold text-lg shadow-md hover:shadow-lg transition-all duration-500 touch-feedback",
                !isLogin && selectedRole === 'worker' && "bg-primary hover:bg-primary/90 text-primary-foreground",
                !isLogin && selectedRole === 'employer' && "bg-employer-700 hover:bg-employer-800 text-employer-foreground",
                (isLogin || !selectedRole) && "bg-primary text-primary-foreground"
              )}
            >
              {loading ? (
                <Ventose className="w-5 h-5" />
              ) : (
                <>
                  {isLogin ? 'Accedi' : 'Prosegui'}
                  <FrecciaDestraIcon className="w-5 h-5 ml-2" />
                </>
              )}
            </Button>
          </form>

          {/* ---- Accesso con Google / Apple ----
              Con OAuth entrare e iscriversi sono la STESSA cosa: Supabase crea
              l'utente se non c'e'. La differenza la fa il profilo — se manca,
              lo smistamento qui sopra manda a /scegli-ruolo.
              Stanno sotto al modulo e non sopra: chi ha gia' un account con
              password lo usa, e mettere i social in cima spinge le persone a
              crearsi un secondo accesso per lo stesso indirizzo. */}
          <div className="mt-5">
            <div className="flex items-center gap-3">
              {/* La linea disegnata (sottile), non il filo CSS da 1 px (Atlante, 17 novembre). */}
              <span aria-hidden="true" className="linea-divisoria-sottile h-0 flex-1" />
              <span className="text-xs text-muted-foreground">oppure</span>
              <span aria-hidden="true" className="linea-divisoria-sottile h-0 flex-1" />
            </div>

            {/* Google e Apple SENZA contorno, come sono sempre stati a schermo:
                `ghost`, non `outline`. Il 23 ottobre il contorno disegnato è
                diventato di serie sugli `outline` e qui è comparso senza che
                nessuno l'avesse chiesto (Tommaso). La sagoma resta per l'hover. */}
            <div className="mt-4 space-y-1">
              <Button
                type="button"
                variant="ghost"
                size="lg"
                onClick={() => accediCon('google')}
                disabled={!!social}
                className="w-full font-medium sagoma-btn sagoma-btn-lg rounded-full"
              >
                {social === 'google' ? (
                  <Ventose className="w-5 h-5" />
                ) : (
                  <>
                    <LogoGoogle />
                    Continua con Google
                  </>
                )}
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="lg"
                onClick={() => accediCon('apple')}
                disabled={!!social}
                className="w-full font-medium sagoma-btn sagoma-btn-lg rounded-full"
              >
                {social === 'apple' ? (
                  <Ventose className="w-5 h-5" />
                ) : (
                  <>
                    <LogoApple />
                    Continua con Apple
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Toggle Login/Signup */}
          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => {
                setIsLogin(!isLogin);
                setErrors({});
                setSelectedRole(null);
                setNeighborhood('');
                setAddress('');
                setTermini(false);
                setClausole(false);
              }}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors transition-opacity active:opacity-60"
            >
              {isLogin ? (
                <>Non hai un account? <span className="text-secondary font-medium">Registrati</span></>
              ) : (
                <>Hai già un account? <span className={cn(
                  "font-medium transition-colors duration-500",
                  selectedRole === 'employer' ? 'text-employer' : 'text-secondary'
                )}>Accedi</span></>
              )}
            </button>
          </div>
        </CartaCard>

        {/* Qui c'era «Lavoretti per studenti, a Genova»: tolta (Tommaso,
            Atlante 17 novembre). Al suo posto verrà qualcosa di disegnato. */}

        {/* Termini e informativa leggibili anche da chi entra soltanto
            (3 dicembre): in registrazione stanno già accanto alle caselle. */}
        {isLogin && (
          <div className="mt-1 flex items-center justify-center gap-1 text-xs text-muted-foreground">
            <button
              type="button"
              onClick={() => setLeggi({ documento: 'termini', versione: inVigoreOggi('termini')?.versione ?? '' })}
              className="min-h-[44px] px-2 transition-opacity active:opacity-60"
            >
              Termini d'uso
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setLeggi({ documento: 'privacy', versione: inVigoreOggi('privacy')?.versione ?? '' })}
              className="min-h-[44px] px-2 transition-opacity active:opacity-60"
            >
              Informativa privacy
            </button>
          </div>
        )}
        <SchedaDocumento leggi={leggi} onChiudi={() => setLeggi(null)} />
      </div>
    </div>
  );
};

export default Auth;
