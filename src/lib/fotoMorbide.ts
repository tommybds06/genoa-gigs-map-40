/**
 * LE FOTO ENTRANO QUANDO SONO PRONTE (14 dicembre). Tommaso: foto e
 * messaggi «si caricano a pezzi». Una foto che arriva dalla rete si disegna
 * a strisce mentre scende e si decodifica; un avatar passa di colpo dalle
 * iniziali alla foto.
 *
 * Ora ogni foto delle persone (tutte arrivano da Supabase Storage, il loro
 * indirizzo contiene `/storage/v1/`: profili, gallerie, chat) parte
 * trasparente e sfuma in 250 ms quando è SCARICATA E DECODIFICATA
 * (`img.decode()`), regola `img[src*="/storage/v1/"]` in index.css.
 * Un ascoltatore solo, in cattura sul documento (`load` non risale), invece
 * di toccare ogni componente: le foto nuove ne approfittano da sole.
 * Se l'indirizzo di un'immagine cambia (il visore che passa alla foto dopo),
 * il segno si toglie e la foto nuova sfuma anche lei.
 * Una foto che non arriva (`error`) si mostra lo stesso: il browser disegna
 * il suo ripiego, e niente resta invisibile per sempre.
 *
 * ⚠️ Una foto GIÀ PRONTA quando entra nella pagina si mostra subito, senza
 * sfumare: l'avatar di Radix inserisce l'immagine solo a caricamento finito
 * (prima le iniziali), e riaprendo una chat le foto sono già in memoria.
 * Sfumandole, fra le iniziali e la foto ci sarebbe stato un cerchio vuoto.
 * Il segno lo mette il MutationObserver, che gira prima del disegno: la
 * foto nasce già visibile e la transizione non parte.
 */
const SEGNO = "data-pronta";
const eFoto = (n: EventTarget | null): n is HTMLImageElement =>
  n instanceof HTMLImageElement && (n.getAttribute("src") ?? "").includes("/storage/v1/");

let avviate = false;
export function avviaFotoMorbide() {
  if (avviate || typeof document === "undefined") return;
  avviate = true;
  const pronta = (img: HTMLImageElement) => {
    const src = img.currentSrc || img.src;
    const segna = () => {
      if ((img.currentSrc || img.src) === src) img.setAttribute(SEGNO, "");
    };
    if (typeof img.decode === "function") img.decode().then(segna, segna);
    else segna();
  };
  document.addEventListener("load", (e) => eFoto(e.target) && pronta(e.target), true);
  document.addEventListener("error", (e) => eFoto(e.target) && e.target.setAttribute(SEGNO, ""), true);
  const giaPronta = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0;
  new MutationObserver((cambi) => {
    for (const c of cambi) {
      if (c.type === "attributes") {
        const img = c.target;
        if (!eFoto(img)) continue;
        img.removeAttribute(SEGNO);
        // Già in memoria: `load` può non arrivare più, la si segna subito.
        if (giaPronta(img)) pronta(img);
        continue;
      }
      for (const n of c.addedNodes) {
        if (!(n instanceof Element)) continue;
        const foto = n instanceof HTMLImageElement ? [n] : n.firstElementChild ? [...n.querySelectorAll("img")] : [];
        for (const img of foto) if (eFoto(img) && giaPronta(img)) img.setAttribute(SEGNO, "");
      }
    }
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["src"] });
  // Solo adesso la regola CSS vale (vedi index.css): chi segna le foto c'è.
  document.documentElement.classList.add("foto-morbide");
}
