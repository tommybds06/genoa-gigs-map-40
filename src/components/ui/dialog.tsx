import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { XIcon } from "@/components/icons/uiIcons";

import { cn } from "@/lib/utils";
import { useApertaSoloInScheda } from "@/hooks/useScheda";
import { Cartello } from "@/components/ui/Cartello";

// Chiusa da sola se la sua scheda smette di essere attiva (hooks/useScheda.ts).
const Dialog = ({ open, onOpenChange, ...props }: React.ComponentProps<typeof DialogPrimitive.Root>) => (
  <DialogPrimitive.Root open={useApertaSoloInScheda(open, onOpenChange)} onOpenChange={onOpenChange} {...props} />
);

const DialogTrigger = DialogPrimitive.Trigger;

const DialogPortal = DialogPrimitive.Portal;

const DialogClose = DialogPrimitive.Close;

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 z-[80] bg-black/80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 [animation-duration:320ms] data-[state=closed]:[animation-duration:460ms]",
      className,
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    /** Toglie la X di serie, per chi ne disegna una sua (la galleria foto:
        prima se ne vedevano due sovrapposte). */
    senzaChiudi?: boolean;
    /** Niente cartello: la finestra è tutto lo schermo (la galleria foto). */
    aTuttoSchermo?: boolean;
  }
>(({ className, children, senzaChiudi, aTuttoSchermo, style, ...props }, ref) => {
  // La X nostra (`XIcon`), tenue, con un bersaglio da 44 px (Atlante, 50:
  // era quella generica di lucide, piccola e nera).
  const chiudi = !senzaChiudi && (
    <DialogPrimitive.Close className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full text-ink-soft transition-transform active:scale-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none">
      <XIcon className="h-4 w-4" />
      <span className="sr-only">Chiudi</span>
    </DialogPrimitive.Close>
  );

  if (aTuttoSchermo) {
    return (
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content
          ref={ref}
          style={style}
          className={cn(
            "fixed left-[50%] top-[50%] z-[80] grid w-full translate-x-[-50%] translate-y-[-50%] duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
            className,
          )}
          {...props}
        >
          {children}
          {chiudi}
        </DialogPrimitive.Content>
      </DialogPortal>
    );
  }

  // IL CARTELLO APPESO (ui/Cartello, 3 dicembre). Il contenitore di Radix è
  // tutto lo schermo e non prende tocchi (`pointer-events: none` nello
  // STILE: Radix ci scrive `auto` da sé, e lo stile passato vince), così un
  // tocco fuori dal cartello arriva al velo e chiude come prima. Sul
  // contenitore la discesa e la salita (Radix aspetta l'uscita solo lì),
  // sul cartello l'oscillazione: `index.css`, «IL CARTELLO APPESO».
  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        ref={ref}
        style={{ pointerEvents: "none", ...style }}
        className="finestra-appesa fixed inset-0 z-[80] flex items-center justify-center px-4 outline-none"
        {...props}
      >
        <Cartello className={cn("pointer-events-auto grid w-full max-w-lg gap-4 p-6 pt-11", className)}>
          {children}
          {chiudi}
        </Cartello>
      </DialogPrimitive.Content>
    </DialogPortal>
  );
});
DialogContent.displayName = DialogPrimitive.Content.displayName;

const DialogHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex flex-col space-y-1.5 text-center sm:text-left", className)} {...props} />
);
DialogHeader.displayName = "DialogHeader";

const DialogFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2", className)} {...props} />
);
DialogFooter.displayName = "DialogFooter";

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn("text-lg font-semibold leading-none tracking-tight", className)}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description ref={ref} className={cn("text-sm text-muted-foreground", className)} {...props} />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogClose,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
};
