import { useState, useEffect, useRef, useCallback } from "react";
import { CHIAVE_RECENSIONI } from "@/hooks/useRecensioni";
import { useAuth } from "@/hooks/useAuth";
import { useDocumentiInPrimoPiano } from "@/hooks/useDocumenti";
import { useUser } from "@/contexts/UserContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { dopoUscita } from "@/components/ui/Cartello";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { StellaIcon, StellaVuotaIcon } from "@/components/icons/uiIcons";
import { toast } from "sonner";
import { timbra } from "@/lib/timbro";
import { EVENTO_RECENSIONE, type PendingReview } from "@/lib/recensione";
import { Ventose } from "@/components/ui/Ventose";


// Session-level tracking to prevent re-showing after skip/close
const skippedApplications = new Set<string>();


export function ReviewPrompt() {
  const { user } = useAuth();
  const { isWorker, hasLoaded } = useUser();
  const queryClient = useQueryClient();
  const [pendingReview, setPendingReview] = useState<PendingReview | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const documenti = useDocumentiInPrimoPiano();
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSkipping, setIsSkipping] = useState(false);
  const isCheckingRef = useRef(false);
  const isMarkingReviewed = useRef(false);

  const checkPendingReviews = useCallback(async () => {
    const userId = user?.id;
    if (!userId || !hasLoaded || !isWorker) return;
    if (isCheckingRef.current) return;

    isCheckingRef.current = true;
    try {
      // Step 1: find a completed, unreviewed application
      const { data: appData, error: appError } = await supabase
        .from("applications")
        .select("id, job_id")
        .eq("applicant_id", userId)
        .eq("status", "completed")
        .eq("is_reviewed", false)
        .limit(1)
        .maybeSingle();

      if (appError) {
        console.error("Error checking pending reviews:", appError);
        return;
      }

      if (!appData) return;
      if (skippedApplications.has(appData.id)) return;

      // Step 2: get job + employer details
      // The job may be closed (removed from map by employer) so we use a left
      // join here. The new RLS policy "Workers can view jobs they applied to"
      // ensures visibility even for closed jobs, but we still fall back to the
      // chat record in case the migration has not been applied yet.
      const { data: jobData } = await supabase
        .from("jobs")
        .select(`
          id,
          title,
          owner_id,
          profiles!inner (
            id,
            full_name
          )
        `)
        .eq("id", appData.job_id)
        .maybeSingle();

      let employerId = "";
      let employerName = "l'attività";
      let jobTitle = "";

      if (jobData) {
        const profile = jobData.profiles as unknown as { id: string; full_name: string | null };
        employerId = jobData.owner_id;
        employerName = profile?.full_name || "l'attività";
        jobTitle = jobData.title;
      } else {
        // Fallback: get employer info from the chat record (always visible to worker)
        const { data: chatData } = await supabase
          .from("chats")
          .select(`
            employer_id,
            employer:profiles!chats_employer_id_fkey (
              id,
              full_name
            )
          `)
          .eq("job_id", appData.job_id)
          .eq("worker_id", userId)
          .maybeSingle();

        if (chatData) {
          const empProfile = chatData.employer as unknown as { id: string; full_name: string | null };
          employerId = chatData.employer_id;
          employerName = empProfile?.full_name || "l'attività";
        }
      }

      setPendingReview({
        applicationId: appData.id,
        jobId: appData.job_id,
        employerId,
        employerName,
        jobTitle,
      });
      // Niente coriandoli (Tommaso, 22 ottobre): una richiesta di recensione
      // non è una festa, e i colori erano quelli Tailwind grezzi di prima.
      setIsOpen(true);
    } catch (error) {
      console.error("Error checking pending reviews:", error);
    } finally {
      isCheckingRef.current = false;
    }
  }, [user?.id, hasLoaded, isWorker]);

  useEffect(() => {
    const apri = (e: Event) => {
      const dettaglio = (e as CustomEvent<PendingReview>).detail;
      if (!dettaglio) return;
      setRating(0);
      setHoverRating(0);
      setComment("");
      setPendingReview(dettaglio);
      setIsOpen(true);
    };
    window.addEventListener(EVENTO_RECENSIONE, apri);
    return () => window.removeEventListener(EVENTO_RECENSIONE, apri);
  }, []);

  // Check for pending reviews on login/profile load
  useEffect(() => {
    if (user?.id && hasLoaded && isWorker) {
      checkPendingReviews();
    }
  }, [user?.id, hasLoaded, isWorker, checkPendingReviews]);

  // Re-check when app comes back to foreground (critical for PWA)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible" && user?.id && hasLoaded && isWorker && !isOpen) {
        checkPendingReviews();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [user?.id, hasLoaded, isWorker, isOpen, checkPendingReviews]);

  const markAsReviewed = async () => {
    if (!pendingReview || isMarkingReviewed.current) return;
    
    isMarkingReviewed.current = true;

    try {
      const { error } = await supabase
        .from("applications")
        .update({ is_reviewed: true })
        .eq("id", pendingReview.applicationId);

      if (error) {
        console.error("Error marking as reviewed:", error);
        return;
      }
      
      // Track in session to prevent re-showing
      skippedApplications.add(pendingReview.applicationId);
      
      // Invalidate cache to ensure fresh data
      await queryClient.invalidateQueries({ queryKey: ["applications"] });
    } catch (error) {
      console.error("Error marking as reviewed:", error);
    } finally {
      isMarkingReviewed.current = false;
    }
  };

  // La finestra è un cartello appeso (ui/Cartello): si chiude con
  // `open={false}` e la recensione si toglie solo a cartello uscito. Tolta
  // subito, il componente fa `return null` e la finestra spariva di colpo.
  // Solo se nel frattempo non ne è arrivata un'altra.
  const togliDopoUscita = () => {
    const chiusa = pendingReview;
    dopoUscita(() => setPendingReview((p) => (p === chiusa ? null : p)));
  };

  const handleSkip = async () => {
    if (!pendingReview) return;
    
    setIsSkipping(true);
    await markAsReviewed();
    setIsSkipping(false);
    setIsOpen(false);
    togliDopoUscita();
  };

  const handleOpenChange = async (open: boolean) => {
    if (!open && pendingReview) {
      // Chiusa con la X o toccando fuori: esce subito, il resto dopo.
      setIsOpen(false);
      togliDopoUscita();
      await markAsReviewed();
      return;
    }
    setIsOpen(open);
  };

  const handleStarClick = (starIndex: number, isHalf: boolean) => {
    const newRating = isHalf ? starIndex + 0.5 : starIndex + 1;
    setRating(newRating);
  };

  const handleStarHover = (starIndex: number, isHalf: boolean) => {
    const newHover = isHalf ? starIndex + 0.5 : starIndex + 1;
    setHoverRating(newHover);
  };

  const handleSubmit = async () => {
    if (!pendingReview || rating === 0 || !user) return;

    setIsSubmitting(true);
    try {
      const { error: reviewError } = await supabase.from("reviews").insert({
        job_id: pendingReview.jobId,
        worker_id: user.id,
        employer_id: pendingReview.employerId,
        rating: rating,
        comment: comment.trim() || null,
      });

      if (reviewError) throw reviewError;

      const { error: updateError } = await supabase
        .from("applications")
        .update({ is_reviewed: true })
        .eq("id", pendingReview.applicationId);

      if (updateError) throw updateError;

      skippedApplications.add(pendingReview.applicationId);
      
      // Invalidate cache
      await queryClient.invalidateQueries({ queryKey: ["applications"] });
      // La recensione nuova deve comparire nei profili dell'attività.
      queryClient.invalidateQueries({ queryKey: [CHIAVE_RECENSIONI] });
      
      timbra("recensione", "Recensione inviata");
      setIsOpen(false);
      togliDopoUscita();
    } catch (error) {
      console.error("Error submitting review:", error);
      toast.error("Errore nell'invio della recensione", { duration: 1500 });
    } finally {
      setIsSubmitting(false);
    }
  };

  const displayRating = hoverRating || rating;

  // Un voto per persona: la nuova prende il posto di quella di prima, e lo si
  // dice prima di scriverla (hooks/useRecensioni.ts).
  const { data: giaRecensita = false } = useQuery({
    queryKey: [CHIAVE_RECENSIONI, "mia", user?.id, pendingReview?.employerId],
    enabled: !!user?.id && !!pendingReview?.employerId,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("reviews")
        .select("id", { count: "exact", head: true })
        .eq("worker_id", user!.id)
        .eq("employer_id", pendingReview!.employerId);
      if (error) throw error;
      return (count ?? 0) > 0;
    },
  });

  if (!pendingReview) return null;

  return (
    // Termini da accettare o un avviso dei documenti: prima quelli (3 dicembre).
    <Dialog open={isOpen && !documenti} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="text-center">
          <DialogTitle className="text-2xl">Complimenti!</DialogTitle>
          <DialogDescription className="text-base pt-2">
            Hai completato il tuo impiego con{" "}
            <span className="font-semibold text-foreground">
              {pendingReview.employerName}
            </span>
            . Come valuti la tua esperienza?
            {giaRecensita && " Questa recensione prende il posto di quella che avevi già lasciato."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Star Rating */}
          <div className="flex justify-center gap-1">
            {[0, 1, 2, 3, 4].map((starIndex) => {
              const filled = displayRating >= starIndex + 1;
              const halfFilled =
                displayRating >= starIndex + 0.5 && displayRating < starIndex + 1;

              return (
                <div
                  key={starIndex}
                  className="relative w-10 h-10 cursor-pointer"
                  onMouseLeave={() => setHoverRating(0)}
                >
                  <div
                    className="absolute inset-y-0 left-0 w-1/2 z-10"
                    onMouseEnter={() => handleStarHover(starIndex, true)}
                    onClick={() => handleStarClick(starIndex, true)}
                  />
                  <div
                    className="absolute inset-y-0 right-0 w-1/2 z-10"
                    onMouseEnter={() => handleStarHover(starIndex, false)}
                    onClick={() => handleStarClick(starIndex, false)}
                  />
                  
                  <div className="relative w-full h-full">
                    <StellaVuotaIcon className="absolute inset-0 w-full h-full text-muted-foreground/30" />
                    
                    {(filled || halfFilled) && (
                      <div
                        className="absolute inset-0 overflow-hidden"
                        style={{ width: halfFilled ? "50%" : "100%" }}
                      >
                        <StellaIcon className="w-10 h-10 text-secondary" />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-center text-sm text-muted-foreground">
            {rating > 0 ? `${rating} su 5 stelle` : "Clicca per valutare"}
          </p>

          {/* Comment */}
          <div>
            <Textarea
              placeholder="Scrivi una recensione (opzionale)"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="min-h-[100px] resize-none"
            />
          </div>

          {/* Buttons */}
          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={handleSkip}
              disabled={isSkipping || isSubmitting}
              className="flex-1"
            >
              {isSkipping ? (
                <Ventose className="w-4 h-4" />
              ) : (
                "Salta"
              )}
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={rating === 0 || isSubmitting || isSkipping}
              className="flex-1 bg-primary hover:bg-primary/90"
            >
              {isSubmitting ? (
                <>
                  <Ventose className="w-4 h-4 mr-2" />
                  Invio...
                </>
              ) : (
                "Invia recensione"
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
