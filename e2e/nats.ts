import { randomUUID } from 'node:crypto';
import { connect } from 'node:net';
import { EMPRESA_B, variable } from './keycloak';

// Publica en el NATS del stack los eventos de servicios que aún no existen (Ventas, 09; Facturación, 11), cada uno con su
// usuario. Requiere el puerto publicado (SV_PUBLICAR_PUERTOS=1).

const CONTEXTO = { ventas: 'VENTAS', facturacion: 'FACTURACION' } as const;

/** UUIDv7: el sobre no admite otros. */
export function uuid7(): string {
  const ms = Date.now().toString(16).padStart(12, '0');
  return `${ms.slice(0, 8)}-${ms.slice(8)}-7${randomUUID().slice(15)}`;
}

/** Evento v1 de la empresa B, con el sobre de los contratos; espera a que JetStream lo guarde. Uno con `version` ya vista se ignora. */
export async function publicar(
  contexto: keyof typeof CONTEXTO,
  evento: string,
  agregado: string,
  version: number,
  data: object,
): Promise<void> {
  const id = uuid7();
  const sobre = JSON.stringify({
    specversion: '1.0',
    id,
    source: `/sisventas/${contexto}`,
    type: `pe.sisventas.${contexto}.${evento}.v1`,
    subject: agregado,
    time: new Date().toISOString(),
    datacontenttype: 'application/json',
    tenantid: EMPRESA_B,
    correlationid: uuid7(),
    traceparent: `00-${randomUUID().replaceAll('-', '')}-00f067aa0ba902b7-01`,
    aggregateversion: version,
    data,
  });
  const asunto = `sv.${contexto}.${evento.replace(/(?!^)([A-Z])/g, '_$1').toLowerCase()}.v1`;
  const cabeceras = `NATS/1.0\r\nNats-Msg-Id: ${id}\r\n\r\n`;
  const largo = Buffer.byteLength(cabeceras);
  const total = largo + Buffer.byteLength(sobre);
  const respuesta = `_INBOX.${id}`;

  await new Promise<void>((listo, fallo) => {
    const conexion = connect(Number(process.env.SV_NATS_PORT ?? 54222), '127.0.0.1');
    let recibido = '';
    conexion.setTimeout(10_000, () => conexion.destroy(new Error(`NATS no confirmó ${evento}`)));
    conexion.on('error', fallo);
    conexion.on('connect', () => {
      const acceso = {
        user: contexto,
        pass: variable(`SV_NATS_${CONTEXTO[contexto]}_PASSWORD`),
        verbose: false,
        headers: true,
      };
      conexion.write(
        `CONNECT ${JSON.stringify(acceso)}\r\nSUB ${respuesta} 1\r\n` +
          `HPUB ${asunto} ${respuesta} ${largo} ${total}\r\n${cabeceras}${sobre}\r\n`,
      );
    });
    conexion.on('data', (trozo) => {
      recibido += trozo.toString();
      const error = /-ERR .*|"error":.*|^HMSG .*/m.exec(recibido);
      if (error) conexion.destroy(new Error(`NATS rechazó ${evento}: ${error[0]}`));
      else if (/"seq":\d+/.test(recibido)) {
        conexion.end();
        listo();
      }
    });
  });
}
