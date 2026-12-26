// Todo se calcula en hora canaria, aunque el dispositivo esté en otra zona horaria.
const TZ = 'Atlantic/Canary';
const fDia = new Intl.DateTimeFormat('en-CA', { timeZone: TZ });
const fHora = new Intl.DateTimeFormat('es', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hourCycle: 'h23' });
const fLargo = new Intl.DateTimeFormat('es', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });
const fCorto = new Intl.DateTimeFormat('es', { timeZone: 'UTC', weekday: 'short', day: 'numeric' });
const fSello = new Intl.DateTimeFormat('es', { timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', hourCycle: 'h23' });
const fBreve = new Intl.DateTimeFormat('es', { timeZone: TZ, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hourCycle: 'h23' });

export const dia = (t: number) => fDia.format(t);
export const sumar = (d: string, n: number) => new Date(Date.parse(d + 'T12:00Z') + n * 864e5).toISOString().slice(0, 10);
export const hora = (t: number) => fHora.format(t).replace(/^0(\d)/, '$1');
export const largo = (d: string) => fLargo.format(Date.parse(d + 'T12:00Z'));
export const corto = (d: string) => fCorto.format(Date.parse(d + 'T12:00Z'));
export const selloBreve = (t: number) => fBreve.format(t);
export const sello = (t: number) => fSello.format(t);
/** Día de guardia: lo que empieza de madrugada pertenece al turno de la víspera. */
export const diaGuardia = (i: number) => dia(i - 6 * 36e5);
const fHace = new Intl.RelativeTimeFormat('es');
/** Tiempo transcurrido, siempre redondeado hacia abajo: «hace 40 segundos», «hace 3 horas». */
export function hace(t: number, ahora: number) {
  const s = Math.max(1, Math.floor((ahora - t) / 1000));
  const [n, u] = s < 60 ? [s, 'second'] as const : s < 3600 ? [s / 60, 'minute'] as const : s < 48 * 3600 ? [s / 3600, 'hour'] as const : [s / 86400, 'day'] as const;
  return fHace.format(-Math.floor(n), u);
}
