import { Location } from '@angular/common';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Apollo } from 'apollo-angular';
import { NEVER, of, throwError } from 'rxjs';
import { App } from './app';
import { crearAppConfig } from './app.config';
import { CONFIGURACION } from './core/config/configuracion';
import { Navegador } from './core/navegador';
import { Sesion } from './core/sesion/sesion';
import { contextoFalso, sesionFalsa } from './pruebas/sesion-falsa';
import { MENU } from './shell/menu';

const configuracion = {
  idpEmisor: 'https://auth.ejemplo.test/realms/sisventas',
  idpClienteId: 'sisventas-spa',
};
const VACIO = { total: 0, items: [] };
const apollo = { query: vi.fn(), subscribe: () => NEVER };
const navegador = { ir: vi.fn(), recargar: vi.fn() };
let sesion: ReturnType<typeof sesionFalsa>;

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined); // aviso de PrimeUI sin licencia
  sesion = sesionFalsa();
  apollo.query.mockReturnValue(of({ data: contextoFalso() }));
  TestBed.configureTestingModule({
    providers: [
      ...crearAppConfig(configuracion).providers,
      { provide: Sesion, useFactory: () => sesion },
      { provide: Apollo, useValue: apollo },
      { provide: Navegador, useValue: navegador },
    ],
  });
});

async function abrir(url: string): Promise<HTMLElement> {
  const vista = TestBed.createComponent(App);
  await TestBed.inject(Router).navigateByUrl(url);
  await vista.whenStable();
  return vista.nativeElement as HTMLElement;
}

async function asentar(): Promise<void> {
  await TestBed.inject(ApplicationRef).whenStable();
  TestBed.tick();
}

const h1 = (raiz: HTMLElement) => raiz.querySelector('h1')?.textContent;
const texto = (raiz: HTMLElement, selector: string) =>
  raiz.querySelector(selector)?.textContent.replace(/\s+/g, ' ').trim();

function pulsar(raiz: HTMLElement, etiqueta: string): void {
  const boton = [...raiz.querySelectorAll('button')].find((b) => b.textContent.includes(etiqueta));
  if (!boton) throw new Error(`sin botón "${etiqueta}"`);
  boton.click();
}

function seleccionar(raiz: HTMLElement, indice: number, valor: string): void {
  const select = raiz.querySelectorAll('header select')[indice] as HTMLSelectElement;
  select.value = valor;
  select.dispatchEvent(new Event('change'));
}

it('Inicio en el shell, con empresa, usuario, rol y establecimiento', async () => {
  const raiz = await abrir('/');
  expect(TestBed.inject(CONFIGURACION)).toEqual(configuracion);
  expect(h1(raiz)).toBe('Inicio');
  expect(raiz.querySelector('nav')?.textContent).toContain('Empresa A S.A.C. · RUC 20600000001');
  expect(texto(raiz, '.usuario')).toContain('Ana Muñoz');
  expect(texto(raiz, '.usuario')).toContain('Propietario');
  expect(texto(raiz, 'header')).toBe('Establecimiento: Tienda Centro');
  expect(raiz.querySelector('[aria-current]')).toBeNull();
  pulsar(raiz, 'Cerrar sesión');
  expect(sesion.salir).toHaveBeenCalled();
});

it.each(MENU.flatMap((grupo) => grupo.items))('$ruta abre $etiqueta', async (item) => {
  const data = { ...contextoFalso(), productos: VACIO, clientes: VACIO };
  apollo.query.mockReturnValue(of({ data }));
  const raiz = await abrir(item.ruta);
  expect(h1(raiz)).toBe(item.etiqueta);
  expect(raiz.querySelector('[aria-current=page]')?.textContent).toBe(item.etiqueta);
  expect(document.title).toBe(`${item.etiqueta} · SisVentas`);
});

it('sin permiso: 403, la URL pedida se conserva y el ítem no está en el menú', async () => {
  sesion = sesionFalsa(['almacenero']);
  const raiz = await abrir('/ventas/nueva');
  expect(h1(raiz)).toBe('No tienes permiso para ver esta página');
  expect(TestBed.inject(Location).path()).toBe('/ventas/nueva');
  expect(raiz.querySelector('nav a[href="/ventas/nueva"]')).toBeNull();
});

it.each([
  ['empresa-admin', true],
  ['cajero', false],
])('módulo apagado, %s: enlace a módulos %s', async (rol, enlace) => {
  sesion = sesionFalsa([rol]);
  apollo.query.mockReturnValue(of({ data: contextoFalso(['A'], ['caja']) }));
  const item = MENU.flatMap(({ items }) => items).find(({ modulo }) => modulo === 'caja');
  const raiz = await abrir(item?.ruta ?? '');
  expect(h1(raiz)).toBe('Módulo no habilitado');
  expect(raiz.querySelector('a[href="/configuracion/modulos"]') !== null).toBe(enlace);
});

