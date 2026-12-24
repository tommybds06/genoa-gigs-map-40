/**
 * I SUONI DELLE CHIAMATE (24 dicembre) — fatti al momento, senza file.
 *
 * - LIBERO: il «tuu» del telefono italiano (425 Hz, un secondo sì e quattro
 *   no): chi chiama sa che dall'altra parte sta squillando.
 * - SQUILLO: tre note che salgono, due volte, poi una pausa. Su Android anche
 *   la vibrazione (l'iPhone non la concede alle pagine web).
 *
 * ⚠️ Il browser fa suonare solo dopo un tocco nell'app: chi chiama ha appena
 * toccato; chi riceve può non aver ancora toccato niente, e allora resta la
 * schermata (e la notifica, che suona da sé).
 */
let ctx: AudioContext | null = null;
let giro: number | undefined;
let accesi: OscillatorNode[] = [];

const contesto = () => {
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  return ctx;
};

/** Da chiamare DENTRO il tocco: da lì in poi l'app può suonare. */
export function sblocca() {
  try {
    contesto();
  } catch {
    /* niente suoni: la chiamata funziona lo stesso */
  }
}

function nota(hz: number, da: number, durata: number, forza: number, tipo: OscillatorType = "sine") {
  const c = contesto();
  const o = c.createOscillator();
  const g = c.createGain();
  const t = c.currentTime + da;
  o.type = tipo;
  o.frequency.value = hz;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(forza, t + 0.02);
  // Il «tuu» è tenuto; le note dello squillo si spengono come una corda.
  if (tipo === "sine") g.gain.setValueAtTime(forza, t + durata - 0.03);
  g.gain.linearRampToValueAtTime(0, t + durata);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + durata + 0.02);
  accesi.push(o);
  o.onended = () => (accesi = accesi.filter((x) => x !== o));
}

function ripeti(suona: () => void, ogni: number) {
  zitto();
  const una = () => {
    try {
      suona();
    } catch {
      /* contesto non concesso: si riprova al giro dopo */
    }
  };
  una();
  giro = window.setInterval(una, ogni);
}

export const suonaLibero = () => ripeti(() => nota(425, 0, 1, 0.07), 5000);

export const suonaSquillo = () =>
  ripeti(() => {
    for (const da of [0, 0.75]) [523.25, 659.25, 783.99].forEach((hz, i) => nota(hz, da + i * 0.16, 0.42, 0.16, "triangle"));
    navigator.vibrate?.([350, 200, 350]);
  }, 2600);

/** Due note che scendono: è finita. */
export function suonaFine() {
  try {
    nota(440, 0, 0.16, 0.08);
    nota(330, 0.18, 0.22, 0.08);
  } catch {
    /* niente */
  }
}

export function zitto() {
  if (giro) window.clearInterval(giro);
  giro = undefined;
  accesi.forEach((o) => {
    try {
      o.stop();
    } catch {
      /* già finita */
    }
  });
  accesi = [];
  navigator.vibrate?.(0);
}
