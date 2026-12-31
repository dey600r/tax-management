import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Edit2,
  HelpCircle,
  TrendingDown,
} from 'lucide-react';
import { HipotecaGastoCompraRow } from '../types';

export interface HipotecaAdelantoEditParams {
  mes: number;
  label: string;
  val: string | number;
}

interface HipotecaAmortizacionSectionProps {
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
  onTriggerEditAdelanto: (params: HipotecaAdelantoEditParams) => void;
}

interface AmortizacionRow {
  ano: number;
  mes: number;
  cuota: number;
  interes: number;
  amortizacion: number;
  capitalPendiente: number;
  adelanto: number;
  isInitial: boolean;
}

export interface PieSector {
  key: string;
  label: string;
  value: number;
  color: string;
}

export const formatCurrency = (value: number): string =>
  value.toLocaleString('es-ES', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const formatPercent = (proportion: number, decimals = 2): string =>
  `${(proportion * 100).toLocaleString('es-ES', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })} %`;

// Equivalent to Excel's PMT / PAGO(rate, nper, pv) with fv = 0, type = 0
export const excelPMT = (rate: number, nper: number, pv: number): number | null => {
  if (!Number.isFinite(rate) || !Number.isFinite(nper) || !Number.isFinite(pv)) {
    return null;
  }
  if (nper <= 0) {
    return null;
  }
  if (rate === 0) {
    return -pv / nper;
  }
  const factor = Math.pow(1 + rate, nper);
  if (!Number.isFinite(factor) || factor === 1) {
    return null;
  }
  const pmt = (-pv * (rate * factor)) / (factor - 1);
  return Number.isFinite(pmt) ? pmt : null;
};

interface FormulaTooltipProps {
  title: string;
  formula: string;
  note?: string;
  placement?: 'top' | 'bottom';
}

export const FormulaTooltip: React.FC<FormulaTooltipProps> = ({
  title,
  formula,
  note,
  placement = 'bottom',
}) => {
  const positionClass =
    placement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2';
  const arrowClass =
    placement === 'top'
      ? 'top-full border-t-slate-900'
      : 'bottom-full border-b-slate-900';

  return (
    <span className="relative inline-flex items-center group ml-1.5 align-middle shrink-0">
      <button
        type="button"
        aria-label={`Ver fórmula de ${title}`}
        className="text-slate-400 hover:text-blue-600 focus:text-blue-600 focus:outline-none transition-colors cursor-help"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
      <span
        role="tooltip"
        className={`pointer-events-none opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible transition-all duration-150 absolute right-0 ${positionClass} z-40 w-64 rounded-lg bg-slate-900 px-3 py-2 text-left text-[11px] leading-snug text-white shadow-xl border border-slate-700/80`}
      >
        <span className="block font-semibold text-blue-300 mb-0.5">{title}</span>
        <span className="block font-mono text-[10px] text-slate-100 break-words">
          {formula}
        </span>
        {note && (
          <span className="block text-[10px] text-slate-300 mt-1 border-t border-slate-700 pt-1">
            {note}
          </span>
        )}
        <span
          className={`absolute right-1.5 border-4 border-transparent ${arrowClass}`}
          aria-hidden="true"
        />
      </span>
    </span>
  );
};

interface AmortizacionPieChartProps {
  sectors: PieSector[];
  hasNegativeValue: boolean;
  isMissingData: boolean;
}

const describeSlicePath = (
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string => {
  const startRad = ((startAngle - 90) * Math.PI) / 180;
  const endRad = ((endAngle - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(startRad);
  const y1 = cy + r * Math.sin(startRad);
  const x2 = cx + r * Math.cos(endRad);
  const y2 = cy + r * Math.sin(endRad);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
};

export const AmortizacionPieChart: React.FC<AmortizacionPieChartProps> = ({
  sectors,
  hasNegativeValue,
  isMissingData,
}) => {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);

  const sanitizedSectors = sectors.map((s) => ({
    ...s,
    displayValue: Number.isFinite(s.value) && s.value > 0 ? s.value : 0,
  }));

  const total = sanitizedSectors.reduce((sum, s) => sum + s.displayValue, 0);

  if (isMissingData || total <= 0) {
    return (
      <div className="flex flex-col items-center justify-center p-6 min-h-[200px] bg-slate-50/70 rounded-lg border border-dashed border-slate-200 text-center">
        <span className="text-slate-500 text-xs font-semibold">
          Sin datos suficientes para el gráfico
        </span>
        <span className="text-slate-400 text-[11px] mt-1 max-w-[240px]">
          Introduce Precio Inmueble, Ahorro deseado, Plazos y Tipos de interés para visualizar el desglose del coste.
        </span>
      </div>
    );
  }

  const cx = 90;
  const cy = 90;
  const radius = 78;
  const hoverRadius = 83;

  const nonZeroCount = sanitizedSectors.filter((s) => s.displayValue > 0).length;

  let currentAngle = 0;
  const slices = sanitizedSectors.map((sector) => {
    const pct = (sector.displayValue / total) * 100;
    const angle = (sector.displayValue / total) * 360;
    const startAngle = currentAngle;
    const endAngle = currentAngle + angle;
    currentAngle = endAngle;
    return {
      ...sector,
      pct,
      startAngle,
      endAngle,
    };
  });

  const hoveredSlice = slices.find((s) => s.key === hoveredKey) || null;

  const handleMouseMove = (
    e: React.MouseEvent<SVGElement>,
    key: string
  ) => {
    const container = e.currentTarget.closest('[data-pie-container]') as HTMLElement | null;
    if (container) {
      const rect = container.getBoundingClientRect();
      setTooltipPos({
        x: Math.min(rect.width - 150, Math.max(8, e.clientX - rect.left + 12)),
        y: Math.max(8, e.clientY - rect.top - 48),
      });
    }
    setHoveredKey(key);
  };

  return (
    <div
      data-pie-container
      className="relative flex flex-col sm:flex-row items-center gap-5 p-4"
    >
      {/* Pie SVG */}
      <div className="relative w-44 h-44 flex items-center justify-center shrink-0">
        <svg
          viewBox="0 0 180 180"
          className="w-full h-full overflow-visible"
          role="img"
          aria-label="Gráfico de tarta del coste de la compra con amortizaciones"
        >
          {nonZeroCount === 1
            ? slices
                .filter((s) => s.displayValue > 0)
                .map((slice) => (
                  <circle
                    key={slice.key}
                    cx={cx}
                    cy={cy}
                    r={hoveredKey === slice.key ? hoverRadius : radius}
                    fill={slice.color}
                    stroke="#ffffff"
                    strokeWidth="2"
                    className="transition-all duration-150 cursor-pointer"
                    onMouseMove={(e) => handleMouseMove(e, slice.key)}
                    onMouseEnter={() => setHoveredKey(slice.key)}
                    onMouseLeave={() => {
                      setHoveredKey(null);
                      setTooltipPos(null);
                    }}
                  />
                ))
            : slices
                .filter((s) => s.displayValue > 0)
                .map((slice) => {
                  const isHovered = hoveredKey === slice.key;
                  const dimmed = hoveredKey !== null && !isHovered;
                  return (
                    <path
                      key={slice.key}
                      d={describeSlicePath(
                        cx,
                        cy,
                        isHovered ? hoverRadius : radius,
                        slice.startAngle,
                        slice.endAngle
                      )}
                      fill={slice.color}
                      stroke="#ffffff"
                      strokeWidth="2"
                      className={`transition-all duration-150 cursor-pointer ${
                        dimmed ? 'opacity-55' : 'opacity-100'
                      }`}
                      onMouseMove={(e) => handleMouseMove(e, slice.key)}
                      onMouseEnter={() => setHoveredKey(slice.key)}
                      onMouseLeave={() => {
                        setHoveredKey(null);
                        setTooltipPos(null);
                      }}
                    />
                  );
                })}
        </svg>
      </div>

      {/* Legend */}
      <div className="flex-1 w-full space-y-2.5 min-w-0">
        {slices.map((slice) => {
          const isHovered = hoveredKey === slice.key;
          const dimmed = hoveredKey !== null && !isHovered;
          return (
            <div
              key={slice.key}
              className={`flex items-center justify-between gap-2 text-xs transition-opacity duration-150 cursor-pointer ${
                dimmed ? 'opacity-45' : 'opacity-100'
              }`}
              onMouseEnter={() => setHoveredKey(slice.key)}
              onMouseLeave={() => {
                setHoveredKey(null);
                setTooltipPos(null);
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: slice.color }}
                />
                <span
                  className={`truncate ${
                    isHovered
                      ? 'font-bold text-slate-900'
                      : 'font-medium text-slate-700'
                  }`}
                >
                  {slice.label}
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono tabular-nums shrink-0 text-right">
                <span className="font-semibold text-slate-800">
                  {formatCurrency(slice.value)}
                </span>
                <span className="text-[11px] text-slate-500 w-12">
                  {slice.pct.toLocaleString('es-ES', {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  })}
                  %
                </span>
              </div>
            </div>
          );
        })}

        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-600">Total gráfico</span>
          <span className="font-mono tabular-nums font-bold text-slate-900">
            {formatCurrency(total)}
          </span>
        </div>

        {hasNegativeValue && (
          <p className="text-[11px] text-amber-700 leading-snug pt-0.5">
            Algunos conceptos tienen valor negativo y se muestran como 0 % en el gráfico.
          </p>
        )}
      </div>

      {/* Hover Tooltip */}
      {hoveredSlice && tooltipPos && (
        <div
          className="absolute z-20 bg-slate-900/95 text-white text-[11px] rounded-lg py-1.5 px-2.5 shadow-lg pointer-events-none border border-slate-700/80"
          style={{ left: tooltipPos.x, top: tooltipPos.y }}
        >
          <div className="font-semibold text-slate-200">{hoveredSlice.label}</div>
          <div className="font-mono tabular-nums flex items-center gap-1.5 mt-0.5">
            <span>{formatCurrency(hoveredSlice.value)}</span>
            <span className="text-slate-300">
              (
              {hoveredSlice.pct.toLocaleString('es-ES', {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}
              %)
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export const HipotecaAmortizacionSection: React.FC<HipotecaAmortizacionSectionProps> = ({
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
  onTriggerEditAdelanto,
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

  const rows: AmortizacionRow[] = useMemo(() => {
    if (!canCalculateSchedule || nMonths === null || interesMensual === null || hipotecaConTasas === null) {
      return [];
    }

    const result: AmortizacionRow[] = [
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

    let prevCapital = hipotecaConTasas;

    for (let m = 1; m <= nMonths; m++) {
      const ano = Math.floor((m - 1) / 12) + 1;
      const rawAdelanto = adelantosCuota?.[m];
      const adelanto =
        typeof rawAdelanto === 'number' && Number.isFinite(rawAdelanto) && rawAdelanto > 0
          ? rawAdelanto
          : 0;

      if (prevCapital <= 1e-6) {
        result.push({
          ano,
          mes: m,
          cuota: 0,
          interes: 0,
          amortizacion: 0,
          capitalPendiente: 0,
          adelanto,
          isInitial: false,
        });
        prevCapital = 0;
        continue;
      }

      const remainingPeriods = nMonths - (m - 1);
      const cuota = excelPMT(interesMensual, remainingPeriods, -prevCapital) ?? 0;
      const interes = prevCapital * interesMensual;
      const rawAmortizacion = cuota - interes + adelanto;

      let amortizacion = rawAmortizacion;
      let capitalPendiente = prevCapital - amortizacion;

      if (capitalPendiente <= 1e-6) {
        amortizacion = prevCapital;
        capitalPendiente = 0;
      }

      result.push({
        ano,
        mes: m,
        cuota,
        interes,
        amortizacion,
        capitalPendiente,
        adelanto,
        isInitial: false,
      });

      prevCapital = capitalPendiente;
    }

    return result;
  }, [canCalculateSchedule, nMonths, interesMensual, hipotecaConTasas, adelantosCuota]);

  // Tabla: "Amortizaciones reduccion cuota"
  const {
    cuotaMensualAmort,
    interesesAmort,
    totalHipotecaAmort,
    totalAPagarAmort,
    porcentajeFinanciacionAmort,
    ahorroIntereses,
  } = useMemo(() => {
    if (!canCalculateSchedule || nMonths === null || hipotecaConTasas === null || rows.length <= 1) {
      return {
        cuotaMensualAmort: null,
        interesesAmort: null,
        totalHipotecaAmort: null,
        totalAPagarAmort: null,
        porcentajeFinanciacionAmort: null,
        ahorroIntereses: null,
      };
    }

    let sumCuotas = 0;
    let sumIntereses = 0;

    for (let idx = 1; idx < rows.length; idx++) {
      sumCuotas += rows[idx].cuota;
      sumIntereses += rows[idx].interes;
    }

    const cuotaMensual = sumCuotas / nMonths;
    const totalHipoteca = hipotecaConTasas + sumIntereses;
    const totalAPagar =
      ahorroDeseado !== null && Number.isFinite(ahorroDeseado)
        ? totalHipoteca + ahorroDeseado
        : null;
    const pctFinanciacion =
      totalAPagar !== null && totalAPagar !== 0 && ahorroDeseado !== null && Number.isFinite(ahorroDeseado)
        ? 1 - ahorroDeseado / totalAPagar
        : null;

    let ahorro: number | null = null;
    if (interesesSinAmort !== null && Number.isFinite(interesesSinAmort)) {
      const diff = interesesSinAmort - sumIntereses;
      ahorro = Math.abs(diff) < 1e-6 ? 0 : diff;
    }

    return {
      cuotaMensualAmort: cuotaMensual,
      interesesAmort: sumIntereses,
      totalHipotecaAmort: totalHipoteca,
      totalAPagarAmort: totalAPagar,
      porcentajeFinanciacionAmort: pctFinanciacion,
      ahorroIntereses: ahorro,
    };
  }, [canCalculateSchedule, nMonths, hipotecaConTasas, rows, ahorroDeseado, interesesSinAmort]);

  // Same color thresholds as Hipoteca sin amortizaciones
  const cuotaMensualStatus = (() => {
    if (cuotaMensualAmort === null) {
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
    if (cuotaMensualAmort > high) {
      return {
        textClass: 'text-rose-600',
        headerTextClass: 'text-rose-300',
        rangeNote: `Rango: rojo (> ${formatCurrency(high)}, 40 % de salario cuotas)`,
      };
    }
    if (cuotaMensualAmort >= low) {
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
    if (porcentajeFinanciacionAmort === null) {
      return { textClass: 'text-slate-400 font-normal', rangeNote: '' };
    }
    const pct = porcentajeFinanciacionAmort * 100;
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
    interesesAmort === null ||
    hipotecaSinTasas === null ||
    impuestosGasto === null ||
    comisionesGasto === null;

  const pieSectors: PieSector[] = [
    {
      key: 'intereses',
      label: 'Intereses',
      value: interesesAmort ?? 0,
      color: '#f43f5e', // rose-500
    },
    {
      key: 'valor-hipoteca',
      label: 'Valor de la hipoteca',
      value: hipotecaSinTasas ?? 0,
      color: '#2563eb', // blue-600
    },
    {
      key: 'impuestos',
      label: 'Impuestos',
      value: impuestosGasto ?? 0,
      color: '#f59e0b', // amber-500
    },
    {
      key: 'comisiones',
      label: 'Comisiones',
      value: comisionesGasto ?? 0,
      color: '#475569', // slate-600
    },
  ];

  const hasNegativePieValue = pieSectors.some((s) => s.value < 0);

  const editButtonClass =
    'inline-flex items-center justify-end gap-1.5 font-mono tabular-nums text-xs sm:text-sm font-semibold text-blue-600 hover:text-blue-700 border-b border-dashed border-blue-500/30 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-xs transition-colors';

  const summaryCellClass =
    'py-2.5 px-3.5 text-right font-mono tabular-nums text-sm text-slate-800 bg-slate-50/60';

  return (
    <section
      className="bg-white rounded-xl border border-slate-200 overflow-hidden"
      id="hipoteca-amortizacion-cuota-card"
      aria-labelledby="hipoteca-amortizacion-cuota-title"
    >
      {/* Collapsible Header */}
      <button
        type="button"
        id="hipoteca-amortizacion-cuota-toggle"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls="hipoteca-amortizacion-cuota-content"
        className="w-full px-5 py-4 bg-slate-900 hover:bg-slate-800 text-white transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left select-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-400"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <TrendingDown className="w-5 h-5 text-amber-400 shrink-0" />
          <h3
            id="hipoteca-amortizacion-cuota-title"
            className="text-sm font-bold tracking-wide text-white whitespace-nowrap"
          >
            Amortizacion reduccion cuota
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
                {cuotaMensualAmort !== null ? formatCurrency(cuotaMensualAmort) : '—'}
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
              <ChevronUp className="w-5 h-5 text-amber-400" />
            ) : (
              <ChevronDown className="w-5 h-5 text-slate-400" />
            )}
          </span>
        </div>
      </button>

      {/* Collapsible Content */}
      {isOpen && (
        <div
          id="hipoteca-amortizacion-cuota-content"
          className="border-t border-slate-200 p-4 sm:p-5 grid grid-cols-1 xl:grid-cols-[minmax(0,1.65fr)_minmax(340px,1fr)] gap-5 items-start"
        >
          {/* Left: Tabla "Amortizaciones" */}
          <div
            className="border border-slate-200 rounded-xl overflow-hidden min-w-0"
            id="hipoteca-tabla-amortizaciones-card"
          >
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold tracking-wide text-slate-800">
                Amortizaciones
              </h4>
              <span className="text-[11px] text-slate-500">
                {nMonths !== null
                  ? `${nMonths + 1} filas (mes 0 a ${nMonths}) · Edita Adelanto con el lápiz`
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
                  id="hipoteca-tabla-amortizaciones"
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
                        id={`hipoteca-amort-row-${row.mes}`}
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
                          {row.isInitial ? (
                            <span className="text-slate-400">
                              {formatCurrency(0)}
                            </span>
                          ) : (
                            <button
                              type="button"
                              id={`hipoteca-edit-adelanto-${row.mes}`}
                              onClick={() =>
                                onTriggerEditAdelanto({
                                  mes: row.mes,
                                  label: `Adelanto · Año ${row.ano}, Mes ${row.mes}`,
                                  val: adelantosCuota?.[row.mes] ?? '',
                                })
                              }
                              className={editButtonClass}
                              aria-label={`Editar adelanto del mes ${row.mes}`}
                            >
                              <span
                                className={
                                  row.adelanto === 0
                                    ? 'text-slate-400 font-normal'
                                    : ''
                                }
                              >
                                {formatCurrency(row.adelanto)}
                              </span>
                              <Edit2 className="w-3 h-3 text-slate-400 shrink-0" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Right column: Summary Table + Pie Chart */}
          <div className="space-y-4 min-w-0" id="hipoteca-amortizacion-resumen-col">
            {/* Tabla: "Amortizaciones reduccion cuota" */}
            <div
              className="border border-slate-200 rounded-xl overflow-hidden"
              id="hipoteca-tabla-amortizacion-resumen-card"
            >
              <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70">
                <h4 className="text-xs font-bold tracking-wide text-slate-800">
                  Amortizaciones reduccion cuota
                </h4>
              </div>
              <div className="overflow-x-auto">
                <table
                  id="hipoteca-tabla-amortizacion-resumen"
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
                              cuotaMensualAmort === null
                                ? 'text-slate-400'
                                : `font-semibold ${cuotaMensualStatus.textClass}`
                            }
                          >
                            {cuotaMensualAmort !== null
                              ? formatCurrency(cuotaMensualAmort)
                              : '—'}
                          </span>
                          <FormulaTooltip
                            title="Cuota mensual"
                            formula="Promedio de Cuota (meses 1 a N)"
                            note={cuotaMensualStatus.rangeNote || 'El mes 0 no entra en el promedio.'}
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
                              totalHipotecaAmort === null
                                ? 'text-slate-400'
                                : 'font-semibold'
                            }
                          >
                            {totalHipotecaAmort !== null
                              ? formatCurrency(totalHipotecaAmort)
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
                              interesesAmort === null
                                ? 'text-slate-400'
                                : 'font-semibold'
                            }
                          >
                            {interesesAmort !== null
                              ? formatCurrency(interesesAmort)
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
                              totalAPagarAmort === null
                                ? 'text-slate-400'
                                : 'font-semibold'
                            }
                          >
                            {totalAPagarAmort !== null
                              ? formatCurrency(totalAPagarAmort)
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
                              porcentajeFinanciacionAmort === null
                                ? 'text-slate-400 font-normal'
                                : `font-semibold ${porcentajeFinanciacionStatus.textClass}`
                            }
                          >
                            {porcentajeFinanciacionAmort !== null
                              ? formatPercent(porcentajeFinanciacionAmort, 2)
                              : '—'}
                          </span>
                          <FormulaTooltip
                            title="Porcentaje financiacion"
                            formula="1 - (Ahorro deseado / Total a pagar)"
                            note={
                              totalAPagarAmort === 0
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
              id="hipoteca-amortizacion-pie-card"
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
