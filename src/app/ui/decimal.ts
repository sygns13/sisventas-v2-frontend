/** Importes y cantidades como texto decimal, nunca `number` (ADR-013). */

const MAX_ENTEROS = 12; // numeric(14,2) y numeric(18,6)
const ESCALA = 6;

const SIMPLE = /^(\d+)(?:\.(\d*))?$/;
const CON_MILES = /^(\d{1,3}(?:,\d{3})+)(?:\.(\d*))?$/;
const CANONICO = /^(-?)(\d+)(?:\.(\d+))?$/;

export type Lectura =
  | { readonly valor: string; readonly error?: undefined }
  | { readonly valor?: undefined; readonly error: string };

/**
 * Interpreta lo que escribe o pega el usuario. La coma solo vale como separador de miles bien puesto: "1,234.50" es
 * 1234.50 y "1,50" es un error, nunca 150 (N3).
 */
export function leerDecimal(texto: string, decimales: number): Lectura {
  const limpio = texto.trim();
  if (limpio === '') return { valor: '' };
  if (limpio.startsWith('-')) {
    return { error: 'No puede ser negativo.' };
  }
  const partes = SIMPLE.exec(limpio) ?? CON_MILES.exec(limpio);
  if (!partes) {
    return {
      error: /^[\d.,]+$/.test(limpio)
        ? 'Usa el punto para los decimales, por ejemplo 1234.50.'
        : 'Escribe solo números, por ejemplo 1234.50.',
    };
  }
  const entero = (partes[1] ?? '').replaceAll(',', '').replace(/^0+(?=\d)/, '');
  let fraccion = partes[2] ?? '';
  // Los ceros sobrantes no cambian el valor: la API devuelve "92.000000"
  while (fraccion.length > decimales && fraccion.endsWith('0')) fraccion = fraccion.slice(0, -1);
  if (fraccion.length > decimales) {
    return {
      error: decimales === 0 ? 'No admite decimales.' : `Máximo ${decimales} decimales.`,
    };
  }
  if (entero.length > MAX_ENTEROS) return { error: `Máximo ${MAX_ENTEROS} dígitos enteros.` };
  return { valor: fraccion === '' ? entero : `${entero}.${fraccion}` };
}

/** "1234.5" → "1,234.50" (es-PE). Lo que no es un decimal se devuelve igual. */
export function formatearDecimal(valor: string, minimoDecimales = 0): string {
  const partes = CANONICO.exec(valor);
  if (!partes) return valor;
  const entero = (partes[2] ?? '').replace(/\B(?=(\d{3})+$)/g, ',');
  const fraccion = (partes[3] ?? '').replace(/0+$/, '').padEnd(minimoDecimales, '0');
  return `${partes[1] ?? ''}${entero}${fraccion === '' ? '' : `.${fraccion}`}`;
}

/** "2416.88" → "S/ 2,416.88"; "-118" → "− S/ 118.00"; sin importe válido, "—" (nunca "NaN"). */
export function formatearImporte(valor: string | null | undefined): string {
  if (valor == null || !CANONICO.test(valor)) return '—';
  const importe = `S/\u00a0${formatearDecimal(valor.replace('-', ''), 2)}`;
  return valor.startsWith('-') ? `−\u00a0${importe}` : importe;
}

/** HALF_UP a `decimales`, solo para mostrar: un precio de 6 decimales se ve como "S/ 84.75". */
export function redondearDecimal(valor: string, decimales: number): string {
  const escalado = escalar(valor);
  if (escalado === null) return valor;
  const paso = 10n ** BigInt(ESCALA - decimales);
  const absoluto = escalado < 0n ? -escalado : escalado;
  return desescalar(((absoluto + paso / 2n) / paso) * paso * (escalado < 0n ? -1n : 1n));
}

/**
 * a − b exacto; null si alguno no es un decimal (N5). Con un campo que tiene error ("12.345" en un importe), pasar ''.
 */
export function restarDecimales(a: string, b: string): string | null {
  const x = escalar(a);
  const y = escalar(b);
  if (x === null || y === null) return null;
  return desescalar(x - y);
}

/** Suma exacta; lo que no es un decimal no cuenta. */
export function sumarDecimales(valores: readonly string[]): string {
  return desescalar(valores.reduce((suma, valor) => suma + (escalar(valor) ?? 0n), 0n));
}

function desescalar(valor: bigint): string {
  const digitos = (valor < 0n ? -valor : valor).toString().padStart(ESCALA + 1, '0');
  const fraccion = digitos.slice(-ESCALA).replace(/0+$/, '');
  return `${valor < 0n ? '-' : ''}${digitos.slice(0, -ESCALA)}${fraccion === '' ? '' : `.${fraccion}`}`;
}

function escalar(valor: string): bigint | null {
  const partes = CANONICO.exec(valor);
  const fraccion = partes?.[3] ?? '';
  if (!partes || fraccion.length > ESCALA) return null;
  return BigInt(`${partes[1] ?? ''}${partes[2] ?? ''}${fraccion.padEnd(ESCALA, '0')}`);
}
