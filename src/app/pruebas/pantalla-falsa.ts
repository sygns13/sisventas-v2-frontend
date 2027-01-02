import { inputBinding, Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CombinedGraphQLErrors } from '@apollo/client';
import { Apollo } from 'apollo-angular';
import { Observable, of, Subject } from 'rxjs';
import { Contexto } from '../core/contexto/contexto';
import { Suscripciones } from '../core/graphql/suscripciones';
import { Permisos } from '../core/sesion/permisos';

interface Consulta {
  readonly query: {
    readonly definitions: readonly { readonly name?: { readonly value: string } }[];
  };
  readonly variables: Record<string, unknown>;
}

type Lectura = (variables: Consulta['variables']) => object;

/** Respuesta de cada operación, por su nombre: datos, una `Lectura` o los errores con los que falla. */
export type Datos = Readonly<Record<string, unknown>>;

/** Una pantalla con sus lecturas y permisos simulados; los comandos REST van en `servicios`. */
export async function abrirPantalla<T>(
  componente: Type<T>,
  {
    datos,
    servicios = [],
    permisos = ['catalogo:editar', 'precios:editar', 'clientes:editar', 'clientes:credito'],
    leeTodos = false,
    entradas = {},
    establecimientos = [],
  }: {
    readonly datos: Datos;
    readonly servicios?: readonly (Type<unknown> | { provide: unknown; useValue: unknown })[];
    readonly permisos?: readonly string[];
    /** Con el rol Reportes. */
    readonly leeTodos?: boolean;
    readonly entradas?: Readonly<Record<string, unknown>>;
    /** Los del usuario; el primero es el que está en uso. */
    readonly establecimientos?: readonly { readonly id: string; readonly nombre: string }[];
  },
) {
  const consultas = vi.fn(({ query, variables }: Consulta): Observable<object> => {
    const nombre = query.definitions[0]?.name?.value ?? '';
    const respuesta = datos[nombre];
    if (!respuesta) throw new Error(`sin datos para ${nombre}`);
    if (CombinedGraphQLErrors.is(respuesta)) return of({ data: undefined, error: respuesta });
    return of({
      data: typeof respuesta === 'function' ? (respuesta as Lectura)(variables) : respuesta,
    });
  });
  /** Emite un aviso en todas las suscripciones abiertas. */
  const avisos = new Subject<unknown>();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: Apollo, useValue: { query: consultas, subscribe: () => avisos } },
      { provide: Suscripciones, useValue: { reconectado: new Subject<void>() } },
      {
        provide: Permisos,
        useValue: { puede: (p: string) => permisos.includes(p), leeTodos: () => leeTodos },
      },
      {
        provide: Contexto,
        useValue: {
          establecimiento: () => establecimientos[0] ?? null,
          establecimientos: () => establecimientos,
          tieneModulo: () => true,
        },
      },
      ...servicios,
    ],
  });
  const vista: ComponentFixture<T> = TestBed.createComponent(componente, {
    bindings: Object.entries(entradas).map(([nombre, valor]) => inputBinding(nombre, () => valor)),
  });
  const raiz = vista.nativeElement as HTMLElement;
  const asentar = async () => {
    for (let i = 0; i < 4; i++) {
      await new Promise((listo) => setTimeout(listo));
      await vista.whenStable();
    }
  };
  await asentar();

  /** También dentro de un diálogo, que PrimeNG puede llevar al body. */
  const buscar = <E extends 'button' | 'label'>(selector: E, texto: string) =>
    [...document.querySelectorAll(selector)].find((e) =>
      (e.getAttribute('aria-label') ?? e.textContent).trim().startsWith(texto),
    );
  return {
    vista,
    raiz,
    consultas,
    avisos,
    asentar,
    pulsar: async (texto: string) => {
      const boton = buscar('button', texto);
      if (!boton) throw new Error(`no hay un botón "${texto}"`);
      boton.click();
      await asentar();
    },
    escribir: async (etiqueta: string, valor: string) => {
      const id = buscar('label', etiqueta)?.htmlFor ?? '';
      const campo = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null;
      if (!campo) throw new Error(`no hay un campo "${etiqueta}"`);
      campo.value = valor;
      campo.dispatchEvent(new Event(campo instanceof HTMLSelectElement ? 'change' : 'input'));
      await asentar();
    },
  };
}
