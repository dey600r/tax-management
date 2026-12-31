import React, { useMemo, useState } from 'react';
import { TrendingUp, Wallet, CheckCircle2, Receipt, Sparkles } from 'lucide-react';
import { InversionOperacionRow, InversionesState, PatrimonioState } from '../types';
import {
  DEFAULT_INVERSIONES_STATE,
  calculateFifoResults,
  formatMoney,
  getPatrimonioCuentaOptions,
} from '../utils/investments';
import { InversionesOperacionesTable } from './InversionesOperacionesTable';
import { InversionesResultadosTable } from './InversionesResultadosTable';

interface InversionesViewProps {
  inversionesState: InversionesState;
  patrimonioState: PatrimonioState;
  onUpdateInversiones: (next: InversionesState) => void;
  showToast: (message: string, type: 'success' | 'error') => void;
}

const getTodayIso = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const InversionesView: React.FC<InversionesViewProps> = ({
  inversionesState,
  patrimonioState,
  onUpdateInversiones,
  showToast,
}) => {
  const [isResultadosOpen, setIsResultadosOpen] = useState(true);
  const [isOperacionesOpen, setIsOperacionesOpen] = useState(true);

  const operaciones = inversionesState.operaciones ?? DEFAULT_INVERSIONES_STATE.operaciones;
  const beneficioEstimado =
    inversionesState.beneficioEstimado ?? DEFAULT_INVERSIONES_STATE.beneficioEstimado;
  const tipoCambioEstimado =
    inversionesState.tipoCambioEstimado ?? DEFAULT_INVERSIONES_STATE.tipoCambioEstimado;

  const plataformaOptions = useMemo(
    () => getPatrimonioCuentaOptions(patrimonioState?.items),
    [patrimonioState?.items]
  );

  const resultados = useMemo(
    () => calculateFifoResults(operaciones, beneficioEstimado, tipoCambioEstimado),
    [operaciones, beneficioEstimado, tipoCambioEstimado]
  );

  // Portfolio-level KPI metrics derived directly from full FIFO results
  const kpis = useMemo(() => {
    let capitalInvertidoAbierto = 0;
    let abiertasCount = 0;
    let gananciaEstimadaAbierta = 0;
    let retencionEstimadaAbierta = 0;

    let gananciaRealizadaNeta = 0;
    let ventasCount = 0;
    let retencionesRealizadas = 0;

    for (const r of resultados) {
      if (r.kind === 'abierta') {
        abiertasCount += 1;
        capitalInvertidoAbierto += r.ccc;
        gananciaEstimadaAbierta += r.gr;
        retencionEstimadaAbierta += r.r;
      } else {
        ventasCount += 1;
        gananciaRealizadaNeta += r.gr;
        retencionesRealizadas += r.r;
      }
    }

    return {
      capitalInvertidoAbierto,
      abiertasCount,
      gananciaEstimadaAbierta,
      retencionEstimadaAbierta,
      gananciaRealizadaNeta,
      ventasCount,
      retencionesRealizadas,
    };
  }, [resultados]);

  const handleAddOperacion = () => {
    const newRow: InversionOperacionRow = {
      id: `inv-op-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      empresa: '',
      plataforma: '',
      bolsa: '',
      operacion: 'Compra',
      precioUsd: null,
      cantidad: null,
      cambio: null,
      fecha: getTodayIso(),
      costeAutoFX: null,
      transacciones: null,
    };

    setIsOperacionesOpen(true);
    onUpdateInversiones({
      beneficioEstimado,
      tipoCambioEstimado,
      operaciones: [...operaciones, newRow],
    });
    showToast('Operación añadida', 'success');
  };

  const handleUpdateOperacion = (id: string, patch: Partial<InversionOperacionRow>) => {
    onUpdateInversiones({
      beneficioEstimado,
      tipoCambioEstimado,
      operaciones: operaciones.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    });
  };

  const handleDeleteOperacion = (id: string) => {
    onUpdateInversiones({
      beneficioEstimado,
      tipoCambioEstimado,
      operaciones: operaciones.filter((row) => row.id !== id),
    });
    showToast('Operación eliminada', 'success');
  };

  const handleChangeBeneficioEstimado = (val: number) => {
    onUpdateInversiones({
      beneficioEstimado: val,
      tipoCambioEstimado,
      operaciones,
    });
  };

  const handleChangeTipoCambioEstimado = (val: number) => {
    onUpdateInversiones({
      beneficioEstimado,
      tipoCambioEstimado: val,
      operaciones,
    });
  };

  return (
    <div className="space-y-5" id="inversiones-view-container">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl md:text-2xl font-bold text-slate-800 tracking-tight flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            Inversiones
          </h2>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Resultados FIFO y registro de operaciones en una sola vista con filtros rápidos, secciones plegables y modo compacto.
          </p>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3" id="inversiones-kpis-grid">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Capital Invertido
            </span>
            <Wallet className="w-4 h-4 text-blue-600 shrink-0" />
          </div>
          <div className="text-lg font-mono tabular-nums font-black text-slate-900">
            {formatMoney(kpis.capitalInvertidoAbierto, 'EUR')}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {kpis.abiertasCount} {kpis.abiertasCount === 1 ? 'posición abierta' : 'posiciones abiertas'} (con comisiones)
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
              Ganancia Realizada Neta
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          </div>
          <div
            className={`text-lg font-mono tabular-nums font-black ${
              kpis.gananciaRealizadaNeta >= 0 ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {formatMoney(kpis.gananciaRealizadaNeta, 'EUR')}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {kpis.ventasCount} {kpis.ventasCount === 1 ? 'venta cerrada' : 'ventas cerradas'} (tras impuestos)
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600">
              Retenciones (19 %)
            </span>
            <Receipt className="w-4 h-4 text-amber-500 shrink-0" />
          </div>
          <div className="text-lg font-mono tabular-nums font-black text-slate-900">
            {formatMoney(kpis.retencionesRealizadas, 'EUR')}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            En abiertas (est.): {formatMoney(kpis.retencionEstimadaAbierta, 'EUR')}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-sky-600">
              Ganancia Est. Abiertas
            </span>
            <Sparkles className="w-4 h-4 text-sky-500 shrink-0" />
          </div>
          <div
            className={`text-lg font-mono tabular-nums font-black ${
              kpis.gananciaEstimadaAbierta >= 0 ? 'text-sky-600' : 'text-rose-600'
            }`}
          >
            {formatMoney(kpis.gananciaEstimadaAbierta, 'EUR')}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Neta est. con {beneficioEstimado.toLocaleString('es-ES')} % · {tipoCambioEstimado.toLocaleString('es-ES')} $/€
          </div>
        </div>
      </div>

      {/* Unified Collapsible Sections: Operaciones & Resultados */}
      <InversionesOperacionesTable
        operaciones={operaciones}
        plataformaOptions={plataformaOptions}
        onAddOperacion={handleAddOperacion}
        onUpdateOperacion={handleUpdateOperacion}
        onDeleteOperacion={handleDeleteOperacion}
        isOpen={isOperacionesOpen}
        onToggleOpen={() => setIsOperacionesOpen((prev) => !prev)}
      />

      <InversionesResultadosTable
        resultados={resultados}
        beneficioEstimado={beneficioEstimado}
        tipoCambioEstimado={tipoCambioEstimado}
        onChangeBeneficioEstimado={handleChangeBeneficioEstimado}
        onChangeTipoCambioEstimado={handleChangeTipoCambioEstimado}
        isOpen={isResultadosOpen}
        onToggleOpen={() => setIsResultadosOpen((prev) => !prev)}
      />
    </div>
  );
};
