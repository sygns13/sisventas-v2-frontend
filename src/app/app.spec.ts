import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { App } from './app';
import { crearAppConfig } from './app.config';
import { CONFIGURACION } from './core/config/configuracion';

const configuracion = {
  idpEmisor: 'https://auth.ejemplo.test/realms/sisventas',
  idpClienteId: 'sisventas-spa',
};

describe('App', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined); // aviso de PrimeUI sin licencia
    TestBed.configureTestingModule({ providers: crearAppConfig(configuracion).providers });
  });

  it('expone la configuración y muestra Inicio en /', async () => {
    const vista = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/');
    await vista.whenStable();
    expect(TestBed.inject(CONFIGURACION)).toEqual(configuracion);
    expect((vista.nativeElement as HTMLElement).querySelector('h1')?.textContent).toBe('SisVentas');
  });

  it('lleva una ruta desconocida a /', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/no-existe');
    expect(router.url).toBe('/');
  });
});
