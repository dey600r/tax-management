import React, { useMemo, useState } from 'react';
import { CalendarClock, ChevronDown, ChevronUp } from 'lucide-react';
import { HipotecaGastoCompraRow } from '../types';
import {
  AmortizacionPieChart,
  excelPMT,
  formatCurrency,
  formatPercent,
  FormulaTooltip,
  PieSector,
} from './HipotecaAmortizacionSection';

interface HipotecaAmortizacionPlazoSectionProps {
  plazosCuotas: number | null;
  interesMensual: number | null;
  hipotecaSinTasas: number | null;
  hipotecaConTasas: number | null;
  ahorroDeseado: number | null;
  interesesSinAmort: number | null;
  precioInmueble: number | null;
  gastosCompra: HipotecaGastoCompraRow[];
  impuestosYGastos: number | null;
  salarioMedioMensualCuotas: number | null;
  adelantosCuota: Record<number, number>;
}

interface AmortizacionPlazoRow {
  ano: number;
  mes: number;
  cuota: number;
  interes: number;
  amortizacion: number;
  capitalPendiente: number;
  adelanto: number;
  isInitial: boolean;
}

export const HipotecaAmortizacionPlazoSection: React.FC<HipotecaAmortizacionPlazoSectionProps> = ({
  plazosCuotas,
  interesMensual,
  hipotecaSinTasas,
  hipotecaConTasas,
  ahorroDeseado,
  interesesSinAmort,
  precioInmueble,
  gastosCompra,
  impuestosYGastos,
  salarioMedioMensualCuotas,
  adelantosCuota,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const nMonths =
    plazosCuotas !== null && Number.isFinite(plazosCuotas) && plazosCuotas > 0
      ? Math.round(plazosCuotas)
      : null;

  const canCalculateSchedule =
    nMonths !== null &&
    interesMensual !== null &&
    Number.isFinite(interesMensual) &&
    hipotecaConTasas !== null &&
    Number.isFinite(hipotecaConTasas);

  const rows: AmortizacionPlazoRow[] = useMemo(() => {
    if (
      !canCalculateSchedule ||
      nMonths === null ||
      interesMensual === null ||
      hipotecaConTasas === null
    ) {
      return [];
    }

    const baseCuota = excelPMT(interesMensual, nMonths, -hipotecaConTasas) ?? 0;

    const result: AmortizacionPlazoRow[] = [
      {
        ano: 0,
        mes: 0,
        cuota: 0,
        interes: 0,
        amortizacion: 0,
        capitalPendiente: hipotecaConTasas,
        adelanto: 0,
        isInitial: true,
      },
    ];

    let prevMes = 0;
    let prevCuota = 0;
    let prevCapital = hipotecaConTasas;

    while (prevMes + 1 <= nMonths && prevCapital > 1e-6) {
      const mes = prevMes + 1;
      const ano = Math.floor(prevMes / 12) + 1;
      const interes = prevCapital * interesMensual;
      const cuota = prevCapital < prevCuota ? prevCapital + interes : baseCuota;

      const rawAdelanto = adelantosCuota?.[mes];
      const adelanto =
        typeof rawAdelanto === 'number' && Number.isFinite(rawAdelanto) && rawAdelanto > 0
          ? rawAdelanto
          : 0;

      const amortizacion = cuota - interes + adelanto;
      let capitalPendiente = prevCapital - amortizacion;
      if (Math.abs(capitalPendiente) < 1e-6) {
        capitalPendiente = 0;
      }

      result.push({
        ano,
        mes,
        cuota,
        interes,
        amortizacion,
        capitalPendiente,
        adelanto,
        isInitial: false,
      });

      prevMes = mes;
      prevCuota = cuota;
      prevCapital = capitalPendiente;
    }

    return result;
  }, [canCalculateSchedule, nMonths, interesMensual, hipotecaConTasas, adelantosCuota]);

  const generatedMonthlyRowsCount = rows.length > 1 ? rows.length - 1 : 0;

  // Tabla: "Amortizaciones reduccion plazo"
  const {
    cuotaMensualPlazo,
    interesesPlazo,
    totalHipotecaPlazo,
    totalAPagarPlazo,
    porcentajeFinanciacionPlazo,
    ahorroIntereses,
  } = useMemo(() => {
    if (
      !canCalculateSchedule ||
      hipotecaConTasas === null ||
      generatedMonthlyRowsCount === 0
    ) {
      return {
        cuotaMensualPlazo: null,
        interesesPlazo: null,
        totalHipotecaPlazo: null,
        totalAPagarPlazo: null,
        porcentajeFinanciacionPlazo: null,
        ahorroIntereses: null,
      };
    }

    let sumCuotas = 0;
    let sumIntereses = 0;

    for (let idx = 1; idx < rows.length; idx++) {
      sumCuotas += rows[idx].cuota;
      sumIntereses += rows[idx].interes;
    }

    const cuotaMensual = sumCuotas / generatedMonthlyRowsCount;
    const totalHipoteca = hipotecaConTasas + sumIntereses;
    const totalAPagar =
      ahorroDeseado !== null && Number.isFinite(ahorroDeseado)
        ? totalHipoteca + ahorroDeseado
        : null;
    const pctFinanciacion =
      totalAPagar !== null &&
      totalAPagar !== 0 &&
      ahorroDeseado !== null &&
      Number.isFinite(ahorroDeseado)
        ? 1 - ahorroDeseado / totalAPagar
        : null;

    let ahorro: number | null = null;
    if (interesesSinAmort !== null && Number.isFinite(interesesSinAmort)) {
      const diff = interesesSinAmort - sumIntereses;
      ahorro = Math.abs(diff) < 1e-6 ? 0 : diff;
    }

    return {
      cuotaMensualPlazo: cuotaMensual,
      interesesPlazo: sumIntereses,
      totalHipotecaPlazo: totalHipoteca,
      totalAPagarPlazo: totalAPagar,
      porcentajeFinanciacionPlazo: pctFinanciacion,
      ahorroIntereses: ahorro,
    };
  }, [
    canCalculateSchedule,
    hipotecaConTasas,
    rows,
    generatedMonthlyRowsCount,
    ahorroDeseado,
    interesesSinAmort,
  ]);

  // Same color thresholds as Hipoteca sin amortizaciones
  const cuotaMensualStatus = (() => {
    if (cuotaMensualPlazo === null) {
      return { textClass: 'text-slate-400', headerTextClass: 'text-slate-400', rangeNote: '' };
    }
    if (salarioMedioMensualCuotas === null) {
      return {
        textClass: 'text-slate-800',
        headerTextClass: 'text-white',
        rangeNote: 'Sin salario medio mensual vinculado para calcular rangos.',
      };
    }
    const low = salarioMedioMensualCuotas * 0.3;
    const high = salarioMedioMensualCuotas * 0.4;
    if (cuotaMensualPlazo > high) {
      return {
        textClass: 'text-rose-600',
        headerTextClass: 'text-rose-300',
        rangeNote: `Rango: rojo (> ${formatCurrency(high)}, 40 % de salario cuotas)`,
      };
    }
    if (cuotaMensualPlazo >= low) {
      return {
        textClass: 'text-amber-600',
        headerTextClass: 'text-amber-300',
        rangeNote: `Rango: naranja (${formatCurrency(low)} – ${formatCurrency(high)}, 30 – 40 % de salario cuotas)`,
      };
    }
    return {
      textClass: 'text-emerald-700',
      headerTextClass: 'text-emerald-300',
      rangeNote: `Rango: verde (< ${formatCurrency(low)}, 30 % de salario cuotas)`,
    };
  })();

  const porcentajeFinanciacionStatus = (() => {
    if (porcentajeFinanciacionPlazo === null) {
      return { textClass: 'text-slate-400 font-normal', rangeNote: '' };
    }
    const pct = porcentajeFinanciacionPlazo * 100;
    if (pct > 90) {
      return { textClass: 'text-rose-600', rangeNote: 'Rango: rojo (> 90 %)' };
    }
    if (pct >= 80) {
      return { textClass: 'text-amber-600', rangeNote: 'Rango: naranja (80 – 90 %)' };
    }
    return { textClass: 'text-emerald-700', rangeNote: 'Rango: verde (< 80 %)' };
  })();

  // Pie chart sectors
  const impuestosRow = gastosCompra.find((r) => r.id === 'gc-impuestos');
  const impuestosGasto =
    precioInmueble !== null && Number.isFinite(precioInmueble)
      ? (precioInmueble *
          (impuestosRow?.porcentaje !== null &&
          impuestosRow?.porcentaje !== undefined &&
          Number.isFinite(impuestosRow.porcentaje)
            ? impuestosRow.porcentaje
            : 0)) /
        100
      : null;

  const comisionesGasto =
    impuestosYGastos !== null && impuestosGasto !== null
      ? impuestosYGastos - impuestosGasto
      : null;

  const pieMissingData =
    interesesPlazo === null ||
    hipotecaSinTasas === null ||
    impuestosGasto === null ||
    comisionesGasto === null;

  const pieSectors: PieSector[] = [
    {
      key: 'intereses',
      label: 'Intereses',
      value: interesesPlazo ?? 0,
      color: '#f43f5e',
    },
    {
      key: 'valor-hipoteca',
      label: 'Valor de la hipoteca',
      value: hipotecaSinTasas ?? 0,
      color: '#2563eb',
    },
    {
      key: 'impuestos',
      label: 'Impuestos',
      value: impuestosGasto ?? 0,
      color: '#f59e0b',
    },
    {
      key: 'comisiones',
      label: 'Comisiones',
      value: comisionesGasto ?? 0,
      color: '#475569',
    },
  ];

  const hasNegativePieValue = pieSectors.some((s) => s.value < 0);

  const summaryCellClass =
    'py-2.5 px-3.5 text-right font-mono tabular-nums text-sm text-slate-800 bg-slate-50/60';

  return (
    <section
      className="bg-white rounded-xl border border-slate-200 overflow-hidden"
      id="hipoteca-amortizacion-plazo-card"
      aria-labelledby="hipoteca-amortizacion-plazo-title"
    >
      {/* Collapsible Header */}
      <button
        type="button"
        id="hipoteca-amortizacion-plazo-toggle"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls="hipoteca-amortizacion-plazo-content"
        className="w-full px-5 py-4 bg-slate-900 hover:bg-slate-800 text-white transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left select-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-400"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <CalendarClock className="w-5 h-5 text-blue-400 shrink-0" />
          <h3
            id="hipoteca-amortizacion-plazo-title"
            className="text-sm font-bold tracking-wide text-white whitespace-nowrap"
          >
            Amortizacion reduccion plazo
          </h3>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
          <div className="text-xs text-slate-300 flex items-center gap-2 flex-wrap">
            <span>
              Cuota media:{' '}
              <span
                className={`font-mono tabular-nums font-semibold ${cuotaMensualStatus.headerTextClass}`}
                title={cuotaMensualStatus.rangeNote || undefined}
              >
                {cuotaMensualPlazo !== null ? formatCurrency(cuotaMensualPlazo) : '—'}
              </span>
            </span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span>
              Meses:{' '}
              <span className="font-mono tabular-nums font-semibold text-white">
                {canCalculateSchedule && nMonths !== null
                  ? `${generatedMonthlyRowsCount} / ${nMonths}`
                  : '—'}
              </span>
            </span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span>
              Ahorro:{' '}
              <span className="font-mono tabular-nums font-semibold text-white">
                {ahorroIntereses !== null ? formatCurrency(ahorroIntereses) : '—'}
              </span>
            </span>
          </div>
          <span className="shrink-0">
            {isOpen ? (
              <ChevronUp className="w-5 h-5 text-blue-400" />
            ) : (
              <ChevronDown className="w-5 h-5 text-slate-400" />
            )}
          </span>
        </div>
      </button>

      {/* Collapsible Content */}
      {isOpen && (
        <div
          id="hipoteca-amortizacion-plazo-content"
          className="border-t border-slate-200 p-4 sm:p-5 grid grid-cols-1 xl:grid-cols-[minmax(0,1.65fr)_minmax(340px,1fr)] gap-5 items-start"
        >
          {/* Left: Tabla "Amortizaciones" (read-only) */}
          <div
            className="border border-slate-200 rounded-xl overflow-hidden min-w-0"
            id="hipoteca-tabla-amortizaciones-plazo-card"
          >
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold tracking-wide text-slate-800">
                Amortizaciones
              </h4>
              <span className="text-[11px] text-slate-500">
                {nMonths !== null && canCalculateSchedule
                  ? `${rows.length} filas (mes 0 a ${generatedMonthlyRowsCount} de ${nMonths}) · Solo lectura`
                  : 'Define Plazos, Tipos de interés e Hipoteca con tasas'}
              </span>
            </div>

            {!canCalculateSchedule ? (
              <div className="p-8 text-center text-xs text-slate-500 bg-slate-50/40">
                Para generar la tabla de amortizaciones, introduce{' '}
                <span className="font-semibold text-slate-700">Precio Inmueble</span>,{' '}
                <span className="font-semibold text-slate-700">Ahorro deseado</span>,{' '}
                <span className="font-semibold text-slate-700">Plazos (&gt; 0)</span> y{' '}
                <span className="font-semibold text-slate-700">Tipos de interes</span> en{' '}
                <span className="font-semibold text-slate-700">DATOS INICIALES</span>.
              </div>
            ) : (
              <div className="overflow-x-auto overflow-y-auto max-h-[580px]">
                <table
                  id="hipoteca-tabla-amortizaciones-plazo"
                  className="w-full border-collapse text-left min-w-[680px]"
                >
                  <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200 shadow-2xs">
                    <tr className="text-xs font-semibold text-slate-600">
                      <th className="py-2.5 px-3 text-right w-[8%]">Año</th>
                      <th className="py-2.5 px-3 text-right w-[8%]">Mes</th>
                      <th className="py-2.5 px-3 text-right w-[16%]">Cuota</th>
                      <th className="py-2.5 px-3 text-right w-[16%]">Interes</th>
                      <th className="py-2.5 px-3 text-right w-[17%]">Amortizacion</th>
                      <th className="py-2.5 px-3 text-right w-[19%]">Capital Pendiente</th>
                      <th className="py-2.5 px-3 text-right w-[16%]">Adelanto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                    {rows.map((row) => (
                      <tr
                        key={row.mes}
                        id={`hipoteca-amort-plazo-row-${row.mes}`}
                        className={
                          row.isInitial
                            ? 'bg-slate-50/90 font-semibold text-slate-800'
                            : row.adelanto > 0
                              ? 'bg-blue-50/40 hover:bg-blue-50/70 transition-colors'
                              : 'hover:bg-slate-50/60 transition-colors'
                        }
                      >
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600">
                          {row.ano}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600">
                          {row.mes}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-800">
                          {formatCurrency(row.cuota)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700">
                          {formatCurrency(row.interes)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700">
                          {formatCurrency(row.amortizacion)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-medium text-slate-900">
                          {formatCurrency(row.capitalPendiente)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          <span
                            className={
                              row.adelanto === 0
                                ? 'text-slate-400 font-normal'
                                : 'font-semibold text-slate-800'
                            }
                          >
                            {formatCurrency(row.adelanto)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Right column: Summary Table + Pie Chart */}
          <div className="space-y-4 min-w-0" id="hipoteca-amortizacion-plazo-resumen-col">
            {/* Tabla: "Amortizaciones reduccion plazo" */}
            <div
              className="border border-slate-200 rounded-xl overflow-hidden"
              id="hipoteca-tabla-amortizacion-plazo-resumen-card"
            >
              <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70">
                <h4 className="text-xs font-bold tracking-wide text-slate-800">
                  Amortizaciones reduccion plazo
                </h4>
              </div>
              <div className="overflow-x-auto">
                <table
                  id="hipoteca-tabla-amortizacion-plazo-resumen"
                  className="w-full border-collapse text-left"
                >
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-100/70 text-xs font-semibold text-slate-600">
                      <th className="py-2 px-3.5 w-[55%]">Concepto</th>
                      <th className="py-2 px-3.5 text-right w-[45%]">Precio</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    <tr className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-2.5 px-3.5 font-medium text-slate-800">
                        Cuota mensual
                      </td>
                      <td className={summaryCellClass}>
                        <div className="inline-flex items-center justify-end">
                          <span
                            className={
                              cuotaMensualPlazo === null
                                ? 'text-slate-400'
                                : `font-semibold ${cuotaMensualStatus.textClass}`
                            }
                          >
                            {cuotaMensualPlazo !== null
                              ? formatCurrency(cuotaMensualPlazo)
                              : '—'}
                          </span>
                          <FormulaTooltip
                            title="Cuota mensual"
                            formula="Promedio de Cuota (filas mensuales generadas)"
                            note={
                              cuotaMensualStatus.rangeNote ||
                              'Excluye el mes 0 y meses no generados.'
                            }
                          />
                        </div>
                      </td>
                    </tr>

                    <tr className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-2.5 px-3.5 font-medium text-slate-800">
                        Total hipoteca
                      </td>
                      <td className={summaryCellClass}>
                        <div className="inline-flex items-center justify-end">
                          <span
                            className={
                              totalHipotecaPlazo === null
                                ? 'text-slate-400'
                                : 'font-semibold'
                            }
                          >
                            {totalHipotecaPlazo !== null
                              ? formatCurrency(totalHipotecaPlazo)
                              : '—'}
                          </span>
                          <FormulaTooltip
                            title="Total hipoteca"
                            formula="Hipoteca con tasas + Intereses"
                          />
                        </div>
                      </td>
                    </tr>

                    <tr className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-2.5 px-3.5 font-medium text-slate-800">
                        Intereses
                      </td>
                      <td className={summaryCellClass}>
                        <div className="inline-flex items-center justify-end">
                          <span
                            className={
                              interesesPlazo === null
                                ? 'text-slate-400'
                                : 'font-semibold'
                            }
                          >
                            {interesesPlazo !== null
                              ? formatCurrency(interesesPlazo)
                              : '—'}
                          </span>
                          <FormulaTooltip
                            title="Intereses"
                            formula="Suma de Interes de la tabla Amortizaciones"
                          />
                        </div>
                      </td>
                    </tr>

                    <tr className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-2.5 px-3.5 font-medium text-slate-800">
                        Total a pagar
                      </td>
                      <td className={summaryCellClass}>
                        <div className="inline-flex items-center justify-end">
                          <span
                            className={
                              totalAPagarPlazo === null
                                ? 'text-slate-400'
                                : 'font-semibold'
                            }
                          >
                            {totalAPagarPlazo !== null
                              ? formatCurrency(totalAPagarPlazo)
                              : '—'}
                          </span>
                          <FormulaTooltip
                            title="Total a pagar"
                            formula="Total hipoteca + Ahorro deseado"
                            placement="top"
                          />
                        </div>
                      </td>
                    </tr>

                    <tr className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-2.5 px-3.5 font-medium text-slate-800">
                        Porcentaje financiacion
                      </td>
                      <td className={summaryCellClass}>
                        <div className="inline-flex items-center justify-end">
                          <span
                            className={
                              porcentajeFinanciacionPlazo === null
                                ? 'text-slate-400 font-normal'
                                : `font-semibold ${porcentajeFinanciacionStatus.textClass}`
                            }
                          >
                            {porcentajeFinanciacionPlazo !== null
                              ? formatPercent(porcentajeFinanciacionPlazo, 2)
                              : '—'}
                          </span>
                          <FormulaTooltip
                            title="Porcentaje financiacion"
                            formula="1 - (Ahorro deseado / Total a pagar)"
                            note={
                              totalAPagarPlazo === 0
                                ? 'División por cero: Total a pagar es 0.'
                                : porcentajeFinanciacionStatus.rangeNote || undefined
                            }
                            placement="top"
                          />
                        </div>
                      </td>
                    </tr>

                    <tr className="bg-slate-100/60 hover:bg-slate-100/80 transition-colors font-bold text-slate-900">
                      <td className="py-2.5 px-3.5">Ahorro</td>
                      <td className="py-2.5 px-3.5 text-right font-mono tabular-nums text-sm">
                        <div className="inline-flex items-center justify-end">
                          <span
                            className={
                              ahorroIntereses === null
                                ? 'text-slate-400 font-normal'
                                : ''
                            }
                          >
                            {ahorroIntereses !== null
                              ? formatCurrency(ahorroIntereses)
                              : '—'}
                          </span>
                          <FormulaTooltip
                            title="Ahorro"
                            formula="Intereses (sin amortizaciones) - Intereses (esta tabla)"
                            placement="top"
                          />
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Gráfico de tarta */}
            <div
              className="border border-slate-200 rounded-xl overflow-hidden bg-white"
              id="hipoteca-amortizacion-plazo-pie-card"
            >
              <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70">
                <h4 className="text-xs font-bold tracking-wide text-slate-800">
                  Coste de la compra
                </h4>
              </div>
              <AmortizacionPieChart
                sectors={pieSectors}
                hasNegativeValue={hasNegativePieValue}
                isMissingData={pieMissingData}
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
