// «hace 3 horas» en lugar de una hora suelta, que se confundía con un reloj parado.
import { hace } from '../lib/time';

const el = document.getElementById('actualizado');
export function actualizado(t?: number | null) {
  if (!el) return;
  if (t) el.setAttribute('datetime', new Date(t).toISOString());
  el.textContent = hace(Date.parse(el.getAttribute('datetime')!), Date.now());
}
actualizado();
setInterval(() => actualizado(), 10000);
document.addEventListener('visibilitychange', () => actualizado());
