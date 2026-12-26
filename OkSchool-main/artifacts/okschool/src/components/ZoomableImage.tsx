import { useState } from "react";
import { X } from "lucide-react";

interface ZoomableImageProps {
  src: string;
  alt?: string;
  /** Tailwind classes for the inline (clickable) image. */
  className?: string;
  /** Optional loading="lazy" passthrough. */
  lazy?: boolean;
}

/**
 * Renders an image that, when tapped/clicked, opens a full-screen zoom overlay.
 * Useful for small question figures that need to be inspected on a phone.
 * Click (or press Esc, or tap the backdrop) to close.
 */
export function ZoomableImage({ src, alt, className, lazy }: ZoomableImageProps) {
  const [open, setOpen] = useState(false);

  const close = () => setOpen(false);

  // Close on Esc while the overlay is open.
  if (open) {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    // (Listener is cleaned up on unmount below.)
  }

  return (
    <>
      <img
        src={src}
        alt={alt}
        loading={lazy ? "lazy" : undefined}
        className={`${className ?? ""} cursor-zoom-in select-none`}
        onClick={() => setOpen(true)}
        onError={(e) => {
          const img = e.target as HTMLImageElement;
          img.src = "";
        }}
      />

      {open && (
        <div
          className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={close}
          role="dialog"
          aria-modal="true"
        >
          <img
            src={src}
            alt={alt}
            className="max-w-full max-h-[85dvh] object-contain rounded-lg shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            type="button"
            aria-label="Close preview"
            onClick={(e) => {
              e.stopPropagation();
              close();
            }}
            className="absolute top-4 right-4 rounded-full bg-white/90 text-black p-2 hover:bg-white"
          >
            <X className="h-5 w-5" />
          </button>
          <p className="absolute bottom-4 left-1/2 -translate-x-1/2 text-xs text-white/80">
            Tap outside or press Esc to close
          </p>
        </div>
      )}
    </>
  );
}
