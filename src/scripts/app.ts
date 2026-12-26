import type { DatosIsla, Farmacia, Turno } from '../lib/types';
import { dia, diaGuardia, largo, sello, selloBreve, sumar } from '../lib/time';
import { destino, esc, porFarmacia, quedan, tarjeta } from '../lib/card';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const raiz = $('buscador'), base = raiz.dataset.base!, zonaFija = raiz.dataset.zona;
const ISLAS: [string, string, string, string][] = JSON.parse(raiz.dataset.islas!);
const CAJAS: Record<string, number[]> = { 'La Graciosa': [29.222, 29.3, -13.57, -13.47], 'El Hierro': [27.6, 27.87, -18.2, -17.85], 'La Palma': [28.43, 28.88, -18.03, -17.7], 'La Gomera': [28, 28.23, -17.36, -17.08], Tenerife: [27.98, 28.6, -16.95, -16.1], 'Gran Canaria': [27.72, 28.2, -15.85, -15.34], Fuerteventura: [28.03, 28.77, -14.53, -13.8], Lanzarote: [28.83, 29.26, -13.9, -13.4] };
const selIsla = document.getElementById('isla') as HTMLSelectElement | null, selZona = document.getElementById('zona') as HTMLSelectElement | null, msg = document.getElementById('mensaje');
type Punto = [number, number];
let datos: DatosIsla | null = null, yo: Punto | null = null, cuando = 'ahora', elegida = '';
let mapa: typeof import('./map') | null = null;

