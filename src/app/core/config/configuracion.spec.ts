import { cargarConfiguracion, validarConfiguracion } from './configuracion';

const valida = {
  idpEmisor: 'https://auth.ejemplo.test/realms/sisventas',
  idpClienteId: 'sisventas-spa',
};

describe('configuracion', () => {
  it('acepta la configuración mínima y descarta campos desconocidos', () => {
    expect(validarConfiguracion({ ...valida, otro: 1 })).toEqual(valida);
  });

  it('trata la licencia vacía como ausente', () => {
    expect(validarConfiguracion({ ...valida, primengLicencia: '' })).toEqual(valida);
    expect(validarConfiguracion({ ...valida, primengLicencia: 'x' }).primengLicencia).toBe('x');
  });

  it.each([
    ['null', null, 'no es un objeto'],
    ['sin emisor', { idpClienteId: 'a' }, 'idpEmisor'],
    ['sin cliente', { idpEmisor: valida.idpEmisor }, 'idpClienteId'],
    ['emisor sin https', { ...valida, idpEmisor: 'http://auth' }, 'https'],
    ['licencia que no es texto', { ...valida, primengLicencia: 5 }, 'primengLicencia'],
  ])('rechaza %s', (_caso, datos, mensaje) => {
    expect(() => validarConfiguracion(datos)).toThrow(mensaje);
  });

  it('lee /config.json sin caché y con plazo', async () => {
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(Response.json(valida));
    await expect(cargarConfiguracion(buscar)).resolves.toEqual(valida);
    const [ruta, opciones] = buscar.mock.calls[0] ?? [];
    expect(ruta).toBe('/config.json');
    expect(opciones?.cache).toBe('no-store');
    expect(opciones?.signal).toBeInstanceOf(AbortSignal);
  });

  it('falla si /config.json no responde 200', async () => {
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 404 }));
    await expect(cargarConfiguracion(buscar)).rejects.toThrow('404');
  });
});
