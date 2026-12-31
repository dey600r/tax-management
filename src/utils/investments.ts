import { InversionOperacionRow, InversionesState, PatrimonioItem } from '../types';

export const RETENCION_RATE = 0.19;
export const COMISION_VENTA_ESTIMADA_RATE = 0.004;

export const DEFAULT_INVERSIONES_STATE: InversionesState = {
  beneficioEstimado: 10,
  tipoCambioEstimado: 1.2,
  operaciones: [],
};

export interface ComputedOperacion {
  precioEur: number;
  totalAccionUsd: number;
  totalAccionEur: number;
  totalComisiones: number;
  total: number;
}

export interface InversionResultadoRow {
  id: string;
  kind: 'venta' | 'abierta';
  empresa: string;
  plataforma: string;
  anio: number;
  tiempoMeses: number;
  cantidad: number; // Q
  cc: number; // Coste compra €
  comC: number; // Comision compra €
  tcc: number; // Tipo cambio compra
  tcv: number; // Tipo cambio venta
  v: number; // Venta €
  comV: number; // Comision venta €
  pac: number; // Precio por accion $ (compra)
  pav: number; // Precio por accion $ (venta)
  g: number; // Ganancia €
  gtc: number; // Ganancia TC €
  beneficioPct: number; // (PAV - PAC) / PAC (ratio)
  beneficioRealPct: number; // G / CC (ratio)
  ccc: number; // Compra € (CC + ComC)
  vcc: number; // Venta € (V + ComV)
  gcc: number; // Ganancia con comisiones €
  r: number; // Retenciones €
  gr: number; // Ganancia real €
  beneficioFinalPct: number; // GR / CC (ratio)
  estimacionG: number; // CC * BE
  insufficientSharesWarning?: number; // shortfall quantity if sale exceeded available FIFO shares
}

interface FifoLot {
  originalQty: number;
  remainingQty: number;
  totalAccionEur: number;
  totalComisiones: number;
  cambio: number;
  fecha: string;
  empresa: string;
  plataforma: string;
}

const EPSILON = 1e-12;

const toNumberOrZero = (val: number | null | undefined): number => {
  if (val === null || val === undefined) return 0;
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
};

/**
 * Extracts unique, non-empty account names from Patrimonio items in their original order.
 */
export function getPatrimonioCuentaOptions(items: PatrimonioItem[] | undefined): string[] {
  if (!Array.isArray(items)) return [];
  const seen = new Set<string>();
  const options: string[] = [];
  for (const item of items) {
    const name = (item.cuenta ?? '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      options.push(name);
    }
  }
  return options;
}

/**
 * Calculates the 5 automatic columns for an Operations row without rounding.
 */
export function computeOperacion(row: InversionOperacionRow): ComputedOperacion {
  const precioUsd = toNumberOrZero(row.precioUsd);
  const cantidad = toNumberOrZero(row.cantidad);
  const cambio = toNumberOrZero(row.cambio);
  const costeAutoFX = toNumberOrZero(row.costeAutoFX);
  const transacciones = toNumberOrZero(row.transacciones);

  const precioEur = cambio !== 0 ? precioUsd / cambio : 0;
  const totalAccionUsd = precioUsd * cantidad;
  const totalAccionEur = cambio !== 0 ? precioEur * cantidad : 0;
  const totalComisiones = costeAutoFX + transacciones;
  const total = totalAccionEur + totalComisiones;

  return {
    precioEur,
    totalAccionUsd,
    totalAccionEur,
    totalComisiones,
    total,
  };
}

/**
 * Parses a YYYY-MM-DD date string strictly into year and month (1..12).
 */
function parseDateYM(dateStr: string): { year: number; month: number } | null {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isInteger(year) || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dt = new Date(year, month - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) {
    return null;
  }
  return { year, month };
}

/**
 * Equivalent to Excel DateDiff("m", start, end):
 * (endYear - startYear) * 12 + (endMonth - startMonth), ignoring day.
 */
export function dateDiffMonths(startDateStr: string, endDateStr: string): number {
  const start = parseDateYM(startDateStr);
  const end = parseDateYM(endDateStr);
  if (!start || !end) return 0;
  return (end.year - start.year) * 12 + (end.month - start.month);
}

function getTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function buildResultRow(params: {
  id: string;
  kind: 'venta' | 'abierta';
  empresa: string;
  plataforma: string;
  anio: number;
  tiempoMeses: number;
  q: number;
  cc: number;
  comC: number;
  tcc: number;
  tcv: number;
  v: number;
  comV: number;
  be: number;
  insufficientSharesWarning?: number;
}): InversionResultadoRow {
  const { q, cc, comC, tcc, tcv, v, comV, be } = params;

  const pac = q !== 0 ? (cc * tcc) / q : 0;
  const pav = q !== 0 ? (v * tcv) / q : 0;
  const g = v - cc;
  const gtc = tcv !== 0 ? (cc * tcc) / tcv - cc : 0;
  const beneficioPct = pac !== 0 ? (pav - pac) / pac : 0;
  const beneficioRealPct = cc !== 0 ? g / cc : 0;
  const ccc = cc + comC;
  const vcc = v + comV;
  const gcc = vcc - ccc;
  const r = gcc * RETENCION_RATE;
  const gr = gcc - r;
  const beneficioFinalPct = cc !== 0 ? gr / cc : 0;

  return {
    id: params.id,
    kind: params.kind,
    empresa: params.empresa,
    plataforma: params.plataforma,
    anio: params.anio,
    tiempoMeses: params.tiempoMeses,
    cantidad: q,
    cc,
    comC,
    tcc,
    tcv,
    v,
    comV,
    pac,
    pav,
    g,
    gtc,
    beneficioPct,
    beneficioRealPct,
    ccc,
    vcc,
    gcc,
    r,
    gr,
    beneficioFinalPct,
    estimacionG: cc * be,
    insufficientSharesWarning: params.insufficientSharesWarning,
  };
}

