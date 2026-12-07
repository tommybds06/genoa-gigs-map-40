import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
// Le icone accanto alle etichette, come nella configurazione del profilo
// (Atlante, 44-2: in Modifica profilo non c'erano).
import { SalvaIcon, ProfiloIcon, MappaIcon, PennaIcon, SearchIcon, StoricoLavoriIcon, InstagramIcon, GloboIcon, HashtagIcon } from "@/components/icons/uiIcons";
import { useAuth } from "@/hooks/useAuth";
import { useUser } from "@/contexts/UserContext";
import { useAppTheme } from "@/hooks/useAppTheme";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { NeighborhoodSelect } from "@/components/ui/NeighborhoodSelect";
import { quartiereVicino } from "@/lib/quartiere";
import { timbra } from "@/lib/timbro";
import { PhotoGalleryManager } from "@/components/profile/PhotoGalleryManager";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { TesseraIndietro } from "@/components/ui/Tessera";
import type { SocialLinks } from "@/contexts/UserContext";
import { etichettaInstagram, leggiSocial } from "@/lib/social";
import { MESSAGGI_PARTITA_IVA, RAGGIO_AREA, salvaRiservati, verificaPartitaIva } from "@/lib/registrazione";
import { AreaPicker } from "@/components/onboarding/AreaPicker";
import { VerificaIdentita } from "@/components/profile/VerificaIdentita";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Ventose } from "@/components/ui/Ventose";
import { conQuartiereRiservato } from "@/lib/quartiereWorker";

