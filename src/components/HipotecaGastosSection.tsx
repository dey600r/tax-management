import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Edit2, Plus, Trash2, HelpCircle, Receipt } from 'lucide-react';
import { HipotecaGastoMensualRow, HipotecaGastoCompraRow } from '../types';

export const DEFAULT_GASTOS_MENSUALES: HipotecaGastoMensualRow[] = [
  { id: 'gm-comunidad', concepto: 'Comunidad', gasto: null, isFixed: true },
  { id: 'gm-basuras', concepto: 'Basuras', gasto: null, isFixed: true },
  { id: 'gm-ibi', concepto: 'IBI', gasto: null, isFixed: true },
  { id: 'gm-seguro-hogar', concepto: 'Seguro Hogar', gasto: null, isFixed: true },
  { id: 'gm-seguro-hipoteca', concepto: 'Seguro Hipoteca', gasto: null, isFixed: true },
  { id: 'gm-imprevistos', concepto: 'Imprevistos', gasto: null, isFixed: true },
];

export const DEFAULT_GASTOS_COMPRA: HipotecaGastoCompraRow[] = [
  { id: 'gc-notaria', concepto: 'Notaria', porcentaje: null, isFixed: true },
  { id: 'gc-registro', concepto: 'Registro', porcentaje: null, isFixed: true },
  { id: 'gc-gestoria', concepto: 'Gestoria', porcentaje: null, isFixed: true },
  { id: 'gc-impuestos', concepto: 'Impuestos', porcentaje: null, isFixed: true },
  { id: 'gc-tasacion', concepto: 'Tasacion', porcentaje: null, isFixed: true },
];

export const getMergedGastosMensuales = (
  saved?: HipotecaGastoMensualRow[]
): HipotecaGastoMensualRow[] => {
  const existing = Array.isArray(saved) ? saved : [];
  const byId = new Map(existing.map((r) => [r.id, r]));
  const fixedIds = new Set(DEFAULT_GASTOS_MENSUALES.map((r) => r.id));

  const fixedRows = DEFAULT_GASTOS_MENSUALES.map((def) => {
    const match = byId.get(def.id);
    return match
      ? { ...def, gasto: typeof match.gasto === 'number' && Number.isFinite(match.gasto) ? match.gasto : null, isFixed: true }
      : { ...def };
  });

  const customRows = existing
    .filter((r) => !fixedIds.has(r.id))
    .map((r) => ({
      ...r,
      gasto: typeof r.gasto === 'number' && Number.isFinite(r.gasto) ? r.gasto : null,
      isFixed: false,
    }));

  return [...fixedRows, ...customRows];
};

export const getMergedGastosCompra = (
  saved?: HipotecaGastoCompraRow[]
): HipotecaGastoCompraRow[] => {
  const existing = Array.isArray(saved) ? saved : [];
  const byId = new Map(existing.map((r) => [r.id, r]));
  const fixedIds = new Set(DEFAULT_GASTOS_COMPRA.map((r) => r.id));

  const fixedRows = DEFAULT_GASTOS_COMPRA.map((def) => {
    const match = byId.get(def.id);
    return match
      ? {
          ...def,
          porcentaje:
            typeof match.porcentaje === 'number' && Number.isFinite(match.porcentaje)
              ? match.porcentaje
              : null,
          isFixed: true,
        }
      : { ...def };
  });

  const customRows = existing
    .filter((r) => !fixedIds.has(r.id))
    .map((r) => ({
      ...r,
      porcentaje:
        typeof r.porcentaje === 'number' && Number.isFinite(r.porcentaje)
          ? r.porcentaje
          : null,
      isFixed: false,
    }));

  return [...fixedRows, ...customRows];
};

export interface HipotecaGastoEditParams {
  type: 'hipoteca_gasto_mensual' | 'hipoteca_gasto_compra';
  rowId: string;
  field: 'concepto' | 'gasto' | 'porcentaje';
  label: string;
  val: string | number;
  inputType: 'number' | 'text';
  fieldName?: string;
  allowEmpty?: boolean;
  min?: number;
}

interface HipotecaGastosSectionProps {
  precioInmueble: number | null;
  salarioMedioMensualCuotas: number | null;
  ahorroDisponible: number;
  gastosMensuales: HipotecaGastoMensualRow[];
  gastosCompra: HipotecaGastoCompraRow[];
  onTriggerEditCell: (params: HipotecaGastoEditParams) => void;
  onAddGastoMensual: () => void;
  onDeleteGastoMensual: (id: string) => void;
  onAddGastoCompra: () => void;
  onDeleteGastoCompra: (id: string) => void;
}

