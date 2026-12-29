import { TestBed } from '@angular/core/testing';
import { ResumenProblema } from './resumen-problema';
import { TarjetaTotales } from './tarjeta-totales';

it('ResumenProblema muestra título, detalle y errores sueltos', async () => {
  const vista = TestBed.createComponent(ResumenProblema);
  const raiz = vista.nativeElement as HTMLElement;
  await vista.whenStable();
  expect(raiz.querySelector('[role=alert]')).toBeNull();
  vista.componentRef.setInput('problema', { detail: 'La caja está cerrada.' });
  vista.componentRef.setInput('sueltos', ['Falta la serie.']);
  await vista.whenStable();
  const aviso = raiz.querySelector('[role=alert]')?.textContent;
  expect(aviso).toContain('No se pudo completar la operación');
  expect(aviso).toContain('La caja está cerrada.');
  expect(aviso).toContain('Falta la serie.');
});

it('TarjetaTotales da formato a los importes', async () => {
  const vista = TestBed.createComponent(TarjetaTotales);
  vista.componentRef.setInput('titulo', 'Boleta');
  vista.componentRef.setInput('lineas', [
    { etiqueta: 'Descuentos', importe: '-123.8', descuento: true },
  ]);
  vista.componentRef.setInput('total', null);
  await vista.whenStable();
  const raiz = vista.nativeElement as HTMLElement;
  expect(raiz.querySelector('dd.descuento')?.textContent).toBe('−\u00a0S/\u00a0123.80');
  expect(raiz.querySelector('strong')?.textContent).toBe('—');
});