const EditProfile = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { profile, refetch } = useUser();
  const { theme, isEmployer } = useAppTheme();
  // Privato (24 ottobre): niente indirizzo, testi suoi, verifica d'identità.
  const privato = isEmployer && profile?.tipo_employer === "privato";
  const [partitaIva, setPartitaIva] = useState("");
  const [verificaInCorso, setVerificaInCorso] = useState(false);
  // La partita IVA già data sta nei dati riservati (la legge solo lui).
  useQuery({
    queryKey: ["riservati", user?.id],
    enabled: !!user?.id && isEmployer && !privato,
    queryFn: async () => {
      const { data } = await supabase.from("profili_riservati").select("partita_iva").eq("id", user!.id).maybeSingle();
      if (data?.partita_iva) setPartitaIva(data.partita_iva);
      return data ?? null;
    },
  });
  const verifica = async () => {
    setVerificaInCorso(true);
    const esito = await verificaPartitaIva(partitaIva);
    setVerificaInCorso(false);
    // Verificata: un timbro (un traguardo, una volta sola). Il resto: toast.
    if (esito === "valida") timbra("verifica", "Attività verificata");
    else toast.error(MESSAGGI_PARTITA_IVA[esito], { duration: 3000 });
    if (esito === "valida" || esito === "non_valida") await refetch();
  };
  const queryClient = useQueryClient();

  /* LA ZONA DEL PRIVATO (7 dicembre): si cambia anche da qui, non solo in
     configurazione. Il centro vero e lo spostamento casuale stanno nei dati
     riservati (li legge solo lui). Gli annunci già pubblicati restano dove
     sono: lo decide il database (`20261207140000_annunci_del_privato_fermi`),
     la zona nuova vale per i prossimi. */
  const [areaLat, setAreaLat] = useState<number | null>(null);
  const [areaLng, setAreaLng] = useState<number | null>(null);
  const { data: areaSalvata } = useQuery({
    queryKey: ["riservati-area", user?.id],
    enabled: !!user?.id && privato,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profili_riservati")
        .select("area_lat, area_lng, spostamento_nord_m, spostamento_est_m")
        .eq("id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data ?? null;
    },
  });
  useEffect(() => {
    if (!areaSalvata) return;
    setAreaLat(areaSalvata.area_lat);
    setAreaLng(areaSalvata.area_lng);
  }, [areaSalvata]);
  const areaCambiata =
    privato && areaLat !== null && areaLng !== null &&
    (areaLat !== areaSalvata?.area_lat || areaLng !== areaSalvata?.area_lng);
  /* Il quartiere lo decide il centro che VEDONO gli altri (quello spostato,
     `quartiere_profilo`): mentre si sposta il cerchio lo si calcola uguale,
     con lo stesso spostamento, così il campo cambia subito ed è quello vero. */
  const centroPubblico =
    privato && areaLat !== null && areaLng !== null &&
    areaSalvata?.spostamento_nord_m != null && areaSalvata?.spostamento_est_m != null
      ? {
          lat: areaLat + areaSalvata.spostamento_nord_m / 111320,
          lng: areaLng + areaSalvata.spostamento_est_m / (111320 * Math.cos((areaLat * Math.PI) / 180)),
        }
      : null;
  
  const [fullName, setFullName] = useState("");
  const [bio, setBio] = useState("");
  const [addressText, setAddressText] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [lookingFor, setLookingFor] = useState("");
  const [experience, setExperience] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  const [instagram, setInstagram] = useState("");
  const [website, setWebsite] = useState("");
  const [erroriSocial, setErroriSocial] = useState<{ instagram?: string; website?: string }>({});

  // Fetch current profile data with reduced stale time
  const { data: profileData, isLoading } = useQuery({
    queryKey: ["profile", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();
      
      if (error) throw error;
      // Il quartiere di un worker sta nei dati riservati (lib/quartiereWorker).
      return conQuartiereRiservato(user.id, data);
    },
    enabled: !!user?.id,
    staleTime: 1000 * 30, // 30 seconds for faster profile updates
    refetchOnMount: true,
  });

  // Initialize form with profile data
  useEffect(() => {
    if (profileData) {
      setFullName(profileData.full_name || "");
      setBio(profileData.bio || "");
      setAddressText(profileData.address_text || "");
      setNeighborhood((profileData as { neighborhood?: string }).neighborhood || "");
      setLookingFor(profileData.looking_for || "");
      setExperience(profileData.experience || "");
      setPhotos(profileData.photos || []);
      const social = profileData.social_links as SocialLinks | null;
      setInstagram(social?.instagram ? etichettaInstagram(social.instagram) : "");
      setWebsite(social?.website || "");
    }
  }, [profileData]);

  const quartiereDalPin = centroPubblico
    ? quartiereVicino(centroPubblico.lat, centroPubblico.lng)
    : isEmployer && profileData?.lat != null && profileData?.lng != null
      ? quartiereVicino(profileData.lat, profileData.lng)
      : null;

  const handleBack = () => {
    navigate(-1);
  };

  const handleSave = async () => {
    if (!user?.id) return;

    const social = leggiSocial(instagram, website);
    setErroriSocial(social.errori);
    if (!social.valido) {
      toast.error("Controlla i link social");
      return;
    }

    setIsSaving(true);
    
    try {
      // Prima la zona: il database sposta il profilo (e il suo quartiere).
      if (areaCambiata) {
        await salvaRiservati(user.id, { area_lat: areaLat!, area_lng: areaLng!, area_raggio: RAGGIO_AREA });
        await queryClient.invalidateQueries({ queryKey: ["riservati-area"] });
      }

      const updateData: Record<string, unknown> = {
        full_name: fullName.trim(),
        bio: bio.trim(),
        // Un privato non ha indirizzo (24 ottobre).
        address_text: privato ? null : addressText.trim(),
        neighborhood: quartiereDalPin ?? (neighborhood || null),
        photos: photos,
        social_links: social.valori,
      };

      // Add role-specific fields
      if (isEmployer) {
        updateData.looking_for = lookingFor.trim();
      } else {
        updateData.experience = experience.trim();
      }

      const { error } = await supabase
        .from("profiles")
        .update(updateData)
        .eq("id", user.id);

      if (error) throw error;

      // Invalidate cache and refetch
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
      await refetch();
      
      toast.success("Profilo aggiornato con successo!", { duration: 1500 });
      navigate(-1);
    } catch (error) {
      console.error("Save error:", error);
      toast.error("Errore durante il salvataggio");
    } finally {
      setIsSaving(false);
    }
  };

  const inputBorderClasses = isEmployer
    ? "focus-visible:ring-employer border-employer/20"
    : "focus-visible:ring-primary border-primary/20";

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Ventose className="w-8 h-8 text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      {/* Header */}
      {/* ⚠️ NIENTE `safe-top` qui — e' gia' tornato due volte e schiaccia la
          pagina: imposta `padding-top: env(safe-area-inset-top)`, che nel
          browser vale 0 e, arrivando dopo nel CSS compilato, ANNULLA il
          `pt-4`. La barra di stato dell'iPhone la lascia gia' fuori
          `PageTransition` (1 dicembre, §25.10): qui solo il margine. */}
      <header className="sticky top-0 z-40 bg-background px-4 pt-8 pb-3 linea-sotto-sottile">
        <div className="flex min-h-14 items-center gap-3">
          <TesseraIndietro onClick={handleBack} />
          <h1 className="text-xl font-bold text-foreground">Modifica profilo</h1>
        </div>
      </header>
      <main className="flex-1 px-4 py-6 pb-[calc(6rem+max(env(safe-area-inset-bottom,0px),1rem)-1rem)] overflow-y-auto">
        {/* Photo Gallery Section */}
        <div className="mb-6">
          {user?.id && (
            <PhotoGalleryManager
              photos={photos}
              onPhotosChange={setPhotos}
              userId={user.id}
              isEmployer={isEmployer}
              maxPhotos={10}
            />
          )}
        </div>

        {/* Form Fields */}
        <div className="space-y-5">
          {/* Name Field */}
          <div className="space-y-2">
            <Label htmlFor="fullName" className="text-sm font-medium flex items-center gap-2">
              <ProfiloIcon className="h-4 w-4 shrink-0" />
              {isEmployer && !privato ? "Nome" : "Nome e cognome"}
            </Label>
              <Input
              id="fullName"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={isEmployer && !privato ? "Es. Bar Da Mario" : "Es. Mario Rossi"}
              className={`${inputBorderClasses}`}
            />
          </div>

          {/* Neighborhood Field */}
          <div className="space-y-2">
            <Label className="text-sm font-medium flex items-center gap-2">
              <MappaIcon className="h-4 w-4 shrink-0" />
              Quartiere / Zona
            </Label>
            {/* Chi offre lavoro ha un pin sulla mappa: il quartiere lo dice
                il pin (lo impone anche il database, `quartiere_profilo`).
                Sceglierlo a mano lasciava «Oregina» a un'attività di Albaro,
                e i suoi annunci uscivano col filtro sbagliato (30 novembre). */}
            {quartiereDalPin ? (
              <div className="campo-guscio flex h-12 items-center rounded-xl bg-field px-4">
                <span className="text-[15px] text-foreground">{quartiereDalPin}</span>
                <span className="ml-auto text-[13px] text-ink-soft">
                  {privato ? "dalla tua zona" : "dalla posizione sulla mappa"}
                </span>
              </div>
            ) : (
              <NeighborhoodSelect
                value={neighborhood}
                onValueChange={setNeighborhood}
                placeholder="Seleziona il tuo quartiere"
                variant={isEmployer ? "employer" : "worker"}
              />
            )}
          </div>

          {/* La zona del privato: il cerchio, come in configurazione. */}
          {privato && (
            <div className="space-y-2">
              <Label className="text-sm font-medium flex items-center gap-2">
                <MappaIcon className="h-4 w-4 shrink-0" />
                La tua zona
              </Label>
              <AreaPicker
                lat={areaLat}
                lng={areaLng}
                onChange={(lat, lng) => {
                  setAreaLat(lat);
                  setAreaLng(lng);
                }}
              />
              {/* Come il suggerimento sotto la mappa (AreaPicker): stessa misura. */}
              <p className="text-xs text-muted-foreground">
                Gli annunci già pubblicati restano dove sono: la zona nuova vale per i prossimi.
              </p>
            </div>
          )}

          {/* Address Field - solo per le ATTIVITÀ: un privato non lo dà mai. */}
          {isEmployer && !privato && (
            <div className="space-y-2">
              <Label htmlFor="address" className="text-sm font-medium flex items-center gap-2">
              <MappaIcon className="h-4 w-4 shrink-0" />
                Indirizzo
              </Label>
                <Input
                id="address"
                value={addressText}
                onChange={(e) => setAddressText(e.target.value)}
                placeholder="Es. Via Roma 1"
                className={`${inputBorderClasses}`}
              />
            </div>
          )}

          {/* Bio Field */}
          <div className="space-y-2">
            <Label htmlFor="bio" className="text-sm font-medium flex items-center gap-2">
              <PennaIcon className="h-4 w-4 shrink-0" />
              {isEmployer ? "Descrizione" : "Presentazione"}
            </Label>
              <Textarea
              id="bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder={
                isEmployer 
                  ? privato
                    ? "Racconta chi sei e che tipo di aiuto cerchi di solito..."
                    : "Descrivi la tua attività, cosa fate, orari..." 
                  : "Parlaci di te, delle tue passioni e competenze..."
              }
              rows={4}
              className={`resize-none ${inputBorderClasses}`}
            />
          </div>

          {/* Role-Specific Fields */}
          {isEmployer ? (
            <div className="space-y-2">
              <Label htmlFor="lookingFor" className="text-sm font-medium flex items-center gap-2">
              <SearchIcon className="h-4 w-4 shrink-0" />
                Chi cerco
              </Label>
                <Textarea
                id="lookingFor"
                value={lookingFor}
                onChange={(e) => setLookingFor(e.target.value)}
                placeholder="Descrivi il tipo di lavoratori che cerchi..."
                rows={3}
                className={`resize-none ${inputBorderClasses}`}
              />
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="experience" className="text-sm font-medium flex items-center gap-2">
              <StoricoLavoriIcon className="h-4 w-4 shrink-0" />
                Esperienze
              </Label>
                <Textarea
                id="experience"
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                placeholder="Racconta le tue esperienze lavorative..."
                rows={3}
                className={`resize-none ${inputBorderClasses}`}
              />
            </div>
          )}

          {/* Social: prima si scrivevano solo nell'onboarding, e da lì non si
              potevano più cambiare. Puliti e controllati da `lib/social.ts`. */}
          <div className="space-y-2">
            <Label htmlFor="instagram" className="text-sm font-medium flex items-center gap-2">
              <InstagramIcon className="h-4 w-4 shrink-0" />
              Instagram
            </Label>
            <Input
              id="instagram"
              value={instagram}
              onChange={(e) => setInstagram(e.target.value)}
              placeholder="@tuonome"
              autoCapitalize="none"
              autoCorrect="off"
              className={inputBorderClasses}
            />
            {erroriSocial.instagram && <p className="text-sm text-destructive">{erroriSocial.instagram}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="website" className="text-sm font-medium flex items-center gap-2">
              <GloboIcon className="h-4 w-4 shrink-0" />
              Sito web
            </Label>
            <Input
              id="website"
              type="url"
              inputMode="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder={isEmployer ? "barmario.it" : "iltuosito.it"}
              autoCapitalize="none"
              autoCorrect="off"
              className={inputBorderClasses}
            />
            {erroriSocial.website && <p className="text-sm text-destructive">{erroriSocial.website}</p>}
          </div>

          {/* Le verifiche facoltative, anche dopo la configurazione (24 ottobre). */}
          {isEmployer && (
            <div className="space-y-2 pt-2">
              <Label htmlFor="partita-iva" className="text-sm font-medium flex items-center gap-2">
              <HashtagIcon className="h-4 w-4 shrink-0" />
                {privato ? "Verifica dell'identità" : "Partita IVA"}
              </Label>
              {privato ? (
                <VerificaIdentita verificata={!!profile?.identita_verificata} />
              ) : (
                <>
                  <div className="flex gap-2">
                    <Input
                      id="partita-iva"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="11 cifre"
                      value={partitaIva}
                      onChange={(e) => setPartitaIva(e.target.value)}
                      className={inputBorderClasses}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={verifica}
                      disabled={!partitaIva.trim() || verificaInCorso}
                      className="shrink-0"
                    >
                      {verificaInCorso ? <Ventose className="h-4 w-4" /> : "Verifica"}
                    </Button>
                  </div>
                  {profile?.piva_verificata ? (
                    <StatusBadge stato="attivita_verificata" />
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Facoltativa. Le attività verificate ricevono più candidature.
                    </p>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Sticky Save Button */}
      {/* ⚠️ Era `bg-employer` (il blu PASTELLO) col testo bianco: 3,03:1, la
          regola di §5. `theme.btnFilled` porta fondo e testo in coppia, e
          `size="lg"` accende la sagoma disegnata. Niente `safe-bottom`, che
          azzera il padding dove l'inset vale 0 (§15). */}
      <div className="fixed bottom-0 left-0 right-0 z-20 bg-background px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button
          onClick={handleSave}
          disabled={isSaving}
          size="lg"
          className={`w-full text-base ${theme.btnFilled} ${theme.btnFilledHover}`}
        >
          {isSaving ? (
            <>
              <Ventose className="w-5 h-5 mr-2" />
              Salvataggio...
            </>
          ) : (
            <>
              <SalvaIcon className="w-5 h-5 mr-2" />
              Salva le modifiche
            </>
          )}
        </Button>
      </div>
    </div>
  );
};

export default EditProfile;
