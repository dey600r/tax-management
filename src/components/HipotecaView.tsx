import React, { useMemo, useState } from 'react';
import { Home, HelpCircle, AlertCircle, Edit2, ChevronDown, ChevronUp } from 'lucide-react';
import { HipotecaState, PatrimonioState, YearState } from '../types';
import { computeYear, MONTHS_ORDER } from '../utils/calculations';
import {
  HipotecaGastosSection,
  HipotecaGastoEditParams,
  DEFAULT_GASTOS_MENSUALES,
  DEFAULT_GASTOS_COMPRA,
  getMergedGastosMensuales,
  getMergedGastosCompra,
} from './HipotecaGastosSection';
import {
  HipotecaAmortizacionSection,
  HipotecaAdelantoEditParams,
} from './HipotecaAmortizacionSection';
import { HipotecaAmortizacionPlazoSection } from './HipotecaAmortizacionPlazoSection';

export const DEFAULT_HIPOTECA_STATE: HipotecaState = {
  precioInmueble: null,
  ahorroDeseado: null,
  fechaNacimiento: '',
  plazos: null,
  tiposInteres: null,
  amortizacionParcialDatos: null,
  amortizacionParcialCuotas: null,
  inflaccion: null,
  gastosMensuales: DEFAULT_GASTOS_MENSUALES,
  gastosCompra: DEFAULT_GASTOS_COMPRA,
  adelantosCuota: {},
};

interface HipotecaEditParams {
  field: keyof HipotecaState;
  label: string;
  val: string | number;
  inputType: 'number' | 'date';
  fieldName?: string;
  allowEmpty?: boolean;
  min?: number;
  max?: number;
}

interface HipotecaViewProps {
  hipotecaState: HipotecaState;
  patrimonioState: PatrimonioState;
  yearStates: Record<number, YearState>;
  onTriggerEditCell: (params: HipotecaEditParams) => void;
  onTriggerEditGastoCell: (params: HipotecaGastoEditParams) => void;
  onAddGastoMensual: () => void;
  onDeleteGastoMensual: (id: string) => void;
  onAddGastoCompra: () => void;
  onDeleteGastoCompra: (id: string) => void;
  onTriggerEditAdelanto: (params: HipotecaAdelantoEditParams) => void;
}

const normalizeText = (value: string): string =>
  (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

const formatDateDisplay = (dateStr: string): string => {
  if (!dateStr || !dateStr.trim()) return '—';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isInteger(n))) return '—';
  const [y, m, d] = parts;
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return '—';
  return dt.toLocaleDateString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

const formatCurrency = (value: number): string =>
  value.toLocaleString('es-ES', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const formatNumber = (value: number, maxDecimals = 2): string =>
  value.toLocaleString('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: maxDecimals,
  });

const formatPercent = (proportion: number, decimals = 4): string =>
  `${(proportion * 100).toLocaleString('es-ES', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })} %`;

const calculateAgeYears = (
  birthDateStr: string
): { status: 'empty' | 'future' | 'invalid' | 'ok'; years: number | null } => {
  if (!birthDateStr || !birthDateStr.trim()) {
    return { status: 'empty', years: null };
  }

  const parts = birthDateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isInteger(n))) {
    return { status: 'invalid', years: null };
  }

  const [year, month, day] = parts;
  const birthDate = new Date(year, month - 1, day);
  if (
    birthDate.getFullYear() !== year ||
    birthDate.getMonth() !== month - 1 ||
    birthDate.getDate() !== day
  ) {
    return { status: 'invalid', years: null };
  }

  const today = new Date();
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (birthDate > todayMidnight) {
    return { status: 'future', years: null };
  }

  let age = todayMidnight.getFullYear() - birthDate.getFullYear();
  const monthDiff = todayMidnight.getMonth() - birthDate.getMonth();
  const dayDiff = todayMidnight.getDate() - birthDate.getDate();

  if (monthDiff < 0 || (monthDiff === 0 && dayDiff < 0)) {
    age -= 1;
  }

  return { status: 'ok', years: Math.max(0, age) };
};

