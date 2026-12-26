// Descarga las guardias del COF de Las Palmas (Gran Canaria, Lanzarote, La Graciosa y Fuerteventura).
// Una petición por día, desde el día de guardia en curso hasta el primero sin publicar (máximo DIAS). Guarda downloads/laspalmas/AAAA-MM-DD.json
//
//   PERMISO_COFLP=si CONTACTO=tu@correo.es node scripts/download-las-palmas.mjs   solo con autorización del colegio
import { mkdir, writeFile, rename } from 'node:fs/promises';

const { PERMISO_COFLP, CONTACTO = 'ejecucion local' } = process.env;
if (PERMISO_COFLP !== 'si') {
  console.error('Define PERMISO_COFLP=si, solo con autorización del colegio');
  process.exit(1);
}
const WEB = 'https://www.coflaspalmas.es/es/buscador-de-farmacias/';
const API = 'https://www.coflaspalmas.es/wp-admin/admin-ajax.php';
const PAUSA = Math.max(2000, Number(process.env.PAUSA_MS ?? 2500));
const DIAS = Number(process.env.DIAS ?? 10);
const UA = { 'User-Agent': `farmacias-guardia-canarias/1.0 (${CONTACTO})` };
const DESTINO = 'downloads/laspalmas';

const pedir = async (url, opciones = {}) => {
  await new Promise((r) => setTimeout(r, PAUSA));
  const r = await fetch(url, { ...opciones, headers: { ...UA, ...opciones.headers }, signal: AbortSignal.timeout(40_000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} en ${url}`);
  return r;
};
const nonce = (await (await pedir(WEB)).text()).match(/vbf_vars\s*=\s*\{"nonce":"([^"]+)"/)?.[1];
if (!nonce) throw new Error('la página ya no trae el nonce: revisa si ha cambiado');

// Día de guardia en curso: hasta las 9:00 sigue vigente el turno que empezó ayer
const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'Atlantic/Canary' }).format(Date.now() - 9 * 36e5);
await mkdir(DESTINO, { recursive: true });
let fallos = 0;
for (let i = 0; i < DIAS; i++) {
  const d = new Date(`${hoy}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + i);
  const fecha = d.toISOString().slice(0, 10);
  try {
    const r = await (await pedir(API, {
      method: 'POST',
      headers: { Referer: WEB },
      body: new URLSearchParams({
        action: 'bearer_authentication_with_params', nonce, vbf_req_endpoint: '/farmacias-abiertas',
        vbf_req_fecha: fecha, vbf_req_es_listado_geo: 'false', vbf_req_solo_guardias: 'true',
        vbf_req_aplica_filtro_fecha: 'true', vbf_req_lang: 'es',
      }),
    })).json();
    const grupos = r?.data?.data?.informacion;
    if (!r.success || !Array.isArray(grupos)) throw new Error('respuesta no reconocida');
    const farmacias = grupos.flatMap((g) => g.contenido);
    if (!farmacias.length) {
      // Un día sin turnos en toda la provincia: lo que sigue aún no está publicado. Hoy siempre debe haber.
      console.log(`– ${fecha}: sin turnos publicados`);
      if (i === 0) fallos++;
      break;
    }
    const paginas = (r.data.data.metadatos ?? r.data.data).paginacion?.totalPaginas;
    if (paginas > 1) throw new Error(`hay ${paginas} páginas y solo se ha leído una`);
    const f = `${DESTINO}/${fecha}.json`;
    await writeFile(`${f}.tmp`, JSON.stringify({ fecha, obtenidoEn: new Date().toISOString(), farmacias }, null, 1));
    await rename(`${f}.tmp`, f);
    console.log(`✓ ${fecha}: ${farmacias.length}`);
  } catch (e) { console.error(`✗ ${fecha}: ${e.message}`); fallos++; }
}
process.exitCode = fallos ? 1 : 0;
