/** Fechas del negocio en America/Lima, como texto AAAA-MM-DD (ADR-012). Perú no tiene horario de verano. */

const LIMA = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Lima',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Fecha en Lima de un instante. */
export function fechaEnLima(instante: string | Date = new Date()): string {
  return LIMA.format(new Date(instante));
}

/** Instante en que empieza ese día en Lima. */
export function inicioDelDia(fecha: string): string {
  return `${fecha}T00:00:00-05:00`;
}

export function sumarDias(fecha: string, dias: number): string {
  const dia = new Date(`${fecha}T00:00:00Z`);
  dia.setUTCDate(dia.getUTCDate() + dias);
  return dia.toISOString().slice(0, 10);
}

/** "2026-12-31" → "31/12/2026"; sin fecha, vacío. */
export function fechaLarga(fecha: string | null | undefined): string {
  return fecha ? fecha.split('-').reverse().join('/') : '';
}

/** "01/11 – 31/12"; con el año si alguna no es del año en curso o el siguiente. */
export function periodo(desde: string, hasta: string, hoy = fechaEnLima()): string {
  const anio = Number(hoy.slice(0, 4));
  const cerca = [desde, hasta].every((f) => [anio, anio + 1].includes(Number(f.slice(0, 4))));
  const texto = (f: string) => (cerca ? fechaLarga(f).slice(0, 5) : fechaLarga(f));
  return `${texto(desde)}\u00a0–\u00a0${texto(hasta)}`;
}

const HORA_LIMA = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'America/Lima',
  hour: '2-digit',
  minute: '2-digit',
});

/** Hora en Lima de un instante: "14:05". */
export function horaEnLima(instante: string): string {
  return HORA_LIMA.format(new Date(instante));
}

/** "30/12/2026 14:05", en Lima. */
export function fechaHora(instante: string): string {
  return `${fechaLarga(fechaEnLima(instante))} ${horaEnLima(instante)}`;
}
