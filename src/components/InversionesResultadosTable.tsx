import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Percent,
  Search,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Columns3,
} from 'lucide-react';
import {
  InversionResultadoRow,
  formatDecimal2,
  formatMoney,
  formatPercentFromRatio,
  formatQuantity,
} from '../utils/investments';
import { HelpTooltip } from './HelpTooltip';

interface InversionesResultadosTableProps {
  resultados: InversionResultadoRow[];
  beneficioEstimado: number;
  tipoCambioEstimado: number;
  onChangeBeneficioEstimado: (val: number) => void;
  onChangeTipoCambioEstimado: (val: number) => void;
  isOpen: boolean;
  onToggleOpen: () => void;
}

type ResSortKey =
  | 'fifo'
  | 'anio_desc'
  | 'anio_asc'
  | 'cantidad_desc'
  | 'ganancia_desc'
  | 'ganancia_asc'
  | 'gr_desc'
  | 'gr_asc'
  | 'pct_desc'
  | 'pct_asc';
type TableDensity = 'compacta' | 'completa';

const getBancoBgClass = (plataforma: string): string => {
  switch (plataforma.trim().toUpperCase()) {
    case 'DEGIRO':
      return 'bg-[#C5D9F1]';
    case 'REVOLUT':
      return 'bg-[#FDE9D9]';
    case 'TRADE':
    case 'TRADE-REP':
      return 'bg-[#E4DFEC]';
    case 'N26':
      return 'bg-[#EBF1DE]';
    default:
      return 'bg-[#DCE6F1]';
  }
};

const getTrafficLightClass = (ganancia: number, estimacion: number): string => {
  if (ganancia < 0) {
    return 'bg-[#FFC7CE] text-[#9C0006]';
  }
  if (ganancia >= estimacion) {
    return 'bg-[#C6EFCE] text-[#006100]';
  }
  return 'bg-[#FFEB9C] text-[#9C6500]';
};

const getGtcClass = (gtc: number): string => {
  return gtc >= 0 ? 'bg-[#C6EFCE] text-[#006100]' : 'bg-[#FFC7CE] text-[#9C0006]';
};

