import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { App } from './app';
import { crearAppConfig } from './app.config';
import { CONFIGURACION } from './core/config/configuracion';
import { ContextoShell } from './shell/contexto-shell';
import { MENU } from './shell/menu';

const configuracion = {
  idpEmisor: 'https://auth.ejemplo.test/realms/sisventas',
  idpClienteId: 'sisventas-spa',
};

describe('App', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined); // aviso de PrimeUI sin licencia
    TestBed.configureTestingModule({ providers: crearAppConfig(configuracion).providers });
  });

  async function abrir(url: string): Promise<HTMLElement> {
    const vista = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl(url);
    await vista.whenStable();
    return vista.nativeElement as HTMLElement;
  }

  it('expone la configuración y muestra Inicio en el shell', async () => {
    const raiz = await abrir('/');
    expect(TestBed.inject(CONFIGURACION)).toEqual(configuracion);
    expect(raiz.querySelector('h1')?.textContent).toBe('Inicio');
    expect(raiz.querySelector('nav')?.textContent).toContain('[RAZÓN SOCIAL]');
    expect(raiz.querySelector('[aria-current]')).toBeNull();
  });

  it.each(MENU.flatMap((grupo) => grupo.items))('$ruta abre $etiqueta', async (item) => {
    const raiz = await abrir(item.ruta);
    expect(raiz.querySelector('h1')?.textContent).toBe(item.etiqueta);
    expect(raiz.querySelector('[aria-current=page]')?.textContent).toBe(item.etiqueta);
    expect(document.title).toBe(`${item.etiqueta} · SisVentas`);
  });

  it('la franja aparece con el establecimiento', async () => {
    const raiz = await abrir('/');
    expect(raiz.querySelector('.cuerpo header')).toBeNull();
    TestBed.inject(ContextoShell).establecimiento.set('Tienda Centro');
    await TestBed.inject(ApplicationRef).whenStable();
    TestBed.tick();
    expect(raiz.querySelector('.cuerpo header')?.textContent).toContain('Tienda Centro');
  });

  it.each([
    ['/no-existe', 'Página no encontrada', true],
    ['/sin-permiso', 'No tienes permiso para ver esta página', true],
    ['/modulo-no-habilitado', 'Módulo no habilitado', true],
    ['/sesion-expirada', 'Tu sesión expiró', false],
  ])('%s: "%s"', async (url, titulo, conMenu) => {
    const raiz = await abrir(url);
    expect(raiz.querySelector('h1')?.textContent).toBe(titulo);
    expect(raiz.querySelector('nav') !== null).toBe(conMenu);
    expect(raiz.querySelector('section a')?.textContent).toBe(conMenu ? 'Ir a Inicio' : 'Ingresar');
  });
});
