import type { TipoChip } from '../../ui/chip-estado';
import { formatearImporte } from '../../ui/decimal';
import type { Cliente } from './cliente.formulario';
import { DNI, RUC } from './documento';

type Condicion = Cliente['condicionSunat'];
type Credito = Pick<Cliente['credito'], 'linea' | 'usado' | 'motivoBloqueo'>;

const CONDICIONES: Record<Condicion, { readonly texto: string; readonly tipo: TipoChip }> = {
  HABIDO: { texto: 'Habido', tipo: 'ok' },
  NO_HABIDO: { texto: 'No habido', tipo: 'advertencia' },
  NO_APLICA: { texto: 'No aplica', tipo: 'neutro' },
  // También cuando el padrón da otra condición (R392): no es "sin consultar"
  DESCONOCIDO: { texto: 'Desconocida', tipo: 'neutro' },
};

export const condicion = (valor: Condicion) => CONDICIONES[valor];

/** "Activo · Habido"; el estado llega en mayúsculas. */
export function contribuyente(valor: Condicion, estado: string | null): string {
  const texto = CONDICIONES[valor].texto;
  return estado ? `${estado.charAt(0)}${estado.slice(1).toLowerCase()} · ${texto}` : texto;
}

/** Chip del detalle: un DNI no tiene condición en el padrón. */
export const chipDetalle = (c: Cliente) => ({
  tipo: CONDICIONES[c.condicionSunat].tipo,
  texto:
    c.tipoDocumento.codigo === RUC
      ? contribuyente(c.condicionSunat, c.estadoContribuyente)
      : c.tipoDocumento.codigo === DNI
        ? 'Persona natural'
        : CONDICIONES[c.condicionSunat].texto,
});

export const documento = (
  c: Pick<Cliente, 'tipoDocumento' | 'numeroDocumento'> & { readonly esClientesVarios: boolean },
) => (c.esClientesVarios ? 'Sin documento' : `${c.tipoDocumento.abreviatura} ${c.numeroDocumento}`);

export const esCero = (importe: string) => /^0+(\.0*)?$/.test(importe);

/** "Solo contado" es no tener línea, aunque haya además otro motivo de bloqueo. */
export function estadoCredito({
  linea,
  motivoBloqueo,
}: Credito): 'contado' | 'bloqueado' | 'libre' {
  if (esCero(linea)) return 'contado';
  return motivoBloqueo ? 'bloqueado' : 'libre';
}

/** Ancho de la barra, solo para dibujar. */
export const porcentajeUsado = ({ linea, usado }: Credito) =>
  Math.min(100, (Number(usado) / Number(linea)) * 100);

export function notaCredito(credito: Credito): string {
  const deuda = esCero(credito.usado) ? '' : ` Usado: ${formatearImporte(credito.usado)}.`;
  switch (estadoCredito(credito)) {
    case 'contado':
      return `Sin línea de crédito: solo ventas al contado.${deuda}`;
    case 'bloqueado': {
      const linea = `Línea de ${formatearImporte(credito.linea)} bloqueada`;
      return credito.motivoBloqueo === 'NO_HABIDO'
        ? `${linea} mientras figure como no habido en SUNAT.${deuda}`
        : `${linea} por un usuario.${deuda}`;
    }
    case 'libre':
      return '';
  }
}
