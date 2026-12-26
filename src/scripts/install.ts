interface AvisoInstalar extends Event { prompt(): Promise<unknown> }
const DIAS = 30, caja = document.getElementById('instalar')!, si = document.getElementById('instalar-si')!, texto = document.getElementById('instalar-texto')!;
const movil = matchMedia('(pointer: coarse)').matches, instalada = matchMedia('(display-mode: standalone)').matches || 'standalone' in navigator && navigator.standalone === true;
let cerrado = 0, evento: AvisoInstalar | null = null;
try { cerrado = Number(localStorage.getItem('instalar')) || 0; } catch {}
const mostrar = (t: string) => { texto.textContent = t; caja.hidden = false; };
const cerrar = () => { caja.hidden = true; try { localStorage.setItem('instalar', String(Date.now())); } catch {} };
if (movil && !instalada && Date.now() - cerrado > DIAS * 864e5) {
  // iPhone y iPad no dejan abrir la instalación desde la web: solo se puede explicar
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) mostrar('Tenla a mano: pulsa Compartir y «Añadir a pantalla de inicio».');
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); evento = e as AvisoInstalar; si.hidden = false; mostrar('Añádela a tu pantalla de inicio. Funciona sin conexión.'); });
}
si.onclick = () => { void evento?.prompt(); cerrar(); };
document.getElementById('instalar-no')!.onclick = cerrar;
addEventListener('appinstalled', cerrar);
