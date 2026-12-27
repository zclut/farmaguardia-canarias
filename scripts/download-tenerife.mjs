// Descarga los PDF de guardias del COF de Santa Cruz de Tenerife
// (Tenerife, La Palma, La Gomera y El Hierro). Node 20 o superior.
//
//   PERMISO_COFTF=si CONTACTO=tu@correo.es node scripts/download-tenerife.mjs   solo con autorización del colegio
//   Añade un mes (2026-12) para bajar solo ese, --forzar para volver a bajar los que ya tienes
//   o --horas=14 para volver a bajar solo los que tengan más de 14 horas.
//
// El robots.txt del colegio excluye estas rutas: sin su autorización, no lo uses.
import { mkdir, writeFile, readFile, access, rename } from 'node:fs/promises';
import path from 'node:path';
import { leerPdf } from './parse-pdf.mjs';

const BASE = process.env.BASE_URL ?? 'https://www.coftenerife.es';
const PAUSA = Number(process.env.PAUSA_MS ?? 2500);
const DESTINO = process.env.DESTINO ?? 'downloads/pdf';
const { PERMISO_COFTF, CONTACTO = 'ejecucion local' } = process.env;

if (PERMISO_COFTF !== 'si') {
  console.error('Define PERMISO_COFTF=si, solo con autorización del colegio');
  process.exit(1);
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const existe = (f) => access(f).then(() => true, () => false);
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function pedir(url) {
  await esperar(PAUSA);
  const r = await fetch(url, {
    headers: { 'User-Agent': `farmacias-guardia-canarias/1.0 (${CONTACTO})` },
    signal: AbortSignal.timeout(30_000),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status} en ${url}`);
  return r;
}

function mesesPorDefecto() {
  const [a, m] = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Atlantic/Canary', year: 'numeric', month: '2-digit',
  }).format(new Date()).split('-').map(Number);
  return [[a, m], m === 12 ? [a + 1, 1] : [a, m + 1]];
}

// El colegio nombra cada PDF con la hora en segundos: si alguien pide otra zona a la vez, puede llegar el suyo.
const sirve = async (pdf, zona, anio, mm) => (await leerPdf(pdf, slug(zona), anio, +mm).catch(() => null))?.guardias.length > 0;

async function descargarZona(zona, anio, mm, archivo) {
  // 1. Esta petición genera el PDF y responde con una redirección en JavaScript.
  const html = await (await pedir(
    `${BASE}/wp-admin/admin-post.php?action=getPdf&guardias=${encodeURIComponent(zona)}/${anio}/${mm}`,
  )).text();
  const visor = html.match(/location\.href\s*=\s*['"]([^'"]+)['"]/)?.[1];
  const file = visor && new URL(visor, BASE).searchParams.get('file');
  if (!file) throw new Error('la respuesta no trae la dirección del PDF');
  // 2. El PDF está en una ruta relativa a la carpeta del visor.
  const url = new URL(file, new URL(visor, BASE));
  if (url.origin !== new URL(BASE).origin) throw new Error(`dominio inesperado: ${url.origin}`);
  const pdf = Buffer.from(await (await pedir(url)).arrayBuffer());
  if (pdf.subarray(0, 5).toString('latin1') !== '%PDF-') throw new Error('lo descargado no es un PDF');
  if (!await sirve(pdf, zona, anio, mm)) throw new Error('el PDF es de otra zona o mes, o no se puede leer');
  await writeFile(`${archivo}.tmp`, pdf);
  await rename(`${archivo}.tmp`, archivo);
}

const args = process.argv.slice(2);
const forzar = args.includes('--forzar');
const horas = Number(args.find((a) => /^--horas=\d+$/.test(a))?.slice(8) ?? Infinity);
const pedido = args.find((a) => /^\d{4}-(0[1-9]|1[0-2])$/.test(a));
if (args.some((a) => a !== '--forzar' && a !== pedido && !/^--horas=\d+$/.test(a))) {
  console.error('Argumento no válido. Ejemplo: 2026-12 --forzar');
  process.exit(1);
}
const meses = pedido ? [pedido.split('-').map(Number)] : mesesPorDefecto();
let fallos = 0;

for (const [anio, mes] of meses) {
  const mm = String(mes).padStart(2, '0');
  let lista;
  try {
    lista = await (await pedir(
      `${BASE}/wp-admin/admin-ajax.php?action=getguardias&fecha=${mm}%7C${anio}`)).json();
  } catch (e) {
    console.error(`✗ ${anio}-${mm}: ${e.message}`); fallos++; continue;
  }
  // MesResponse es el ÚLTIMO mes publicado, no el pedido (comprobado el 25/12/2026: al pedir
  // noviembre devuelve 12). Viene sin año, así que se mide cuántos meses va por delante:
  // de 0 a 5 está publicado; de 6 a 11 significa que el mes pedido aún no ha salido.
  const ultimo = Number(lista.MesResponse);
  const adelanto = (ultimo - mes + 12) % 12;
  if (!(ultimo >= 1 && ultimo <= 12) || Number(lista.Anio) !== anio || adelanto > 5) {
    console.log(`– ${anio}-${mm}: todavía no publicado`);
    if (pedido) fallos++;
    continue;
  }
  if (!lista.data?.length) { console.error(`✗ ${anio}-${mm}: lista vacía`); fallos++; continue; }

  const carpeta = path.join(DESTINO, `${anio}-${mm}`);
  await mkdir(carpeta, { recursive: true });
  // Fecha de cada descarga: la del archivo se pierde al pasar por Git
  const registro = path.join(carpeta, 'descargado.json');
  const fechas = JSON.parse(await readFile(registro, 'utf8').catch(() => '{}'));
  for (const { zona } of lista.data) {
    const archivo = path.join(carpeta, `${slug(zona)}.pdf`);
    // Sin fecha anotada, cuenta como antiguo
    const reciente = horas === Infinity || Date.now() - Date.parse(fechas[`${slug(zona)}.pdf`]) < horas * 36e5;
    if (!forzar && reciente && await existe(archivo) && await sirve(await readFile(archivo), zona, anio, mm)) continue;
    try {
      for (let intento = 1; ; intento++) {
        try { await descargarZona(zona, anio, mm, archivo); break; } catch (e) { if (intento === 3) throw e; console.log(`↻ ${anio}-${mm} ${zona}: ${e.message}`); }
      }
      fechas[`${slug(zona)}.pdf`] = new Date().toISOString();
      await writeFile(registro, JSON.stringify(fechas, null, 1));
      console.log(`✓ ${anio}-${mm} ${zona}`);
    } catch (e) {
      console.error(`✗ ${anio}-${mm} ${zona}: ${e.message}`); fallos++;
    }
  }
}
process.exitCode = fallos ? 1 : 0;