/**
 * Reproduces the Excel CalcularFIFO macro with exact pro-rata lot consumption.
 * Sales rows come first in processing order, followed by open positions in order of first group appearance.
 */
export function calculateFifoResults(
  operaciones: InversionOperacionRow[],
  beneficioEstimadoPct: number,
  tipoCambioEstimado: number,
  todayOverride?: string
): InversionResultadoRow[] {
  const be = toNumberOrZero(beneficioEstimadoPct) / 100;
  const tce = toNumberOrZero(tipoCambioEstimado);
  const todayStr = todayOverride || getTodayDateStr();

  const groups = new Map<string, FifoLot[]>();
  const groupOrder: string[] = [];
  const saleRows: InversionResultadoRow[] = [];

  for (const op of operaciones) {
    const empresa = (op.empresa ?? '').trim();
    const plataforma = (op.plataforma ?? '').trim();
    const cantidad = toNumberOrZero(op.cantidad);
    const fechaParsed = parseDateYM(op.fecha);

    if (
      !empresa ||
      !plataforma ||
      (op.operacion !== 'Compra' && op.operacion !== 'Venta') ||
      !fechaParsed ||
      cantidad <= 0
    ) {
      continue;
    }

    const groupKey = `${plataforma.toLowerCase()}\u0000${empresa.toLowerCase()}`;
    const computed = computeOperacion(op);
    const cambio = toNumberOrZero(op.cambio);

    if (op.operacion === 'Compra') {
      let queue = groups.get(groupKey);
      if (!queue) {
        queue = [];
        groups.set(groupKey, queue);
        groupOrder.push(groupKey);
      }
      queue.push({
        originalQty: cantidad,
        remainingQty: cantidad,
        totalAccionEur: computed.totalAccionEur,
        totalComisiones: computed.totalComisiones,
        cambio,
        fecha: op.fecha,
        empresa,
        plataforma,
      });
    } else {
      // Venta: consume oldest lots FIFO with pro-rata cost & commission allocation
      const queue = groups.get(groupKey);
      const oldestLotDate = queue && queue.length > 0 ? queue[0].fecha : null;

      let remainingToSell = cantidad;
      let cc = 0;
      let comC = 0;
      let weightedCambioSum = 0;

      if (queue) {
        while (remainingToSell > EPSILON && queue.length > 0) {
          const lot = queue[0];
          const q = Math.min(lot.remainingQty, remainingToSell);
          const f = lot.originalQty > 0 ? q / lot.originalQty : 0;

          cc += lot.totalAccionEur * f;
          comC += lot.totalComisiones * f;
          weightedCambioSum += lot.cambio * q;

          lot.remainingQty -= q;
          remainingToSell -= q;

          if (lot.remainingQty <= EPSILON) {
            queue.shift();
          }
        }
      }

      const tcc = cantidad > 0 ? weightedCambioSum / cantidad : 0;
      const tiempoMeses = oldestLotDate ? dateDiffMonths(oldestLotDate, op.fecha) : 0;
      const shortfall = remainingToSell > 1e-9 ? remainingToSell : undefined;

      saleRows.push(
        buildResultRow({
          id: `venta-${op.id}`,
          kind: 'venta',
          empresa,
          plataforma,
          anio: fechaParsed.year,
          tiempoMeses,
          q: cantidad,
          cc,
          comC,
          tcc,
          tcv: cambio,
          v: computed.totalAccionEur,
          comV: computed.totalComisiones,
          be,
          insufficientSharesWarning: shortfall,
        })
      );
    }
  }

  const openRows: InversionResultadoRow[] = [];

  for (const groupKey of groupOrder) {
    const queue = groups.get(groupKey);
    if (!queue || queue.length === 0) continue;

    let q = 0;
    let cc = 0;
    let comC = 0;
    let weightedCambioSum = 0;

    for (const lot of queue) {
      if (lot.remainingQty <= EPSILON) continue;
      const f = lot.originalQty > 0 ? lot.remainingQty / lot.originalQty : 0;
      q += lot.remainingQty;
      cc += lot.totalAccionEur * f;
      comC += lot.totalComisiones * f;
      weightedCambioSum += lot.cambio * lot.remainingQty;
    }

    if (q <= 1e-9) continue;

    const firstLot = queue[0];
    const lastLot = queue[queue.length - 1];
    const lastDateParsed = parseDateYM(lastLot.fecha);
    const tcc = q > 0 ? weightedCambioSum / q : 0;
    const v = cc * (1 + be);
    const comV = -v * COMISION_VENTA_ESTIMADA_RATE;

    openRows.push(
      buildResultRow({
        id: `abierta-${groupKey}`,
        kind: 'abierta',
        empresa: firstLot.empresa,
        plataforma: firstLot.plataforma,
        anio: lastDateParsed ? lastDateParsed.year : 0,
        tiempoMeses: dateDiffMonths(firstLot.fecha, todayStr),
        q,
        cc,
        comC,
        tcc,
        tcv: tce,
        v,
        comV,
        be,
      })
    );
  }

  return [...saleRows, ...openRows];
}

export function formatMoney(value: number, currency: 'EUR' | 'USD'): string {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toLocaleString('es-ES', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatDecimal2(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toLocaleString('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatPercentFromRatio(ratio: number): string {
  const safe = Number.isFinite(ratio) ? ratio : 0;
  return `${(safe * 100).toLocaleString('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} %`;
}

export function formatQuantity(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toLocaleString('es-ES', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 6,
  });
}
