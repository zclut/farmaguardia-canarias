// Lee un PDF de guardias por coordenadas y devuelve { guardias, avisos }.
// Cada guardia: { dia, titular, direccion, tel, tel2, tramos: [{ desde, hasta, modalidad }], nota }
// desde/hasta son horas contadas desde las 0:00 del día (33 = 9:00 del día siguiente).
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
// Festivos nacionales y de Canarias. Los locales, insulares y traslados no están: la tarjeta avisa de ello.
export function esFestivo(fecha) {
  if (['01-01', '01-06', '05-01', '05-30', '08-15', '10-12', '11-01', '12-06', '12-08', '12-25'].includes(fecha.slice(5))) return true;
  const a = +fecha.slice(0, 4), g = a % 19, c = Math.floor(a / 100), h = (c - Math.floor(c / 4) - Math.floor((8 * c + 13) / 25) + 19 * g + 15) % 30;
  const i = h - Math.floor(h / 28) * (1 - Math.floor(29 / (h + 1)) * Math.floor((21 - g) / 11)), j = (a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7;
  const pascua = Date.UTC(a, 2, 28 + i - j); // domingo de Pascua
  return [2, 3].some((n) => new Date(pascua - n * 864e5).toISOString().slice(0, 10) === fecha);
}
const TEL = /\(?(\d{3}-\d{2}-\d{2}-\d{2})\)?/;
const FILA = /^(\d{1,2}) (lun|mar|mié|jue|vie|sáb|dom)(?!\p{L})\s*(.*)$/u;
const llano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
const limpiar = (s) => s.replace(/\s+/g, ' ').trim();

async function paginas(datos) {
  const doc = await getDocument({ data: new Uint8Array(datos), verbosity: 0, isEvalSupported: false }).promise;
  const r = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const c = await (await doc.getPage(n)).getTextContent();
    r.push(c.items.filter((i) => i.str.trim()).map((i) => ({ x: i.transform[4], y: i.transform[5], s: limpiar(i.str) })));
  }
  return r;
}

export const textoPdf = async (datos) => JSON.stringify((await paginas(datos)).map((p) => p.map((i) => [Math.round(i.x), Math.round(i.y), i.s])));

