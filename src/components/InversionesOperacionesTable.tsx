import React, { useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  ArrowLeftRight,
  Search,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Columns3,
} from 'lucide-react';
import { InversionOperacionRow, InversionOperacionTipo } from '../types';
import { computeOperacion, formatMoney } from '../utils/investments';
import { HelpTooltip } from './HelpTooltip';

interface InversionesOperacionesTableProps {
  operaciones: InversionOperacionRow[];
  plataformaOptions: string[];
  onAddOperacion: () => void;
  onUpdateOperacion: (id: string, patch: Partial<InversionOperacionRow>) => void;
  onDeleteOperacion: (id: string) => void;
  isOpen: boolean;
  onToggleOpen: () => void;
}

type OpSortKey = 'orden' | 'fecha_desc' | 'fecha_asc' | 'empresa' | 'total_desc' | 'total_asc';
type TableDensity = 'compacta' | 'completa';

const parseNullableNumber = (raw: string): number | null => {
  if (raw.trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
};

const getYearFromDate = (dateStr: string): string => {
  const m = /^(\d{4})-/.exec((dateStr || '').trim());
  return m ? m[1] : '';
};

export const InversionesOperacionesTable: React.FC<InversionesOperacionesTableProps> = ({
  operaciones,
  plataformaOptions,
  onAddOperacion,
  onUpdateOperacion,
  onDeleteOperacion,
  isOpen,
  onToggleOpen,
}) => {
  const [density, setDensity] = useState<TableDensity>('compacta');
  const [search, setSearch] = useState('');
  const [plataformaFilter, setPlataformaFilter] = useState('Todas');
  const [tipoFilter, setTipoFilter] = useState<'Todas' | InversionOperacionTipo>('Todas');
  const [anioFilter, setAnioFilter] = useState('Todos');
  const [sortBy, setSortBy] = useState<OpSortKey>('orden');

  const isCompact = density === 'compacta';

  // Unique filter dropdown values from current operations
  const { uniquePlataformas, uniqueAnios } = useMemo(() => {
    const platSet = new Set<string>();
    const anioSet = new Set<string>();
    for (const op of operaciones) {
      const p = (op.plataforma || '').trim();
      if (p) platSet.add(p);
      const y = getYearFromDate(op.fecha);
      if (y) anioSet.add(y);
    }
    return {
      uniquePlataformas: Array.from(platSet).sort((a, b) => a.localeCompare(b, 'es')),
      uniqueAnios: Array.from(anioSet).sort((a, b) => b.localeCompare(a)),
    };
  }, [operaciones]);

  const hasActiveFilters =
    search.trim() !== '' ||
    plataformaFilter !== 'Todas' ||
    tipoFilter !== 'Todas' ||
    anioFilter !== 'Todos' ||
    sortBy !== 'orden';

  const resetFilters = () => {
    setSearch('');
    setPlataformaFilter('Todas');
    setTipoFilter('Todas');
    setAnioFilter('Todos');
    setSortBy('orden');
  };

  // Filtered and sorted rows (never mutates original array order used by FIFO)
  const displayedRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = operaciones
      .map((row) => ({ row, calc: computeOperacion(row) }))
      .filter(({ row }) => {
        if (q) {
          const matchEmpresa = (row.empresa || '').toLowerCase().includes(q);
          const matchBolsa = (row.bolsa || '').toLowerCase().includes(q);
          if (!matchEmpresa && !matchBolsa) return false;
        }
        if (plataformaFilter !== 'Todas' && (row.plataforma || '').trim() !== plataformaFilter) {
          return false;
        }
        if (tipoFilter !== 'Todas' && row.operacion !== tipoFilter) {
          return false;
        }
        if (anioFilter !== 'Todos' && getYearFromDate(row.fecha) !== anioFilter) {
          return false;
        }
        return true;
      });

    if (sortBy === 'orden') return filtered;

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'fecha_desc':
          return (b.row.fecha || '').localeCompare(a.row.fecha || '');
        case 'fecha_asc':
          return (a.row.fecha || '').localeCompare(b.row.fecha || '');
        case 'empresa':
          return (a.row.empresa || '').localeCompare(b.row.empresa || '', 'es');
        case 'total_desc':
          return b.calc.total - a.calc.total;
        case 'total_asc':
          return a.calc.total - b.calc.total;
        default:
          return 0;
      }
    });
  }, [operaciones, search, plataformaFilter, tipoFilter, anioFilter, sortBy]);

  const comprasCount = useMemo(
    () => operaciones.filter((o) => o.operacion === 'Compra').length,
    [operaciones]
  );
  const ventasCount = operaciones.length - comprasCount;

  const colCount = isCompact ? 9 : 16;

  return (
    <section
      className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
      id="inversiones-operaciones-card"
      aria-labelledby="inversiones-operaciones-title"
    >
      {/* Collapsible Section Header */}
      <div className="px-4 py-3.5 bg-slate-50/70 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div
          role="button"
          tabIndex={0}
          id="inversiones-operaciones-toggle"
          aria-expanded={isOpen}
          aria-controls="inversiones-operaciones-content"
          onClick={onToggleOpen}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onToggleOpen();
            }
          }}
          className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg"
        >
          <span className="text-slate-400 shrink-0">
            {isOpen ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
          </span>
          <ArrowLeftRight className="w-4 h-4 text-slate-500 shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3
                id="inversiones-operaciones-title"
                className="font-sans font-bold text-xs uppercase tracking-wider text-slate-800 whitespace-nowrap"
              >
                Operaciones ({displayedRows.length}
                {displayedRows.length !== operaciones.length ? ` de ${operaciones.length}` : ''})
              </h3>
              <HelpTooltip
                title="Tabla de operaciones"
                description="Registra tus compras y ventas. El orden de cálculo FIFO siempre respeta el orden original de la tabla, aunque filtres u ordenes la vista."
                iconClassName="w-3.5 h-3.5 text-slate-400 hover:text-blue-600"
              />
              <span className="text-[11px] font-medium text-slate-500 ml-1 whitespace-nowrap">
                {comprasCount} compras · {ventasCount} ventas
              </span>
            </div>
            <span className="text-[11px] text-slate-500 block mt-0.5">
              En <span className="font-semibold text-emerald-700">Compra</span> las comisiones van en positivo; en{' '}
              <span className="font-semibold text-rose-700">Venta</span> en negativo.
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            id="btn-inversiones-add-operacion"
            onClick={onAddOperacion}
            className="flex items-center justify-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-all shadow-xs cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Añadir Operación
          </button>
        </div>
      </div>

      {isOpen && (
        <div id="inversiones-operaciones-content">
          {/* Filter / Search / Density Toolbar */}
          <div className="px-4 py-2.5 border-b border-slate-100 bg-white flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {/* Search */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  id="input-search-operaciones"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar empresa..."
                  className="pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 focus:bg-white rounded-lg text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 w-44 sm:w-52"
                />
              </div>

              {/* Plataforma filter */}
              <select
                value={plataformaFilter}
                onChange={(e) => setPlataformaFilter(e.target.value)}
                aria-label="Filtrar por plataforma"
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 hover:bg-white rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="Todas">Plataforma: Todas</option>
                {uniquePlataformas.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>

              {/* Tipo filter */}
              <select
                value={tipoFilter}
                onChange={(e) => setTipoFilter(e.target.value as 'Todas' | InversionOperacionTipo)}
                aria-label="Filtrar por operación"
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 hover:bg-white rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="Todas">Tipo: Todas</option>
                <option value="Compra">Compra</option>
                <option value="Venta">Venta</option>
              </select>

              {/* Year filter */}
              <select
                value={anioFilter}
                onChange={(e) => setAnioFilter(e.target.value)}
                aria-label="Filtrar por año"
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 hover:bg-white rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="Todos">Año: Todos</option>
                {uniqueAnios.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>

              {/* Sort */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as OpSortKey)}
                aria-label="Ordenar operaciones"
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 hover:bg-white rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                <option value="orden">Orden: Tabla (FIFO)</option>
                <option value="fecha_desc">Fecha: Reciente → Antigua</option>
                <option value="fecha_asc">Fecha: Antigua → Reciente</option>
                <option value="empresa">Empresa: A → Z</option>
                <option value="total_desc">Total €: Mayor → Menor</option>
                <option value="total_asc">Total €: Menor → Mayor</option>
              </select>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                  title="Limpiar filtros"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Limpiar</span>
                </button>
              )}
            </div>

            {/* Density toggle: Compacta vs Completa */}
            <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 shrink-0">
              <button
                type="button"
                id="btn-op-density-compacta"
                onClick={() => setDensity('compacta')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                  isCompact
                    ? 'bg-white text-blue-600 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" />
                Compacta
              </button>
              <button
                type="button"
                id="btn-op-density-completa"
                onClick={() => setDensity('completa')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                  !isCompact
                    ? 'bg-white text-blue-600 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Completa (15)
              </button>
            </div>
          </div>

          {/* Bounded-height Scrollable Table (sticky top header + sticky first 2 columns) */}
          <div className="overflow-auto max-h-[60vh]" id="inversiones-operaciones-wrapper">
            <table
              className={`w-full text-left border-separate border-spacing-0 ${
                isCompact ? 'min-w-[920px]' : 'min-w-[1720px]'
              }`}
              id="inversiones-operaciones-table"
            >
              <thead>
                <tr className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  {/* 1. Empresa (corner sticky) */}
                  <th className="sticky top-0 left-0 z-40 w-[160px] min-w-[160px] max-w-[160px] py-2.5 px-2.5 bg-slate-100 border-b border-r border-slate-200">
                    <div className="inline-flex items-center gap-1">
                      <span>Empresa</span>
                      <HelpTooltip
                        title="Empresa"
                        description="Nombre de la acción o activo."
                        iconClassName="w-3.5 h-3.5 text-slate-400 hover:text-blue-600"
                      />
                    </div>
                  </th>
                  {/* 2. Plataforma (corner sticky) */}
                  <th className="sticky top-0 left-[160px] z-40 w-[160px] min-w-[160px] max-w-[160px] py-2.5 px-2.5 bg-slate-100 border-b border-r-2 border-slate-300">
                    <div className="inline-flex items-center gap-1">
                      <span>Plataforma</span>
                      <HelpTooltip
                        title="Plataforma"
                        description="Cuenta de Patrimonio desde la que operas."
                        iconClassName="w-3.5 h-3.5 text-slate-400 hover:text-blue-600"
                      />
                    </div>
                  </th>

                  {!isCompact && (
                    <th className="sticky top-0 z-30 py-2.5 px-2.5 min-w-[100px] bg-slate-100 border-b border-slate-200">
                      <div className="inline-flex items-center gap-1">
                        <span>Bolsa</span>
                        <HelpTooltip
                          title="Bolsa"
                          description="Mercado donde cotiza el activo (informativo)."
                          iconClassName="w-3.5 h-3.5 text-slate-400 hover:text-blue-600"
                        />
                      </div>
                    </th>
                  )}

                  <th className="sticky top-0 z-30 py-2.5 px-2.5 min-w-[108px] bg-slate-100 border-b border-slate-200">
                    <div className="inline-flex items-center gap-1">
                      <span>Operacion</span>
                      <HelpTooltip
                        title="Operación"
                        description="Indica si es una Compra o una Venta."
                        iconClassName="w-3.5 h-3.5 text-slate-400 hover:text-blue-600"
                      />
                    </div>
                  </th>

                  <th className="sticky top-0 z-30 py-2.5 px-2.5 text-right min-w-[105px] bg-slate-100 border-b border-slate-200">
                    <div className="inline-flex items-center justify-end gap-1">
                      <span>Precio $</span>
                      <HelpTooltip
                        title="Precio ($)"
                        description="Precio por acción en dólares."
                        iconClassName="w-3.5 h-3.5 text-slate-400 hover:text-blue-600"
                      />
                    </div>
                  </th>

                  {!isCompact && (
                    <th className="sticky top-0 z-30 py-2.5 px-2.5 text-right min-w-[110px] bg-slate-200 border-b border-slate-200">
                      <div className="inline-flex items-center justify-end gap-1">
                        <span>Precio €</span>
                        <HelpTooltip
                          title="Precio (€)"
                          description="Precio por acción convertido a euros."
                          formula="Precio $ / Cambio"
                          iconClassName="w-3.5 h-3.5 text-slate-400 hover:text-blue-600"
                        />
                      </div>
                    </th>
                  )}

                  <th className="sticky top-0 z-30 py-2.5 px-2.5 text-right min-w-[96px] bg-slate-100 border-b border-slate-200">
                    <div className="inline-flex items-center justify-end gap-1">
                      <span>Cantidad</span>
                      <HelpTooltip
                        title="Cantidad"
                        description="Número de acciones (admite decimales)."
                        iconClassName="w-3.5 h-3.5 text-slate-400 hover:text-blue-600"
                      />
                    </div>
                  </th>

                  {!isCompact && (
                    <>
                      <th className="sticky top-0 z-30 py-2.5 px-2.5 text-right min-w-[100px] bg-slate-100 border-b border-slate-200">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>Cambio</span>
                          <HelpTooltip
                            title="Tipo de cambio"
                            description="Dólares equivalentes a 1 euro en la operación."
                            iconClassName="w-3.5 h-3.5 text-slate-400 hover:text-blue-600"
                          />
                        </div>
                      </th>
                      <th className="sticky top-0 z-30 py-2.5 px-2.5 text-right min-w-[125px] bg-slate-200 border-b border-slate-200">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>Total accion $</span>
                          <HelpTooltip
                            title="Total acción ($)"
                            description="Importe bruto en dólares sin comisiones."
                            formula="Precio $ × Cantidad"
                            iconClassName="w-3.5 h-3.5 text-slate-400 hover:text-blue-600"
                          />
                        </div>
                      </th>
                      <th className="sticky top-0 z-30 py-2.5 px-2.5 text-right min-w-[125px] bg-slate-200 border-b border-slate-200">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>Total accion €</span>
                          <HelpTooltip
                            title="Total acción (€)"
                            description="Importe bruto en euros sin comisiones."
                            formula="Precio € × Cantidad"
                            iconClassName="w-3.5 h-3.5 text-slate-400 hover:text-blue-600"
                          />
                        </div>
                      </th>
                    </>
                  )}

                  <th className="sticky top-0 z-30 py-2.5 px-2.5 min-w-[132px] bg-slate-100 border-b border-slate-200">
                    <div className="inline-flex items-center gap-1">
                      <span>Fecha</span>
                      <HelpTooltip
                        title="Fecha"
                        description="Fecha de la operación (usada para año y meses)."
                        iconClassName="w-3.5 h-3.5 text-slate-400 hover:text-blue-600"
                      />
                    </div>
                  </th>

                  {!isCompact && (
                    <>
                      <th className="sticky top-0 z-30 py-2.5 px-2.5 text-right min-w-[122px] bg-slate-100 border-b border-slate-200">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>Coste AutoFX</span>
                          <HelpTooltip
                            title="Coste AutoFX (€)"
                            description="Comisión por cambio de divisa (positiva en Compra, negativa en Venta)."
                            iconClassName="w-3.5 h-3.5 text-slate-400 hover:text-blue-600"
                          />
                        </div>
                      </th>
                      <th className="sticky top-0 z-30 py-2.5 px-2.5 text-right min-w-[122px] bg-slate-100 border-b border-slate-200">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>Transacciones</span>
                          <HelpTooltip
                            title="Transacciones (€)"
                            description="Comisión del bróker (positiva en Compra, negativa en Venta)."
                            iconClassName="w-3.5 h-3.5 text-slate-400 hover:text-blue-600"
                          />
                        </div>
                      </th>
                    </>
                  )}

                  <th className="sticky top-0 z-30 py-2.5 px-2.5 text-right min-w-[115px] bg-slate-200 border-b border-slate-200">
                    <div className="inline-flex items-center justify-end gap-1">
                      <span>Comisiones</span>
                      <HelpTooltip
                        title="Total comisiones (€)"
                        description="Suma de las dos comisiones."
                        formula="Coste AutoFX + Transacciones"
                        iconClassName="w-3.5 h-3.5 text-slate-400 hover:text-blue-600"
                      />
                    </div>
                  </th>

                  <th className="sticky top-0 z-30 py-2.5 px-2.5 text-right min-w-[115px] bg-slate-200 border-b border-slate-200">
                    <div className="inline-flex items-center justify-end gap-1">
                      <span>Total</span>
                      <HelpTooltip
                        title="Total (€)"
                        description="Coste pagado en Compra o importe neto recibido en Venta."
                        formula="Total accion € + Total Comisiones"
                        iconClassName="w-3.5 h-3.5 text-slate-400 hover:text-blue-600"
                      />
                    </div>
                  </th>

                  <th className="sticky top-0 z-30 py-2.5 px-2 text-center w-10 bg-slate-100 border-b border-slate-200"></th>
                </tr>
              </thead>

              <tbody className="text-xs font-sans">
                {displayedRows.length === 0 ? (
                  <tr>
                    <td colSpan={colCount} className="py-10 px-4 text-center bg-white">
                      <div className="max-w-md mx-auto space-y-2.5">
                        <div className="w-11 h-11 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                          <ArrowLeftRight className="w-5 h-5" />
                        </div>
                        <div className="space-y-1">
                          <h4 className="font-bold text-slate-700 text-sm">
                            {operaciones.length === 0
                              ? 'No hay operaciones registradas'
                              : 'Ninguna operación coincide con los filtros'}
                          </h4>
                          <p className="text-slate-400 text-xs">
                            {operaciones.length === 0
                              ? 'Añade compras y ventas en orden cronológico para calcular automáticamente los resultados FIFO.'
                              : 'Prueba a cambiar la búsqueda o limpiar los filtros activos.'}
                          </p>
                        </div>
                        <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
                          {operaciones.length > 0 && hasActiveFilters ? (
                            <button
                              type="button"
                              onClick={resetFilters}
                              className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg transition-all cursor-pointer"
                            >
                              Limpiar filtros
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={onAddOperacion}
                              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-all cursor-pointer"
                            >
                              Añadir Operación
                            </button>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : (
                  displayedRows.map(({ row, calc }) => {
                    const currentPlataforma = row.plataforma ?? '';
                    const hasCustomPlataforma =
                      currentPlataforma.trim() !== '' &&
                      !plataformaOptions.some(
                        (opt) => opt.toLowerCase() === currentPlataforma.trim().toLowerCase()
                      );

                    return (
                      <tr
                        key={row.id}
                        id={`inversiones-op-row-${row.id}`}
                        className="group hover:bg-slate-50 transition-colors"
                      >
                        {/* 1. Empresa (sticky) */}
                        <td className="sticky left-0 z-20 w-[160px] min-w-[160px] max-w-[160px] py-1.5 px-2 bg-white group-hover:bg-slate-50 border-b border-r border-slate-100 transition-colors">
                          <input
                            type="text"
                            value={row.empresa}
                            onChange={(e) => onUpdateOperacion(row.id, { empresa: e.target.value })}
                            placeholder="Empresa..."
                            aria-label="Empresa"
                            className="w-full bg-transparent border border-transparent hover:border-slate-300 focus:border-blue-500 focus:bg-white rounded-lg px-2 py-1 font-semibold text-slate-800 transition-all focus:outline-none"
                          />
                        </td>

                        {/* 2. Plataforma (sticky) */}
                        <td className="sticky left-[160px] z-20 w-[160px] min-w-[160px] max-w-[160px] py-1.5 px-2 bg-white group-hover:bg-slate-50 border-b border-r-2 border-slate-200 transition-colors">
                          <select
                            value={currentPlataforma}
                            onChange={(e) =>
                              onUpdateOperacion(row.id, { plataforma: e.target.value })
                            }
                            aria-label="Plataforma"
                            className="w-full font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-white focus:bg-white focus:border-blue-500 rounded-lg px-2 py-1 text-xs transition-all cursor-pointer focus:outline-none"
                          >
                            <option value="">Seleccionar...</option>
                            {plataformaOptions.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                            {hasCustomPlataforma && (
                              <option value={currentPlataforma}>{currentPlataforma}</option>
                            )}
                          </select>
                        </td>

                        {!isCompact && (
                          <td className="py-1.5 px-2 border-b border-slate-100">
                            <input
                              type="text"
                              value={row.bolsa}
                              onChange={(e) => onUpdateOperacion(row.id, { bolsa: e.target.value })}
                              placeholder="Bolsa..."
                              aria-label="Bolsa"
                              className="w-full bg-transparent border border-transparent hover:border-slate-300 focus:border-blue-500 focus:bg-white rounded-lg px-2 py-1 font-medium text-slate-700 transition-all focus:outline-none"
                            />
                          </td>
                        )}

                        <td className="py-1.5 px-2 border-b border-slate-100">
                          <select
                            value={row.operacion}
                            onChange={(e) =>
                              onUpdateOperacion(row.id, {
                                operacion: e.target.value as InversionOperacionTipo,
                              })
                            }
                            aria-label="Operacion"
                            className={`w-full font-bold rounded-lg px-2 py-1 text-xs border transition-all cursor-pointer focus:outline-none ${
                              row.operacion === 'Compra'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                            }`}
                          >
                            <option value="Compra">Compra</option>
                            <option value="Venta">Venta</option>
                          </select>
                        </td>

                        <td className="py-1.5 px-2 text-right border-b border-slate-100">
                          <input
                            type="number"
                            step="any"
                            value={row.precioUsd ?? ''}
                            onChange={(e) =>
                              onUpdateOperacion(row.id, {
                                precioUsd: parseNullableNumber(e.target.value),
                              })
                            }
                            placeholder="0,00"
                            aria-label="Precio $"
                            className="w-full text-right font-mono tabular-nums font-semibold text-slate-900 bg-slate-50 border border-slate-200 hover:bg-white focus:bg-white focus:border-blue-500 rounded-lg px-2 py-1 transition-all focus:outline-none"
                          />
                        </td>

                        {!isCompact && (
                          <td className="py-1.5 px-2.5 text-right font-mono tabular-nums font-semibold text-slate-700 bg-slate-50/70 border-b border-slate-100 whitespace-nowrap">
                            {formatMoney(calc.precioEur, 'EUR')}
                          </td>
                        )}

                        <td className="py-1.5 px-2 text-right border-b border-slate-100">
                          <input
                            type="number"
                            step="any"
                            min="0"
                            value={row.cantidad ?? ''}
                            onChange={(e) =>
                              onUpdateOperacion(row.id, {
                                cantidad: parseNullableNumber(e.target.value),
                              })
                            }
                            placeholder="0"
                            aria-label="Cantidad"
                            className="w-full text-right font-mono tabular-nums font-semibold text-slate-900 bg-slate-50 border border-slate-200 hover:bg-white focus:bg-white focus:border-blue-500 rounded-lg px-2 py-1 transition-all focus:outline-none"
                          />
                        </td>

                        {!isCompact && (
                          <>
                            <td className="py-1.5 px-2 text-right border-b border-slate-100">
                              <input
                                type="number"
                                step="any"
                                min="0"
                                value={row.cambio ?? ''}
                                onChange={(e) =>
                                  onUpdateOperacion(row.id, {
                                    cambio: parseNullableNumber(e.target.value),
                                  })
                                }
                                placeholder="0,00"
                                aria-label="Cambio"
                                className="w-full text-right font-mono tabular-nums font-semibold text-slate-900 bg-slate-50 border border-slate-200 hover:bg-white focus:bg-white focus:border-blue-500 rounded-lg px-2 py-1 transition-all focus:outline-none"
                              />
                            </td>
                            <td className="py-1.5 px-2.5 text-right font-mono tabular-nums font-semibold text-slate-700 bg-slate-50/70 border-b border-slate-100 whitespace-nowrap">
                              {formatMoney(calc.totalAccionUsd, 'USD')}
                            </td>
                            <td className="py-1.5 px-2.5 text-right font-mono tabular-nums font-semibold text-slate-800 bg-slate-50/70 border-b border-slate-100 whitespace-nowrap">
                              {formatMoney(calc.totalAccionEur, 'EUR')}
                            </td>
                          </>
                        )}

                        <td className="py-1.5 px-2 border-b border-slate-100">
                          <input
                            type="date"
                            value={row.fecha}
                            onChange={(e) => onUpdateOperacion(row.id, { fecha: e.target.value })}
                            aria-label="Fecha"
                            className="w-full font-mono text-xs text-slate-800 bg-slate-50 border border-slate-200 hover:bg-white focus:bg-white focus:border-blue-500 rounded-lg px-2 py-1 transition-all focus:outline-none cursor-pointer"
                          />
                        </td>

                        {!isCompact && (
                          <>
                            <td className="py-1.5 px-2 text-right border-b border-slate-100">
                              <input
                                type="number"
                                step="any"
                                value={row.costeAutoFX ?? ''}
                                onChange={(e) =>
                                  onUpdateOperacion(row.id, {
                                    costeAutoFX: parseNullableNumber(e.target.value),
                                  })
                                }
                                placeholder="0,00"
                                aria-label="Coste AutoFX"
                                className="w-full text-right font-mono tabular-nums font-semibold text-slate-900 bg-slate-50 border border-slate-200 hover:bg-white focus:bg-white focus:border-blue-500 rounded-lg px-2 py-1 transition-all focus:outline-none"
                              />
                            </td>
                            <td className="py-1.5 px-2 text-right border-b border-slate-100">
                              <input
                                type="number"
                                step="any"
                                value={row.transacciones ?? ''}
                                onChange={(e) =>
                                  onUpdateOperacion(row.id, {
                                    transacciones: parseNullableNumber(e.target.value),
                                  })
                                }
                                placeholder="0,00"
                                aria-label="Transacciones"
                                className="w-full text-right font-mono tabular-nums font-semibold text-slate-900 bg-slate-50 border border-slate-200 hover:bg-white focus:bg-white focus:border-blue-500 rounded-lg px-2 py-1 transition-all focus:outline-none"
                              />
                            </td>
                          </>
                        )}

                        <td className="py-1.5 px-2.5 text-right font-mono tabular-nums font-semibold text-slate-700 bg-slate-50/70 border-b border-slate-100 whitespace-nowrap">
                          {formatMoney(calc.totalComisiones, 'EUR')}
                        </td>

                        <td className="py-1.5 px-2.5 text-right font-mono tabular-nums font-bold text-slate-900 bg-slate-100/70 border-b border-slate-100 whitespace-nowrap">
                          {formatMoney(calc.total, 'EUR')}
                        </td>

                        <td className="py-1.5 px-1.5 text-center border-b border-slate-100">
                          <button
                            type="button"
                            onClick={() => onDeleteOperacion(row.id)}
                            className="p-1 text-slate-300 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Eliminar operación"
                            aria-label="Eliminar operación"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