// Equivalent to Excel's PMT / PAGO(rate, nper, pv) with fv = 0, type = 0
const excelPMT = (rate: number, nper: number, pv: number): number | null => {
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

const FormulaTooltip: React.FC<FormulaTooltipProps> = ({
  title,
  formula,
  note,
  placement = 'bottom',
}) => (
  <span className="inline-flex items-center relative group ml-1.5 align-middle shrink-0">
    <HelpCircle
      className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 transition-colors cursor-help"
      aria-label={title}
    />
    <span
      className={`pointer-events-none hidden group-hover:block absolute right-0 z-40 w-72 rounded-lg bg-slate-900 px-3 py-2.5 text-left text-[11px] font-normal leading-relaxed text-slate-200 shadow-lg whitespace-normal ${
        placement === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
      }`}
    >
      <span className="block font-semibold text-white mb-1">{title}</span>
      <span className="block font-mono text-[10px] text-sky-300 break-words">{formula}</span>
      {note && <span className="block text-[10px] text-slate-400 mt-1">{note}</span>}
    </span>
  </span>
);

export const HipotecaView: React.FC<HipotecaViewProps> = ({
  hipotecaState,
  patrimonioState,
  yearStates,
  onTriggerEditCell,
  onTriggerEditGastoCell,
  onAddGastoMensual,
  onDeleteGastoMensual,
  onAddGastoCompra,
  onDeleteGastoCompra,
  onTriggerEditAdelanto,
}) => {
  const [isHipotecaSectionOpen, setIsHipotecaSectionOpen] = useState(true);

  const gastosMensuales = useMemo(
    () => getMergedGastosMensuales(hipotecaState.gastosMensuales),
    [hipotecaState.gastosMensuales]
  );

  const gastosCompra = useMemo(
    () => getMergedGastosCompra(hipotecaState.gastosCompra),
    [hipotecaState.gastosCompra]
  );
  const externalData = useMemo(() => {
    // 1. Total Activos from Patrimonio page (excluding Pasivos)
    const items = patrimonioState?.items ?? [];
    const totalActivos = items
      .filter((it) => it.tipo === 'Activos')
      .reduce((acc, it) => acc + (Number.isFinite(Number(it.ahorro)) ? Number(it.ahorro) : 0), 0);
    const hasPatrimonioData = items.length > 0;
    const ahorroEnElBanco = totalActivos;
    const ahorroDisponible = ahorroEnElBanco * 0.75;

    // 2. Latest fiscal year from yearStates
    const availableYears = Object.keys(yearStates || {})
      .map(Number)
      .filter((y) => Number.isInteger(y) && Boolean(yearStates[y]))
      .sort((a, b) => b - a);

    const latestYear = availableYears.length > 0 ? availableYears[0] : null;
    const latestYearState = latestYear !== null ? yearStates[latestYear] : null;

    if (!latestYearState) {
      return {
        hasPatrimonioData,
        ahorroEnElBanco,
        ahorroDisponible,
        latestYear: null as number | null,
        brutoAnual: null as number | null,
        totalNetoAnual: null as number | null,
        salarioMedioMensual: null as number | null,
        nominaSobrante: null as number | null,
        inversion: null as number | null,
        ahorro: null as number | null,
        denominadorAhorro: null as number | null,
      };
    }

    const computedLatest = computeYear(latestYearState);
    const brutoAnual = Number.isFinite(computedLatest.annualSummary.salarioBruto)
      ? computedLatest.annualSummary.salarioBruto
      : 0;

    const totalNetoAnual = MONTHS_ORDER.reduce(
      (sum, mId) => sum + (computedLatest.months[mId]?.neto || 0),
      0
    );
    const salarioMedioMensual = totalNetoAnual / 12;

    // 3. Nomina sobrante, Inversion, Ahorro (latest fiscal year only)
    let totalExpenses = 0;
    let inversion = 0;
    let ahorro = 0;

    MONTHS_ORDER.forEach((mId) => {
      const mExpenses = latestYearState.expenses?.[mId] || [];
      mExpenses.forEach((exp) => {
        const imp = Number.isFinite(Number(exp.importe)) ? Number(exp.importe) : 0;
        totalExpenses += imp;
        const normClasif = normalizeText(exp.clasificacion);
        if (normClasif === 'inversion') {
          inversion += imp;
        } else if (normClasif === 'ahorro') {
          ahorro += imp;
        }
      });
    });

    const nominaSobrante = Math.max(0, totalNetoAnual - totalExpenses);
    const denominadorAhorro = nominaSobrante + inversion + ahorro;

    return {
      hasPatrimonioData,
      ahorroEnElBanco,
      ahorroDisponible,
      latestYear,
      brutoAnual,
      totalNetoAnual,
      salarioMedioMensual,
      nominaSobrante,
      inversion,
      ahorro,
      denominadorAhorro,
    };
  }, [patrimonioState, yearStates]);

  // Calculated cells
  const precioInmuebleCuotas =
    externalData.brutoAnual !== null ? externalData.brutoAnual * 5 : null;

  const ageResult = calculateAgeYears(hipotecaState.fechaNacimiento);

  const plazosCuotas =
    hipotecaState.plazos !== null && Number.isFinite(hipotecaState.plazos)
      ? hipotecaState.plazos * 12
      : null;

  const interesProportion =
    hipotecaState.tiposInteres !== null && Number.isFinite(hipotecaState.tiposInteres)
      ? hipotecaState.tiposInteres / 100
      : null;

  const isInteresValidForMonthly =
    interesProportion !== null && 1 + interesProportion > 0;

  const interesMensualProportion =
    interesProportion !== null && isInteresValidForMonthly
      ? Math.pow(1 + interesProportion, 1 / 12) - 1
      : null;

  const inflaccionProportion =
    hipotecaState.inflaccion !== null && Number.isFinite(hipotecaState.inflaccion)
      ? hipotecaState.inflaccion / 100
      : null;

  const computeAhorroCuotas = (
    ahorroBase: number
  ): { value: number | null; reason: string | null } => {
    if (hipotecaState.ahorroDeseado === null) {
      return { value: null, reason: 'Introduce un valor en "Ahorro deseado".' };
    }
    if (inflaccionProportion === null) {
      return { value: null, reason: 'Introduce un porcentaje en "Inflaccion".' };
    }
    if (externalData.denominadorAhorro === null) {
      return { value: null, reason: 'No hay datos del último año fiscal.' };
    }
    if (externalData.denominadorAhorro === 0) {
      return {
        value: null,
        reason: 'División por cero: Nomina sobrante + Inversion + Ahorro es 0.',
      };
    }

    const result =
      (hipotecaState.ahorroDeseado * (1 + inflaccionProportion) - ahorroBase) /
      externalData.denominadorAhorro /
      12;

    if (!Number.isFinite(result)) {
      return { value: null, reason: 'El resultado no es un número válido.' };
    }

    return { value: result, reason: null };
  };

  const ahorroBancoCuotas = computeAhorroCuotas(externalData.ahorroEnElBanco);
  const ahorroDisponibleCuotas = computeAhorroCuotas(externalData.ahorroDisponible);

  const salarioMedioMensualCuotas =
    externalData.salarioMedioMensual !== null
      ? externalData.salarioMedioMensual * 2.1
      : null;

  // Derived totals from "Gastos y Comisiones"
  const totalGastosMensuales = useMemo(
    () =>
      gastosMensuales.reduce(
        (sum, r) => sum + (r.gasto !== null && Number.isFinite(r.gasto) ? r.gasto : 0),
        0
      ),
    [gastosMensuales]
  );

  const impuestosYGastos = useMemo(() => {
    if (hipotecaState.precioInmueble === null || !Number.isFinite(hipotecaState.precioInmueble)) {
      return null;
    }
    return gastosCompra.reduce((sum, r) => {
      const pct = r.porcentaje !== null && Number.isFinite(r.porcentaje) ? r.porcentaje : 0;
      return sum + (hipotecaState.precioInmueble! * pct) / 100;
    }, 0);
  }, [hipotecaState.precioInmueble, gastosCompra]);

  // Tabla: "Precio Inmueble"
  const precioInmuebleVal =
    hipotecaState.precioInmueble !== null && Number.isFinite(hipotecaState.precioInmueble)
      ? hipotecaState.precioInmueble
      : null;

  const inmuebleTotal =
    precioInmuebleVal !== null && impuestosYGastos !== null
      ? precioInmuebleVal + impuestosYGastos
      : null;

  // Tabla: "Hipoteca"
  const ahorroDeseadoVal =
    hipotecaState.ahorroDeseado !== null && Number.isFinite(hipotecaState.ahorroDeseado)
      ? hipotecaState.ahorroDeseado
      : null;

  const hipotecaSinTasas =
    precioInmuebleVal !== null && ahorroDeseadoVal !== null
      ? precioInmuebleVal - ahorroDeseadoVal
      : null;

  const hipotecaConTasas =
    inmuebleTotal !== null && ahorroDeseadoVal !== null
      ? inmuebleTotal - ahorroDeseadoVal
      : null;

  // Cuotas(Ahorro deseado) = (Ahorro deseado - Impuestos y gastos) / Precio Inmueble
  const ahorroDeseadoCuotas =
    ahorroDeseadoVal !== null &&
    impuestosYGastos !== null &&
    precioInmuebleVal !== null &&
    precioInmuebleVal !== 0
      ? (ahorroDeseadoVal - impuestosYGastos) / precioInmuebleVal
      : null;

  const ahorroDeseadoCuotasReason =
    ahorroDeseadoVal === null
      ? 'Introduce un valor en "Ahorro deseado".'
      : precioInmuebleVal === null
        ? 'Introduce un valor en "Precio Inmueble".'
        : precioInmuebleVal === 0
          ? 'División por cero: Precio Inmueble es 0.'
          : impuestosYGastos === null
            ? 'Impuestos y gastos no disponible.'
            : undefined;

  // Tabla: "Hipoteca sin amortizaciones"
  // PAGO(Tipos de interes mensual; Plazos mensual; -Hipoteca con tasas)
  const cuotaMensual =
    interesMensualProportion !== null &&
    plazosCuotas !== null &&
    plazosCuotas > 0 &&
    hipotecaConTasas !== null
      ? excelPMT(interesMensualProportion, plazosCuotas, -hipotecaConTasas)
      : null;

  const cuotaTotal =
    cuotaMensual !== null ? cuotaMensual + totalGastosMensuales : null;

  // Total hipoteca = Cuota mensual × Plazos (columna Cuotas, mensual)
  const totalHipoteca =
    cuotaMensual !== null &&
    plazosCuotas !== null &&
    Number.isFinite(plazosCuotas)
      ? cuotaMensual * plazosCuotas
      : null;

  const intereses =
    totalHipoteca !== null && hipotecaConTasas !== null
      ? totalHipoteca - hipotecaConTasas
      : null;

  const totalAPagar =
    totalHipoteca !== null && ahorroDeseadoVal !== null
      ? totalHipoteca + ahorroDeseadoVal
      : null;

  const porcentajeFinanciacion =
    totalAPagar !== null && totalAPagar !== 0 && ahorroDeseadoVal !== null
      ? 1 - ahorroDeseadoVal / totalAPagar
      : null;

  const editButtonClass =
    'inline-flex items-center justify-end gap-1.5 font-mono tabular-nums text-sm font-semibold text-blue-600 hover:text-blue-700 border-b border-dashed border-blue-500/30 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-xs transition-colors';

  const editButtonBaseClass =
    'inline-flex items-center justify-end gap-1.5 font-mono tabular-nums text-sm font-semibold border-b border-dashed cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-xs transition-colors';

  // Color logic: Precio Inmueble (Datos) vs Cuotas (ref) and Cuotas * 2
  const precioInmuebleColor = (() => {
    if (precioInmuebleVal === null || precioInmuebleCuotas === null) {
      return {
        buttonClass: `${editButtonBaseClass} text-blue-600 hover:text-blue-700 border-blue-500/30`,
        title: 'Editar Precio Inmueble (Datos)',
      };
    }
    if (precioInmuebleVal > precioInmuebleCuotas * 2) {
      return {
        buttonClass: `${editButtonBaseClass} text-rose-600 hover:text-rose-700 border-rose-500/40`,
        title: `Fuera de rango: mayor que ${formatCurrency(precioInmuebleCuotas * 2)} (referencia × 2)`,
      };
    }
    if (precioInmuebleVal > precioInmuebleCuotas) {
      return {
        buttonClass: `${editButtonBaseClass} text-amber-600 hover:text-amber-700 border-amber-500/40`,
        title: `Atención: mayor que la referencia (${formatCurrency(precioInmuebleCuotas)})`,
      };
    }
    return {
      buttonClass: `${editButtonBaseClass} text-emerald-700 hover:text-emerald-800 border-emerald-600/40`,
      title: `En rango: menor o igual que la referencia (${formatCurrency(precioInmuebleCuotas)})`,
    };
  })();

  // Color logic: Inmueble total (header summary & Precio Inmueble table)
  // Same thresholds as Precio Inmueble (Datos): <= ref verde, > ref naranja, > ref * 2 rojo
  const inmuebleTotalStatus = (() => {
    if (inmuebleTotal === null) {
      return { textClass: 'text-slate-400 font-normal', rangeNote: '' };
    }
    if (precioInmuebleCuotas === null) {
      return {
        textClass: 'text-slate-800',
        rangeNote: 'Sin bruto anual vinculado para calcular rangos.',
      };
    }
    const refDouble = precioInmuebleCuotas * 2;
    if (inmuebleTotal > refDouble) {
      return {
        textClass: 'text-rose-600',
        rangeNote: `Rango: rojo (> ${formatCurrency(refDouble)}, referencia × 2)`,
      };
    }
    if (inmuebleTotal > precioInmuebleCuotas) {
      return {
        textClass: 'text-amber-600',
        rangeNote: `Rango: naranja (> ${formatCurrency(precioInmuebleCuotas)}, referencia)`,
      };
    }
    return {
      textClass: 'text-emerald-700',
      rangeNote: `Rango: verde (≤ ${formatCurrency(precioInmuebleCuotas)}, referencia)`,
    };
  })();

  // Color logic: Ahorro deseado (Datos) vs Ahorro disponible and Ahorro en el banco
  const ahorroDeseadoDatosColor = (() => {
    if (ahorroDeseadoVal === null) {
      return {
        buttonClass: `${editButtonBaseClass} text-blue-600 hover:text-blue-700 border-blue-500/30`,
        title: 'Editar Ahorro deseado (Datos)',
      };
    }
    if (ahorroDeseadoVal < externalData.ahorroDisponible) {
      return {
        buttonClass: `${editButtonBaseClass} text-emerald-700 hover:text-emerald-800 border-emerald-600/40`,
        title: `En rango: menor que Ahorro disponible (${formatCurrency(externalData.ahorroDisponible)})`,
      };
    }
    if (ahorroDeseadoVal <= externalData.ahorroEnElBanco) {
      return {
        buttonClass: `${editButtonBaseClass} text-amber-600 hover:text-amber-700 border-amber-500/40`,
        title: `Atención: entre Ahorro disponible (${formatCurrency(externalData.ahorroDisponible)}) y Ahorro en el banco (${formatCurrency(externalData.ahorroEnElBanco)})`,
      };
    }
    return {
      buttonClass: `${editButtonBaseClass} text-rose-600 hover:text-rose-700 border-rose-500/40`,
      title: `Fuera de rango: mayor que Ahorro en el banco (${formatCurrency(externalData.ahorroEnElBanco)})`,
    };
  })();

  // Color logic: Ahorro deseado (Cuotas, %): < 10% rojo, 10–20% naranja, > 20% verde
  const ahorroDeseadoCuotasStatus = (() => {
    if (ahorroDeseadoCuotas === null) {
      return { textClass: 'text-slate-400', rangeNote: '' };
    }
    const pct = ahorroDeseadoCuotas * 100;
    if (pct < 10) {
      return { textClass: 'text-rose-600', rangeNote: 'Rango: rojo (< 10 %)' };
    }
    if (pct <= 20) {
      return { textClass: 'text-amber-600', rangeNote: 'Rango: naranja (10 – 20 %)' };
    }
    return { textClass: 'text-emerald-700', rangeNote: 'Rango: verde (> 20 %)' };
  })();

  // Color logic: Ahorro en el banco & Ahorro disponible (Cuotas): negativo (< 1) verde, 1–6 naranja, > 6 rojo
  const getAhorroCuotasStatus = (
    val: number | null
  ): { textClass: string; rangeNote: string } => {
    if (val === null) return { textClass: 'text-slate-400', rangeNote: '' };
    if (val > 6) return { textClass: 'text-rose-600', rangeNote: 'Rango: rojo (> 6)' };
    if (val >= 1) return { textClass: 'text-amber-600', rangeNote: 'Rango: naranja (1 – 6)' };
    return {
      textClass: 'text-emerald-700',
      rangeNote: val < 0 ? 'Rango: verde (< 0)' : 'Rango: verde (< 1)',
    };
  };

  const ahorroBancoCuotasStatus = getAhorroCuotasStatus(ahorroBancoCuotas.value);
  const ahorroDisponibleCuotasStatus = getAhorroCuotasStatus(ahorroDisponibleCuotas.value);

  // Color logic: Cuota mensual & Cuota total vs Salario medio mensual (Cuotas):
  // < 0.3x verde, 0.3x–0.4x naranja, > 0.4x rojo
  const getCuotaStatus = (
    val: number | null
  ): { textClass: string; rangeNote: string } => {
    if (val === null) return { textClass: 'text-slate-400', rangeNote: '' };
    if (salarioMedioMensualCuotas === null) {
      return {
        textClass: 'text-slate-800',
        rangeNote: 'Sin salario medio mensual vinculado para calcular rangos.',
      };
    }
    const low = salarioMedioMensualCuotas * 0.3;
    const high = salarioMedioMensualCuotas * 0.4;
    if (val > high) {
      return {
        textClass: 'text-rose-600',
        rangeNote: `Rango: rojo (> ${formatCurrency(high)}, 40 % de salario cuotas)`,
      };
    }
    if (val >= low) {
      return {
        textClass: 'text-amber-600',
        rangeNote: `Rango: naranja (${formatCurrency(low)} – ${formatCurrency(high)}, 30 – 40 % de salario cuotas)`,
      };
    }
    return {
      textClass: 'text-emerald-700',
      rangeNote: `Rango: verde (< ${formatCurrency(low)}, 30 % de salario cuotas)`,
    };
  };

  const cuotaMensualStatus = getCuotaStatus(cuotaMensual);
  const cuotaTotalStatus = getCuotaStatus(cuotaTotal);

  // Color logic: Porcentaje financiacion: > 90% rojo, 80–90% naranja, < 80% verde
  const porcentajeFinanciacionStatus = (() => {
    if (porcentajeFinanciacion === null) {
      return { textClass: 'text-slate-400 font-normal', rangeNote: '' };
    }
    const pct = porcentajeFinanciacion * 100;
    if (pct > 90) {
      return { textClass: 'text-rose-600', rangeNote: 'Rango: rojo (> 90 %)' };
    }
    if (pct >= 80) {
      return { textClass: 'text-amber-600', rangeNote: 'Rango: naranja (80 – 90 %)' };
    }
    return { textClass: 'text-emerald-700', rangeNote: 'Rango: verde (< 80 %)' };
  })();

  const calculatedCellClass =
    'py-3 px-3.5 text-right font-mono tabular-nums text-sm text-slate-700 bg-slate-50/70';

  const summaryCellClass =
    'py-2.5 px-3.5 text-right font-mono tabular-nums text-sm text-slate-800 bg-slate-50/60';

  const hasMissingFiscalWarning = externalData.latestYear === null;
  const hasZeroDenominatorWarning =
    externalData.latestYear !== null && externalData.denominadorAhorro === 0;

  return (
    <div className="space-y-6" id="hipoteca-view-container">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-bold text-slate-800 tracking-tight flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <Home className="w-5 h-5" />
            </div>
            Hipoteca
          </h2>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Valoración inicial del inmueble y la hipoteca a partir de tus ingresos, ahorro y condiciones de financiación.
          </p>
        </div>
        {externalData.latestYear !== null && (
          <div className="text-xs text-slate-500 flex items-center gap-2 shrink-0 whitespace-nowrap">
            <span>Último año fiscal</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums font-semibold text-slate-800">
              {externalData.latestYear}
            </span>
          </div>
        )}
      </div>

      {/* Subtle linked source summary */}
      <section className="pt-2">
        <h4 className="text-xs font-semibold text-slate-500 mb-3">
          Fuentes vinculadas del último año fiscal
          {externalData.latestYear !== null ? ` (${externalData.latestYear})` : ''}
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-x-6 gap-y-4 border-t border-slate-200 pt-4 text-xs">
          <div>
            <span className="block text-slate-500">Bruto anual (Nóminas)</span>
            <span className="block font-mono tabular-nums text-sm font-semibold text-slate-800 mt-0.5">
              {externalData.brutoAnual !== null ? formatCurrency(externalData.brutoAnual) : '—'}
            </span>
          </div>
          <div>
            <span className="block text-slate-500">Nómina sobrante</span>
            <span className="block font-mono tabular-nums text-sm font-semibold text-slate-800 mt-0.5">
              {externalData.nominaSobrante !== null ? formatCurrency(externalData.nominaSobrante) : '—'}
            </span>
          </div>
          <div>
            <span className="block text-slate-500">Inversión</span>
            <span className="block font-mono tabular-nums text-sm font-semibold text-slate-800 mt-0.5">
              {externalData.inversion !== null ? formatCurrency(externalData.inversion) : '—'}
            </span>
          </div>
          <div>
            <span className="block text-slate-500">Ahorro</span>
            <span className="block font-mono tabular-nums text-sm font-semibold text-slate-800 mt-0.5">
              {externalData.ahorro !== null ? formatCurrency(externalData.ahorro) : '—'}
            </span>
          </div>
          <div>
            <span className="block text-slate-500">Total ahorro anual (denominador)</span>
            <span className="block font-mono tabular-nums text-sm font-semibold text-slate-800 mt-0.5">
              {externalData.denominadorAhorro !== null
                ? formatCurrency(externalData.denominadorAhorro)
                : '—'}
            </span>
          </div>
        </div>
      </section>

      {/* Collapsible Section: Hipoteca */}
      <section
        className="bg-white rounded-xl border border-slate-200 overflow-hidden"
        id="hipoteca-section-card"
        aria-labelledby="hipoteca-section-title"
      >
        <button
          type="button"
          id="hipoteca-section-toggle"
          onClick={() => setIsHipotecaSectionOpen((prev) => !prev)}
          aria-expanded={isHipotecaSectionOpen}
          aria-controls="hipoteca-section-content"
          className="w-full px-5 py-3.5 bg-slate-50/70 hover:bg-slate-100/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Home className="w-4 h-4 text-slate-500 shrink-0" />
            <h3
              id="hipoteca-section-title"
              className="text-sm font-bold tracking-wide text-slate-800 whitespace-nowrap"
            >
              Hipoteca
            </h3>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
            <div className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
              <span>
                Inmueble total:{' '}
                <span
                  className={`font-mono tabular-nums font-semibold ${inmuebleTotalStatus.textClass}`}
                  title={inmuebleTotalStatus.rangeNote || undefined}
                >
                  {inmuebleTotal !== null ? formatCurrency(inmuebleTotal) : '—'}
                </span>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Cuota total:{' '}
                <span
                  className={`font-mono tabular-nums font-semibold ${cuotaTotalStatus.textClass}`}
                  title={cuotaTotalStatus.rangeNote || undefined}
                >
                  {cuotaTotal !== null ? formatCurrency(cuotaTotal) : '—'}
                </span>
              </span>
            </div>
            <span className="text-slate-400 shrink-0">
              {isHipotecaSectionOpen ? (
                <ChevronUp className="w-5 h-5" />
              ) : (
                <ChevronDown className="w-5 h-5" />
              )}
            </span>
          </div>
        </button>

        {isHipotecaSectionOpen && (
          <div
            id="hipoteca-section-content"
            className="border-t border-slate-200 p-4 sm:p-5 grid grid-cols-1 xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,1fr)] gap-5 items-start"
          >
            {/* Main Table: DATOS INICIALES */}
            <div
              className="border border-slate-200 rounded-xl overflow-hidden min-w-0"
              id="hipoteca-datos-iniciales-card"
              aria-labelledby="hipoteca-datos-iniciales-title"
            >
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
                <h4
                  id="hipoteca-datos-iniciales-title"
                  className="text-xs font-bold tracking-wide text-slate-800"
                >
                  DATOS INICIALES
                </h4>
                <span className="text-[11px] text-slate-500">
                  Pulsa el icono del lápiz para editar
                </span>
              </div>

              <div className="overflow-x-auto">
                <table
                  id="hipoteca-datos-iniciales-table"
                  className="w-full border-collapse text-left min-w-[490px]"
                >
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-100/70 text-xs font-semibold text-slate-600">
                      <th className="py-2.5 px-3.5 w-[36%]">Concepto</th>
                      <th className="py-2.5 px-3.5 text-right w-[32%]">Datos</th>
                      <th className="py-2.5 px-3.5 text-right w-[32%]">Cuotas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
              {/* 1. Precio Inmueble */}
              <tr className="hover:bg-slate-50/50 transition-colors" id="hipoteca-row-precio-inmueble">
                <td className="py-3 px-4 font-medium text-slate-800">Precio Inmueble</td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    id="hipoteca-edit-precio-inmueble"
                    onClick={() =>
                      onTriggerEditCell({
                        field: 'precioInmueble',
                        label: 'Precio Inmueble (Datos)',
                        val: hipotecaState.precioInmueble ?? '',
                        inputType: 'number',
                        fieldName: 'Valor (€)',
                        min: 0,
                        allowEmpty: true,
                      })
                    }
                    className={precioInmuebleColor.buttonClass}
                    title={precioInmuebleColor.title}
                    aria-label="Editar Precio Inmueble (Datos)"
                  >
                    <span className={hipotecaState.precioInmueble === null ? 'text-slate-400 font-normal' : ''}>
                      {hipotecaState.precioInmueble !== null
                        ? formatCurrency(hipotecaState.precioInmueble)
                        : '—'}
                    </span>
                    <Edit2 className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>
                </td>
                <td className={calculatedCellClass}>
                  <div className="inline-flex items-center justify-end">
                    <span className={precioInmuebleCuotas === null ? 'text-slate-400' : 'font-semibold text-slate-800'}>
                      {precioInmuebleCuotas !== null ? formatCurrency(precioInmuebleCuotas) : '—'}
                    </span>
                    <FormulaTooltip
                      title="Referencia precio máximo"
                      formula="Bruto anual último año fiscal × 5"
                      note={
                        externalData.latestYear !== null && externalData.brutoAnual !== null
                          ? `Ejercicio ${externalData.latestYear}: ${formatCurrency(externalData.brutoAnual)} × 5`
                          : 'No hay un año fiscal disponible.'
                      }
                    />
                  </div>
                </td>
              </tr>

              {/* 2. Ahorro deseado */}
              <tr className="hover:bg-slate-50/50 transition-colors" id="hipoteca-row-ahorro-deseado">
                <td className="py-3 px-4 font-medium text-slate-800">Ahorro deseado</td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    id="hipoteca-edit-ahorro-deseado"
                    onClick={() =>
                      onTriggerEditCell({
                        field: 'ahorroDeseado',
                        label: 'Ahorro deseado (Datos)',
                        val: hipotecaState.ahorroDeseado ?? '',
                        inputType: 'number',
                        fieldName: 'Valor (€)',
                        min: 0,
                        allowEmpty: true,
                      })
                    }
                    className={ahorroDeseadoDatosColor.buttonClass}
                    title={ahorroDeseadoDatosColor.title}
                    aria-label="Editar Ahorro deseado (Datos)"
                  >
                    <span className={hipotecaState.ahorroDeseado === null ? 'text-slate-400 font-normal' : ''}>
                      {hipotecaState.ahorroDeseado !== null
                        ? formatCurrency(hipotecaState.ahorroDeseado)
                        : '—'}
                    </span>
                    <Edit2 className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>
                </td>
                <td className={calculatedCellClass}>
                  <div className="inline-flex items-center justify-end">
                    <span
                      className={
                        ahorroDeseadoCuotas === null
                          ? 'text-slate-400'
                          : `font-semibold ${ahorroDeseadoCuotasStatus.textClass}`
                      }
                    >
                      {ahorroDeseadoCuotas !== null
                        ? formatPercent(ahorroDeseadoCuotas, 2)
                        : '—'}
                    </span>
                    <FormulaTooltip
                      title="Entrada neta sobre precio"
                      formula="(Ahorro deseado - Impuestos y gastos) / Precio Inmueble"
                      note={
                        ahorroDeseadoCuotasReason ||
                        (ahorroDeseadoCuotasStatus.rangeNote
                          ? `${ahorroDeseadoCuotasStatus.rangeNote} · Verde > 20 %, Naranja 10–20 %, Rojo < 10 %`
                          : undefined)
                      }
                    />
                  </div>
                </td>
              </tr>

              {/* 3. Año de nacimiento */}
              <tr className="hover:bg-slate-50/50 transition-colors" id="hipoteca-row-fecha-nacimiento">
                <td className="py-3 px-4 font-medium text-slate-800">Año de nacimiento</td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    id="hipoteca-edit-fecha-nacimiento"
                    onClick={() =>
                      onTriggerEditCell({
                        field: 'fechaNacimiento',
                        label: 'Año de nacimiento (Datos)',
                        val: hipotecaState.fechaNacimiento,
                        inputType: 'date',
                        fieldName: 'Fecha de nacimiento',
                        allowEmpty: true,
                      })
                    }
                    className={editButtonClass}
                    aria-label="Editar Año de nacimiento (Datos)"
                  >
                    <span className={!hipotecaState.fechaNacimiento ? 'text-slate-400 font-normal' : ''}>
                      {formatDateDisplay(hipotecaState.fechaNacimiento)}
                    </span>
                    <Edit2 className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>
                </td>
                <td className={calculatedCellClass}>
                  <div className="inline-flex items-center justify-end">
                    {ageResult.status === 'ok' && ageResult.years !== null ? (
                      <span className="font-semibold text-slate-800">
                        {ageResult.years} {ageResult.years === 1 ? 'año' : 'años'}
                      </span>
                    ) : ageResult.status === 'future' ? (
                      <span className="text-amber-700 font-sans text-xs font-medium">
                        Fecha futura
                      </span>
                    ) : ageResult.status === 'invalid' ? (
                      <span className="text-rose-700 font-sans text-xs font-medium">
                        Fecha no válida
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                    <FormulaTooltip
                      title="Edad actual"
                      formula="Años completos entre la fecha de nacimiento y hoy"
                    />
                  </div>
                </td>
              </tr>

              {/* 4. Plazos */}
              <tr className="hover:bg-slate-50/50 transition-colors" id="hipoteca-row-plazos">
                <td className="py-3 px-4 font-medium text-slate-800">Plazos</td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    id="hipoteca-edit-plazos"
                    onClick={() =>
                      onTriggerEditCell({
                        field: 'plazos',
                        label: 'Plazos (Datos)',
                        val: hipotecaState.plazos ?? '',
                        inputType: 'number',
                        fieldName: 'Años',
                        min: 0,
                        allowEmpty: true,
                      })
                    }
                    className={editButtonClass}
                    aria-label="Editar Plazos (Datos)"
                  >
                    <span className={hipotecaState.plazos === null ? 'text-slate-400 font-normal' : ''}>
                      {hipotecaState.plazos !== null
                        ? `${hipotecaState.plazos.toLocaleString('es-ES', { maximumFractionDigits: 2 })} ${hipotecaState.plazos === 1 ? 'año' : 'años'}`
                        : '—'}
                    </span>
                    <Edit2 className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>
                </td>
                <td className={calculatedCellClass}>
                  <div className="inline-flex items-center justify-end">
                    <span className={plazosCuotas === null ? 'text-slate-400' : 'font-semibold text-slate-800'}>
                      {plazosCuotas !== null
                        ? `${plazosCuotas.toLocaleString('es-ES', { maximumFractionDigits: 2 })} meses`
                        : '—'}
                    </span>
                    <FormulaTooltip
                      title="Total de cuotas"
                      formula="Plazos × 12"
                    />
                  </div>
                </td>
              </tr>

              {/* 5. Tipos de interes */}
              <tr className="hover:bg-slate-50/50 transition-colors" id="hipoteca-row-tipos-interes">
                <td className="py-3 px-4 font-medium text-slate-800">Tipos de interes</td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    id="hipoteca-edit-tipos-interes"
                    onClick={() =>
                      onTriggerEditCell({
                        field: 'tiposInteres',
                        label: 'Tipos de interes (Datos)',
                        val: hipotecaState.tiposInteres ?? '',
                        inputType: 'number',
                        fieldName: 'Porcentaje anual (%)',
                        allowEmpty: true,
                      })
                    }
                    className={editButtonClass}
                    aria-label="Editar Tipos de interes (Datos)"
                  >
                    <span className={hipotecaState.tiposInteres === null ? 'text-slate-400 font-normal' : ''}>
                      {hipotecaState.tiposInteres !== null
                        ? `${formatNumber(hipotecaState.tiposInteres, 4)} %`
                        : '—'}
                    </span>
                    <Edit2 className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>
                </td>
                <td className={calculatedCellClass}>
                  <div className="inline-flex items-center justify-end">
                    {interesMensualProportion !== null ? (
                      <span className="font-semibold text-slate-800">
                        {formatPercent(interesMensualProportion, 4)}
                      </span>
                    ) : interesProportion !== null && !isInteresValidForMonthly ? (
                      <span className="text-rose-700 font-sans text-xs font-medium">
                        No válido
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                    <FormulaTooltip
                      title="Tipo de interés mensual equivalente"
                      formula="(1 + Tipos de interes)^(1/12) - 1"
                      note={
                        interesProportion !== null
                          ? `Proporción anual usada: ${interesProportion.toLocaleString('es-ES', { maximumFractionDigits: 6 })}`
                          : 'Introduce un porcentaje (ej. 5 % se usa como 0,05).'
                      }
                    />
                  </div>
                </td>
              </tr>

              {/* 6. Amortización parcial */}
              <tr className="hover:bg-slate-50/50 transition-colors" id="hipoteca-row-amortizacion-parcial">
                <td className="py-3 px-4 font-medium text-slate-800">Amortización parcial</td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    id="hipoteca-edit-amortizacion-datos"
                    onClick={() =>
                      onTriggerEditCell({
                        field: 'amortizacionParcialDatos',
                        label: 'Amortización parcial (Datos)',
                        val: hipotecaState.amortizacionParcialDatos ?? '',
                        inputType: 'number',
                        fieldName: 'Valor (€)',
                        min: 0,
                        allowEmpty: true,
                      })
                    }
                    className={editButtonClass}
                    aria-label="Editar Amortización parcial (Datos)"
                  >
                    <span className={hipotecaState.amortizacionParcialDatos === null ? 'text-slate-400 font-normal' : ''}>
                      {hipotecaState.amortizacionParcialDatos !== null
                        ? formatCurrency(hipotecaState.amortizacionParcialDatos)
                        : '—'}
                    </span>
                    <Edit2 className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>
                </td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    id="hipoteca-edit-amortizacion-cuotas"
                    onClick={() =>
                      onTriggerEditCell({
                        field: 'amortizacionParcialCuotas',
                        label: 'Amortización parcial (Cuotas)',
                        val: hipotecaState.amortizacionParcialCuotas ?? '',
                        inputType: 'number',
                        fieldName: 'Valor numérico',
                        min: 0,
                        allowEmpty: true,
                      })
                    }
                    className={editButtonClass}
                    aria-label="Editar Amortización parcial (Cuotas)"
                  >
                    <span className={hipotecaState.amortizacionParcialCuotas === null ? 'text-slate-400 font-normal' : ''}>
                      {hipotecaState.amortizacionParcialCuotas !== null
                        ? formatNumber(hipotecaState.amortizacionParcialCuotas, 2)
                        : '—'}
                    </span>
                    <Edit2 className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>
                </td>
              </tr>

              {/* 7. Inflaccion */}
              <tr className="hover:bg-slate-50/50 transition-colors" id="hipoteca-row-inflaccion">
                <td className="py-3 px-4 font-medium text-slate-800">Inflaccion</td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    id="hipoteca-edit-inflaccion"
                    onClick={() =>
                      onTriggerEditCell({
                        field: 'inflaccion',
                        label: 'Inflaccion (Datos)',
                        val: hipotecaState.inflaccion ?? '',
                        inputType: 'number',
                        fieldName: 'Porcentaje (%)',
                        allowEmpty: true,
                      })
                    }
                    className={editButtonClass}
                    aria-label="Editar Inflaccion (Datos)"
                  >
                    <span className={hipotecaState.inflaccion === null ? 'text-slate-400 font-normal' : ''}>
                      {hipotecaState.inflaccion !== null
                        ? `${formatNumber(hipotecaState.inflaccion, 2)} %`
                        : '—'}
                    </span>
                    <Edit2 className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>
                </td>
                <td
                  className={calculatedCellClass}
                  aria-label="Inflaccion (Cuotas, vacío)"
                />
              </tr>

              {/* 8. Ahorro en el banco */}
              <tr className="hover:bg-slate-50/50 transition-colors" id="hipoteca-row-ahorro-banco">
                <td className="py-3 px-4 font-medium text-slate-800">Ahorro en el banco</td>
                <td className={calculatedCellClass}>
                  <div className="inline-flex items-center justify-end">
                    <span
                      className={`font-semibold ${
                        externalData.ahorroEnElBanco < 0 ? 'text-rose-700' : 'text-slate-800'
                      }`}
                    >
                      {formatCurrency(externalData.ahorroEnElBanco)}
                    </span>
                    <FormulaTooltip
                      title="Total activos"
                      formula="Suma de Activos (página Patrimonio)"
                      placement="top"
                    />
                  </div>
                </td>
                <td className={calculatedCellClass}>
                  <div className="inline-flex items-center justify-end">
                    {ahorroBancoCuotas.value !== null ? (
                      <span className={`font-semibold ${ahorroBancoCuotasStatus.textClass}`}>
                        {formatNumber(ahorroBancoCuotas.value, 2)}
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                    <FormulaTooltip
                      title="Cuotas (Ahorro en el banco)"
                      formula="((Ahorro deseado × (1 + Inflaccion) - Ahorro en el banco) / (Nomina sobrante + Inversion + Ahorro)) / 12"
                      note={
                        ahorroBancoCuotas.reason ??
                        (ahorroBancoCuotasStatus.rangeNote
                          ? `${ahorroBancoCuotasStatus.rangeNote} · Verde < 0, Naranja 1–6, Rojo > 6`
                          : undefined)
                      }
                      placement="top"
                    />
                  </div>
                </td>
              </tr>

              {/* 9. Ahorro disponible */}
              <tr className="hover:bg-slate-50/50 transition-colors" id="hipoteca-row-ahorro-disponible">
                <td className="py-3 px-4 font-medium text-slate-800">Ahorro disponible</td>
                <td className={calculatedCellClass}>
                  <div className="inline-flex items-center justify-end">
                    <span
                      className={`font-semibold ${
                        externalData.ahorroDisponible < 0 ? 'text-rose-700' : 'text-slate-800'
                      }`}
                    >
                      {formatCurrency(externalData.ahorroDisponible)}
                    </span>
                    <FormulaTooltip
                      title="Ahorro disponible"
                      formula="Ahorro en el banco × 0,75"
                      placement="top"
                    />
                  </div>
                </td>
                <td className={calculatedCellClass}>
                  <div className="inline-flex items-center justify-end">
                    {ahorroDisponibleCuotas.value !== null ? (
                      <span className={`font-semibold ${ahorroDisponibleCuotasStatus.textClass}`}>
                        {formatNumber(ahorroDisponibleCuotas.value, 2)}
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                    <FormulaTooltip
                      title="Cuotas (Ahorro disponible)"
                      formula="((Ahorro deseado × (1 + Inflaccion) - Ahorro disponible) / (Nomina sobrante + Inversion + Ahorro)) / 12"
                      note={
                        ahorroDisponibleCuotas.reason ??
                        (ahorroDisponibleCuotasStatus.rangeNote
                          ? `${ahorroDisponibleCuotasStatus.rangeNote} · Verde < 0, Naranja 1–6, Rojo > 6`
                          : undefined)
                      }
                      placement="top"
                    />
                  </div>
                </td>
              </tr>

              {/* 10. Salario medio mensual */}
              <tr className="hover:bg-slate-50/50 transition-colors" id="hipoteca-row-salario-medio">
                <td className="py-3 px-4 font-medium text-slate-800">Salario medio mensual</td>
                <td className={calculatedCellClass}>
                  <div className="inline-flex items-center justify-end">
                    <span className={externalData.salarioMedioMensual === null ? 'text-slate-400' : 'font-semibold text-slate-800'}>
                      {externalData.salarioMedioMensual !== null
                        ? formatCurrency(externalData.salarioMedioMensual)
                        : '—'}
                    </span>
                    <FormulaTooltip
                      title="Salario medio neto mensual"
                      formula="Total neto anual del último año fiscal / 12"
                      note={
                        externalData.latestYear !== null && externalData.totalNetoAnual !== null
                          ? `Ejercicio ${externalData.latestYear}: ${formatCurrency(externalData.totalNetoAnual)} / 12`
                          : 'No hay un año fiscal disponible.'
                      }
                      placement="top"
                    />
                  </div>
                </td>
                <td className={calculatedCellClass}>
                  <div className="inline-flex items-center justify-end">
                    <span className={salarioMedioMensualCuotas === null ? 'text-slate-400' : 'font-semibold text-slate-800'}>
                      {salarioMedioMensualCuotas !== null
                        ? formatCurrency(salarioMedioMensualCuotas)
                        : '—'}
                    </span>
                    <FormulaTooltip
                      title="Capacidad referenciada"
                      formula="Salario medio mensual × 2,1"
                      placement="top"
                    />
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Right Column: 3 Read-Only Summary Tables */}
      <div className="space-y-4 min-w-0" id="hipoteca-resumen-tablas">
        {/* Tabla: Precio Inmueble */}
        <div
          className="border border-slate-200 rounded-xl overflow-hidden"
          id="hipoteca-tabla-precio-inmueble-card"
        >
          <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70">
            <h4 className="text-xs font-bold tracking-wide text-slate-800">
              Precio Inmueble
            </h4>
          </div>
          <div className="overflow-x-auto">
            <table
              id="hipoteca-tabla-precio-inmueble"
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
                  <td className="py-2.5 px-3.5 font-medium text-slate-800">Precio Inmueble</td>
                  <td className={summaryCellClass}>
                    <div className="inline-flex items-center justify-end">
                      <span className={precioInmuebleVal === null ? 'text-slate-400' : 'font-semibold'}>
                        {precioInmuebleVal !== null ? formatCurrency(precioInmuebleVal) : '—'}
                      </span>
                      <FormulaTooltip
                        title="Precio Inmueble"
                        formula="Datos(Precio Inmueble) de DATOS INICIALES"
                      />
                    </div>
                  </td>
                </tr>
                <tr className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-2.5 px-3.5 font-medium text-slate-800">Impuestos y gastos</td>
                  <td className={summaryCellClass}>
                    <div className="inline-flex items-center justify-end">
                      <span className={impuestosYGastos === null ? 'text-slate-400' : 'font-semibold'}>
                        {impuestosYGastos !== null ? formatCurrency(impuestosYGastos) : '—'}
                      </span>
                      <FormulaTooltip
                        title="Impuestos y gastos"
                        formula="Total de Gastos en Gastos y Comisiones"
                        note={
                          precioInmuebleVal === null
                            ? 'Introduce Precio Inmueble en DATOS INICIALES.'
                            : undefined
                        }
                      />
                    </div>
                  </td>
                </tr>
                <tr className="bg-slate-100/60 hover:bg-slate-100/80 transition-colors font-bold text-slate-900">
                  <td className="py-2.5 px-3.5">Inmueble total</td>
                  <td className="py-2.5 px-3.5 text-right font-mono tabular-nums text-sm">
                    <div className="inline-flex items-center justify-end">
                      <span className={inmuebleTotalStatus.textClass}>
                        {inmuebleTotal !== null ? formatCurrency(inmuebleTotal) : '—'}
                      </span>
                      <FormulaTooltip
                        title="Inmueble total"
                        formula="Precio Inmueble + Impuestos y gastos"
                        note={inmuebleTotalStatus.rangeNote || undefined}
                        placement="top"
                      />
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Tabla: Hipoteca */}
        <div
          className="border border-slate-200 rounded-xl overflow-hidden"
          id="hipoteca-tabla-hipoteca-card"
        >
          <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70">
            <h4 className="text-xs font-bold tracking-wide text-slate-800">
              Hipoteca
            </h4>
          </div>
          <div className="overflow-x-auto">
            <table
              id="hipoteca-tabla-hipoteca"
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
                  <td className="py-2.5 px-3.5 font-medium text-slate-800">Hipoteca sin tasas</td>
                  <td className={summaryCellClass}>
                    <div className="inline-flex items-center justify-end">
                      <span className={hipotecaSinTasas === null ? 'text-slate-400' : 'font-semibold'}>
                        {hipotecaSinTasas !== null ? formatCurrency(hipotecaSinTasas) : '—'}
                      </span>
                      <FormulaTooltip
                        title="Hipoteca sin tasas"
                        formula="Precio Inmueble - Ahorro deseado"
                      />
                    </div>
                  </td>
                </tr>
                <tr className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-2.5 px-3.5 font-medium text-slate-800">Ahorro</td>
                  <td className={summaryCellClass}>
                    <div className="inline-flex items-center justify-end">
                      <span className={ahorroDeseadoVal === null ? 'text-slate-400' : 'font-semibold'}>
                        {ahorroDeseadoVal !== null ? formatCurrency(ahorroDeseadoVal) : '—'}
                      </span>
                      <FormulaTooltip
                        title="Ahorro"
                        formula="Datos(Ahorro deseado) de DATOS INICIALES"
                      />
                    </div>
                  </td>
                </tr>
                <tr className="bg-slate-100/60 hover:bg-slate-100/80 transition-colors font-bold text-slate-900">
                  <td className="py-2.5 px-3.5">Hipoteca con tasas</td>
                  <td className="py-2.5 px-3.5 text-right font-mono tabular-nums text-sm">
                    <div className="inline-flex items-center justify-end">
                      <span className={hipotecaConTasas === null ? 'text-slate-400 font-normal' : ''}>
                        {hipotecaConTasas !== null ? formatCurrency(hipotecaConTasas) : '—'}
                      </span>
                      <FormulaTooltip
                        title="Hipoteca con tasas"
                        formula="Inmueble total - Ahorro deseado"
                        placement="top"
                      />
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Tabla: Hipoteca sin amortizaciones */}
        <div
          className="border border-slate-200 rounded-xl overflow-hidden"
          id="hipoteca-tabla-sin-amortizaciones-card"
        >
          <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70">
            <h4 className="text-xs font-bold tracking-wide text-slate-800">
              Hipoteca sin amortizaciones
            </h4>
          </div>
          <div className="overflow-x-auto">
            <table
              id="hipoteca-tabla-sin-amortizaciones"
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
                  <td className="py-2.5 px-3.5 font-medium text-slate-800">Cuota mensual</td>
                  <td className={summaryCellClass}>
                    <div className="inline-flex items-center justify-end">
                      <span
                        className={
                          cuotaMensual === null
                            ? 'text-slate-400'
                            : `font-semibold ${cuotaMensualStatus.textClass}`
                        }
                      >
                        {cuotaMensual !== null ? formatCurrency(cuotaMensual) : '—'}
                      </span>
                      <FormulaTooltip
                        title="Cuota mensual"
                        formula="PAGO(Tipos de interes mensual; Plazos mensual; -Hipoteca con tasas)"
                        note={
                          cuotaMensual === null
                            ? 'Requiere Precio Inmueble, Ahorro deseado, Plazos (> 0) y Tipos de interes.'
                            : cuotaMensualStatus.rangeNote || undefined
                        }
                      />
                    </div>
                  </td>
                </tr>
                <tr className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-2.5 px-3.5 font-medium text-slate-800">Cuota total</td>
                  <td className={summaryCellClass}>
                    <div className="inline-flex items-center justify-end">
                      <span
                        className={
                          cuotaTotal === null
                            ? 'text-slate-400'
                            : `font-semibold ${cuotaTotalStatus.textClass}`
                        }
                      >
                        {cuotaTotal !== null ? formatCurrency(cuotaTotal) : '—'}
                      </span>
                      <FormulaTooltip
                        title="Cuota total"
                        formula="Cuota mensual + Total de Gastos mensuales"
                        note={
                          cuotaTotalStatus.rangeNote
                            ? `Gastos mensuales totales: ${formatCurrency(totalGastosMensuales)}. ${cuotaTotalStatus.rangeNote}`
                            : `Gastos mensuales totales: ${formatCurrency(totalGastosMensuales)}`
                        }
                      />
                    </div>
                  </td>
                </tr>
                <tr className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-2.5 px-3.5 font-medium text-slate-800">Total hipoteca</td>
                  <td className={summaryCellClass}>
                    <div className="inline-flex items-center justify-end">
                      <span className={totalHipoteca === null ? 'text-slate-400' : 'font-semibold'}>
                        {totalHipoteca !== null ? formatCurrency(totalHipoteca) : '—'}
                      </span>
                      <FormulaTooltip
                        title="Total hipoteca"
                        formula="Cuota mensual × Plazos (columna Cuotas)"
                        placement="top"
                      />
                    </div>
                  </td>
                </tr>
                <tr className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-2.5 px-3.5 font-medium text-slate-800">Intereses</td>
                  <td className={summaryCellClass}>
                    <div className="inline-flex items-center justify-end">
                      <span className={intereses === null ? 'text-slate-400' : 'font-semibold'}>
                        {intereses !== null ? formatCurrency(intereses) : '—'}
                      </span>
                      <FormulaTooltip
                        title="Intereses"
                        formula="Total hipoteca - Hipoteca con tasas"
                        placement="top"
                      />
                    </div>
                  </td>
                </tr>
                <tr className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-2.5 px-3.5 font-medium text-slate-800">Total a pagar</td>
                  <td className={summaryCellClass}>
                    <div className="inline-flex items-center justify-end">
                      <span className={totalAPagar === null ? 'text-slate-400' : 'font-semibold'}>
                        {totalAPagar !== null ? formatCurrency(totalAPagar) : '—'}
                      </span>
                      <FormulaTooltip
                        title="Total a pagar"
                        formula="Total hipoteca + Ahorro deseado"
                        placement="top"
                      />
                    </div>
                  </td>
                </tr>
                <tr className="bg-slate-100/60 hover:bg-slate-100/80 transition-colors font-bold text-slate-900">
                  <td className="py-2.5 px-3.5">Porcentaje financiacion</td>
                  <td className="py-2.5 px-3.5 text-right font-mono tabular-nums text-sm">
                    <div className="inline-flex items-center justify-end">
                      <span className={porcentajeFinanciacionStatus.textClass}>
                        {porcentajeFinanciacion !== null
                          ? formatPercent(porcentajeFinanciacion, 2)
                          : '—'}
                      </span>
                      <FormulaTooltip
                        title="Porcentaje financiacion"
                        formula="1 - (Ahorro deseado / Total a pagar)"
                        note={
                          totalAPagar === 0
                            ? 'División por cero: Total a pagar es 0.'
                            : porcentajeFinanciacionStatus.rangeNote || undefined
                        }
                        placement="top"
                      />
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )}
</section>

      {/* Collapsible Section: Gastos y Comisiones */}
      <HipotecaGastosSection
        precioInmueble={hipotecaState.precioInmueble}
        salarioMedioMensualCuotas={salarioMedioMensualCuotas}
        ahorroDisponible={externalData.ahorroDisponible}
        gastosMensuales={gastosMensuales}
        gastosCompra={gastosCompra}
        onTriggerEditCell={onTriggerEditGastoCell}
        onAddGastoMensual={onAddGastoMensual}
        onDeleteGastoMensual={onDeleteGastoMensual}
        onAddGastoCompra={onAddGastoCompra}
        onDeleteGastoCompra={onDeleteGastoCompra}
      />

      {/* Collapsible Section: Amortizacion reduccion cuota */}
      <HipotecaAmortizacionSection
        plazosCuotas={plazosCuotas}
        interesMensual={interesMensualProportion}
        hipotecaSinTasas={hipotecaSinTasas}
        hipotecaConTasas={hipotecaConTasas}
        ahorroDeseado={ahorroDeseadoVal}
        interesesSinAmort={intereses}
        precioInmueble={precioInmuebleVal}
        gastosCompra={gastosCompra}
        impuestosYGastos={impuestosYGastos}
        salarioMedioMensualCuotas={salarioMedioMensualCuotas}
        adelantosCuota={hipotecaState.adelantosCuota || {}}
        onTriggerEditAdelanto={onTriggerEditAdelanto}
      />

      {/* Collapsible Section: Amortizacion reduccion plazo */}
      <HipotecaAmortizacionPlazoSection
        plazosCuotas={plazosCuotas}
        interesMensual={interesMensualProportion}
        hipotecaSinTasas={hipotecaSinTasas}
        hipotecaConTasas={hipotecaConTasas}
        ahorroDeseado={ahorroDeseadoVal}
        interesesSinAmort={intereses}
        precioInmueble={precioInmuebleVal}
        gastosCompra={gastosCompra}
        impuestosYGastos={impuestosYGastos}
        salarioMedioMensualCuotas={salarioMedioMensualCuotas}
        adelantosCuota={hipotecaState.adelantosCuota || {}}
      />

      {/* Quiet contextual warning if external data is missing or denominator is 0 */}
      {(hasMissingFiscalWarning || hasZeroDenominatorWarning) && (
        <div
          className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900"
          role="status"
        >
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p>
            {hasMissingFiscalWarning
              ? 'No hay ejercicios fiscales registrados todavía. Las celdas que dependen de nóminas y ahorros mostrarán — hasta añadir al menos un año fiscal.'
              : `En el último año fiscal (${externalData.latestYear}), la suma de Nomina sobrante + Inversion + Ahorro es 0,00 €. Las fórmulas de cuotas de ahorro se muestran como — para evitar división por cero.`}
          </p>
        </div>
      )}

    </div>
  );
};
