import { FormControl, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import type { PromocionDatos } from '@api/precios/modelo';
import { fechaEnLima, inicioDelDia, sumarDias } from '../../ui/fechas';
import type { Opcion } from '../../ui/selector';
import { conTexto } from '../../ui/validadores';
import type { Opciones } from '../opciones';
import type { Promocion, Regla, TipoPromocion } from './reglas';

const texto = (valor = '') => new FormControl(valor, { nonNullable: true, validators: conTexto });
const uno = () => new FormControl<Opcion | null>(null, Validators.required);
const varios = () =>
  new FormControl<readonly Opcion[]>([], { nonNullable: true, validators: Validators.required });

/** Los nombres son los de la API: un 422 llega a su campo ("regla.cantidadMinimaBase"). */
export function crearFormulario() {
  const formulario = new FormGroup(
    {
      nombre: new FormControl('', {
        nonNullable: true,
        validators: [conTexto, Validators.maxLength(150)],
      }),
      tipo: new FormControl<TipoPromocion>('VOLUMEN', { nonNullable: true }),
      regla: new FormGroup({
        productoId: uno(),
        cantidadMinimaBase: texto(),
        productoBeneficiadoId: uno(),
        requiereProductos: varios(),
        requiereTodos: new FormControl(true, { nonNullable: true }),
        categoriaIds: varios(),
        marcaIds: varios(),
        productoIds: varios(),
      }),
      beneficio: new FormGroup({
        tipo: new FormControl<'PORCENTAJE' | 'MONTO_UNITARIO'>('PORCENTAJE', { nonNullable: true }),
        valor: texto(),
      }),
      vigenteDesde: texto(),
      vigenteHasta: texto(),
      todosEstablecimientos: new FormControl(true, { nonNullable: true }),
      establecimientoIds: new FormControl<readonly string[]>([], {
        nonNullable: true,
        validators: Validators.required,
      }),
    },
    {
      validators: ({ value }): ValidationErrors | null => {
        const { vigenteDesde: d = '', vigenteHasta: h = '' } = value as Record<string, string>;
        return d && h && h < d ? { periodo: 'La vigencia termina antes de empezar.' } : null;
      },
    },
  );
  ajustar(formulario);
  return formulario;
}
export type FormularioPromocion = ReturnType<typeof crearFormulario>;

const CAMPOS: Record<TipoPromocion, readonly (keyof Regla)[]> = {
  VOLUMEN: ['productoId', 'cantidadMinimaBase'],
  COMBO: ['productoBeneficiadoId', 'requiereProductos', 'requiereTodos'],
  CATEGORIA: ['categoriaIds'],
  MARCA: ['marcaIds'],
  PRODUCTO: ['productoIds'],
};

/** Habilita solo los campos de la regla de este tipo; lo deshabilitado no se valida ni se envía. */
export function ajustar({ controls }: FormularioPromocion): void {
  const usados: readonly string[] = CAMPOS[controls.tipo.value];
  for (const [campo, control] of Object.entries(controls.regla.controls)) {
    if (usados.includes(campo)) control.enable();
    else control.disable();
  }
  if (controls.todosEstablecimientos.value) controls.establecimientoIds.disable();
  else controls.establecimientoIds.enable();
}

/** `vigenteHasta` es exclusiva en la API; en pantalla, el último día en que rige. */
export const ultimoDia = (hasta: string): string =>
  fechaEnLima(new Date(new Date(hasta).getTime() - 1));

export async function llenar(
  formulario: FormularioPromocion,
  promocion: Promocion | null,
  opciones: Opciones,
): Promise<void> {
  const regla = (promocion?.regla ?? {}) as Regla;
  const {
    productoId = '',
    productoBeneficiadoId = '',
    requiereProductos = [],
    productoIds = [],
    categoriaIds = [],
    marcaIds = [],
  } = regla;
  const [unicos, requeridos, productos, categorias, marcas] = await Promise.all([
    opciones.nombrar('productos', [productoId, productoBeneficiadoId].filter(Boolean)),
    opciones.nombrar('productos', requiereProductos),
    opciones.nombrar('productos', productoIds),
    opciones.nombrar('categorias', categoriaIds),
    opciones.nombrar('marcas', marcaIds),
  ]);
  formulario.reset({
    nombre: promocion?.nombre ?? '',
    tipo: promocion?.tipo ?? 'VOLUMEN',
    regla: {
      productoId: unicos.find(({ id }) => id === productoId) ?? null,
      cantidadMinimaBase: regla.cantidadMinimaBase ?? '',
      productoBeneficiadoId: unicos.find(({ id }) => id === productoBeneficiadoId) ?? null,
      requiereProductos: requeridos,
      requiereTodos: regla.requiereTodos ?? true,
      categoriaIds: categorias,
      marcaIds: marcas,
      productoIds: productos,
    },
    beneficio: {
      tipo: promocion?.beneficio.tipo ?? 'PORCENTAJE',
      valor: promocion?.beneficio.valor ?? '',
    },
    vigenteDesde: promocion ? fechaEnLima(promocion.vigenteDesde) : fechaEnLima(),
    vigenteHasta: promocion ? ultimoDia(promocion.vigenteHasta) : '',
    todosEstablecimientos: promocion?.todosEstablecimientos ?? true,
    establecimientoIds: promocion?.establecimientoIds ?? [],
  });
  ajustar(formulario);
}

const ids = (elegidos: readonly Opcion[] | undefined) => (elegidos ?? []).map(({ id }) => id);

function leerRegla({ controls }: FormularioPromocion): Regla {
  const r = controls.regla.getRawValue();
  switch (controls.tipo.value) {
    case 'VOLUMEN':
      return { productoId: r.productoId?.id ?? '', cantidadMinimaBase: r.cantidadMinimaBase };
    case 'COMBO':
      return {
        productoBeneficiadoId: r.productoBeneficiadoId?.id ?? '',
        requiereProductos: ids(r.requiereProductos),
        requiereTodos: r.requiereTodos,
      };
    case 'CATEGORIA':
      return { categoriaIds: ids(r.categoriaIds) };
    case 'MARCA':
      return { marcaIds: ids(r.marcaIds) };
    case 'PRODUCTO':
      return { productoIds: ids(r.productoIds) };
  }
}

/** Una fecha que no se tocó conserva su instante exacto: la API admite horas que esta pantalla no muestra. */
export function leer(formulario: FormularioPromocion, previa: Promocion | null): PromocionDatos {
  const v = formulario.getRawValue();
  const desde = previa && fechaEnLima(previa.vigenteDesde) === v.vigenteDesde;
  const hasta = previa && ultimoDia(previa.vigenteHasta) === v.vigenteHasta;
  return {
    nombre: v.nombre.trim(),
    tipo: v.tipo,
    regla: { ...leerRegla(formulario) },
    beneficio: v.beneficio,
    vigenteDesde: desde ? previa.vigenteDesde : inicioDelDia(v.vigenteDesde),
    vigenteHasta: hasta ? previa.vigenteHasta : inicioDelDia(sumarDias(v.vigenteHasta, 1)),
    todosEstablecimientos: v.todosEstablecimientos,
    establecimientoIds: v.todosEstablecimientos ? [] : [...v.establecimientoIds],
  };
}
