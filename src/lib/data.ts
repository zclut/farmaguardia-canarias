// Lee, valida y filtra los datos en el momento de compilar. Sin permiso, una fuente no aporta turnos.
import { existsSync, readFileSync } from 'node:fs';
import { z } from 'zod';
import { ZONAS, MUNICIPIOS_LP, islaLasPalmas } from '../../scripts/zones.mjs';
import type { DatosIsla, Farmacia, Turno } from './types';
import { diaGuardia } from './time';

const permitida = (f: 'coftf' | 'coflp') => process.env[f === 'coftf' ? 'PERMISO_COFTF' : 'PERMISO_COFLP'] === 'si';

const Esquema = z.object({
  obtenidoEn: z.partialRecord(z.enum(['coftf', 'coflp']), z.iso.datetime()),
  farmacias: z.array(z.object({
    fuente: z.enum(['coftf', 'coflp']), n: z.string().min(12), dir: z.string().min(3), zona: z.string(), isla: z.string(),
    tel: z.string().regex(/^[6789]\d{8}$/).optional(), lat: z.number().min(27.5).max(29.5).optional(), lon: z.number().min(-18.3).max(-13.3).optional(), conf: z.string().optional(),
  })),
  turnos: z.array(z.object({
    f: z.int().nonnegative(), i: z.number(), e: z.number(), m: z.enum(['24h', 'hasta-medianoche', 'presencial', 'localizada']),
    t: z.string().regex(/^[6789]\d{8}$/).optional(), nota: z.string().optional(),
  }).refine((t) => t.e > t.i && t.e - t.i <= 25 * 36e5, 'duración imposible')),
});

const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const FUENTES = {
  coftf: { nombre: 'Colegio de Farmacéuticos de Santa Cruz de Tenerife', url: 'https://www.coftenerife.es/' },
  coflp: { nombre: 'Colegio de Farmacéuticos de Las Palmas', url: 'https://www.coflaspalmas.es/es/buscador-de-farmacias/' },
};
export interface Zona { slug: string; nombre: string; isla: string; municipios: string[] }
const zonas: Zona[] = [
  ...Object.entries(ZONAS).map(([s, [isla, nombre, municipios]]) => ({ slug: s, nombre: nombre as string, isla: isla as string, municipios: municipios as string[] })),
  ...MUNICIPIOS_LP.map((m) => ({ slug: slug(m), nombre: m, isla: islaLasPalmas(m), municipios: [m] })),
  { slug: 'caleta-de-sebo', nombre: 'La Graciosa', isla: 'La Graciosa', municipios: ['Teguise'] },
].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
export const ISLAS = ['Tenerife', 'La Palma', 'La Gomera', 'El Hierro', 'Gran Canaria', 'Lanzarote', 'La Graciosa', 'Fuerteventura'].map((nombre, i) => ({
  nombre, slug: slug(nombre), fuente: FUENTES[i < 4 ? 'coftf' : 'coflp'], zonas: zonas.filter((z) => z.isla === nombre),
}));

function cargar() {
  const vacio = { obtenidoEn: {} as Partial<Record<'coftf' | 'coflp', number>>, farmacias: [] as Farmacia[], turnos: [] as Turno[] };
  const archivo = 'data/shifts.json';
  if (!existsSync(archivo)) return vacio;
  const d = Esquema.parse(JSON.parse(readFileSync(archivo, 'utf8')));
  const usados = new Map<string, number>(), ids: (string | null)[] = [];
  const farmacias = d.farmacias.flatMap(({ fuente, ...f }) => {
    if (!zonas.some((z) => z.isla === f.isla && z.nombre === f.zona)) throw new Error(`Zona sin catalogar: ${f.isla} / ${f.zona}`);
    // El id usa la dirección, no el nombre de una persona
    const b = slug(`${f.zona.split(/[,(]| y /)[0]} ${f.dir}`).slice(0, 70).replace(/-$/, ''), n = (usados.get(b) ?? 0) + 1;
    usados.set(b, n);
    const id = n > 1 ? `${b}-${n}` : b;
    if (!permitida(fuente)) { ids.push(null); return []; }
    ids.push(id);
    return [{ id, ...f }];
  });
  const turnos = d.turnos.flatMap((t) => { const id = ids[t.f]; return id ? [{ ...t, f: id }] : []; });
  return { obtenidoEn: Object.fromEntries(Object.entries(d.obtenidoEn).filter(([f]) => permitida(f as 'coftf')).map(([f, t]) => [f, Date.parse(t)])) as typeof vacio.obtenidoEn, farmacias, turnos };
}
export const DATOS = cargar();
export const COMPILADO = Date.now();
/** Última consulta a la fuente de una isla. */
export const consultado = (isla: string) => DATOS.obtenidoEn[ISLAS.find((i) => i.nombre === isla)!.fuente === FUENTES.coftf ? 'coftf' : 'coflp'] ?? null;
const porId = new Map(DATOS.farmacias.map((f) => [f.id, f]));
export const farmacia = (id: string) => porId.get(id)!;
export const deZona = (z: Zona) => DATOS.turnos.filter((t) => { const f = farmacia(t.f); return f.isla === z.isla && f.zona === z.nombre; });
/** Solo cuentan como útiles los turnos que no han terminado. */
export const conDatos = (z: Zona) => deZona(z).some((t) => t.e > COMPILADO);
export function datosIsla(isla: string): DatosIsla {
  const farmacias = DATOS.farmacias.filter((f) => f.isla === isla), ids = new Set(farmacias.map((f) => f.id));
  return { isla, obtenidoEn: consultado(isla), farmacias, turnos: DATOS.turnos.filter((t) => ids.has(t.f) && t.e > COMPILADO - 36e5 * 24) };
}
export function calendario(z: Zona) {
  const g = new Map<string, Turno[]>();
  const mes = diaGuardia(COMPILADO - 3 * 36e5).slice(0, 7);
  for (const t of deZona(z)) { const d = diaGuardia(t.i); if (d < mes) continue; g.set(d, [...(g.get(d) ?? []), t]); }
  return [...g].sort(([a], [b]) => a.localeCompare(b));
}
const B = import.meta.env.BASE_URL.replace(/\/$/, '');
export const ruta = (p = '/') => B + p;