const formatCurrency = (value: number): string =>
  value.toLocaleString('es-ES', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const formatPercentValue = (pct: number): string =>
  `${pct.toLocaleString('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} %`;

export const HipotecaGastosSection: React.FC<HipotecaGastosSectionProps> = ({
  precioInmueble,
  salarioMedioMensualCuotas,
  ahorroDisponible,
  gastosMensuales,
  gastosCompra,
  onTriggerEditCell,
  onAddGastoMensual,
  onDeleteGastoMensual,
  onAddGastoCompra,
  onDeleteGastoCompra,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const totalGastosMensuales = gastosMensuales.reduce(
    (sum, r) => sum + (r.gasto !== null && Number.isFinite(r.gasto) ? r.gasto : 0),
    0
  );

  const totalPorcentajeCompra = gastosCompra.reduce(
    (sum, r) => sum + (r.porcentaje !== null && Number.isFinite(r.porcentaje) ? r.porcentaje : 0),
    0
  );

  const totalGastosCompra =
    precioInmueble !== null && Number.isFinite(precioInmueble)
      ? gastosCompra.reduce((sum, r) => {
          const pct = r.porcentaje !== null && Number.isFinite(r.porcentaje) ? r.porcentaje : 0;
          return sum + (precioInmueble * pct) / 100;
        }, 0)
      : null;

  // Color logic: Total Gastos mensuales vs Salario medio mensual (Cuotas):
  // < 4% verde, 4–5% naranja, > 5% rojo
  const gastosMensualesStatus = (() => {
    if (salarioMedioMensualCuotas === null) {
      return {
        textClass: 'text-slate-900',
        headerTextClass: 'text-white',
        rangeNote: 'Sin salario medio mensual vinculado para calcular rangos.',
      };
    }
    const low = salarioMedioMensualCuotas * 0.04;
    const high = salarioMedioMensualCuotas * 0.05;
    if (totalGastosMensuales > high) {
      return {
        textClass: 'text-rose-600',
        headerTextClass: 'text-rose-300',
        rangeNote: `Rango: rojo (> ${formatCurrency(high)}, 5 % de salario cuotas)`,
      };
    }
    if (totalGastosMensuales >= low) {
      return {
        textClass: 'text-amber-600',
        headerTextClass: 'text-amber-300',
        rangeNote: `Rango: naranja (${formatCurrency(low)} – ${formatCurrency(high)}, 4 – 5 % de salario cuotas)`,
      };
    }
    return {
      textClass: 'text-emerald-700',
      headerTextClass: 'text-emerald-300',
      rangeNote: `Rango: verde (< ${formatCurrency(low)}, 4 % de salario cuotas)`,
    };
  })();

  // Color logic: Total Gastos vs Ahorro disponible (Datos):
  // < 0.3x verde, 0.3x–0.4x naranja, > 0.4x rojo
  const gastosCompraStatus = (() => {
    if (totalGastosCompra === null) {
      return { textClass: 'text-slate-400 font-normal', headerTextClass: 'text-slate-400 font-normal', rangeNote: '' };
    }
    const low = ahorroDisponible * 0.3;
    const high = ahorroDisponible * 0.4;
    if (totalGastosCompra > high) {
      return {
        textClass: 'text-rose-600',
        headerTextClass: 'text-rose-300',
        rangeNote: `Rango: rojo (> ${formatCurrency(high)}, 0,4 × ahorro disponible)`,
      };
    }
    if (totalGastosCompra >= low) {
      return {
        textClass: 'text-amber-600',
        headerTextClass: 'text-amber-300',
        rangeNote: `Rango: naranja (${formatCurrency(low)} – ${formatCurrency(high)}, 0,3 – 0,4 × ahorro disponible)`,
      };
    }
    return {
      textClass: 'text-emerald-700',
      headerTextClass: 'text-emerald-300',
      rangeNote: `Rango: verde (< ${formatCurrency(low)}, 0,3 × ahorro disponible)`,
    };
  })();

  const editButtonClass =
    'inline-flex items-center justify-end gap-1.5 font-mono tabular-nums text-sm font-semibold text-blue-600 hover:text-blue-700 border-b border-dashed border-blue-500/30 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-xs transition-colors';

  const editConceptButtonClass =
    'inline-flex items-center gap-1.5 font-sans text-sm font-medium text-blue-600 hover:text-blue-700 border-b border-dashed border-blue-500/30 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-xs transition-colors text-left';

  const calculatedCellClass =
    'py-3 px-4 text-right font-mono tabular-nums text-sm text-slate-700 bg-slate-50/70';

  return (
    <section
      className="bg-white rounded-xl border border-slate-200 overflow-hidden"
      id="hipoteca-gastos-comisiones-card"
      aria-labelledby="hipoteca-gastos-comisiones-title"
    >
      {/* Collapsible Header */}
      <button
        type="button"
        id="hipoteca-gastos-comisiones-toggle"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls="hipoteca-gastos-comisiones-content"
        className="w-full px-5 py-4 bg-slate-900 hover:bg-slate-800 text-white transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left select-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-400"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Receipt className="w-5 h-5 text-blue-400 shrink-0" />
          <h3
            id="hipoteca-gastos-comisiones-title"
            className="text-sm font-bold tracking-wide text-white whitespace-nowrap"
          >
            Gastos y Comisiones
          </h3>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
          <div className="text-xs text-slate-300 flex items-center gap-2 flex-wrap">
            <span>
              Mensuales:{' '}
              <span
                className={`font-mono tabular-nums font-semibold ${gastosMensualesStatus.headerTextClass}`}
                title={gastosMensualesStatus.rangeNote || undefined}
              >
                {formatCurrency(totalGastosMensuales)}
              </span>
            </span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span>
              Gastos:{' '}
              <span
                className={`font-mono tabular-nums font-semibold ${gastosCompraStatus.headerTextClass}`}
                title={gastosCompraStatus.rangeNote || undefined}
              >
                {totalGastosCompra !== null ? formatCurrency(totalGastosCompra) : '—'}
              </span>
              <span className="font-mono tabular-nums text-slate-400 ml-1">
                ({formatPercentValue(totalPorcentajeCompra)})
              </span>
            </span>
          </div>
          <span className="shrink-0">
            {isOpen ? <ChevronUp className="w-5 h-5 text-blue-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
          </span>
        </div>
      </button>

      {/* Collapsible Content */}
      {isOpen && (
        <div
          id="hipoteca-gastos-comisiones-content"
          className="border-t border-slate-200 p-5 space-y-6"
        >
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
            {/* Tabla 1: Gastos mensuales */}
            <div className="border border-slate-200 rounded-xl overflow-hidden" id="hipoteca-gastos-mensuales-card">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
                <h4 className="text-xs font-bold tracking-wide text-slate-800">
                  Gastos mensuales
                </h4>
                <button
                  type="button"
                  id="btn-add-gasto-mensual"
                  onClick={onAddGastoMensual}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Añadir fila</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table
                  id="hipoteca-gastos-mensuales-table"
                  className="w-full border-collapse text-left"
                >
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-100/70 text-xs font-semibold text-slate-600">
                      <th className="py-2.5 px-4 w-[60%]">Concepto</th>
                      <th className="py-2.5 px-4 text-right w-[40%]">Gastos</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {gastosMensuales.map((row) => (
                      <tr
                        key={row.id}
                        id={`hipoteca-gasto-mensual-row-${row.id}`}
                        className="hover:bg-slate-50/50 transition-colors"
                      >
                        <td className="py-3 px-4 font-medium text-slate-800">
                          {row.isFixed ? (
                            <span>{row.concepto}</span>
                          ) : (
                            <div className="flex items-center justify-between gap-2 min-w-0">
                              <button
                                type="button"
                                onClick={() =>
                                  onTriggerEditCell({
                                    type: 'hipoteca_gasto_mensual',
                                    rowId: row.id,
                                    field: 'concepto',
                                    label: 'Concepto (Gastos mensuales)',
                                    val: row.concepto,
                                    inputType: 'text',
                                    fieldName: 'Concepto',
                                  })
                                }
                                className={editConceptButtonClass}
                                aria-label={`Editar concepto ${row.concepto}`}
                              >
                                <span className="truncate">{row.concepto}</span>
                                <Edit2 className="w-3 h-3 text-slate-400 shrink-0" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteGastoMensual(row.id)}
                                className="p-1 text-slate-300 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer shrink-0"
                                title="Eliminar fila"
                                aria-label={`Eliminar ${row.concepto}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            id={`hipoteca-edit-gasto-mensual-${row.id}`}
                            onClick={() =>
                              onTriggerEditCell({
                                type: 'hipoteca_gasto_mensual',
                                rowId: row.id,
                                field: 'gasto',
                                label: `${row.concepto} (Gastos mensuales)`,
                                val: row.gasto ?? '',
                                inputType: 'number',
                                fieldName: 'Gasto mensual (€)',
                                min: 0,
                                allowEmpty: true,
                              })
                            }
                            className={editButtonClass}
                            aria-label={`Editar gasto de ${row.concepto}`}
                          >
                            <span className={row.gasto === null ? 'text-slate-400 font-normal' : ''}>
                              {row.gasto !== null ? formatCurrency(row.gasto) : '—'}
                            </span>
                            <Edit2 className="w-3 h-3 text-slate-400 shrink-0" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-100/80 border-t border-slate-200 text-sm font-bold text-slate-900">
                      <td className="py-3 px-4">Total</td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums ${gastosMensualesStatus.textClass}`}
                        title={gastosMensualesStatus.rangeNote || undefined}
                      >
                        {formatCurrency(totalGastosMensuales)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Tabla 2: Gastos */}
            <div className="border border-slate-200 rounded-xl overflow-hidden" id="hipoteca-gastos-compra-card">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
                <h4 className="text-xs font-bold tracking-wide text-slate-800">
                  Gastos
                </h4>
                <button
                  type="button"
                  id="btn-add-gasto-compra"
                  onClick={onAddGastoCompra}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Añadir fila</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table
                  id="hipoteca-gastos-compra-table"
                  className="w-full border-collapse text-left min-w-[420px]"
                >
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-100/70 text-xs font-semibold text-slate-600">
                      <th className="py-2.5 px-4 w-[42%]">Concepto</th>
                      <th className="py-2.5 px-4 text-right w-[28%]">Porcentaje</th>
                      <th className="py-2.5 px-4 text-right w-[30%]">Gastos</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {gastosCompra.map((row) => {
                      const calculatedGasto =
                        precioInmueble !== null &&
                        Number.isFinite(precioInmueble) &&
                        row.porcentaje !== null &&
                        Number.isFinite(row.porcentaje)
                          ? (precioInmueble * row.porcentaje) / 100
                          : null;

                      return (
                        <tr
                          key={row.id}
                          id={`hipoteca-gasto-compra-row-${row.id}`}
                          className="hover:bg-slate-50/50 transition-colors"
                        >
                          <td className="py-3 px-4 font-medium text-slate-800">
                            {row.isFixed ? (
                              <span>{row.concepto}</span>
                            ) : (
                              <div className="flex items-center justify-between gap-2 min-w-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onTriggerEditCell({
                                      type: 'hipoteca_gasto_compra',
                                      rowId: row.id,
                                      field: 'concepto',
                                      label: 'Concepto (Gastos)',
                                      val: row.concepto,
                                      inputType: 'text',
                                      fieldName: 'Concepto',
                                    })
                                  }
                                  className={editConceptButtonClass}
                                  aria-label={`Editar concepto ${row.concepto}`}
                                >
                                  <span className="truncate">{row.concepto}</span>
                                  <Edit2 className="w-3 h-3 text-slate-400 shrink-0" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteGastoCompra(row.id)}
                                  className="p-1 text-slate-300 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer shrink-0"
                                  title="Eliminar fila"
                                  aria-label={`Eliminar ${row.concepto}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              id={`hipoteca-edit-gasto-compra-pct-${row.id}`}
                              onClick={() =>
                                onTriggerEditCell({
                                  type: 'hipoteca_gasto_compra',
                                  rowId: row.id,
                                  field: 'porcentaje',
                                  label: `${row.concepto} (Porcentaje)`,
                                  val: row.porcentaje ?? '',
                                  inputType: 'number',
                                  fieldName: 'Porcentaje (%)',
                                  min: 0,
                                  allowEmpty: true,
                                })
                              }
                              className={editButtonClass}
                              aria-label={`Editar porcentaje de ${row.concepto}`}
                            >
                              <span
                                className={
                                  row.porcentaje === null ? 'text-slate-400 font-normal' : ''
                                }
                              >
                                {row.porcentaje !== null
                                  ? formatPercentValue(row.porcentaje)
                                  : '—'}
                              </span>
                              <Edit2 className="w-3 h-3 text-slate-400 shrink-0" />
                            </button>
                          </td>
                          <td className={calculatedCellClass}>
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <span
                                className={
                                  calculatedGasto === null
                                    ? 'text-slate-400'
                                    : 'font-semibold text-slate-800'
                                }
                              >
                                {calculatedGasto !== null
                                  ? formatCurrency(calculatedGasto)
                                  : '—'}
                              </span>
                              {precioInmueble === null && (
                                <span
                                  className="inline-flex items-center"
                                  title="Introduce Precio Inmueble en DATOS INICIALES para calcular este gasto."
                                >
                                  <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-100/80 border-t border-slate-200 text-sm font-bold text-slate-900">
                      <td className="py-3 px-4">Total</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {formatPercentValue(totalPorcentajeCompra)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums ${gastosCompraStatus.textClass}`}
                        title={gastosCompraStatus.rangeNote || undefined}
                      >
                        {totalGastosCompra !== null ? formatCurrency(totalGastosCompra) : '—'}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>

          {precioInmueble === null && (
            <p className="text-xs text-slate-500">
              Para calcular los importes de la tabla <span className="font-semibold text-slate-700">Gastos</span>, introduce el valor de{' '}
              <span className="font-semibold text-slate-700">Precio Inmueble</span> en la tabla{' '}
              <span className="font-semibold text-slate-700">DATOS INICIALES</span>.
            </p>
          )}
        </div>
      )}
    </section>
  );
};
