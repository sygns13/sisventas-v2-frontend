/** Lo que el SPA usa del access token (02-identidad design §2.1). La firma la verifica el servidor. */
export interface Claims {
  readonly sub: string;
  readonly nombre: string;
  readonly correo: string;
  /** platform-admin: sin empresa ni pantallas en esta entrega. */
  readonly plataforma: boolean;
  /** tenant_id del claim `tenant`: uno solo cuando ya hay empresa activa (IDN-R1). */
  readonly empresas: readonly string[];
  /** Roles en la empresa activa. */
  readonly roles: readonly string[];
  readonly vidaMs: number;
}

interface Carga {
  readonly sub: string;
  readonly iat: number;
  readonly exp: number;
  readonly name?: string;
  readonly email?: string;
  readonly roles?: readonly string[];
  readonly tenant?: Readonly<
    Record<
      string,
      { readonly resource_access?: Readonly<Record<string, { readonly roles?: string[] }>> }
    >
  >;
}

export function leerClaims(token: string): Claims {
  const segmento = (token.split('.')[1] ?? '').replace(/-/g, '+').replace(/_/g, '/');
  const bytes = Uint8Array.from(atob(segmento), (c) => c.charCodeAt(0));
  const carga = JSON.parse(new TextDecoder().decode(bytes)) as Carga;
  const empresas = Object.entries(carga.tenant ?? {});
  const activa = empresas.length === 1 ? empresas[0]?.[1] : undefined;
  return {
    sub: carga.sub,
    nombre: carga.name ?? carga.email ?? '',
    correo: carga.email ?? '',
    plataforma: carga.roles?.includes('platform-admin') ?? false,
    empresas: empresas.map(([id]) => id),
    roles: activa?.resource_access?.['sisventas-api']?.roles ?? [],
    vidaMs: (carga.exp - carga.iat) * 1000,
  };
}
