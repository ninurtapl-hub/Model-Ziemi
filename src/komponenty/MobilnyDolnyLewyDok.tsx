import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Layers } from 'lucide-react';

interface MobileBottomLeftDockProps {
  children: React.ReactNode;
  /** Klasy pozycjonujące pasek na komputerze (>= lg) — np. "right-2.5 top-1/2 -translate-y-1/2" */
  desktopContainerClassName: string;
  /** Klasy wewnętrznego paska ikon współdzielone lub używane na mobile i desktop */
  panelClassName: string;
  /** Opcjonalny testid przycisku wyzwalacza na telefonie */
  triggerTestId?: string;
  /** Opcjonalny testid rozwiniętego paska na telefonie */
  mobilePanelTestId?: string;
  ariaLabel?: string;
}

/**
 * Na komputerze (>= lg) wyświetla standardowy pionowy pasek boczny bez zmian.
 * Na telefonach i tabletach (< lg) chowa go za pojedynczym przyciskiem w lewym dolnym rogu
 * i płynnie wyciąga pionowe menu z dołu po lewej w górę po naciśnięciu.
 */
export const MobileBottomLeftDock: React.FC<MobileBottomLeftDockProps> = ({
  children,
  desktopContainerClassName,
  panelClassName,
  triggerTestId = 'scene-mobile-menu-trigger',
  mobilePanelTestId = 'scene-mobile-bottom-left-menu',
  ariaLabel = 'Menu warstw i widoku',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const mobileRootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  return (
    <>
      {/* Wersja komputerowa (>= lg): bez zmian */}
      <div className={`hidden lg:flex ${desktopContainerClassName} ${panelClassName}`}>
        {children}
      </div>

      {/* Wersja mobilna (< lg): wyciągane z dołu po lewej w górę */}
      <div
        ref={mobileRootRef}
        className="lg:hidden absolute left-2 bottom-2 z-30 flex flex-col items-start gap-1.5 pointer-events-none max-h-[calc(100%-1rem)]"
      >
        {isOpen && (
          <div
            data-testid={mobilePanelTestId}
            className={`pointer-events-auto animate-disk-slide-up max-h-[calc(100%-2.75rem)] overflow-y-auto overscroll-contain touch-pan-y no-scrollbar ${panelClassName}`}
          >
            {children}
          </div>
        )}

        <button
          type="button"
          data-testid={triggerTestId}
          aria-label={isOpen ? `Zwiń: ${ariaLabel}` : `Wysuń: ${ariaLabel}`}
          aria-expanded={isOpen}
          title={isOpen ? `Zwiń: ${ariaLabel}` : `Wysuń: ${ariaLabel}`}
          onClick={() => setIsOpen((v) => !v)}
          className={`pointer-events-auto w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 shadow-lg transition-colors cursor-pointer ${
            isOpen
              ? 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_10px_rgba(56,189,248,0.25)]'
              : 'bg-slate-950/90 text-sky-300 border-slate-700/80 hover:bg-slate-900 hover:border-sky-400/70'
          }`}
        >
          {isOpen ? <ChevronDown className="w-4 h-4" /> : <Layers className="w-4 h-4" />}
        </button>
      </div>
    </>
  );
};