it('varios establecimientos: elige antes de entrar, vuelve a su ruta y lo recuerda', async () => {
  const data = { ...contextoFalso(['Tienda Centro', 'Almacén Norte']), clientes: VACIO };
  apollo.query.mockReturnValue(of({ data }));
  const raiz = await abrir('/clientes');
  expect(h1(raiz)).toBe('¿En qué establecimiento estás?');
  pulsar(raiz, 'Almacén Norte');
  await asentar();
  expect(h1(raiz)).toBe('Clientes');
  expect(localStorage.getItem('sv.establecimiento.e1')).toBe('l2');
  expect(raiz.querySelector<HTMLSelectElement>('header select')?.value).toBe('l2');
  seleccionar(raiz, 0, 'l1');
  expect(localStorage.getItem('sv.establecimiento.e1')).toBe('l1');
});

it('un establecimiento recordado que ya no es suyo se vuelve a pedir', async () => {
  localStorage.setItem('sv.establecimiento.e1', 'l9');
  apollo.query.mockReturnValue(of({ data: contextoFalso(['A', 'B']) }));
  expect(h1(await abrir('/'))).toBe('¿En qué establecimiento estás?');
});

it('sin establecimientos entra con aviso (R569)', async () => {
  apollo.query.mockReturnValue(of({ data: contextoFalso([]) }));
  const raiz = await abrir('/');
  expect(h1(raiz)).toBe('Inicio');
  expect(texto(raiz, 'header')).toBe('Sin establecimiento asignado');
});

const DOS_EMPRESAS = [
  { id: 'e1', nombre: 'Empresa A' },
  { id: 'e2', nombre: 'Empresa B' },
];

it('varias empresas: elige antes de entrar', async () => {
  sesion.empresas.set(DOS_EMPRESAS);
  sesion.estado.set('elegir-empresa');
  const raiz = await abrir('/clientes');
  expect(h1(raiz)).toBe('¿En qué empresa vas a trabajar?');
  pulsar(raiz, 'Empresa B');
  expect(sesion.elegirEmpresa).toHaveBeenCalledWith('e2');
});

it('la franja cambia de empresa y avisa si cambió en otra pestaña (R57)', async () => {
  sesion.empresas.set(DOS_EMPRESAS);
  sesion.cambioExterno.set(true);
  const raiz = await abrir('/empresa'); // ya hay una activa: Inicio
  expect(h1(raiz)).toBe('Inicio');
  expect(texto(raiz, '.aviso')).toContain('Cambiaste de empresa en otra pestaña');
  pulsar(raiz, 'Entendido');
  await asentar();
  expect(raiz.querySelector('.aviso')).toBeNull();
  seleccionar(raiz, 0, 'e2');
  expect(sesion.elegirEmpresa).toHaveBeenCalledWith('e2');
});

it('sin empresa, o si no se pudieron consultar', async () => {
  sesion.estado.set('sin-empresa');
  const raiz = await abrir('/');
  expect(h1(raiz)).toBe('Tu cuenta no tiene una empresa');
  sesion.estado.set('elegir-empresa');
  sesion.empresas.set(null);
  await asentar();
  expect(h1(raiz)).toBe('No se pudieron cargar tus empresas');
  pulsar(raiz, 'Reintentar');
  expect(sesion.cargarEmpresas).toHaveBeenCalled();
});

it('si el contexto falla, se puede reintentar', async () => {
  apollo.query.mockReturnValue(throwError(() => new Error('x')));
  const raiz = await abrir('/clientes');
  expect(h1(raiz)).toBe('No se pudo cargar tu empresa');
  expect(TestBed.inject(Location).path()).toBe('/clientes');
  pulsar(raiz, 'Reintentar');
  expect(navegador.recargar).toHaveBeenCalled();
});

it('perfil: la contraseña se cambia en Keycloak', async () => {
  const raiz = await abrir('/perfil');
  expect(texto(raiz, 'dl')).toContain('ana@a.test');
  expect(raiz.querySelector('sv-perfil a')?.getAttribute('href')).toBe(
    `${configuracion.idpEmisor}/account/account-security/signing-in`,
  );
});

it.each([
  ['/no-existe', 'Página no encontrada', true],
  ['/sin-permiso', 'No tienes permiso para ver esta página', true],
  ['/modulo-no-habilitado', 'Módulo no habilitado', true],
  ['/sesion-expirada', 'Tu sesión expiró', false],
])('%s: "%s"', async (url, titulo, conMenu) => {
  const raiz = await abrir(url);
  expect(h1(raiz)).toBe(titulo);
  expect(raiz.querySelector('nav') !== null).toBe(conMenu);
  expect(raiz.querySelector('section a')?.textContent).toBe(conMenu ? 'Ir a Inicio' : 'Ingresar');
});
