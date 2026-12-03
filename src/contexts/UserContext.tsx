import { createContext, useContext, useState, useEffect, ReactNode, useCallback, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { conQuartiereRiservato } from "@/lib/quartiereWorker";

export type UserRole = "worker" | "employer";

export interface SocialLinks {
  instagram?: string | null;
  website?: string | null;
}

export interface UserProfile {
  id: string;
  full_name: string | null;
  username: string | null;
  bio: string | null;
  avatar_url: string | null;
  role: UserRole;
  xp_points: number;
  level: number;
  tags: string[];
  photos: string[];
  experience: string | null;
  social_links: SocialLinks | null;
  is_onboarded: boolean;
  looking_for: string | null;
  address_text: string | null;
  neighborhood: string | null;
  lat: number | null;
  lng: number | null;
  /** Solo employer: attività (pin preciso) o privato (area). */
  tipo_employer: "attivita" | "privato" | null;
  /** Privato: il raggio dell'area; `lat`/`lng` sono il centro GIÀ spostato. */
  area_raggio: number | null;
  piva_verificata: boolean;
  identita_verificata: boolean;
}

interface UserContextType {
  profile: UserProfile | null;
  role: UserRole;
  isEmployer: boolean;
  isWorker: boolean;
  loading: boolean;
  hasLoaded: boolean;
  updateTags: (tags: string[]) => Promise<void>;
  refetch: () => Promise<void>;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

// Cache the role in sessionStorage to prevent flash
const ROLE_CACHE_KEY = "politask_user_role";

function getCachedRole(): UserRole | null {
  try {
    const cached = sessionStorage.getItem(ROLE_CACHE_KEY);
    if (cached === "worker" || cached === "employer") {
      return cached;
    }
  } catch {
    // sessionStorage might not be available
  }
  return null;
}

function setCachedRole(role: UserRole) {
  try {
    sessionStorage.setItem(ROLE_CACHE_KEY, role);
  } catch {
    // sessionStorage might not be available
  }
}

function clearCachedRole() {
  try {
    sessionStorage.removeItem(ROLE_CACHE_KEY);
  } catch {
    // sessionStorage might not be available
  }
}

export const UserProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  
  // Use cached role for initial render to prevent flash
  const [role, setRole] = useState<UserRole>(() => getCachedRole() || "worker");
  
  // Track if initial fetch is done to prevent re-fetching
  const hasFetched = useRef(false);

  const fetchProfile = useCallback(async () => {
    if (!user) {
      setProfile(null);
      setRole("worker");
      clearCachedRole();
      setLoading(false);
      setHasLoaded(true);
      return;
    }

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        const userProfile: UserProfile = {
          ...data,
          tags: data.tags || [],
          photos: data.photos || [],
          social_links: data.social_links as SocialLinks | null,
          is_onboarded: data.is_onboarded || false,
          looking_for: data.looking_for || null,
          address_text: data.address_text || null,
          neighborhood: data.neighborhood || null,
          lat: data.lat || null,
          lng: data.lng || null,
          tipo_employer: (data.tipo_employer as UserProfile["tipo_employer"]) ?? null,
          area_raggio: data.area_raggio ?? null,
          piva_verificata: !!data.piva_verificata,
          identita_verificata: !!data.identita_verificata,
        };
        
        // Il quartiere di un worker sta nei dati riservati (lib/quartiereWorker).
        const completo = (await conQuartiereRiservato(user.id, userProfile)) ?? userProfile;
        setProfile(completo);
        setRole(completo.role);
        setCachedRole(completo.role);
      } else {
        setProfile(null);
      }
    } catch (error) {
      console.error("Error fetching profile:", error);
    } finally {
      setLoading(false);
      setHasLoaded(true);
    }
  }, [user]);

  // Initial fetch - only once per user change
  useEffect(() => {
    if (hasFetched.current && user) return;
    hasFetched.current = !!user;
    fetchProfile();
  }, [user, fetchProfile]);

  // Listen for auth state changes and invalidate profile cache on sign in.
  //
  // IMPORTANTE (bug del freeze): NON chiamare metodi supabase — né usare await —
  // direttamente dentro il callback di onAuthStateChange. Il client Supabase tiene
  // un lock sull'auth (Web Locks API) mentre esegue il callback; una query supabase
  // qui dentro prova ad acquisire lo stesso lock e va in DEADLOCK, freezando l'app
  // (risolto solo da hard refresh). Si differisce tutto FUORI dal lock con setTimeout(0).
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event) => {
        if (event === 'SIGNED_IN') {
          setTimeout(() => {
            queryClient.invalidateQueries({ queryKey: ['profile'] });
            fetchProfile();
          }, 0);
        } else if (event === 'SIGNED_OUT') {
          clearCachedRole();
          setTimeout(() => {
            queryClient.invalidateQueries({ queryKey: ['profile'] });
          }, 0);
        }
      }
    );

    return () => subscription.unsubscribe();
  }, [queryClient, fetchProfile]);

  // Clear cache on logout
  useEffect(() => {
    if (!user) {
      clearCachedRole();
    }
  }, [user]);

  const updateTags = async (tags: string[]) => {
    if (!user) return;

    try {
      const { error } = await supabase
        .from("profiles")
        .update({ tags })
        .eq("id", user.id);

      if (error) throw error;

      setProfile((prev) => (prev ? { ...prev, tags } : null));
    } catch (error) {
      console.error("Error updating tags:", error);
      throw error;
    }
  };

  const isEmployer = role === "employer";
  const isWorker = role === "worker";

  // Il ruolo finisce anche sull'elemento radice, cosi' il CSS puo' cambiare i
  // token che non passano dal tema JS. Serve per l'anello di focus dei campi:
  // era `ring-primary`, cioe' arancione anche in contesto employer — lo stesso
  // bug del bottone "indietro" arancio, ma su ogni input dell'app.
  // ⚠️ Solo un attributo: NIENTE chiamate supabase qui (vedi il deadlock auth
  // documentato in CLAUDE.md).
  useEffect(() => {
    document.documentElement.dataset.ruolo = role ?? "worker";
  }, [role]);

  return (
    <UserContext.Provider
      value={{
        profile,
        role,
        isEmployer,
        isWorker,
        loading,
        hasLoaded,
        updateTags,
        refetch: fetchProfile,
      }}
    >
      {children}
    </UserContext.Provider>
  );
};

export const useUser = () => {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error("useUser must be used within a UserProvider");
  }
  return context;
};
