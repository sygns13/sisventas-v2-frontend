import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  forwardRef,
  input,
  signal,
} from '@angular/core';
import {
  AbstractControl,
  ControlValueAccessor,
  NG_VALIDATORS,
  NG_VALUE_ACCESSOR,
  ValidationErrors,
  Validator,
} from '@angular/forms';
import { InputText } from 'primeng/inputtext';
import { formatearDecimal, leerDecimal } from './decimal';

/**
 * Importe (S/, 2 decimales) o cantidad (hasta 6). El control recibe texto decimal ("1234.50"); si lo escrito no es
 * válido, recibe ese mismo texto y un error: nunca se ve un valor y se envía otro (N2 a N5).
 */
@Component({
  selector: 'sv-campo-numerico',
  imports: [InputText],
  template: `
    @if (tipo() === 'importe') {
      <span class="simbolo" aria-hidden="true">S/</span>
    }
    <input
      #campo
      pInputText
      type="text"
      inputmode="decimal"
      autocomplete="off"
      [class.con-simbolo]="tipo() === 'importe'"
      [value]="texto()"
      [disabled]="deshabilitado()"
      (input)="escribir(campo.value)"
      (focus)="editar(campo)"
      (blur)="salir()"
    />
  `,
  styles: `
    :host {
      display: block;
      position: relative;
    }
    input {
      width: 100%;
      box-sizing: border-box;
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
    .con-simbolo {
      padding-left: 40px;
    }
    .simbolo {
      position: absolute;
      left: 14px;
      top: 50%;
      translate: 0 -50%;
      font-size: 15px;
      color: var(--sv-texto-3);
      pointer-events: none;
    }
  `,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => CampoNumerico), multi: true },
    { provide: NG_VALIDATORS, useExisting: forwardRef(() => CampoNumerico), multi: true },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CampoNumerico implements ControlValueAccessor, Validator {
  readonly tipo = input<'importe' | 'cantidad'>('importe');
  /** Máximo de decimales; por defecto, 2 en importes y 6 en cantidades (ADR-013). */
  readonly decimales = input<number>();
  readonly mayorQueCero = input(false, { transform: booleanAttribute });

  protected readonly texto = signal('');
  protected readonly deshabilitado = signal(false);
  private readonly maximo = computed(() => this.decimales() ?? (this.tipo() === 'importe' ? 2 : 6));
  private readonly minimo = computed(() => (this.tipo() === 'importe' ? 2 : 0));
  private avisarCambio: (valor: string) => void = () => undefined;
  private avisarSalida: () => void = () => undefined;

  writeValue(valor: string | null): void {
    this.texto.set(this.formatear(valor ?? ''));
  }

  registerOnChange(aviso: (valor: string) => void): void {
    this.avisarCambio = aviso;
  }

  registerOnTouched(aviso: () => void): void {
    this.avisarSalida = aviso;
  }

  setDisabledState(deshabilitado: boolean): void {
    this.deshabilitado.set(deshabilitado);
  }

  validate(control: AbstractControl<string | null>): ValidationErrors | null {
    const { valor, error } = leerDecimal(control.value ?? '', this.maximo());
    if (error !== undefined) return { numerico: error };
    return this.mayorQueCero() && /^0+(\.0*)?$/.test(valor)
      ? { mayorQueCero: 'Debe ser mayor que cero.' }
      : null;
  }

  protected escribir(texto: string): void {
    this.texto.set(texto);
    this.avisarCambio(leerDecimal(texto, this.maximo()).valor ?? texto);
  }

  /** Al editar se quitan los separadores de miles: insertar un dígito los dejaría mal puestos. */
  protected editar(campo: HTMLInputElement): void {
    const { valor } = leerDecimal(campo.value, this.maximo());
    if (valor !== undefined) {
      campo.value = valor;
      this.texto.set(valor);
    }
    campo.select();
  }

  protected salir(): void {
    this.texto.update((texto) => this.formatear(texto));
    this.avisarSalida();
  }

  private formatear(texto: string): string {
    const { valor } = leerDecimal(texto, this.maximo());
    return valor === undefined ? texto : formatearDecimal(valor, this.minimo());
  }
}
