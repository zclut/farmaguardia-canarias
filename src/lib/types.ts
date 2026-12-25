export type Modalidad = '24h' | 'hasta-medianoche' | 'presencial' | 'localizada';
export interface Farmacia { id: string; n: string; dir: string; zona: string; isla: string; tel?: string; lat?: number; lon?: number; conf?: string }
/** f: id de farmacia · i y e: inicio y fin en milisegundos · m: modalidad · t: teléfono de guardia */
export interface Turno { f: string; i: number; e: number; m: Modalidad; t?: string; nota?: string }
export interface DatosIsla { isla: string; obtenidoEn: number | null; farmacias: Farmacia[]; turnos: Turno[] }
