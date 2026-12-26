// HTML de las tarjetas. Lo usan el servidor (sin JavaScript) y el navegador (con la hora real).
import type { Farmacia, Turno } from './types';
import { dia, diaGuardia, hora, sumar, largo } from './time';

export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const CRUZ = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 1h8v7h7v8h-7v7H8v-7H1V8h7z"/></svg>';
export const TEL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 2 10 7l-2 3c1 2.5 3.500 5 6 6l3-2 5 3.400c-.5 3-2.500 4.600-5 4.600C9 22 2 15 2 7c0-2.500 1.600-4.500 4.600-5z"/></svg>';
const COMPARTIR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5M5 13v8h14v-8"/></svg>';
export const telefono = (t: string) => t.replace(/(\d{3})(\d{2})(\d{2})(\d{2})/, '$1 $2 $3 $4');
export const destino = (f: Farmacia) => encodeURIComponent(f.lat ? `${f.lat},${f.lon}` : `${f.dir}, ${f.zona}, ${f.isla}`);

function hasta(e: number, ahora: number) {
  const h = hora(e), hoy = dia(ahora);
  if (h === '0:00' && dia(e - 1) === hoy) return 'hasta medianoche';
  if (dia(e) === hoy) return `hasta las ${h}`;
  return dia(e) === sumar(hoy, 1) ? `hasta mañana a las ${h}` : `hasta el ${largo(dia(e))} a las ${h}`;
}
/** Horario de un turno con horas absolutas: no caduca, sirve para el HTML estático. */
export function horario(t: Turno) {
  const d = diaGuardia(t.i), fin = hora(t.e), sig = dia(t.e - 1) !== d;
  const texto = dia(t.i) !== d ? `de ${hora(t.i)} a ${fin} de la madrugada siguiente` : `de ${hora(t.i)} a ${fin}${sig ? ' del día siguiente' : ''}`;
  return t.m === 'localizada' ? `localizada (llama antes) ${texto}` : texto;
}
const may = (s: string) => s[0]!.toUpperCase() + s.slice(1);
/** Tiempo que falta para el fin del turno: «quedan 2 h 20 min»; con 3 h o más, sin minutos. */
export function quedan(e: number, ahora: number) {
  const m = Math.max(1, Math.ceil((e - ahora) / 6e4)), h = Math.floor(m / 60), r = m % 60;
  return `${m === 1 || (h === 1 && !r) ? 'queda' : 'quedan'} ${[h && `${h} h`, h < 3 && r && `${r} min`].filter(Boolean).join(' ')}`;
}
/** Un tramo en una línea: horas y si se puede ir o hay que llamar. */
function tramo(t: Turno) {
  const d = diaGuardia(t.i), h = `${hora(t.i)} a ${hora(t.e)}`;
  const cuando = dia(t.i) !== d ? ' (madrugada siguiente)' : dia(t.e - 1) !== d ? ' (día siguiente)' : '';
  return `<li><b>${h}</b>${cuando} <span class="modo${t.m === 'localizada' ? ' loc' : ''}">${t.m === 'localizada' ? 'Solo llamando' : 'Abierta'}</span></li>`;
}

export interface Opciones { ahora?: number; hoy?: number; km?: string; base: string; elegida?: boolean; todos?: Turno[]; nivel?: 2 | 3 | 4 }
/** Con `ahora`, un turno en curso. Sin él, todos los tramos de esa farmacia en un día; `hoy` añade si ya ha empezado o terminado. */
export function tarjeta(f: Farmacia, turnos: Turno[], o: Opciones) {
  const t = turnos[0]!, lo = o.ahora ? t.m === 'localizada' : turnos.every((x) => x.m === 'localizada'), tel = t.t ?? f.tel, h = o.nivel ?? 3;
  const curso = o.ahora ? t : o.hoy ? turnos.find((x) => x.i <= o.hoy! && o.hoy! < x.e) : undefined, sig = o.hoy ? turnos.find((x) => x.i > o.hoy!) : undefined;
  const llamar = curso ? curso.m === 'localizada' : lo;
  const estado = curso ? (llamar ? 'Solo llamando' : 'Abierta ahora') : sig ? `Empieza a las ${hora(sig.i)}` : o.hoy ? 'Guardia terminada' : '';
  const reloj = o.ahora ? `<p class="hasta"><b>${may(hasta(t.e, o.ahora))}</b> · <span data-fin="${t.e}">${quedan(t.e, o.ahora)}</span></p>` : `<ul class="horas">${turnos.map(tramo).join('')}</ul>`;
  const luego = o.ahora && o.todos?.find((x) => x.f === t.f && x.i === t.e && (x.m === 'localizada') !== lo);
  const nota = turnos.find((x) => x.nota)?.nota;
  return `<li class="tarjeta${o.elegida ? ' elegida' : ''}" data-id="${esc(f.id)}">${estado ? `<p class="estado${!curso ? ' fuera' : llamar ? ' loc' : ''}">${curso ? (llamar ? TEL : CRUZ) : ''}<span>${estado}</span></p>` : ''}`
    + `<div class="fila"><h${h}><a href="${o.base}/farmacia/${esc(f.id)}/">${esc(f.n)}</a></h${h}>${o.km ? `<span class="km">${esc(o.km)}</span>` : ''}</div>` + reloj
    + (luego ? `<p class="hasta">Después, ${luego.m === 'localizada' ? 'solo llamando' : 'abierta'} ${esc(hasta(luego.e, o.ahora!))}</p>` : '')
    + `<p>${esc(f.dir)}</p><p>${esc(f.zona)}${tel ? ` · ${telefono(tel).replace(/ /g, '&nbsp;')}` : ''}</p>`
    + (f.lat ? '' : '<p class="sin-pos">No sale en el mapa: no tenemos su posición exacta</p>')
    + (nota ? `<p>${esc(nota)}</p>` : '') + (lo ? '<p class="llama">Puede estar cerrada: llama antes de ir y te atenderán</p>' : '')
    + `<div class="acciones">${tel ? `<a class="boton${lo ? ' principal' : ''}" href="tel:+34${tel}">Llamar</a>` : ''}`
    + `<a class="boton${lo ? '' : ' principal'}" data-ir href="https://www.google.com/maps/dir/?api=1&amp;destination=${destino(f)}">Cómo llegar</a>`
    + `<button type="button" class="boton" data-compartir hidden aria-label="Compartir ${esc(f.n)}">${COMPARTIR}</button></div></li>`;
}
export function porFarmacia(turnos: Turno[]) {
  const g = new Map<string, Turno[]>();
  for (const t of [...turnos].sort((a, b) => a.i - b.i)) g.set(t.f, [...(g.get(t.f) ?? []), t]);
  return [...g.values()];
}
