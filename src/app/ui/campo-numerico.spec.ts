import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Campo } from './campo';
import { CampoNumerico } from './campo-numerico';

@Component({
  imports: [ReactiveFormsModule, Campo, CampoNumerico],
  template: `
    <sv-campo etiqueta="Importe" ayuda="En soles">
      <sv-campo-numerico [formControl]="importe" />
    </sv-campo>
    <sv-campo etiqueta="Cantidad">
      <sv-campo-numerico tipo="cantidad" mayorQueCero [formControl]="cantidad" />
    </sv-campo>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Anfitrion {
  readonly importe = new FormControl<string | null>('1234.5');
  readonly cantidad = new FormControl<string | null>('0');
}

describe('CampoNumerico', () => {
  let vista: ComponentFixture<Anfitrion>;
  let importe: HTMLInputElement;
  let cantidad: HTMLInputElement;

  beforeEach(async () => {
    vista = TestBed.createComponent(Anfitrion);
    await vista.whenStable();
    const raiz = vista.nativeElement as HTMLElement;
    [importe, cantidad] = raiz.querySelectorAll('input') as unknown as [
      HTMLInputElement,
      HTMLInputElement,
    ];
  });

  async function escribir(campo: HTMLInputElement, texto: string): Promise<void> {
    campo.dispatchEvent(new Event('focus'));
    campo.value = texto;
    campo.dispatchEvent(new Event('input'));
    await vista.whenStable();
  }

  it.each(['12.345', '12a', '1,50', '-5', '1e3'])(
    'con %j muestra y entrega el mismo texto, con error',
    async (texto) => {
      const { importe: control } = vista.componentInstance;
      await escribir(importe, texto);
      expect(control.value).toBe(texto);
      expect(control.hasError('numerico')).toBe(true);
      importe.dispatchEvent(new Event('blur'));
      await vista.whenStable();
      expect(importe.value).toBe(texto);
    },
  );

  it('entrega texto decimal sin miles y da formato al salir', async () => {
    expect(importe.value).toBe('1,234.50');
    importe.dispatchEvent(new Event('focus'));
    expect(importe.value).toBe('1234.50');
    await escribir(importe, '9,876.5');
    expect(vista.componentInstance.importe.value).toBe('9876.5');
    importe.dispatchEvent(new Event('blur'));
    await vista.whenStable();
    expect(importe.value).toBe('9,876.50');
    expect(vista.componentInstance.importe.touched).toBe(true);
  });

  it('valida también lo que asigna el código, y admite null y deshabilitar', async () => {
    const { importe: control } = vista.componentInstance;
    control.setValue('NaN');
    expect(control.invalid).toBe(true);
    control.setValue(null);
    expect(control.valid).toBe(true);
    control.disable();
    await vista.whenStable();
    expect(importe.value).toBe('');
    expect(importe.disabled).toBe(true);
  });

  it('una cantidad admite 6 decimales y puede exigir que sea mayor que cero', async () => {
    const { cantidad: control } = vista.componentInstance;
    expect(control.hasError('mayorQueCero')).toBe(true);
    await escribir(cantidad, '0.000001');
    expect(control.valid).toBe(true);
  });

  it('sv-campo enlaza etiqueta, ayuda y error con el input', async () => {
    const etiqueta = importe.closest('sv-campo')?.querySelector('label');
    expect(etiqueta?.htmlFor).toBe(importe.id);
    expect(importe.getAttribute('aria-describedby')).toBe(`${importe.id}-ayuda`);
    await escribir(importe, 'x');
    expect(importe.getAttribute('aria-describedby')).toBe(
      `${importe.id}-ayuda ${importe.id}-error`,
    );
    expect(importe.getAttribute('aria-invalid')).toBe('true');
    // El cero solo se avisa al salir: "0" es el comienzo de "0.5"
    await escribir(cantidad, '0');
    expect(cantidad.getAttribute('aria-invalid')).toBe('false');
    cantidad.dispatchEvent(new Event('blur'));
    await vista.whenStable();
    expect(cantidad.getAttribute('aria-invalid')).toBe('true');
  });
});
