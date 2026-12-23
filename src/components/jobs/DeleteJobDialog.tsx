import * as React from 'react';
import { useUltimoAperto } from "@/hooks/useUltimoAperto";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { supabase } from '@/integrations/supabase/client';
import { useState } from 'react';
import { Ventose } from "@/components/ui/Ventose";
import { toast } from 'sonner';

interface Job {
  id: string;
  title: string;
}

interface DeleteJobDialogProps {
  job: Job | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const DeleteJobDialog = React.forwardRef<HTMLDivElement, DeleteJobDialogProps>(
  function DeleteJobDialog({ job, isOpen, onClose, onSuccess }, ref) {
    const [loading, setLoading] = useState(false);
    // Il titolo resta scritto mentre il cartello esce (il genitore mette
    // `job` a null nello stesso momento in cui chiude).
    const [jobVisto] = useUltimoAperto(job);

    const handleDelete = async () => {
      if (!job) return;

      setLoading(true);
      try {
        const { error } = await supabase
          .from('jobs')
          .delete()
          .eq('id', job.id);

        if (error) throw error;
        onSuccess();
      } catch (error) {
        // Prima l'errore finiva solo in console e la finestra si chiudeva lo
        // stesso: sembrava eliminato (§2, lezione 13).
        console.error('[Politask] eliminazione annuncio non riuscita', error);
        // Con un lavoro di mezzo lo rifiuta il database (23 dicembre): si
        // porterebbe via storico e recensioni.
        const conLavoro = /annuncio_con_lavoro/.test((error as { message?: string })?.message ?? '');
        if (conLavoro) toast.error('Questo annuncio non si elimina', { description: 'Qualcuno ci ha lavorato, e resta nel suo storico.' });
        else toast.error("Non sono riuscito a eliminare l'annuncio", { description: 'Riprova tra poco.' });
      } finally {
        setLoading(false);
      }
    };

    return (
      <AlertDialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <AlertDialogContent ref={ref}>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare l'annuncio?</AlertDialogTitle>
            <AlertDialogDescription>
              «{jobVisto?.title}» sparisce per sempre, con le sue candidature.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>Annulla</AlertDialogCancel>
            {/* `preventDefault`: Radix chiuderebbe la finestra subito, prima
                della risposta; la chiude `onSuccess`. */}
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              disabled={loading}
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
            >
              {loading ? (
                <>
                  <Ventose className="h-4 w-4 mr-2" />
                  Eliminazione...
                </>
              ) : (
                'Elimina'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    );
  }
);
