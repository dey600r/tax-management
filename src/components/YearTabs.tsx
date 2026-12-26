import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Plus, X, Edit2, Check, ChevronLeft, ChevronRight } from 'lucide-react';

interface YearTabsProps {
  years: number[];
  activeYear: number;
  onSelectYear: (year: number) => void;
  onAddYear: () => void;
  onDeleteYear: (year: number) => void;
  onRenameYear: (oldYear: number, newYear: number) => boolean;
  showToast: (msg: string, type: 'success' | 'error') => void;
}

export const YearTabs: React.FC<YearTabsProps> = ({
  years,
  activeYear,
  onSelectYear,
  onAddYear,
  onDeleteYear,
  onRenameYear,
  showToast,
}) => {
  const [editingYear, setEditingYear] = useState<number | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const [confirmDeleteYear, setConfirmDeleteYear] = useState<number | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState<boolean>(false);
  const [canScrollRight, setCanScrollRight] = useState<boolean>(false);

  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const updateScrollState = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 1);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    updateScrollState();

    const resizeObserver = new ResizeObserver(() => {
      updateScrollState();
    });
    resizeObserver.observe(el);

    return () => {
      resizeObserver.disconnect();
    };
  }, [years.length, updateScrollState]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const activeTab = el.querySelector<HTMLElement>(`[id="year-tab-${activeYear}"]`);
    if (activeTab) {
      activeTab.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
    const timer = window.setTimeout(updateScrollState, 250);
    return () => window.clearTimeout(timer);
  }, [activeYear, years.length, updateScrollState]);

  const handleScrollBy = (direction: 'left' | 'right') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const amount = Math.max(180, el.clientWidth * 0.6);
    el.scrollBy({ left: direction === 'left' ? -amount : amount, behavior: 'smooth' });
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = scrollContainerRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY;
    }
  };

  const startEditing = (year: number) => {
    setEditingYear(year);
    setEditValue(year.toString());
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Only allow digits
    const val = e.target.value.replace(/\D/g, '');
    setEditValue(val);
  };

  const saveRename = (oldYear: number) => {
    const newY = parseInt(editValue, 10);
    if (isNaN(newY) || editValue.length !== 4) {
      showToast('El año debe tener formato de 4 dígitos (ej. 2026)', 'error');
      setEditingYear(null);
      return;
    }

    if (newY === oldYear) {
      setEditingYear(null);
      return;
    }

    if (years.includes(newY)) {
      showToast('Este año ya está registrado', 'error');
      setEditingYear(null);
      return;
    }

    const success = onRenameYear(oldYear, newY);
    if (success) {
      showToast(`Año cambiado a ${newY} correctamente`, 'success');
    }
    setEditingYear(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, oldYear: number) => {
    if (e.key === 'Enter') {
      saveRename(oldYear);
    } else if (e.key === 'Escape') {
      setEditingYear(null);
    }
  };

  return (
    <div
      className="flex items-center flex-nowrap bg-slate-100 border-b border-slate-200 p-2 gap-1.5 min-w-0"
      id="year-tabs-container"
    >
      <span className="shrink-0 whitespace-nowrap font-sans font-extrabold text-[10px] text-slate-500 uppercase tracking-widest px-2 mr-1">
        EJERCICIO FISCAL:
      </span>

      {/* Scroll Left Button */}
      {canScrollLeft && (
        <button
          type="button"
          id="btn-scroll-years-left"
          onClick={() => handleScrollBy('left')}
          className="shrink-0 flex items-center justify-center w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-blue-600 transition-colors cursor-pointer shadow-2xs"
          title="Ver ejercicios anteriores"
          aria-label="Desplazar años a la izquierda"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      )}

      {/* Horizontal Scrollable Tabs Track */}
      <div
        ref={scrollContainerRef}
        onScroll={updateScrollState}
        onWheel={handleWheel}
        className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto scroll-smooth [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        {years.map((yr) => {
          const isActive = yr === activeYear;
          const isEditing = yr === editingYear;

          return (
            <div
              key={yr}
              id={`year-tab-${yr}`}
              className={`group relative shrink-0 whitespace-nowrap flex items-center gap-2 px-4 py-2 rounded-t-lg border border-b-0 text-xs font-bold transition-all duration-150 select-none ${
                isActive
                  ? 'bg-white border-slate-200 text-blue-600 font-extrabold border-t-2 border-t-blue-600 shadow-xs z-10'
                  : 'bg-slate-50 border-transparent text-slate-600 hover:bg-slate-200/50 cursor-pointer'
              }`}
              onClick={() => !isEditing && confirmDeleteYear !== yr && onSelectYear(yr)}
              onDoubleClick={() => !isEditing && startEditing(yr)}
            >
              {isEditing ? (
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={editValue}
                    onChange={handleInputChange}
                    onKeyDown={(e) => handleKeyDown(e, yr)}
                    onBlur={() => saveRename(yr)}
                    autoFocus
                    maxLength={4}
                    className="w-14 text-center px-1 py-0.5 border border-blue-500 rounded bg-white text-slate-900 font-mono text-xs font-bold focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      saveRename(yr);
                    }}
                    className="p-0.5 hover:bg-blue-50 rounded text-blue-600 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : confirmDeleteYear === yr ? (
                <div className="flex items-center gap-1 bg-red-50 text-red-700 px-1.5 py-0.5 rounded border border-red-200">
                  <span className="font-sans text-[10px] font-bold">¿Borrar?</span>
                  <button
                    id={`btn-confirm-delete-${yr}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteYear(yr);
                      setConfirmDeleteYear(null);
                    }}
                    className="p-0.5 hover:bg-red-100 rounded text-red-600 cursor-pointer"
                    title="Confirmar eliminación"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    id={`btn-cancel-delete-${yr}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmDeleteYear(null);
                    }}
                    className="p-0.5 hover:bg-slate-200 rounded text-slate-500 cursor-pointer"
                    title="Cancelar"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <span className="font-mono tracking-wide">{yr}</span>
              )}

              {!isEditing && confirmDeleteYear !== yr && (
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity ml-1.5">
                  <button
                    id={`btn-edit-year-${yr}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      startEditing(yr);
                    }}
                    className="p-0.5 hover:bg-slate-200 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
                    title="Renombrar año"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  {years.length > 1 && (
                    <button
                      id={`btn-delete-year-${yr}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDeleteYear(yr);
                      }}
                      className="p-0.5 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded cursor-pointer animate-fade-in"
                      title="Eliminar año"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Scroll Right Button */}
      {canScrollRight && (
        <button
          type="button"
          id="btn-scroll-years-right"
          onClick={() => handleScrollBy('right')}
          className="shrink-0 flex items-center justify-center w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-blue-600 transition-colors cursor-pointer shadow-2xs"
          title="Ver ejercicios siguientes"
          aria-label="Desplazar años a la derecha"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      )}

      {/* "+" Add Year tab */}
      <button
        id="btn-add-year"
        onClick={onAddYear}
        className="shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/60 rounded-lg text-xs font-bold transition-all cursor-pointer shadow-2xs"
        title="Crear nuevo año clonando el activo"
      >
        <Plus className="w-3.5 h-3.5" />
        <span>Añadir Ejercicio</span>
      </button>
    </div>
  );
};
