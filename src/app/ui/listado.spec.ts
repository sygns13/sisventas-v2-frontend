import { ChangeDetectionStrategy, Component, linkedSignal, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Buscador } from './buscador';
import { Celda, TablaPaginada } from './tabla-paginada';

@Component({
  imports: [Buscador, Celda, TablaPaginada],
  template: `
    <sv-buscador [(busqueda)]="busqueda" />
    <sv-tabla-paginada
      etiqueta="Productos"
      [columnas]="columnas"
      [filas]="filas()"
      [total]="total()"
      [tamano]="2"
      [cargando]="cargando()"
      [(pagina)]="pagina"
    >
      <ng-template svCelda="nombre" let-fila
        ><b>{{ fila.nombre }}</b></ng-template
      >
    </sv-tabla-paginada>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Anfitrion {
  readonly columnas = [
    { clave: 'codigo', titulo: 'Código' },
    { clave: 'nombre', titulo: 'Nombre' },
  ];
  readonly filas = signal([{ codigo: 'A1', nombre: 'Papel' }]);
  readonly total = signal(3);
  readonly cargando = signal(false);
  readonly busqueda = signal('');
  readonly pagina = linkedSignal({ source: this.busqueda, computation: () => 0 });
}

describe('listado', () => {
  let vista: ComponentFixture<Anfitrion>;
  let raiz: HTMLElement;

  beforeEach(async () => {
    vista = TestBed.createComponent(Anfitrion);
    raiz = vista.nativeElement as HTMLElement;
    await vista.whenStable();
  });

  const boton = (texto: string) =>
    [...raiz.querySelectorAll('button')].find((b) => b.textContent.trim() === texto);

  it('dibuja las celdas con plantilla o con el valor', () => {
    const celdas = [...raiz.querySelectorAll('td')].map((td) => td.innerHTML.trim());
    expect(celdas[0]).toContain('A1');
    expect(celdas[1]).toContain('<b>Papel</b>');
  });

  it('pagina entre la primera y la última', async () => {
    expect(raiz.textContent).toContain('1–2 de 3');
    expect(boton('Anterior')?.disabled).toBe(true);
    boton('Siguiente')?.click();
    await vista.whenStable();
    expect(vista.componentInstance.pagina()).toBe(1);
    expect(raiz.textContent).toContain('3–3 de 3');
    expect(boton('Siguiente')?.disabled).toBe(true);
    boton('Anterior')?.click();
    expect(vista.componentInstance.pagina()).toBe(0);
  });

  it('distingue cargando de vacío y no pagina sin resultados', async () => {
    const { filas, total, cargando } = vista.componentInstance;
    filas.set([]);
    total.set(0);
    cargando.set(true);
    await vista.whenStable();
    expect(raiz.textContent).toContain('Cargando…');
    cargando.set(false);
    await vista.whenStable();
    expect(raiz.textContent).toContain('No hay resultados.');
    expect(raiz.querySelector('nav')).toBeNull();
  });

  it('busca una sola vez al dejar de escribir, o ya con Enter, y vuelve a la primera página', async () => {
    vi.useFakeTimers();
    try {
      const { busqueda, pagina } = vista.componentInstance;
      const campo = raiz.getElementsByTagName('input')[0] ?? new HTMLInputElement();
      pagina.set(1);
      for (const texto of ['p', 'pa', ' papel ']) {
        campo.value = texto;
        campo.dispatchEvent(new Event('input'));
        await vi.advanceTimersByTimeAsync(100);
      }
      expect(busqueda()).toBe('');
      await vi.advanceTimersByTimeAsync(300);
      expect(busqueda()).toBe('papel');
      expect(pagina()).toBe(0);
      campo.value = 'x';
      campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      await vi.advanceTimersByTimeAsync(0);
      expect(busqueda()).toBe('x');
    } finally {
      vi.useRealTimers();
    }
  });
});
