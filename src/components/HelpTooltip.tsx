import React, { useState, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle } from 'lucide-react';

interface HelpTooltipProps {
  title?: string;
  description: string;
  formula?: string;
  iconClassName?: string;
}

const TOOLTIP_MAX_WIDTH = 260;
const VIEWPORT_MARGIN = 12;
const OFFSET_Y = 8;

export const HelpTooltip: React.FC<HelpTooltipProps> = ({
  title,
  description,
  formula,
  iconClassName = 'w-3.5 h-3.5 text-slate-500/80 hover:text-blue-700',
}) => {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number; placement: 'bottom' | 'top' } | null>(null);

  const showTooltip = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();

    // Horizontal center with viewport clamping
    let left = rect.left + rect.width / 2 - TOOLTIP_MAX_WIDTH / 2;
    if (left < VIEWPORT_MARGIN) {
      left = VIEWPORT_MARGIN;
    } else if (left + TOOLTIP_MAX_WIDTH > window.innerWidth - VIEWPORT_MARGIN) {
      left = window.innerWidth - TOOLTIP_MAX_WIDTH - VIEWPORT_MARGIN;
    }

    // Prefer below; flip above if close to bottom edge
    const estimatedHeight = formula ? 96 : 72;
    const spaceBelow = window.innerHeight - rect.bottom;
    const placement: 'bottom' | 'top' =
      spaceBelow < estimatedHeight + OFFSET_Y + VIEWPORT_MARGIN && rect.top > spaceBelow
        ? 'top'
        : 'bottom';

    const top = placement === 'bottom' ? rect.bottom + OFFSET_Y : rect.top - OFFSET_Y;

    setCoords({ top, left, placement });
  }, [formula]);

  const hideTooltip = useCallback(() => {
    setCoords(null);
  }, []);

  React.useEffect(() => {
    if (!coords) return;
    const handleScrollOrResize = () => setCoords(null);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [coords]);

  return (
    <span className="inline-flex items-center align-middle shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onMouseEnter={showTooltip}
        onMouseLeave={hideTooltip}
        onFocus={showTooltip}
        onBlur={hideTooltip}
        onClick={(e) => {
          e.stopPropagation();
          if (coords) {
            hideTooltip();
          } else {
            showTooltip();
          }
        }}
        aria-label={title ? `Ayuda: ${title}` : 'Ayuda'}
        className="inline-flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-help transition-colors"
      >
        <HelpCircle className={iconClassName} />
      </button>

      {coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="tooltip"
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: TOOLTIP_MAX_WIDTH,
              transform: coords.placement === 'top' ? 'translateY(-100%)' : undefined,
            }}
            className="z-[100] pointer-events-none bg-slate-900 text-white text-[11px] font-sans font-normal normal-case tracking-normal leading-relaxed rounded-xl px-3 py-2 shadow-xl border border-slate-700/60"
          >
            {title && <div className="font-bold text-blue-300 mb-0.5">{title}</div>}
            <div className="text-slate-200">{description}</div>
            {formula && (
              <code className="mt-1.5 block bg-slate-800 px-1.5 py-0.5 rounded font-mono text-[10px] text-emerald-300 break-words">
                {formula}
              </code>
            )}
          </div>,
          document.body
        )}
    </span>
  );
};
