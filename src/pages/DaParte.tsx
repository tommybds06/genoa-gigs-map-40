import { useNavigate } from "react-router-dom";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { CartaCard } from "@/components/ui/CartaCard";
import { TesseraIndietro } from "@/components/ui/Tessera";
import { Ventose } from "@/components/ui/Ventose";
import { useNonMiInteressa } from "@/components/richiama/NotaDaParte";
import { useAuth } from "@/hooks/useAuth";
import { useChiMiTiene } from "@/hooks/useProposte";
import { MISURA_FOTO, urlFoto } from "@/lib/foto";

/**
 * CHI TI TIENE DA PARTE (24 dicembre) — `/settings/da-parte`, da Impostazioni,
 * solo per chi cerca lavoro. Le attività che potrebbero riscriverti, e
 * «Non mi interessa»: la lettera che lo dice dura 14 giorni, questo resta.
 */
const DaParte = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: attivita = [], isLoading } = useChiMiTiene(user?.id);
  const { inCorso, dillo } = useNonMiInteressa();

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      <header className="linea-sotto-sottile sticky top-0 z-40 bg-background px-4 pb-3 pt-8">
        <div className="flex min-h-14 items-center gap-3">
          <TesseraIndietro onClick={() => navigate(-1)} />
          <h1 className="titolo-sezione text-[24px] leading-tight">Chi ti tiene da parte</h1>
        </div>
      </header>

      <main className="flex-1 space-y-4 overflow-y-auto px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4">
        <p className="text-[15px] leading-snug text-ink-soft">
          Queste attività hanno ricevuto una tua candidatura. Quella volta non è andata, ma per un prossimo lavoro potrebbero scriverti.
        </p>
        {isLoading ? (
          <div className="flex justify-center py-16">
            <Ventose className="h-6 text-ink-soft" />
          </div>
        ) : attivita.length === 0 ? (
          <p className="py-10 text-center text-[15px] text-ink-soft">Per ora nessuna attività.</p>
        ) : (
          attivita.map((a) => (
            <CartaCard key={a.employerId} seme={a.employerId} className="p-4">
              <button type="button" onClick={() => navigate(`/profile/${a.employerId}`)} className="flex w-full items-center gap-3 text-left active:opacity-60">
                <Avatar seme={a.employerId} className="h-12 w-12 shrink-0">
                  <AvatarImage src={urlFoto(a.foto, MISURA_FOTO.avatar, true)} alt="" className="object-cover" />
                  <AvatarFallback className="bg-employer-50 font-semibold text-employer-800">{a.attivita[0]?.toUpperCase()}</AvatarFallback>
                </Avatar>
                <span className="min-w-0 flex-1">
                  <span className="titolo-mini block truncate text-[18px]">{a.attivita}</span>
                  <span className="block text-[13px] leading-snug text-ink-soft">Per la candidatura a «{a.titolo}»</span>
                </span>
              </button>
              <Button variant="outline" className="mt-3 w-full" disabled={inCorso !== null} onClick={() => dillo(a.employerId, a.attivita)}>
                {inCorso === a.employerId && <Ventose className="" />}
                Non mi interessa
              </Button>
            </CartaCard>
          ))
        )}
      </main>
    </div>
  );
};

export default DaParte;
