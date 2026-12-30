import { ChangeDetectionStrategy, Component, computed, linkedSignal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { map } from 'rxjs';
import { ButtonDirective } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { AltaCliente } from '../features/clientes/alta-cliente';
import { Buscador } from '../ui/buscador';
import { Campo } from '../ui/campo';
import { CampoNumerico } from '../ui/campo-numerico';
import { ChipEstado, TipoChip } from '../ui/chip-estado';
import { restarDecimales } from '../ui/decimal';
import { DialogoFormulario } from '../ui/dialogo-formulario';
import { DialogoMotivo } from '../ui/dialogo-motivo';
import { EncabezadoPagina } from '../ui/encabezado-pagina';
import { FalloCarga } from '../ui/fallo-carga';
import { ImportePipe } from '../ui/importe.pipe';
import { aplicarProblema, Problema } from '../ui/problema';
import { ResumenProblema } from '../ui/resumen-problema';
import { Secciones } from '../ui/secciones';
import { Buscar, Opcion, Selector } from '../ui/selector';
import { Celda, Columna, TablaPaginada } from '../ui/tabla-paginada';
import { TarjetaTotales } from '../ui/tarjeta-totales';
import { soloDigitos } from '../ui/validadores';

const PRODUCTOS = [
  { codigo: 'PAP-A4-75', nombre: 'Papel bond A4 75 g', precio: '92.00', estado: 'Activo' },
  { codigo: 'TON-LN-01', nombre: 'Tóner láser negro', precio: '1145.00', estado: 'Activo' },
  { codigo: 'ARC-PAL-AN', nombre: 'Archivador de palanca', precio: '6.50', estado: 'Stock bajo' },
  { codigo: 'SIL-ERG-02', nombre: 'Silla ergonómica', precio: '389.00', estado: 'Inactivo' },
];
const CHIP: Record<string, TipoChip> = { Activo: 'ok', 'Stock bajo': 'advertencia' };

/** Catálogo de componentes compartidos (/_ui): solo en el build de desarrollo; base de las pruebas visuales. */
@Component({
  selector: 'sv-catalogo-ui',
  imports: [
    ReactiveFormsModule,
    ButtonDirective,
    InputText,
    AltaCliente,
    Buscador,
    Campo,
    CampoNumerico,
    Celda,
    ChipEstado,
    DialogoFormulario,
    DialogoMotivo,
    EncabezadoPagina,
    FalloCarga,
    ImportePipe,
    ResumenProblema,
    Secciones,
    Selector,
    TablaPaginada,
    TarjetaTotales,
  ],
  templateUrl: './catalogo-ui.html',
  styleUrl: './catalogo-ui.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogoUi {
  protected readonly chips: readonly [string, TipoChip][] = [
    ['Aceptado', 'ok'],
    ['Pendiente', 'advertencia'],
    ['Rechazado', 'error'],
    ['−5 %', 'descuento'],
    ['Firmado', 'proceso'],
    ['No aplica', 'neutro'],
  ];

  protected readonly columnas: readonly Columna[] = [
    { clave: 'codigo', titulo: 'Código', ancho: '20%' },
    { clave: 'nombre', titulo: 'Producto', ancho: '40%' },
    { clave: 'estado', titulo: 'Estado' },
    { clave: 'precio', titulo: 'Precio', numerica: true },
  ];
  protected readonly tamano = 3;
  protected readonly busqueda = signal('');
  protected readonly pagina = linkedSignal({ source: this.busqueda, computation: () => 0 });
  private readonly encontrados = computed(() =>
    PRODUCTOS.filter((p) => p.nombre.toLowerCase().includes(this.busqueda().toLowerCase())),
  );
  protected readonly total = computed(() => this.encontrados().length);
  protected readonly filas = computed(() =>
    this.encontrados().slice(this.pagina() * this.tamano, (this.pagina() + 1) * this.tamano),
  );

  protected readonly formulario = new FormGroup({
    ruc: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, soloDigitos(11)],
    }),
    recibido: new FormControl('', { nonNullable: true }),
    cantidad: new FormControl('12.5', { nonNullable: true }),
    bloqueado: new FormControl({ value: '1500', disabled: true }, { nonNullable: true }),
  });
  private readonly recibido = toSignal(
    this.formulario.controls.recibido.valueChanges.pipe(
      map((valor) => (this.formulario.controls.recibido.valid ? valor : '')),
    ),
    { initialValue: '' },
  );
  protected readonly vuelto = computed(() => restarDecimales(this.recibido(), '2416.88'));
  protected readonly problema = signal<Problema | null>(null);
  protected readonly sueltos = signal<readonly string[]>([]);

  protected readonly totales = [
    { etiqueta: 'Descuentos incluidos', importe: '-123.80', descuento: true },
    { etiqueta: 'Op. gravada', importe: '2048.20' },
    { etiqueta: 'IGV (18 %)', importe: '368.68' },
  ];

  protected readonly secciones = [
    { etiqueta: 'Componentes', ruta: '/_ui' },
    { etiqueta: 'Otra sección', ruta: '/' },
  ];
  protected readonly buscar: Buscar = (texto) =>
    Promise.resolve(
      PRODUCTOS.filter((p) => p.nombre.toLowerCase().includes(texto.toLowerCase())).map(
        ({ codigo, nombre }) => ({ id: codigo, nombre, detalle: codigo }),
      ),
    );
  protected readonly uno = new FormControl<Opcion | null>(null, Validators.required);
  protected readonly varios = new FormControl<readonly Opcion[]>(
    [{ id: 'TON-LN-01', nombre: 'Tóner láser negro' }],
    { nonNullable: true },
  );
  protected readonly marca = new FormControl('', { nonNullable: true });
  protected readonly alta = signal(false);

  protected readonly dialogo = signal(false);
  protected readonly motivo = signal('');
  /** Id que devuelve el alta rápida de cliente. */
  protected readonly elegido = signal('');

  protected chip(estado: string): TipoChip {
    return CHIP[estado] ?? 'neutro';
  }

  protected simular422(): void {
    const problema: Problema = {
      title: 'Hay datos por corregir',
      status: 422,
      errors: {
        ruc: ['Ya existe un cliente con este RUC.'],
        credito: ['La línea de crédito está bloqueada.'],
      },
    };
    this.problema.set(problema);
    this.sueltos.set(aplicarProblema(this.formulario, problema));
  }

  protected confirmar(motivo: string): void {
    this.motivo.set(motivo);
    this.dialogo.set(false);
  }
}
