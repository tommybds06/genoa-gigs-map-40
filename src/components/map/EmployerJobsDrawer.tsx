import { FreccettaIcon } from "@/components/icons/uiIcons";

import { MappaIcon } from "@/components/icons/uiIcons";
import { useNavigate } from "react-router-dom";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAppTheme } from "@/hooks/useAppTheme";
import { Job } from "@/hooks/useJobs";
import { useUser } from "@/contexts/UserContext";
import { ordinaAnnunci, type Pertinenza } from "@/lib/potenziamento";
import { JobsList } from "@/pages/Lista";

interface EmployerJobsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  jobs: Job[];
  onJobSelect: (job: Job) => void;
  /** Annunci che corrispondono alla ricerca della mappa: in cima, tessera evidenziata. */
  evidenziati?: Set<string>;
}

export function EmployerJobsDrawer({ 
  isOpen, 
  onClose, 
  jobs, 
  onJobSelect,
  evidenziati,
}: EmployerJobsDrawerProps) {
  const { theme } = useAppTheme();
  const navigate = useNavigate();
  const { isEmployer, profile } = useUser();
  // Lo stesso ordine della lista di una zona (lib/potenziamento.ts).
  const pertinenza: Pertinenza = isEmployer
    ? { corrispondenti: evidenziati }
    : { tagsStudente: profile?.tags, quartiereStudente: profile?.neighborhood, corrispondenti: evidenziati };
  
  if (jobs.length === 0) return null;
  
  const firstJob = jobs[0];
  const employerId = firstJob.owner_id;
  const photos = firstJob.profiles?.photos;
  const avatarUrl = photos && photos.length > 0 
    ? photos[0] 
    : firstJob.profiles?.avatar_url || null;
  const employerName = firstJob.profiles?.full_name || "Attività";
  const initials = employerName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  const employerAddress = firstJob.profiles?.address_text || null;

  const handleJobClick = (job: Job) => {
    onClose();
    // Small delay to allow drawer animation to complete
    setTimeout(() => {
      onJobSelect(job);
    }, 150);
  };

  const handleEmployerClick = () => {
    onClose();
    navigate(`/profile/${employerId}`);
  };

  return (
    <Drawer open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DrawerContent className="max-h-[85vh]">
        <div className="flex flex-col max-h-[85vh] overflow-hidden">
          {/* Header with Employer Info - Clickable */}
          <DrawerHeader className="text-left pb-4 px-6 shrink-0">
            <button 
              onClick={handleEmployerClick}
              className="flex items-center gap-3 mb-2 w-full text-left hover:opacity-80 active:scale-[0.98] transition-all"
            >
              <Avatar seme={employerName} className="w-12 h-12">
                <AvatarImage src={avatarUrl || undefined} alt={employerName} className="object-cover" />
                <AvatarFallback className={`${theme.accentBg} ${theme.accentText} font-bold`}>
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                {/* Il NOME del locale, non «Annunci presso …»: che siano i
                    suoi annunci lo dice già la lista sotto. Il numero sta
                    nella stessa riga dell'indirizzo (29 novembre): una riga
                    sola «2 annunci disponibili» ripeteva il numero del pin. */}
                <DrawerTitle className="titolo-mini truncate text-[19px] leading-tight text-foreground">
                  {employerName}
                </DrawerTitle>
                <p className="mt-0.5 flex items-center gap-1 truncate text-sm text-muted-foreground">
                  {employerAddress && <MappaIcon className="h-3 w-3 shrink-0" />}
                  <span className="truncate">
                    {employerAddress ? `${employerAddress} · ` : ""}
                    {jobs.length} annunci
                  </span>
                </p>
              </div>
              <FreccettaIcon className="w-5 h-5 text-muted-foreground shrink-0" />
            </button>
          </DrawerHeader>

          {/* LA STESSA RIGA DELLA LISTA (29 novembre). Prima questa scheda
              aveva una card sua: il mestiere tre volte (icona, chip, titolo),
              il titolo tagliato a una riga, la paga in mezzo alla frase dopo
              l'orario. Ora tessera + titolo + ORARIO (zona e attività qui sono
              le stesse per tutti) e la paga a destra, in colonna. Ordine: i
              potenziati pertinenti, poi chi corrisponde alla ricerca, poi gli
              altri, come nella lista di una zona. */}
          {/* `pt-2`: le card sono un po' storte (`card-tilt`) e la prima, a filo
              dello scorrimento, perdeva l'angolo alto (29 novembre). */}
          <div className="flex-1 overflow-y-auto px-4 pb-6 pt-2">
            <JobsList
              jobs={ordinaAnnunci(jobs, pertinenza)}
              loading={false}
              isEmployer={isEmployer}
              hasTags
              onJobClick={handleJobClick}
              sottoTitolo="orario"
              evidenziati={evidenziati}
              pertinenza={isEmployer ? undefined : pertinenza}
            />
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
