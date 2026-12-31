export type ActiveView = 'dashboard' | 'cuenta-anual' | 'ahorros-gastos' | 'patrimonio' | 'hipoteca' | 'inversiones';

export type PatrimonioTipo = 'Pasivos' | 'Activos';
export type PatrimonioTipoCuenta = 'CUENTAS ES' | 'CRIPTO' | 'VALORES EXT' | 'CUENTAS EXT';
export type PatrimonioTipoActivo = 'Liquidez Rapida' | 'Liquidez Lenta' | 'Bienes' | 'Deuda' | 'Bienes y Deuda';

export interface PatrimonioItem {
  id: string;
  cuenta: string;
  tipo: PatrimonioTipo;
  tipoCuenta: PatrimonioTipoCuenta;
  tipoActivo: PatrimonioTipoActivo;
  ahorro: number;
  interesEst: number;
}

export interface PatrimonioState {
  tiempo: number;
  inflacion: number;
  items: PatrimonioItem[];
}

export interface EmployeeData {
  nombre: string;
  numEmpleado: string;
  numDias: number;
  pagasExtra: number;
  horasExtra: number;
  pctDeducibleSeguroMedico: number;
  trienios: number;
}

export interface SalaryConcept {
  id: string;
  name: string;
  precioHora: number;
  isSystem: boolean; // default rows
  isEditable: boolean; // Antiguedad is not editable
}

export interface BenefitConcept {
  id: string;
  name: string;
  devengos: number;
  deducciones?: number; // Manual override; when undefined, automatically mirrors devengos
  isSystem: boolean;
}

export interface TaxConceptOverride {
  id: string;
  pctEmpleadoOverride?: number;
  pctEmpresaOverride?: number;
}

export type MonthId =
  | 'enero'
  | 'febrero'
  | 'marzo'
  | 'abril'
  | 'mayo'
  | 'junio'
  | 'extra1'
  | 'julio'
  | 'agosto'
  | 'septiembre'
  | 'octubre'
  | 'noviembre'
  | 'diciembre'
  | 'extra2';

export interface MonthState {
  employee: EmployeeData;
  salaryConcepts: SalaryConcept[];
  benefitConcepts: BenefitConcept[];
  taxOverrides: Record<string, TaxConceptOverride>;
}

export interface TaxBracket {
  inicio: number;
  fin: number | null; // null represents infinite
  pct: number;
}

export type DynamicExemptionType = 'base' | 'cuota';

export interface TaxExemptions {
  minimoPersonalEstatal: number;
  minimoPersonalAutonomico: number;
  descendientesEstatal: number;
  descendientesAutonomico: number;
  ascendientesEstatal: number;
  ascendientesAutonomico: number;
  minusvaliasEstatal: number;
  minusvaliasAutonomico: number;
  dynamicExemptions: {
    id: string;
    name: string;
    estatal: number;
    autonomico: number;
    tipo?: DynamicExemptionType; // 'base' (default, multiplied by 1st bracket %) or 'cuota' (direct tax deduction)
  }[];
}

export interface SocialSecurityConfigRow {
  id: string;
  name: string;
  pctEmpleado: number;
  pctEmpresa: number;
}

export interface InvestmentRow {
  id: string;
  banco: string;
  venta: number;
  compra: number;
  interesBruto: number;
  impuestosEspana: number;
  impuestosExtranjero: number;
  comisiones: number;
  comisionDeducible: boolean;
}

export interface TransferRow {
  id: string;
  cuentaOrigen: string;
  cuentaDestino: string;
  concepto: string;
  tipo: 'Gasto Fijo' | 'Gasto Estimado' | 'Inversion Fija' | 'Inversion Estimada' | 'Ahorro';
  importe: number;
}

export interface ExpenseRow {
  id: string;
  cuentaOrigen: string;
  cuentaDestino?: string;
  concepto?: string;
  tipo: 'Gasto Fijo' | 'Gasto Estimado' | 'Inversion Fija' | 'Inversion estimada' | 'Ahorro';
  clasificacion: 'Vivienda' | 'Alimentacion' | 'Ocio' | 'Trabajo' | 'Vehiculos' | 'Inversion' | 'Regalos' | 'Ahorro' | 'Ropa';
  importe: number;
  capReaccion: number | null; // range 0-100, can be null
}

export interface YearState {
  year: number;
  months: Record<MonthId, MonthState>;
  socialSecurityConfig: SocialSecurityConfigRow[];
  irpfStateBrackets: TaxBracket[];
  irpfRegionalBrackets: TaxBracket[];
  otrosBeneficios: number;
  rendimientoTrabajo: number;
  taxExemptions: TaxExemptions;
  inversiones?: InvestmentRow[];
  transfers?: Record<string, TransferRow[]>; // key is monthId
  expenses?: Record<string, ExpenseRow[]>; // key is monthId
}

export interface MasterItem {
  name: string;
  limitPct: number;
}

export interface AppSettings {
  tipos: MasterItem[];
  clasificaciones: MasterItem[];
}

export interface HipotecaGastoMensualRow {
  id: string;
  concepto: string;
  gasto: number | null;
  isFixed?: boolean;
}

export interface HipotecaGastoCompraRow {
  id: string;
  concepto: string;
  porcentaje: number | null;
  isFixed?: boolean;
}

export interface HipotecaState {
  precioInmueble: number | null;
  ahorroDeseado: number | null;
  fechaNacimiento: string; // YYYY-MM-DD
  plazos: number | null;
  tiposInteres: number | null; // percentage, e.g. 3.5 for 3.5%
  inflaccion: number | null; // percentage, e.g. 2 for 2%
  gastosMensuales?: HipotecaGastoMensualRow[];
  gastosCompra?: HipotecaGastoCompraRow[];
  adelantosCuota?: Record<number, number>;
}

export type InversionOperacionTipo = 'Compra' | 'Venta';

export interface InversionOperacionRow {
  id: string;
  empresa: string;
  plataforma: string;
  bolsa: string;
  operacion: InversionOperacionTipo;
  precioUsd: number | null;
  cantidad: number | null;
  cambio: number | null;
  fecha: string; // YYYY-MM-DD
  costeAutoFX: number | null;
  transacciones: number | null;
}

export interface InversionesState {
  beneficioEstimado: number; // percentage, e.g. 10 for 10%
  tipoCambioEstimado: number; // USD per 1 EUR, e.g. 1.2
  operaciones: InversionOperacionRow[];
}

export interface AppState {
  years: number[];
  activeYear: number;
  activeView: ActiveView;
  yearStates: Record<number, YearState>;
  settings?: AppSettings;
  patrimonio?: PatrimonioState;
  hipoteca?: HipotecaState;
  inversiones?: InversionesState;
}
