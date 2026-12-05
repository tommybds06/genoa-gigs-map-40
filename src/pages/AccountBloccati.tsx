import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { CartaCard } from "@/components/ui/CartaCard";
import { TesseraIcona, TesseraIndietro } from "@/components/ui/Tessera";
import { Ventose } from "@/components/ui/Ventose";
import { BloccaIcon } from "@/components/icons/uiIcons";

import { sbloccaEDillo, useMieiBlocchi } from "@/hooks/useBlocchi";
import { useAuth } from "@/hooks/useAuth";
import { useAppTheme } from "@/hooks/useAppTheme";
import { dataLunga } from "@/lib/documenti";
import { MISURA_FOTO, urlFoto } from "@/lib/foto";
import { cn } from "@/lib/utils";

/**
 * ACCOUNT BLOCCATI (4 dicembre) — `/settings/bloccati`, da Impostazioni.
 *
 * Le persone che ho bloccato, dalla più recente, con «Sblocca». Toccando la
 * riga si apre il suo profilo (da lì si può anche sbloccare). Lo sblocco non
 * chiede conferma: rimette solo le cose come prima.
 */
const AccountBloccati = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { theme } = useAppTheme();
  const { data: bloccati = [], isLoading } = useMieiBlocchi();
  const [inCorso, setInCorso] = useState<string | null>(null);

  const sblocca = async (id: string, nome: string) => {
    if (!user) return;
    setInCorso(id);
    await sbloccaEDillo(queryClient, user.id, { id, nome });
    setInCorso(null);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-background">
      <header className="linea-sotto-sottile sticky top-0 z-40 bg-background px-4 pb-3 pt-8">
        <div className="flex min-h-14 items-center gap-3">
          <TesseraIndietro onClick={() => navigate(-1)} />
          <h1 className="titolo-sezione text-[24px] leading-tight">Account bloccati</h1>
        </div>
      </header>

      <main className="flex-1 space-y-4 overflow-y-auto px-4 py-4 pb-4">
        {isLoading ? (
          <div className="flex justify-center py-16">
            <Ventose className="h-6 text-ink-soft" />
          </div>
        ) : bloccati.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-center">
            <TesseraIcona icona={BloccaIcon} misura="lg" className="mb-4" />
            <h2 className="titolo-vuoto mb-1">Nessun account bloccato</h2>
            <p className="max-w-xs text-sm text-ink-soft">
              Puoi bloccare qualcuno dal suo profilo o tenendo premuta la chat. Non potrete più scrivervi.
            </p>
          </div>
        ) : (
          <>
            <p className="px-1 text-[14px] text-ink-soft">
              Non potete scrivervi, e non vedete gli annunci l'uno dell'altro. Chi è bloccato non riceve nessun avviso.
            </p>
            <CartaCard seme="account-bloccati" ritaglia>
              {bloccati.map((b, i) => (
                <div
                  key={b.id}
                  className={cn("flex items-center gap-3 py-2 pl-4 pr-2", i < bloccati.length - 1 && "linea-sotto-sottile")}
                >
                  <button
                    type="button"
                    onClick={() => navigate(`/profile/${b.id}`)}
                    className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 text-left active:opacity-60"
                  >
                    <Avatar seme={b.id} className="h-11 w-11 shrink-0">
                      <AvatarImage src={b.avatar ? urlFoto(b.avatar, MISURA_FOTO.avatar) : undefined} />
                      <AvatarFallback className="bg-paper-sunken text-ink">{(b.nome || "U")[0].toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] font-medium text-ink">{b.nome}</span>
                      <span className="block text-[13px] text-ink-soft">Dal {dataLunga(b.creatoIl)}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={inCorso === b.id}
                    onClick={() => sblocca(b.id, b.nome)}
                    className={cn(
                      "flex min-h-[44px] shrink-0 items-center px-3 text-[15px] font-medium active:opacity-60 disabled:opacity-60",
                      theme.primaryText,
                    )}
                  >
                    {inCorso === b.id ? <Ventose className="h-4" etichetta="Sblocco in corso" /> : "Sblocca"}
                  </button>
                </div>
              ))}
            </CartaCard>
          </>
        )}
      </main>
    </div>
  );
};

export default AccountBloccati;