export const InversionesResultadosTable: React.FC<InversionesResultadosTableProps> = ({
  resultados,
  beneficioEstimado,
  tipoCambioEstimado,
  onChangeBeneficioEstimado,
  onChangeTipoCambioEstimado,
  isOpen,
  onToggleOpen,
}) => {
  const [density, setDensity] = useState<TableDensity>('compacta');
  const [search, setSearch] = useState('');
  const [plataformaFilter, setPlataformaFilter] = useState('Todas');
  const [estadoFilter, setEstadoFilter] = useState<'Todas' | 'venta' | 'abierta'>('Todas');
  const [anioFilter, setAnioFilter] = useState('Todos');
  const [sortBy, setSortBy] = useState<ResSortKey>('fifo');

  const isCompact = density === 'compacta';

  const warningCount = useMemo(
    () => resultados.filter((r) => (r.insufficientSharesWarning ?? 0) > 0).length,
    [resultados]
  );

  const ventasCount = useMemo(
    () => resultados.filter((r) => r.kind === 'venta').length,
    [resultados]
  );
  const abiertasCount = resultados.length - ventasCount;

  const { uniquePlataformas, uniqueAnios } = useMemo(() => {
    const platSet = new Set<string>();
    const anioSet = new Set<number>();
    for (const r of resultados) {
      if (r.plataforma.trim()) platSet.add(r.plataforma.trim());
      if (r.anio) anioSet.add(r.anio);
    }
    return {
      uniquePlataformas: Array.from(platSet).sort((a, b) => a.localeCompare(b, 'es')),
      uniqueAnios: Array.from(anioSet).sort((a, b) => b - a),
    };
  }, [resultados]);

  const hasActiveFilters =
    search.trim() !== '' ||
    plataformaFilter !== 'Todas' ||
    estadoFilter !== 'Todas' ||
    anioFilter !== 'Todos' ||
    sortBy !== 'fifo';

  const resetFilters = () => {
    setSearch('');
    setPlataformaFilter('Todas');
    setEstadoFilter('Todas');
    setAnioFilter('Todos');
    setSortBy('fifo');
  };

  const displayedRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = resultados.filter((r) => {
      if (q && !r.empresa.toLowerCase().includes(q)) return false;
      if (plataformaFilter !== 'Todas' && r.plataforma.trim() !== plataformaFilter) return false;
      if (estadoFilter !== 'Todas' && r.kind !== estadoFilter) return false;
      if (anioFilter !== 'Todos' && String(r.anio) !== anioFilter) return false;
      return true;
    });

    if (sortBy === 'fifo') return filtered;

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'anio_desc':
          return b.anio - a.anio;
        case 'anio_asc':
          return a.anio - b.anio;
        case 'cantidad_desc':
          return b.cantidad - a.cantidad;
        case 'ganancia_desc':
          return b.g - a.g;
        case 'ganancia_asc':
          return a.g - b.g;
        case 'gr_desc':
          return b.gr - a.gr;
        case 'gr_asc':
          return a.gr - b.gr;
        case 'pct_desc':
          return b.beneficioFinalPct - a.beneficioFinalPct;
        case 'pct_asc':
          return a.beneficioFinalPct - b.beneficioFinalPct;
        default:
          return 0;
      }
    });
  }, [resultados, search, plataformaFilter, estadoFilter, anioFilter, sortBy]);

  const colCount = isCompact ? 10 : 19;

  return (
    <div className="space-y-2.5">
      <section
        className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
        id="inversiones-resultados-card"
        aria-labelledby="inversiones-resultados-title"
      >
        {/* Collapsible Section Header + Estimation Parameters */}
        <div className="px-4 py-3.5 bg-slate-50/70 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div
            role="button"
            tabIndex={0}
            id="inversiones-resultados-toggle"
            aria-expanded={isOpen}
            aria-controls="inversiones-resultados-content"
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
            <BarChart3 className="w-4 h-4 text-slate-500 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3
                  id="inversiones-resultados-title"
                  className="font-sans font-bold text-xs uppercase tracking-wider text-slate-800 whitespace-nowrap"
                >
                  Resultados FIFO ({displayedRows.length}
                  {displayedRows.length !== resultados.length ? ` de ${resultados.length}` : ''})
                </h3>
                <HelpTooltip
                  title="Tabla de resultados (FIFO)"
                  description="Calcula el resultado de cada venta emparejándola con tus compras más antiguas (FIFO) y estima las posiciones que siguen abiertas usando tus parámetros."
                  iconClassName="w-3.5 h-3.5 text-slate-400 hover:text-blue-600"
                />
                <span className="text-[11px] font-medium text-slate-500 ml-1 whitespace-nowrap">
                  {ventasCount} ventas · {abiertasCount} abiertas
                </span>
              </div>
              <span className="text-[11px] text-slate-500 block mt-0.5">
                Retención fija: 19 % · Comisión de venta estimada: 0,4 % · Recálculo automático
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 bg-white border border-slate-200 px-3 py-1.5 rounded-xl shadow-2xs shrink-0">
            <div className="flex items-center gap-2">
              <label
                htmlFor="input-beneficio-estimado"
                className="text-xs font-bold text-slate-700 flex items-center gap-1 whitespace-nowrap"
              >
                <Percent className="w-3.5 h-3.5 text-blue-600" />
                <span>Beneficio est. (%):</span>
              </label>
              <input
                id="input-beneficio-estimado"
                type="number"
                step="any"
                value={Number.isFinite(beneficioEstimado) ? beneficioEstimado : ''}
                onChange={(e) => {
                  const parsed = parseFloat(e.target.value);
                  onChangeBeneficioEstimado(Number.isFinite(parsed) ? parsed : 0);
                }}
                className="w-18 px-2 py-1 text-xs font-mono tabular-nums font-bold text-slate-900 bg-white border border-slate-300 rounded-lg shadow-2xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none text-right"
              />
            </div>

            <div className="hidden sm:block h-4 w-px bg-slate-200" />

            <div className="flex items-center gap-2">
              <label
                htmlFor="input-tipo-cambio-estimado"
                className="text-xs font-bold text-slate-700 whitespace-nowrap"
              >
                Cambio est. ($/€):
              </label>
              <input
                id="input-tipo-cambio-estimado"
                type="number"
                step="any"
                min="0"
                value={Number.isFinite(tipoCambioEstimado) ? tipoCambioEstimado : ''}
                onChange={(e) => {
                  const parsed = parseFloat(e.target.value);
                  onChangeTipoCambioEstimado(Number.isFinite(parsed) ? parsed : 0);
                }}
                className="w-18 px-2 py-1 text-xs font-mono tabular-nums font-bold text-slate-900 bg-white border border-slate-300 rounded-lg shadow-2xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none text-right"
              />
            </div>
          </div>
        </div>

        {isOpen && (
          <div id="inversiones-resultados-content">
            {/* Filter / Search / Density Toolbar */}
            <div className="px-4 py-2.5 border-b border-slate-100 bg-white flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                {/* Search */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    id="input-search-resultados"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar acción..."
                    className="pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 focus:bg-white rounded-lg text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 w-44 sm:w-52"
                  />
                </div>

                {/* Plataforma filter */}
                <select
                  value={plataformaFilter}
                  onChange={(e) => setPlataformaFilter(e.target.value)}
                  aria-label="Filtrar resultados por banco"
                  className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 hover:bg-white rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="Todas">Banco: Todos</option>
                  {uniquePlataformas.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>

                {/* Estado filter */}
                <select
                  value={estadoFilter}
                  onChange={(e) =>
                    setEstadoFilter(e.target.value as 'Todas' | 'venta' | 'abierta')
                  }
                  aria-label="Filtrar resultados por estado"
                  className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 hover:bg-white rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="Todas">Estado: Todas</option>
                  <option value="venta">Ventas realizadas</option>
                  <option value="abierta">Posiciones abiertas</option>
                </select>

                {/* Year filter */}
                <select
                  value={anioFilter}
                  onChange={(e) => setAnioFilter(e.target.value)}
                  aria-label="Filtrar resultados por año"
                  className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 hover:bg-white rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="Todos">Año: Todos</option>
                  {uniqueAnios.map((y) => (
                    <option key={y} value={String(y)}>
                      {y}
                    </option>
                  ))}
                </select>

                {/* Sort */}
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as ResSortKey)}
                  aria-label="Ordenar resultados"
                  className="w-[155px] px-2.5 py-1.5 bg-slate-50 border border-slate-200 hover:bg-white rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer truncate"
                >
                  <option value="fifo">Orden: FIFO</option>
                  <option value="anio_desc">Año: ↓</option>
                  <option value="anio_asc">Año: ↑</option>
                  <option value="cantidad_desc">Cantidad: ↓</option>
                  <option value="ganancia_desc">Ganancia €: ↓</option>
                  <option value="ganancia_asc">Ganancia €: ↑</option>
                  <option value="gr_desc">G. real €: ↓</option>
                  <option value="gr_asc">G. real €: ↑</option>
                  <option value="pct_desc">% Final: ↓</option>
                  <option value="pct_asc">% Final: ↑</option>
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

              {/* Density toggle */}
              <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 shrink-0">
                <button
                  type="button"
                  id="btn-res-density-compacta"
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
                  id="btn-res-density-completa"
                  onClick={() => setDensity('completa')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                    !isCompact
                      ? 'bg-white text-blue-600 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Completa (19)
                </button>
              </div>
            </div>

            {/* Optional warning when sales exceeded available FIFO shares */}
            {warningCount > 0 && (
              <div className="mx-4 mt-3 px-3.5 py-2 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2 text-xs text-amber-800">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  {warningCount === 1
                    ? 'Hay 1 venta con más acciones de las disponibles en sus compras previas. Su coste de compra puede estar incompleto.'
                    : `Hay ${warningCount} ventas con más acciones de las disponibles en sus compras previas. Su coste de compra puede estar incompleto.`}
                </span>
              </div>
            )}

            {/* Bounded-height Scrollable Table (2D sticky headers & first two columns) */}
            <div className="overflow-auto max-h-[60vh]" id="inversiones-resultados-wrapper">
              {isCompact ? (
                <table
                  className="w-full text-left border-separate border-spacing-0 min-w-[920px]"
                  id="inversiones-resultados-table"
                >
                  <thead>
                    <tr className="text-[10px] font-bold text-slate-900 uppercase tracking-wide">
                      <th className="sticky top-0 left-0 z-40 w-[160px] min-w-[160px] max-w-[160px] py-2.5 px-2.5 bg-[#B8CCE4] border-b border-r border-slate-300 text-left">
                        <div className="inline-flex items-center gap-1">
                          <span>ACCION</span>
                          <HelpTooltip title="Acción" description="Nombre de la empresa o activo." />
                        </div>
                      </th>
                      <th className="sticky top-0 left-[160px] z-40 w-[125px] min-w-[125px] max-w-[125px] py-2.5 px-2.5 bg-[#B8CCE4] border-b border-r-2 border-slate-400 text-left">
                        <div className="inline-flex items-center gap-1">
                          <span>BANCO</span>
                          <HelpTooltip title="Banco / Plataforma" description="Plataforma de la operación." />
                        </div>
                      </th>
                      <th className="sticky top-0 z-30 py-2.5 px-2 bg-[#B8CCE4] border-b border-r border-slate-300 text-center min-w-[82px]">
                        ESTADO
                      </th>
                      <th className="sticky top-0 z-30 py-2.5 px-2.5 bg-[#B8CCE4] border-b border-r border-slate-300 text-right min-w-[66px]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>AÑO</span>
                          <HelpTooltip title="Año" description="Año de la venta o del último lote pendiente." />
                        </div>
                      </th>
                      <th className="sticky top-0 z-30 py-2.5 px-2.5 bg-[#B8CCE4] border-b border-r border-slate-300 text-right min-w-[86px]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>CANT.</span>
                          <HelpTooltip title="Cantidad" description="Número de acciones vendidas o abiertas." />
                        </div>
                      </th>
                      <th className="sticky top-0 z-30 py-2.5 px-2.5 bg-[#B8CCE4] border-b border-r border-slate-300 text-right min-w-[105px]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>COMPRA €</span>
                          <HelpTooltip title="Coste total compra (€)" description="Coste en euros con comisiones." formula="CC + ComC" />
                        </div>
                      </th>
                      <th className="sticky top-0 z-30 py-2.5 px-2.5 bg-[#B8CCE4] border-b border-r border-slate-300 text-right min-w-[105px]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>VENTA €</span>
                          <HelpTooltip title="Importe neto venta (€)" description="Importe en euros descontando comisiones." formula="V + ComV" />
                        </div>
                      </th>
                      <th className="sticky top-0 z-30 py-2.5 px-2.5 bg-[#B8CCE4] border-b border-r border-slate-300 text-right min-w-[110px]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>GANANCIA €</span>
                          <HelpTooltip title="Ganancia total (€)" description="Beneficio bruto en euros sin comisiones (incluye divisa)." formula="V − CC" />
                        </div>
                      </th>
                      <th className="sticky top-0 z-30 py-2.5 px-2.5 bg-[#B8CCE4] border-b border-r border-slate-300 text-right min-w-[115px]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>G. REAL €</span>
                          <HelpTooltip title="Ganancia neta final (€)" description="Beneficio limpio tras comisiones y retención del 19 %." formula="GCC − R" />
                        </div>
                      </th>
                      <th className="sticky top-0 z-30 py-2.5 px-2.5 bg-[#B8CCE4] border-b border-slate-300 text-right min-w-[100px]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>% FINAL</span>
                          <HelpTooltip title="Rentabilidad final (%)" description="Porcentaje neto ganado sobre el coste de compra." formula="GR / CC" />
                        </div>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="text-xs font-sans">
                    {displayedRows.length === 0 ? (
                      <tr>
                        <td colSpan={colCount} className="py-10 px-4 text-center bg-white">
                          <div className="max-w-md mx-auto space-y-2">
                            <div className="w-11 h-11 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                              <BarChart3 className="w-5 h-5" />
                            </div>
                            <h4 className="font-bold text-slate-700 text-sm">
                              {resultados.length === 0
                                ? 'Sin resultados que mostrar'
                                : 'Ningún resultado coincide con los filtros'}
                            </h4>
                            <p className="text-slate-400 text-xs">
                              {resultados.length === 0
                                ? 'Registra operaciones válidas en Operaciones para calcular ventas y posiciones abiertas.'
                                : 'Prueba a cambiar la búsqueda o limpiar los filtros activos.'}
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      displayedRows.map((row) => {
                        const isVenta = row.kind === 'venta';
                        const bancoBg = getBancoBgClass(row.plataforma);
                        const gainClass = isVenta
                          ? getTrafficLightClass(row.g, row.estimacionG)
                          : 'bg-[#DAEEF3] text-slate-900';

                        return (
                          <tr key={row.id} id={`inversiones-res-row-${row.id}`} className="text-slate-900">
                            <td className="sticky left-0 z-20 w-[160px] min-w-[160px] max-w-[160px] py-2 px-2.5 bg-[#DCE6F1] border-b border-r border-slate-300 font-bold text-slate-900">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="truncate" title={row.empresa}>
                                  {row.empresa}
                                </span>
                                {row.insufficientSharesWarning !== undefined && (
                                  <span
                                    title={`Faltan ${formatQuantity(row.insufficientSharesWarning)} acciones en compras previas`}
                                    className="shrink-0 text-amber-600"
                                  >
                                    <AlertTriangle className="w-3.5 h-3.5" />
                                  </span>
                                )}
                              </div>
                            </td>
                            <td
                              className={`sticky left-[160px] z-20 w-[125px] min-w-[125px] max-w-[125px] py-2 px-2.5 ${bancoBg} border-b border-r-2 border-slate-400 font-medium text-slate-900 truncate`}
                              title={row.plataforma}
                            >
                              {row.plataforma}
                            </td>
                            <td className="py-2 px-2 bg-[#DCE6F1] border-b border-r border-slate-300 text-center whitespace-nowrap">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                                  isVenta
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                    : 'bg-sky-100 text-sky-800 border border-sky-200'
                                }`}
                              >
                                {isVenta ? 'Venta' : 'Abierta'}
                              </span>
                            </td>
                            <td className="py-2 px-2.5 bg-[#DCE6F1] border-b border-r border-slate-300 text-right font-mono tabular-nums whitespace-nowrap">
                              {row.anio}
                            </td>
                            <td className="py-2 px-2.5 bg-[#DCE6F1] border-b border-r border-slate-300 text-right font-mono tabular-nums whitespace-nowrap">
                              {formatQuantity(row.cantidad)}
                            </td>
                            <td className="py-2 px-2.5 bg-[#DCE6F1] border-b border-r border-slate-300 text-right font-mono tabular-nums whitespace-nowrap">
                              {formatMoney(row.ccc, 'EUR')}
                            </td>
                            <td className="py-2 px-2.5 bg-[#DCE6F1] border-b border-r border-slate-300 text-right font-mono tabular-nums whitespace-nowrap">
                              {formatMoney(row.vcc, 'EUR')}
                            </td>
                            <td
                              className={`py-2 px-2.5 ${gainClass} border-b border-r border-slate-300 text-right font-mono tabular-nums font-semibold whitespace-nowrap`}
                            >
                              {formatMoney(row.g, 'EUR')}
                            </td>
                            <td className="py-2 px-2.5 bg-[#DCE6F1] border-b border-r border-slate-300 text-right font-mono tabular-nums font-bold whitespace-nowrap">
                              {formatMoney(row.gr, 'EUR')}
                            </td>
                            <td className="py-2 px-2.5 bg-[#DCE6F1] border-b border-slate-300 text-right font-mono tabular-nums font-bold whitespace-nowrap">
                              {formatPercentFromRatio(row.beneficioFinalPct)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              ) : (
                <table
                  className="w-full text-left border-separate border-spacing-0 min-w-[2280px]"
                  id="inversiones-resultados-table"
                >
                  <thead>
                    {/* Level 1: Group headers (sticky top-0, fixed height 34px) */}
                    <tr className="text-[11px] font-bold text-slate-900 uppercase tracking-wider h-[34px]">
                      <th
                        colSpan={2}
                        className="sticky top-0 left-0 z-40 w-[280px] min-w-[280px] max-w-[280px] h-[34px] py-1.5 px-3 text-center bg-[#B8CCE4] border-b border-r-2 border-slate-400"
                      >
                        ACTIVO
                      </th>
                      <th
                        colSpan={5}
                        className="sticky top-0 z-30 h-[34px] py-1.5 px-3 text-center bg-[#B8CCE4] border-b border-r-2 border-slate-500"
                      >
                        COMPRA
                      </th>
                      <th
                        colSpan={6}
                        className="sticky top-0 z-30 h-[34px] py-1.5 px-3 text-center bg-[#B8CCE4] border-b border-r-2 border-slate-500"
                      >
                        VENTA
                      </th>
                      <th
                        colSpan={6}
                        className="sticky top-0 z-30 h-[34px] py-1.5 px-3 text-center bg-[#B8CCE4] border-b border-slate-400"
                      >
                        IMPUESTOS
                      </th>
                    </tr>

                    {/* Level 2: Column headers (sticky top-[34px]) */}
                    <tr className="text-[10px] font-bold text-slate-900 uppercase tracking-wide align-bottom">
                      <th className="sticky top-[34px] left-0 z-40 w-[150px] min-w-[150px] max-w-[150px] py-2 px-2.5 bg-[#B8CCE4] border-b border-r border-slate-300 text-left">
                        <div className="inline-flex items-center gap-1">
                          <span>ACCION</span>
                          <HelpTooltip title="Acción" description="Nombre de la empresa o activo." />
                        </div>
                      </th>
                      <th className="sticky top-[34px] left-[150px] z-40 w-[130px] min-w-[130px] max-w-[130px] py-2 px-2.5 bg-[#B8CCE4] border-b border-r-2 border-slate-400 text-left">
                        <div className="inline-flex items-center gap-1">
                          <span>BANCO</span>
                          <HelpTooltip title="Banco / Plataforma" description="Plataforma donde se registró la operación. Agrupa el FIFO junto con la empresa." />
                        </div>
                      </th>
                      <th className="sticky top-[34px] z-30 py-2 px-2.5 bg-[#B8CCE4] border-b border-r border-slate-300 text-right min-w-[74px]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>AÑO</span>
                          <HelpTooltip title="Año" description="Año de la venta o del último lote pendiente en posiciones abiertas." />
                        </div>
                      </th>
                      <th className="sticky top-[34px] z-30 py-2 px-2.5 bg-[#B8CCE4] border-b border-r border-slate-300 text-right min-w-[92px]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>TIEMPO(M)</span>
                          <HelpTooltip title="Tiempo en meses" description="Meses desde la compra más antigua hasta la venta (o hasta hoy si sigue abierta)." />
                        </div>
                      </th>
                      <th className="sticky top-[34px] z-30 py-2 px-2.5 bg-[#B8CCE4] border-b border-r border-slate-300 text-right min-w-[96px]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>CANTIDAD</span>
                          <HelpTooltip title="Cantidad" description="Número de acciones vendidas o pendientes en cartera." />
                        </div>
                      </th>
                      <th className="sticky top-[34px] z-30 py-2 px-2.5 bg-[#B8CCE4] border-b border-r border-slate-300 text-right min-w-[122px]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>PRECIO POR ACCION $</span>
                          <HelpTooltip title="Precio compra ($)" description="Precio medio por acción pagado en dólares según FIFO." formula="(CC × TCC) / Q" />
                        </div>
                      </th>
                      <th className="sticky top-[34px] z-30 py-2 px-2.5 bg-[#B8CCE4] border-b border-b-slate-300 border-r-2 border-r-slate-500 text-right min-w-[122px]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>TIPO CAMBIO COMPRA</span>
                          <HelpTooltip title="Tipo de cambio compra" description="Dólares por 1 € ponderado por las acciones de cada lote." />
                        </div>
                      </th>
                      <th className="sticky top-[34px] z-30 py-2 px-2.5 bg-[#B8CCE4] border-b border-r border-slate-300 text-right min-w-[122px]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>PRECIO POR ACCION $</span>
                          <HelpTooltip title="Precio venta ($)" description="Precio por acción en dólares (real en ventas, estimado en abiertas)." formula="(V × TCV) / Q" />
                        </div>
                      </th>
                      <th className="sticky top-[34px] z-30 py-2 px-2.5 bg-[#B8CCE4] border-b border-r border-slate-300 text-right min-w-[100px]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>TIPO CAMBIO</span>
                          <HelpTooltip title="Tipo de cambio venta" description="Dólares por 1 € aplicado en la venta (o el estimado en abiertas)." />
                        </div>
                      </th>
                      <th className="sticky top-[34px] z-30 py-2 px-2.5 bg-[#B8CCE4] border-b border-r border-slate-300 text-right min-w-[116px]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>GANANCIA €</span>
                          <HelpTooltip title="Ganancia total (€)" description="Beneficio bruto en euros sin comisiones. Incluye tanto la variación del precio como el cambio de divisa." formula="V − CC" />
                        </div>
                      </th>
                      <th className="sticky top-[34px] z-30 py-2 px-2.5 bg-[#B8CCE4] border-b border-r border-slate-300 text-right min-w-[116px]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>GANANCIA TC €</span>
                          <HelpTooltip title="Ganancia por divisa (€)" description="Aísla solo el efecto del tipo de cambio $/€, suponiendo que el precio en dólares no hubiera cambiado." formula="(CC × TCC) / TCV − CC" />
                        </div>
                      </th>
                      <th className="sticky top-[34px] z-30 py-2 px-2.5 bg-[#B8CCE4] border-b border-r border-slate-300 text-right min-w-[108px]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>BENEFICIO %</span>
                          <HelpTooltip title="Beneficio en dólares (%)" description="Rentabilidad porcentual comparando precios por acción en dólares." formula="(PAV − PAC) / PAC" />
                        </div>
                      </th>
                      <th className="sticky top-[34px] z-30 py-2 px-2.5 bg-[#B8CCE4] border-b border-b-slate-300 border-r-2 border-r-slate-500 text-right min-w-[116px]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>BENEFICIO REAL %</span>
                          <HelpTooltip title="Beneficio en euros (%)" description="Rentabilidad porcentual en euros sin comisiones (incluye divisa)." formula="G / CC" />
                        </div>
                      </th>
                      <th className="sticky top-[34px] z-30 py-2 px-2.5 bg-[#B8CCE4] border-b border-r border-slate-300 text-right min-w-[114px]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>COMPRA €</span>
                          <HelpTooltip title="Coste total compra (€)" description="Coste de compra en euros sumando sus comisiones prorrateadas." formula="CC + ComC" />
                        </div>
                      </th>
                      <th className="sticky top-[34px] z-30 py-2 px-2.5 bg-[#B8CCE4] border-b border-r border-slate-300 text-right min-w-[114px]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>VENTA €</span>
                          <HelpTooltip title="Importe neto venta (€)" description="Importe de venta en euros descontando sus comisiones (o 0,4 % estimado en abiertas)." formula="V + ComV" />
                        </div>
                      </th>
                      <th className="sticky top-[34px] z-30 py-2 px-2.5 bg-[#B8CCE4] border-b border-r border-slate-300 text-right min-w-[142px]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>GANANCIA CON COMISIONES €</span>
                          <HelpTooltip title="Ganancia con comisiones (€)" description="Base real tras comisiones: parte de GANANCIA € (precio + divisa) y descuenta comisiones de compra y venta." formula="VCC − CCC" />
                        </div>
                      </th>
                      <th className="sticky top-[34px] z-30 py-2 px-2.5 bg-[#B8CCE4] border-b border-r border-slate-300 text-right min-w-[122px]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>RETENCIONES €</span>
                          <HelpTooltip title="Retenciones (19 %)" description="Impuesto estimado del 19 % sobre la ganancia con comisiones (negativo si hay pérdida)." formula="GCC × 0,19" />
                        </div>
                      </th>
                      <th className="sticky top-[34px] z-30 py-2 px-2.5 bg-[#B8CCE4] border-b border-r border-slate-300 text-right min-w-[122px]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>GANANCIA REAL €</span>
                          <HelpTooltip title="Ganancia neta final (€)" description="Beneficio final limpio tras descontar comisiones e impuestos." formula="GCC − R" />
                        </div>
                      </th>
                      <th className="sticky top-[34px] z-30 py-2 px-2.5 bg-[#B8CCE4] border-b border-slate-300 text-right min-w-[122px]">
                        <div className="inline-flex items-center justify-end gap-1">
                          <span>BENEFICIO FINAL %</span>
                          <HelpTooltip title="Rentabilidad final (%)" description="Porcentaje neto ganado sobre el coste de compra en euros sin comisiones." formula="GR / CC" />
                        </div>
                      </th>
                    </tr>
                  </thead>

                  <tbody className="text-xs font-sans">
                    {displayedRows.length === 0 ? (
                      <tr>
                        <td colSpan={19} className="py-10 px-4 text-center bg-white">
                          <div className="max-w-md mx-auto space-y-2">
                            <div className="w-11 h-11 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                              <BarChart3 className="w-5 h-5" />
                            </div>
                            <h4 className="font-bold text-slate-700 text-sm">
                              {resultados.length === 0
                                ? 'Sin resultados que mostrar'
                                : 'Ningún resultado coincide con los filtros'}
                            </h4>
                            <p className="text-slate-400 text-xs">
                              {resultados.length === 0
                                ? 'Registra operaciones válidas en Operaciones para calcular las ventas realizadas y las posiciones abiertas.'
                                : 'Prueba a cambiar la búsqueda o limpiar los filtros activos.'}
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      displayedRows.map((row) => {
                        const isVenta = row.kind === 'venta';
                        const bancoBg = getBancoBgClass(row.plataforma);
                        const saleBlockClass = isVenta
                          ? getTrafficLightClass(row.g, row.estimacionG)
                          : 'bg-[#DAEEF3] text-slate-900';
                        const gtcClass = getGtcClass(row.gtc);

                        return (
                          <tr
                            key={row.id}
                            id={`inversiones-res-row-${row.id}`}
                            className="text-slate-900"
                          >
                            <td className="sticky left-0 z-20 w-[150px] min-w-[150px] max-w-[150px] py-2 px-2.5 bg-[#DCE6F1] border-b border-r border-slate-300 font-bold text-slate-900">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="truncate" title={row.empresa}>
                                  {row.empresa}
                                </span>
                                {row.insufficientSharesWarning !== undefined && (
                                  <span
                                    title={`Faltan ${formatQuantity(row.insufficientSharesWarning)} acciones en compras previas`}
                                    className="shrink-0 text-amber-600"
                                  >
                                    <AlertTriangle className="w-3.5 h-3.5" />
                                  </span>
                                )}
                              </div>
                            </td>
                            <td
                              className={`sticky left-[150px] z-20 w-[130px] min-w-[130px] max-w-[130px] py-2 px-2.5 ${bancoBg} border-b border-r-2 border-slate-400 font-medium text-slate-900 truncate`}
                              title={row.plataforma}
                            >
                              {row.plataforma}
                            </td>
                            <td className="py-2 px-2.5 bg-[#DCE6F1] border-b border-r border-slate-300 text-right font-mono tabular-nums whitespace-nowrap">
                              {row.anio}
                            </td>
                            <td className="py-2 px-2.5 bg-[#DCE6F1] border-b border-r border-slate-300 text-right font-mono tabular-nums whitespace-nowrap">
                              {row.tiempoMeses}
                            </td>
                            <td className="py-2 px-2.5 bg-[#DCE6F1] border-b border-r border-slate-300 text-right font-mono tabular-nums whitespace-nowrap">
                              {formatQuantity(row.cantidad)}
                            </td>
                            <td className="py-2 px-2.5 bg-[#DCE6F1] border-b border-r border-slate-300 text-right font-mono tabular-nums whitespace-nowrap">
                              {formatDecimal2(row.pac)}
                            </td>
                            <td className="py-2 px-2.5 bg-[#DCE6F1] border-b border-b-slate-300 border-r-2 border-r-slate-500 text-right font-mono tabular-nums whitespace-nowrap">
                              {formatDecimal2(row.tcc)}
                            </td>
                            <td className={`py-2 px-2.5 ${saleBlockClass} border-b border-r border-slate-300 text-right font-mono tabular-nums whitespace-nowrap`}>
                              {formatDecimal2(row.pav)}
                            </td>
                            <td className={`py-2 px-2.5 ${saleBlockClass} border-b border-r border-slate-300 text-right font-mono tabular-nums whitespace-nowrap`}>
                              {formatDecimal2(row.tcv)}
                            </td>
                            <td className={`py-2 px-2.5 ${saleBlockClass} border-b border-r border-slate-300 text-right font-mono tabular-nums whitespace-nowrap`}>
                              {formatMoney(row.g, 'EUR')}
                            </td>
                            <td className={`py-2 px-2.5 ${gtcClass} border-b border-r border-slate-300 text-right font-mono tabular-nums whitespace-nowrap`}>
                              {formatMoney(row.gtc, 'EUR')}
                            </td>
                            <td className={`py-2 px-2.5 ${saleBlockClass} border-b border-r border-slate-300 text-right font-mono tabular-nums whitespace-nowrap`}>
                              {formatPercentFromRatio(row.beneficioPct)}
                            </td>
                            <td className={`py-2 px-2.5 ${saleBlockClass} border-b border-b-slate-300 border-r-2 border-r-slate-500 text-right font-mono tabular-nums whitespace-nowrap`}>
                              {formatPercentFromRatio(row.beneficioRealPct)}
                            </td>
                            <td className="py-2 px-2.5 bg-[#DCE6F1] border-b border-r border-slate-300 text-right font-mono tabular-nums whitespace-nowrap">
                              {formatMoney(row.ccc, 'EUR')}
                            </td>
                            <td className="py-2 px-2.5 bg-[#DCE6F1] border-b border-r border-slate-300 text-right font-mono tabular-nums whitespace-nowrap">
                              {formatMoney(row.vcc, 'EUR')}
                            </td>
                            <td className="py-2 px-2.5 bg-[#DCE6F1] border-b border-r border-slate-300 text-right font-mono tabular-nums whitespace-nowrap">
                              {formatMoney(row.gcc, 'EUR')}
                            </td>
                            <td className="py-2 px-2.5 bg-[#DCE6F1] border-b border-r border-slate-300 text-right font-mono tabular-nums whitespace-nowrap">
                              {formatMoney(row.r, 'EUR')}
                            </td>
                            <td className="py-2 px-2.5 bg-[#DCE6F1] border-b border-r border-slate-300 text-right font-mono tabular-nums whitespace-nowrap">
                              {formatMoney(row.gr, 'EUR')}
                            </td>
                            <td className="py-2 px-2.5 bg-[#DCE6F1] border-b border-slate-300 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                              {formatPercentFromRatio(row.beneficioFinalPct)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Compact color legend when Resultados is open */}
      {isOpen && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-slate-600 px-1">
          <div className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 rounded-xs bg-[#C6EFCE] border border-[#006100]/30" />
            <span>≥ estimación / TC ≥ 0</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 rounded-xs bg-[#FFEB9C] border border-[#9C6500]/30" />
            <span>Ganancia &lt; estimación</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 rounded-xs bg-[#FFC7CE] border border-[#9C0006]/30" />
            <span>Pérdida / TC &lt; 0</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 rounded-xs bg-[#DAEEF3] border border-slate-300" />
            <span>Posición abierta (estimada)</span>
          </div>
        </div>
      )}
    </div>
  );
};