const km = (a: Punto, b: Punto) => { const r = Math.PI / 180, h = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
const mitad = (a: number[]) => a.sort((x, y) => x - y)[a.length >> 1]!;
let centros = new Map<string, Punto | null>();
/** Distancia en línea recta. Sin posición propia, la del centro de su zona, marcada como aproximada. */
function distancia(f: Farmacia): { d: number; aprox: boolean } {
  if (!yo) return { d: Infinity, aprox: false };
  if (f.lat) return { d: km(yo, [f.lat, f.lon!]), aprox: false };
  if (!centros.has(f.zona)) { const q = datos!.farmacias.filter((x) => x.lat && x.zona === f.zona); centros.set(f.zona, q.length ? [mitad(q.map((x) => x.lat!)), mitad(q.map((x) => x.lon!))] : null); }
  const c = centros.get(f.zona); return { d: c ? km(yo, c) : Infinity, aprox: true };
}
const avisar = (t: string) => { $('aviso').textContent = t; setTimeout(() => ($('aviso').textContent = ''), 4500); };
const buscar = (id: string) => datos!.farmacias.find((f) => f.id === id)!;

const movil = matchMedia('(max-width: 767.98px)');
const enCurso = () => { const t = Date.now(), zona = zonaFija ?? selZona?.value ?? ''; return datos!.turnos.filter((x) => x.i <= t && t < x.e && (!zona || buscar(x.f).zona === zona)).map((x) => x.f + x.m).join(); };
let area: number[] | null = null, clave = '', vuelta = 0; // area: parte del mapa que el usuario ha pedido buscar
const dentro = (f: Farmacia) => !area || (!!f.lat && f.lat >= area[0]! && f.lat <= area[2]! && f.lon! >= area[1]! && f.lon! <= area[3]!);
let firma = '', dias = new Set<string>();
function pintar() {
  if (!datos) return;
  const t = Date.now(), hoy = dia(t), zona = zonaFija ?? selZona?.value ?? '';
  const F = new Map(datos.farmacias.map((f) => [f.id, f]));
  const deZona = datos.turnos.filter((x) => !zona || F.get(x.f)!.zona === zona);
  dias = new Set(deZona.map((x) => diaGuardia(x.i))); // solo se pueden elegir días con turnos
  if (cuando !== 'ahora' && !dias.has(cuando)) cuando = 'ahora';
  const k = [datos.isla, zona, yo, cuando, vuelta].join(); if (k !== clave) { clave = k; area = null; $('buscar-aqui').hidden = true; }
  const todos = deZona.filter((x) => (cuando === 'ahora' ? x.i <= t && t < x.e : diaGuardia(x.i) === cuando));
  const agrupar = (L: Turno[]): Turno[][] => cuando === 'ahora' ? L.map((x) => [x]) : porFarmacia(L);
  const total = agrupar(todos), L = todos.filter((x) => dentro(F.get(x.f)!)), grupos = agrupar(L);
  const orden = (g: Turno[]) => distancia(F.get(g[0]!.f)!).d;
  const loc = (g: Turno[]) => +g.every((x) => x.m === 'localizada');
  const arriba = (g: Turno[]) => +(movil.matches && g[0]!.f === elegida); // en el móvil, la elegida va justo debajo del mapa
  grupos.sort((a, b) => arriba(b) - arriba(a) || (yo ? orden(a) - orden(b) || 0 : loc(a) - loc(b)) || F.get(a[0]!.f)!.zona.localeCompare(F.get(b[0]!.f)!.zona, 'es'));
  document.querySelectorAll<HTMLButtonElement>('[data-dia]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.dia === 'ahora' ? cuando === 'ahora' : cuando === sumar(hoy, +b.dataset.dia!))));
  document.querySelectorAll<HTMLButtonElement>('[data-dia]').forEach((b) => (b.disabled = b.dataset.dia !== 'ahora' && !dias.has(sumar(hoy, +b.dataset.dia!))));
  const D = [...dias].sort(), campo = $<HTMLInputElement>('fecha'); campo.min = D[0] ?? hoy; campo.max = D.at(-1) ?? hoy; campo.disabled = !D.length;
  $<HTMLInputElement>('fecha').value = cuando === 'ahora' ? hoy : cuando;
  $('titulo-lista').textContent = cuando === 'ahora' ? 'De guardia ahora' : `Guardias del ${largo(cuando)}`;
  const llamando = L.filter((x) => x.m === 'localizada').length, abiertas = L.length - llamando;
  $('resumen').hidden = cuando !== 'ahora' || !L.length;
  $('resumen').innerHTML = [abiertas && `<span class="punto"></span><b>${abiertas}</b> abierta${abiertas > 1 ? 's' : ''}`, llamando && `<span class="punto loc"></span><b>${llamando}</b> solo llamando`].filter(Boolean).map((x) => `<span>${x}</span>`).join('');
  const conPunto = datos.farmacias.filter((f) => f.lat), dudosas = area ? total.filter((g) => { const f = F.get(g[0]!.f)!, q = conPunto.filter((x) => x.zona === f.zona); return !f.lat && (!q.length || q.some(dentro)); }).length : 0;
  $('filtro-mapa').innerHTML = area ? `<b>${grupos.length} de ${total.length} en esta zona</b><button type="button" class="boton" data-todas>Ver todas</button>${dudosas ? `<small>${dudosas === 1 ? 'Otra no tiene posición y podría estar aquí: está' : `Otras ${dudosas} no tienen posición y podrían estar aquí: están`} en «Ver todas».</small>` : ''}` : '';
  if (area && !grupos.length && total.length) $('lista').innerHTML = '<div class="vacio"><h3>Ninguna farmacia de guardia situada en esta zona del mapa</h3><p class="mt-2">Aleja el mapa y busca otra vez, o pulsa «Ver todas».</p></div>';
  else if (!grupos.length) {
    const i = ISLAS.find((x) => x[0] === datos!.isla)!;
    $('lista').innerHTML = `<div class="vacio"><h3>No tenemos turnos confirmados de ${esc(zona || datos.isla)} ${cuando === 'ahora' ? 'a esta hora' : 'para ese día'}</h3><p class="my-2">${datos.turnos.length ? 'Puede haber alguna guardia que no conste aquí. ' : 'Preferimos no mostrar un dato que pueda ser erróneo. '}Consulta la fuente oficial:</p><p><a class="font-bold" href="${esc(i[3])}">${esc(i[2])}</a></p><p class="mt-2">Emergencias: <b>112</b></p></div>`;
  } else {
    const perdidas = yo ? grupos.filter((g) => orden(g) === Infinity).length : 0;
    $('lista').innerHTML = (perdidas ? `<p class="llama mb-3.5">${perdidas} sin posición conocida, al final de la lista. Alguna podría estar más cerca: mira su zona.</p>` : '')
      + '<ul class="grid gap-3.5">' + grupos.map((g) => { const f = F.get(g[0]!.f)!, { d, aprox } = distancia(f); return tarjeta(f, g, { base, ahora: cuando === 'ahora' ? t : undefined, hoy: cuando === hoy ? t : undefined, todos: datos!.turnos, elegida: elegida === f.id, km: d < Infinity ? (aprox ? `zona a unos ${Math.max(1, Math.round(d))} km` : `${d.toFixed(1).replace('.', ',')} km`) : undefined }); }).join('') + '</ul>'
      + `<p class="mt-2 text-sm text-(--soft)">${yo ? 'Distancia en línea recta. ' : ''}Llama para confirmar.</p>`;
    document.querySelectorAll<HTMLElement>('[data-compartir]').forEach((b) => (b.hidden = false));
  }
  firma = enCurso();
  $('caja-mapa').hidden = !datos.farmacias.some((f) => f.lat);
  const sinPunto = total.filter((g) => !F.get(g[0]!.f)!.lat).length;
  $('sin-punto').textContent = sinPunto ? `${sinPunto} de ${total.length} no ${sinPunto > 1 ? 'tienen' : 'tiene'} posición: solo en la lista.` : '';
  $('mapa-vacio').hidden = !total.length || sinPunto < total.length;
  $('mapa-vacio').textContent = total.length === 1 ? 'Esta farmacia no sale en el mapa: no tenemos su posición exacta. Mira su dirección en la lista.' : 'Estas farmacias no salen en el mapa: no tenemos su posición exacta. Mira sus direcciones en la lista.';
  if ($('caja-mapa').hidden) return;
  mapa?.pintar(total.map((g) => ({ f: F.get(g[0]!.f)!, loc: !!loc(g) })), yo, elegida, clave, datos.farmacias.filter((f) => !zona || f.zona === zona));
}
let leido = 0;
async function cargarIsla(isla: string) {
  const s = ISLAS.find((x) => x[0] === isla)![1];
  try { const r = await fetch(`${base}/data/${s}.json`); if (!r.ok) throw 0; datos = await r.json(); leido = Date.now(); redCaida(r.headers.has('x-guardado') || !navigator.onLine); } catch { avisar('No se han podido cargar los turnos. Revisa tu conexión.'); return; }
  centros = new Map(); $('dias').hidden = !datos!.turnos.length;
  if (selIsla) selIsla.value = isla;
  if (selZona) selZona.innerHTML = '<option value="">Todas</option>' + [...new Set(datos!.farmacias.map((f) => f.zona))].sort((a, b) => a.localeCompare(b, 'es')).map((z) => `<option>${esc(z)}</option>`).join('');
  const a = document.getElementById('actualizado');
  if (a && datos!.obtenidoEn) a.textContent = selloBreve(datos!.obtenidoEn);
  pintar(); prepararMapa();
}
function redCaida(si: boolean) {
  $('sin-red').hidden = !si;
  if (si) $('sin-red').textContent = datos?.obtenidoEn ? `Sin conexión. Ves los turnos guardados, consultados el ${sello(datos.obtenidoEn)}. Pueden haber cambiado: llama antes de ir.` : 'Sin conexión.';
}
addEventListener('offline', () => redCaida(true));
const refrescar = () => { if (datos) void cargarIsla(datos.isla).then(() => { if (selZona && zonaAntes) { selZona.value = zonaAntes; pintar(); } }); };
let zonaAntes = '';
addEventListener('online', () => { zonaAntes = selZona?.value ?? ''; refrescar(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && datos && Date.now() - leido > 36e5) { zonaAntes = selZona?.value ?? ''; refrescar(); } });
movil.addEventListener('change', pintar);
let vigilado = false;
function prepararMapa() { // el mapa solo se descarga cuando va a verse
  if (vigilado || $('caja-mapa').hidden) return; vigilado = true;
  new IntersectionObserver(async (e, o) => {
    if (!e.some((x) => x.isIntersecting)) return; o.disconnect();
    mapa = await import('./map');
    mapa.crear($('mapa'), (id) => { elegida = id; if (!dentro(buscar(id))) area = null; pintar(); document.querySelector(`[data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'nearest' }); }, () => { $('buscar-aqui').hidden = false; });
    pintar();
  }, { rootMargin: '200px' }).observe($('caja-mapa'));
}
document.querySelectorAll<HTMLButtonElement>('[data-dia]').forEach((b) => (b.onclick = () => { cuando = b.dataset.dia === 'ahora' ? 'ahora' : sumar(dia(Date.now()), +b.dataset.dia!); pintar(); }));
$<HTMLInputElement>('fecha').onchange = (e) => { const v = (e.target as HTMLInputElement).value; if (!v) return; if (dias.has(v)) cuando = v; else avisar(`Aún no hay turnos publicados para el ${largo(v)}.`); pintar(); };
if (selIsla) selIsla.onchange = () => { yo = null; elegida = ''; if (msg) msg.textContent = ''; void cargarIsla(selIsla.value); };
if (selZona) selZona.onchange = () => { elegida = ''; pintar(); };
const boton = document.getElementById('ubicar');
if (boton) boton.onclick = () => {
  const di = (t: string) => { if (msg) msg.textContent = t; };
  if (!navigator.geolocation) return di('Tu navegador no da la ubicación. Elige isla y zona.');
  di('Buscando tu ubicación…');
  navigator.geolocation.getCurrentPosition(async ({ coords: c }) => {
    const isla = Object.entries(CAJAS).find(([, b]) => c.latitude >= b[0]! && c.latitude <= b[1]! && c.longitude >= b[2]! && c.longitude <= b[3]!)?.[0];
    if (!isla) return di('Parece que no estás en Canarias. Elige la isla en el selector.');
    yo = [c.latitude, c.longitude]; elegida = ''; cuando = 'ahora';
    await cargarIsla(isla); di(`Estás en ${isla}. Ordenado por distancia.`);
  }, () => di('No hemos podido usar tu ubicación. Elige isla y zona.'), { enableHighAccuracy: true, timeout: 12000 });
};
$('buscar-aqui').onclick = () => { area = mapa!.limites(); elegida = ''; $('buscar-aqui').hidden = true; pintar(); };
$('filtro-mapa').onclick = (e) => { if ((e.target as HTMLElement).closest('[data-todas]')) { vuelta++; elegida = ''; pintar(); } };
$('lista').onclick = (e) => {
  const el = e.target as HTMLElement, li = el.closest<HTMLElement>('[data-id]'); if (!li || !datos) return;
  const f = buscar(li.dataset.id!);
  if (el.closest('[data-compartir]')) {
    const text = `${f.n}. ${f.dir}, ${f.zona}. ${f.tel ?? ''}`;
    if (navigator.share) navigator.share({ text, url: `${location.origin}${base}/farmacia/${f.id}/` }).catch(() => {});
    else navigator.clipboard.writeText(text).then(() => avisar('Datos copiados.'), () => avisar(text));
  } else if (el.closest('[data-ir]')) { e.preventDefault(); menu(f); }
  else if (!el.closest('a') && f.lat) { elegida = f.id; pintar(); mapa?.centrar([f.lat, f.lon!]); if (movil.matches) $('caja-mapa').scrollIntoView(); }
};
function menu(f: Farmacia) {
  let ultima: string | null = null; try { ultima = localStorage.getItem('navegador'); } catch {}
  const q = destino(f), o: [string, string][] = [['Google Maps', `https://www.google.com/maps/dir/?api=1&destination=${q}`], ['Waze', f.lat ? `https://waze.com/ul?ll=${q}&navigate=yes` : `https://waze.com/ul?q=${q}&navigate=yes`]];
  if (/iPhone|iPad|Mac/.test(navigator.userAgent)) o.push(['Apple Maps', `https://maps.apple.com/?daddr=${q}&dirflg=d`]);
  o.sort((a, b) => +(b[0] === ultima) - +(a[0] === ultima));
  $('ir-dir').textContent = f.dir + (f.lat ? '' : '. Se buscará por dirección: comprueba el destino.');
  $('ir-opciones').innerHTML = o.map(([n, u]) => `<a class="boton" data-n="${n}" href="${esc(u)}" target="_blank" rel="noopener">${n}${n === ultima ? ' (última usada)' : ''}</a>`).join('') + '<button type="button" class="boton" data-copiar>Copiar dirección</button><button type="button" class="boton">Cancelar</button>';
  const d = $<HTMLDialogElement>('ir'); d.showModal();
  $('ir-opciones').onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('.boton'); if (!b) return; d.close();
    if (b.dataset.n) try { localStorage.setItem('navegador', b.dataset.n); } catch {}
    if ('copiar' in b.dataset) navigator.clipboard.writeText(`${f.dir}, ${f.zona}`).then(() => avisar('Dirección copiada.'), () => avisar(f.dir));
  };
}
setInterval(() => { // cambia el turno solo, sin recargar
  if (!datos || document.querySelector('dialog[open]')) return;
  if (enCurso() !== firma) return pintar();
  document.querySelectorAll<HTMLElement>('[data-fin]').forEach((x) => (x.textContent = quedan(+x.dataset.fin!, Date.now())));
}, 30000);
const hoyGuardia = diaGuardia(Date.now() - 3 * 36e5); // el turno cambia a las 9:00
document.querySelectorAll<HTMLElement>('tr[data-fecha]').forEach((r) => r.classList.toggle('hoy', r.dataset.fecha === hoyGuardia));
void cargarIsla(raiz.dataset.isla ?? selIsla?.value ?? 'Tenerife');
