import { useState } from "react";
import { SpuntaIcon } from "@/components/icons/uiIcons";
import { SearchIcon, FiltriIcon, CalendarioIcon, MappaIcon, XIcon } from "@/components/icons/uiIcons";
import { GenericoIcon } from "@/components/icons/roleIcons";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerFooter,
} from "@/components/ui/drawer";
import { ROLE_TAGS, TYPE_TAGS } from "@/constants/tags";
import { GENOA_NEIGHBORHOODS } from "@/constants/geofencing";
import { cn } from "@/lib/utils";
import { getTagSelectedClasses } from "@/lib/tagColors";

interface SearchBarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  selectedTags: string[];
  onTagsChange: (tags: string[]) => void;
  selectedNeighborhoods: string[];
  onNeighborhoodsChange: (neighborhoods: string[]) => void;
}

export function SearchBar({
  searchQuery,
  onSearchChange,
  selectedTags,
  onTagsChange,
  selectedNeighborhoods,
  onNeighborhoodsChange,
}: SearchBarProps) {
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  
  // Temporary state for filters (applied only on "Applica")
  const [tempSelectedTags, setTempSelectedTags] = useState<string[]>(selectedTags);
  const [tempSelectedNeighborhoods, setTempSelectedNeighborhoods] = useState<string[]>(selectedNeighborhoods);

  const openFilters = () => {
    // Sync temp state with current filters when opening
    setTempSelectedTags(selectedTags);
    setTempSelectedNeighborhoods(selectedNeighborhoods);
    setIsFilterOpen(true);
  };

  const toggleTempTag = (tag: string) => {
    if (tempSelectedTags.includes(tag)) {
      setTempSelectedTags(tempSelectedTags.filter((t) => t !== tag));
    } else {
      setTempSelectedTags([...tempSelectedTags, tag]);
    }
  };

  const toggleTempNeighborhood = (neighborhood: string) => {
    if (tempSelectedNeighborhoods.includes(neighborhood)) {
      setTempSelectedNeighborhoods(tempSelectedNeighborhoods.filter((n) => n !== neighborhood));
    } else {
      setTempSelectedNeighborhoods([...tempSelectedNeighborhoods, neighborhood]);
    }
  };

  const clearTempFilters = () => {
    setTempSelectedTags([]);
    setTempSelectedNeighborhoods([]);
  };

  const applyFilters = () => {
    onTagsChange(tempSelectedTags);
    onNeighborhoodsChange(tempSelectedNeighborhoods);
    setIsFilterOpen(false);
  };

  const activeFiltersCount = selectedTags.length + selectedNeighborhoods.length;
  const tempFiltersCount = tempSelectedTags.length + tempSelectedNeighborhoods.length;

  return (
    <>
      <div className="flex items-center gap-2 w-full">
        {/* Search Input */}
        <div className="relative flex-1">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-4 h-4 text-primary" />
          <Input
            type="text"
            placeholder="Cerca impiego..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9 pr-8 bg-card h-12"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 z-10 text-muted-foreground hover:text-foreground transition-transform active:scale-90"
            >
              <XIcon className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Filter Button */}
        {/* Solo l'icona: il riquadro chiaro con l'ombra era l'unico elemento
            della schermata a non seguire il sistema — nessuna sagoma, nessun
            tratto, e accanto a una barra alta 48 sembrava incollato.
            Un'azione secondaria non ha bisogno di una superficie propria: qui
            basta l'icona, con l'area di tocco che resta 48. */}
        <Button
          variant="ghost"
          size="icon"
          onClick={openFilters}
          aria-label="Filtri"
          className="relative h-12 w-12 shrink-0 -mr-2.5"
        >
          {/* ⚠️ `!` obbligatorio: il componente Button impone `[&_svg]:size-4`
              a tutte le icone che contiene, ed essendo un selettore discendente
              batte per specificita' qualunque classe messa sull'icona. Senza
              l'important, questa icona resta 16px qualunque numero si scriva —
              e' successo per quattro giri di fila. */}
          <FiltriIcon
            className={cn(
              "!w-7 !h-7",
              activeFiltersCount > 0 ? "text-primary-strong" : "text-primary"
            )}
          />
          {activeFiltersCount > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 bg-primary-strong text-paper-sheet text-xs rounded-full flex items-center justify-center font-medium">
              {activeFiltersCount}
            </span>
          )}
        </Button>
      </div>

      {/* Full Screen Filter Drawer - Native swipe to close */}
      <Drawer open={isFilterOpen} onOpenChange={setIsFilterOpen}>
        <DrawerContent className="h-[85vh] flex flex-col">
          {/* Header */}
          <DrawerHeader className="flex-shrink-0 pb-2">
            <div className="flex items-center justify-between">
              <DrawerTitle className="text-xl font-bold">Filtri</DrawerTitle>
              <div className="flex items-center gap-2">
                {tempFiltersCount > 0 && (
                  <button
                    onClick={clearTempFilters}
                    className="text-sm text-muted-foreground hover:text-foreground px-3 py-1 transition-opacity active:opacity-60"
                  >
                    Cancella tutti
                  </button>
                )}
                <button
                  onClick={() => setIsFilterOpen(false)}
                  className="p-2 rounded-full hover:bg-muted transition active:scale-90 active:bg-muted"
                >
                  <XIcon className="w-4 h-4 text-ink-soft" />
                </button>
              </div>
            </div>
          </DrawerHeader>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto py-6 px-4 space-y-8">
            {/* Role Tags */}
            <div>
              <h4 className="text-base font-semibold text-foreground mb-3 flex items-center gap-2">
                <GenericoIcon className="w-4 h-4 text-primary" />
                Ruoli
              </h4>
              <div className="flex flex-wrap gap-2">
                {ROLE_TAGS.map((tag) => {
                  const isSelected = tempSelectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      onClick={() => toggleTempTag(tag)}
                      className={cn(
                        "px-4 py-2 sagoma-chip rounded-full text-sm font-medium transition-all active:scale-95",
                        getTagSelectedClasses(tag, isSelected)
                      )}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Type Tags */}
            <div>
              <h4 className="text-base font-semibold text-foreground mb-3 flex items-center gap-2">
                <CalendarioIcon className="w-4 h-4 text-primary" />
                Durata
              </h4>
              <div className="flex flex-wrap gap-2">
                {TYPE_TAGS.map((tag) => {
                  const isSelected = tempSelectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      onClick={() => toggleTempTag(tag)}
                      className={cn(
                        "px-4 py-2 sagoma-chip rounded-full text-sm font-medium transition-all active:scale-95",
                        getTagSelectedClasses(tag, isSelected)
                      )}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Neighborhoods */}
            <div>
              <h4 className="text-base font-semibold text-foreground mb-3 flex items-center gap-2">
                <MappaIcon className="w-4 h-4 text-primary" />
                Quartiere
              </h4>
              <div className="grid grid-cols-2 gap-2">
                {GENOA_NEIGHBORHOODS.map((neighborhood) => {
                  const isSelected = tempSelectedNeighborhoods.includes(neighborhood);
                  return (
                    <button
                      key={neighborhood}
                      onClick={() => toggleTempNeighborhood(neighborhood)}
                      className={cn(
                        "flex items-center justify-between px-4 py-3 sagoma-quartiere rounded-[19px] text-sm font-medium transition-all border active:scale-[0.98]",
                        isSelected
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-muted/50 text-foreground border-transparent hover:bg-muted"
                      )}
                    >
                      <span className="truncate">{neighborhood}</span>
                      {isSelected && <SpuntaIcon className="w-4 h-4 flex-shrink-0 ml-2" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sticky Footer */}
          <DrawerFooter className="linea-divisoria-sottile flex-shrink-0 pt-4">
            {/* size="lg" invece di py-6: la cornice disegnata e' tarata sulle
                altezze delle size, non su padding messi a mano. */}
            <Button
              size="lg"
              onClick={applyFilters}
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
            >
              Applica
              {tempFiltersCount > 0 && (
                <span className="ml-2 bg-paper-sheet/20 px-2 py-0.5 rounded-full text-sm">
                  {tempFiltersCount}
                </span>
              )}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </>
  );
}