export async function leerPdf(datos, zona, anio, mes) {
  const P = await paginas(datos), guardias = [], avisos = [];
  const ultimo = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  const fecha = (d) => `${anio}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const anadir = (g) => {
    if (g.dia < 1 || g.dia > ultimo || DIAS[new Date(`${fecha(g.dia)}T12:00Z`).getUTCDay()] !== g.dow) return avisos.push(`día ${g.dia} ${g.dow}: no cuadra con el calendario`);
    if (!g.titular || !g.direccion || !/^\d{9}$/.test(g.tel ?? '')) return avisos.push(`día ${g.dia}: fila incompleta (${g.titular} | ${g.direccion} | ${g.tel})`);
    guardias.push(g);
  };
  const num = (s) => s?.match(TEL)?.[1].replace(/-/g, '');
  const texto = P[0].map((i) => i.s).join(' ');
  const MESES = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];

  if (zona === 'santa-cruz-de-tenerife') {
    // Sin tabla de turnos: una farmacia fija de guardia 24 h todos los días. El resto del PDF es horario ampliado, no guardia.
    const marca = P[0].filter((i) => /^Horario de guardia: 24H$/i.test(i.s));
    for (const m of marca) {
      const c = P[0].filter((i) => Math.abs(i.x - m.x) < 5 && i.y > m.y && i.y < m.y + 40).sort((a, b) => b.y - a.y).map((i) => i.s);
      const tel = c.find((s) => /^Teléfono/.test(s))?.replace(/\D/g, ''), titular = c.find((s) => /^Lcd/.test(s)), direccion = c[0];
      for (let d = 1; d <= ultimo; d++) anadir({ dia: d, dow: DIAS[new Date(`${fecha(d)}T12:00Z`).getUTCDay()], titular, direccion, tel, tramos: [{ desde: 9, hasta: 33, modalidad: '24h' }], nota: 'Guardia fija de 24 horas todos los días' });
    }
    if (marca.length !== 1) avisos.push(`se esperaba una farmacia de guardia fija y hay ${marca.length}`);
    avisos.push('este PDF no lleva fecha: no se puede confirmar a qué mes corresponde');
  } else if (!texto.includes(`${MESES[mes - 1]} ${anio}`)) {
    avisos.push('el PDF no corresponde al mes pedido: descartado');
  } else if (!`-${llano(texto)}-`.includes(`-${zona}-`)) {
    avisos.push('el PDF es de otra zona: descartado');
  } else if (/HASTA LAS 12H DE LA NOCHE/.test(texto)) {
    // Dos columnas: izquierda hasta medianoche, derecha 24 horas.
    for (const pag of P) for (const lado of [0, 1]) {
      const L = pag.filter((i) => (i.x > 410) === !!lado && i.y < 480).sort((a, b) => b.y - a.y || a.x - b.x);
      let bloque = [];
      for (const i of L) {
        bloque.push(i);
        if (!/^\(\d{3}-\d{2}-\d{2}-\d{2}\)$/.test(i.s)) continue;
        const rot = bloque.find((b) => /^\d{1,2} (lunes|martes|miércoles|jueves|viernes|sábado|domingo)$/.test(b.s));
        const horas = bloque.map((b) => b.s.match(FILA)).filter(Boolean).filter((m) => m[3].startsWith('09:00h'));
        const libre = bloque.filter((b) => b !== rot && b !== i && !(FILA.test(b.s) && /\d\dh/.test(b.s)));
        const fin = lado ? '23:59h' : '00:00h';
        if (!rot || horas.length !== 1 || horas[0][3] !== `09:00h a ${fin}` || parseInt(rot.s) !== +horas[0][1]) avisos.push(`bloque no reconocido: ${bloque.map((b) => b.s).join(' ')}`.slice(0, 160));
        else anadir({ dia: +horas[0][1], dow: horas[0][2], titular: limpiar(libre.filter((b) => b.y > rot.y).map((b) => b.s).join(' ')), direccion: limpiar(libre.filter((b) => b.y < rot.y).map((b) => b.s).join(' ')), tel: num(i.s), lado, tramos: [lado ? { desde: 9, hasta: 33, modalidad: '24h' } : { desde: 9, hasta: 24, modalidad: 'hasta-medianoche' }] });
        bloque = [];
      }
    }
  } else {
    const loc = texto.match(/LOCALIZADA (?:A PARTIR DE LAS (\d+)|24 ?H)/);
    const desdeLoc = !loc ? null : loc[1] ? (loc[1] === '12' ? 24 : +loc[1]) : 9;
    const noche = /GUARDIAS NOCTURNAS EN ([A-ZÁÉÍÓÚÑÜ ]+?)(?= Decretos| www|$)/.test(texto) ? 'Por la noche, la guardia está en Icod de los Vinos' : undefined;
    const hdr = P[0].find((i) => /^Decretos/.test(i.s));
    const pag = P[0].filter((i) => i.y < hdr.y - 5);
    const filas = [];
    for (const i of pag.filter((i) => i.x < 25)) {
      const m = i.s.match(FILA); if (!m) { avisos.push(`fila no reconocida: ${i.s}`); continue; }
      const hor = m[3] || pag.find((j) => j.x > 45 && j.x < 60 && Math.abs(j.y - i.y) < 2)?.s || '';
      filas.push({ y: i.y, dia: +m[1], dow: m[2], hor });
    }
    filas.sort((a, b) => b.y - a.y);
    const inicios = filas.filter((f) => /^(09:00h|L-S)/.test(f.hor));
    inicios.forEach((f, k) => {
      const sig = inicios[k + 1]?.y ?? -99, en = pag.filter((i) => i.y < f.y + 3 && i.y > sig + 3);
      const [l1, ...resto] = en.filter((i) => i.x > 130 && i.x < 500).sort((a, b) => b.y - a.y || a.x - b.x);
      const tels = en.filter((i) => i.x > 500 && TEL.test(i.s)).sort((a, b) => b.y - a.y).map((i) => num(i.s));
      let tramos, nota = noche;
      const fin = f.hor.match(/^09:00h a (\d\d):(\d\d)h$/), par = f.hor.match(/^L-S HASTA (\d\d):(\d\d)$/);
      if (fin && f.hor.endsWith('23:59h')) {
        if (desdeLoc === null && !/24 H/.test(texto)) return avisos.push(`día ${f.dia}: modalidad no reconocida`);
        tramos = desdeLoc === null ? [{ desde: 9, hasta: 33, modalidad: '24h' }] : [desdeLoc > 9 && { desde: 9, hasta: desdeLoc, modalidad: 'presencial' }, { desde: desdeLoc, hasta: 33, modalidad: 'localizada' }].filter(Boolean);
      } else if (fin) tramos = [{ desde: 9, hasta: +fin[1] + fin[2] / 60, modalidad: 'presencial' }];
      else if (par) {
        const df = filas.find((g) => g.y < f.y && /^D-F HASTA/.test(g.hor))?.hor.match(/(\d\d):(\d\d)$/);
        if (!df) return avisos.push(`día ${f.dia}: falta el horario de domingos y festivos`);
        const fest = f.dow === 'dom' || esFestivo(fecha(f.dia)), h = fest ? df : [0, par[1], par[2]];
        tramos = [{ desde: 9, hasta: +h[1] + h[2] / 60, modalidad: 'presencial' }];
        if (!fest) nota = `Si es festivo, cierra a las ${+df[1]}:${df[2]}`;
      } else return avisos.push(`día ${f.dia}: horario no reconocido (${f.hor})`);
      const base = { dia: f.dia, dow: f.dow, tramos, nota };
      const linea = [l1, ...resto].filter(Boolean).map((i) => i.s);
      const enLinea = linea.map((s) => s.match(/^(.+?) - (.+) - \((\d{3}-\d{2}-\d{2}-\d{2})\)$/));
      if (linea.length && enLinea.every(Boolean)) for (const m of enLinea) anadir({ ...base, titular: m[1], direccion: m[2], tel: num(m[3]) });
      else anadir({ ...base, titular: l1?.s, direccion: limpiar(resto.map((i) => i.s).join(' ')), tel: tels[0], tel2: tels[1] });
    });
  }
  for (const lado of guardias.some((g) => g.lado !== undefined) ? [0, 1] : [undefined]) {
    const hay = new Set(guardias.filter((g) => g.lado === lado).map((g) => g.dia));
    const faltan = Array.from({ length: ultimo }, (_, i) => i + 1).filter((d) => !hay.has(d));
    if (faltan.length) avisos.push(`días sin turno${lado === undefined ? '' : lado ? ' (24 h)' : ' (hasta medianoche)'}: ${faltan.join(', ')}`);
  }
  return { guardias, avisos };
}
