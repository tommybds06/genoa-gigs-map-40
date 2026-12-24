import { useMemo, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Iniziali } from "@/components/bacheca/CartellinoCard";
import { useMieiBlocchi } from "@/hooks/useBlocchi";
import type { Proposta } from "@/hooks/useProposte";
import { formatData, type Cartellino } from "@/lib/bacheca";
import { personeDaRichiamare, rigaPersona, type PersonaDaRichiamare, type TenutaDaParte } from "@/lib/richiama";
import { cn } from "@/lib/utils";
import { SchedaPersona } from "./SchedaPersona";
import { SchedaProponi, type DaProporre } from "./SchedaProponi";

const PRIME = 5;

/**
 * DA RICHIAMARE (24 dicembre) — sotto i cartellini, al posto di «Conclusi».
 * «Conclusi» era un archivio di lavori; qui ci sono le PERSONE: chi ha già
 * lavorato con te e chi tieni da parte, dal più recente. «Richiama» manda
 * una proposta in chat, senza ripubblicare l'annuncio. I lavori conclusi si
 * leggono ancora, nella scheda della persona.
 */
export function DaRichiamare({
  cartellini,
  daParte,
  proposte,
  onApriChat,
  onApriCartellino,
}: {
  cartellini: Cartellino[];
  daParte: TenutaDaParte[];
  proposte: Proposta[];
  onApriChat: (chatId: string) => void;
  onApriCartellino: (id: string) => void;
}) {
  const { data: bloccati = [] } = useMieiBlocchi();
  const [apertaId, setApertaId] = useState<string | null>(null);
  const [propongo, setPropongo] = useState<DaProporre | null>(null);
  const [tutte, setTutte] = useState(false);

  const conclusi = useMemo(() => cartellini.filter((c) => c.stato === "concluso"), [cartellini]);
  const persone = useMemo(
    () =>
      personeDaRichiamare(
        conclusi.map((c) => ({
          cartellinoId: c.id,
          workerId: c.workerId,
          nome: c.nome,
          foto: c.foto,
          mestiere: c.mestiere,
          tags: c.tags,
          dal: c.dataInizio,
          al: c.dataFine ?? c.dataInizio,
          chatId: c.chatId,
        })),
        daParte
      ),
    [conclusi, daParte]
  );
  if (persone.length === 0) return null;

  const attesaDi = (workerId: string) => proposte.filter((p) => p.workerId === workerId && p.stato === "attesa");
  const puo = (p: PersonaDaRichiamare) =>
    !bloccati.some((b) => b.id === p.workerId) && !conclusi.some((c) => c.workerId === p.workerId && c.eliminato);

  const proponi = (p: PersonaDaRichiamare) => {
    const ultimo = conclusi.find((c) => c.id === p.lavori[0]?.cartellinoId);
    setApertaId(null);
    setPropongo({
      workerId: p.workerId,
      nome: p.nome,
      titolo: ultimo?.mestiere ?? p.daParte?.titolo ?? "",
      tags: ultimo?.tags ?? p.daParte?.tags ?? [],
      ultimoGiorno: ultimo ? ultimo.dataFine ?? ultimo.dataInizio : null,
      orari: ultimo?.orari ?? null,
      pagaImporto: ultimo?.pagaImporto ?? null,
      pagaUnita: ultimo?.pagaUnita ?? null,
      giaLavorato: !!ultimo,
    });
  };

  const aperta = persone.find((p) => p.workerId === apertaId) ?? null;
  const visibili = tutte ? persone : persone.slice(0, PRIME);

  return (
    <section className="mt-8">
      <div className="linea-divisoria-sopra pt-4">
        <h3 className="titolo-mini">
          Da richiamare <span className="text-ink-soft">· {persone.length}</span>
        </h3>
        <p className="mt-0.5 text-[13px] leading-snug text-ink-soft">Chi ha già lavorato con te e chi tieni da parte.</p>
      </div>
      <ul className="mt-1.5">
        {visibili.map((p, i) => {
          const [attesa] = attesaDi(p.workerId);
          return (
            <li key={p.workerId} className={cn("flex items-center gap-2", i > 0 && "linea-divisoria-sottile")}>
              <button
                type="button"
                onClick={() => setApertaId(p.workerId)}
                className="flex min-h-[64px] min-w-0 flex-1 items-center gap-3 py-2 text-left active:opacity-60"
              >
                <Avatar seme={p.workerId} className="h-12 w-12 shrink-0">
                  <AvatarImage src={p.foto || undefined} alt="" />
                  <AvatarFallback className="bg-transparent p-0">
                    <Iniziali nome={p.nome} className="text-base" />
                  </AvatarFallback>
                </Avatar>
                <span className="min-w-0 flex-1">
                  <span className="titolo-mini block truncate text-[17px] leading-tight text-ink">{p.nome}</span>
                  <span className={cn("mt-0.5 line-clamp-2 text-[13px] leading-snug", attesa ? "text-warning-soft-foreground" : "text-ink-soft")}>
                    {attesa ? `Aspetti la risposta per il ${formatData(attesa.dataInizio)}` : rigaPersona(p)}
                  </span>
                </span>
              </button>
              {puo(p) && !attesa && (
                /* 36 px disegnati, 44 da toccare: il bottone è alto quanto serve al dito. */
                <button
                  type="button"
                  onClick={() => proponi(p)}
                  aria-label={`Richiama ${p.nome}`}
                  className="-mr-1 flex h-11 shrink-0 items-center px-1 transition active:scale-95"
                >
                  <span className="sagoma-chip bg-employer-50 px-3.5 py-2 text-sm font-medium text-employer-800">Richiama</span>
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {persone.length > PRIME && (
        <button type="button" onClick={() => setTutte(!tutte)} className="min-h-[44px] text-[15px] font-medium text-employer-800 active:opacity-60">
          {tutte ? "Mostra meno" : `Mostra altre ${persone.length - PRIME}`}
        </button>
      )}

      <SchedaPersona
        persona={aperta}
        cartellini={conclusi}
        inAttesa={aperta ? attesaDi(aperta.workerId) : []}
        puoRichiamare={!!aperta && puo(aperta)}
        onChiudi={() => setApertaId(null)}
        onProponi={() => aperta && proponi(aperta)}
        onApriChat={(id) => {
          setApertaId(null);
          onApriChat(id);
        }}
        onApriCartellino={(id) => {
          setApertaId(null);
          onApriCartellino(id);
        }}
      />
      <SchedaProponi
        a={propongo}
        onChiudi={() => setPropongo(null)}
        onMandata={(chatId) => {
          setPropongo(null);
          onApriChat(chatId);
        }}
      />
    </section>
  );
}
