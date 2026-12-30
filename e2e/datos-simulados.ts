// Datos de docs/v2/disenos (catalogo, precios-promociones y clientes), para las capturas y Lighthouse sin el stack (R567). Sin signos
// fuera de las fuentes propias (≥, ←): los dibujaría la del sistema, distinta en la CI.

const id = (tipo: string, n: number) =>
  `01938f00-0000-7000-8000-${tipo}${String(n).padStart(12 - tipo.length, '0')}`;

const CATEGORIAS = ['Papelería', 'Impresión', 'Archivo', 'Mobiliario', 'Escritura', 'Oficina'].map(
  (nombre, i) => ({ id: id('c', i), nombre, activo: nombre !== 'Archivo', version: 1 }),
);

const unidad = (n: number, nombre: string, abreviatura: string, codigoSunat: string) => ({
  id: id('d', n),
  nombre,
  abreviatura,
  codigoSunat,
  factorSugerido: codigoSunat === 'BX' ? '12' : null,
  activo: true,
  version: 1,
});
const UNIDAD = unidad(1, 'Unidad', 'und', 'NIU');
const CAJA = unidad(2, 'Caja', 'cja', 'BX');

const LISTA = {
  id: id('e', 1),
  nombre: 'Lista general',
  moneda: 'PEN',
  incluyeImpuesto: false,
  predeterminada: true,
  derivarPorFactor: true,
  redondeoDerivado: 'TRUNCAR_2',
  vigenteDesde: '2026-01-01',
  vigenteHasta: null,
  establecimientoIds: [],
  activo: true,
  version: 3,
};
const LISTAS = [
  LISTA,
  {
    ...LISTA,
    id: id('e', 2),
    nombre: 'Tienda Centro, con IGV',
    incluyeImpuesto: true,
    predeterminada: false,
    vigenteHasta: '2026-12-31',
    establecimientoIds: ['l0'],
  },
  { ...LISTA, id: id('e', 3), nombre: 'Mayorista 2025', predeterminada: false, activo: false },
];

const PRODUCTOS = (
  [
    ['Papel bond A4 75 g · caja 5 millares', 'PAP-A4-75', 0, CAJA, '92.00', '108.56'],
    ['Tóner láser negro compatible', 'TON-LN-01', 1, UNIDAD, '145.00', '171.10'],
    ['Archivador de palanca lomo ancho', 'ARC-PAL-AN', 2, UNIDAD, '6.50', '7.67'],
    ['Silla ergonómica de malla', 'SIL-ERG-02', 3, UNIDAD, '389.00', '459.02'],
    ['Cuaderno A4 cuadriculado 100 h', 'CUA-A4-100', 0, UNIDAD, '5.90', '6.962'],
    ['Lapicero gel azul · caja x12', 'LAP-GEL-AZ', 4, CAJA, '18.00', '21.24'],
    ['Engrapador metálico 20 hojas', 'ENG-MET-20', 5, UNIDAD, '24.00', '28.32'],
  ] as const
).map(([nombre, codigo, categoria, unidadMedida, valorUnitario, precioConImpuesto], i) => {
  const precio = { valorUnitario, precioConImpuesto, derivado: false, lista: LISTA };
  const base = {
    id: id('b', i),
    factor: '1',
    esBase: true,
    codigoBarras: i === 0 ? '7750001000011' : null,
    unidadMedida,
    precio,
  };
  const paquete = {
    ...base,
    id: id('b', 100),
    factor: '10',
    esBase: false,
    codigoBarras: null,
    unidadMedida: unidad(3, 'Paquete', 'paq', 'PK'),
    precio: { ...precio, valorUnitario: '900', precioConImpuesto: '1062', derivado: true },
  };
  return {
    id: id('a', i),
    codigo,
    nombre,
    descripcion: null,
    categoria: CATEGORIAS[categoria],
    marca: null,
    presentacion: null,
    afectacionIgv: { codigo: '10', descripcion: 'Gravado, operación onerosa' },
    codigoTasa: null,
    icbper: false,
    isc: null,
    codigoProductoSunat: null,
    controlaLotes: false,
    stockMinimo: '5',
    ubicacion: null,
    activo: true,
    version: 1,
    unidadBase: base,
    unidades: i === 0 ? [base, paquete] : [base],
    promocionVigente: (): object | null => PROMOCIONES[i === 0 ? 0 : i === 3 ? 1 : -1] ?? null,
  };
});
const [papel, toner, , silla] = PRODUCTOS;

const promocion = (
  n: number,
  datos: { nombre: string; tipo: string; aplicaA: string; regla: object; estado: string },
  porcentaje: string,
  desde: string,
  hasta: string,
) => ({
  id: id('f', n),
  ...datos,
  beneficio: { tipo: 'PORCENTAJE', valor: porcentaje },
  vigenteDesde: `${desde}T00:00:00-05:00`,
  vigenteHasta: `${hasta}T00:00:00-05:00`,
  todosEstablecimientos: true,
  establecimientoIds: [],
  version: 1,
});
const PROMOCIONES = [
  promocion(
    1,
    {
      nombre: 'Volumen, 10 cajas',
      tipo: 'VOLUMEN',
      aplicaA: 'Papel bond A4 75 g',
      regla: { productoId: papel?.id, cantidadMinimaBase: '10' },
      estado: 'ACTIVA',
    },
    '5',
    '2026-11-01',
    '2027-01-01',
  ),
  promocion(
    2,
    {
      nombre: 'Combo oficina',
      tipo: 'COMBO',
      aplicaA: 'Silla ergonómica de malla',
      regla: {
        productoBeneficiadoId: silla?.id,
        requiereProductos: [toner?.id],
        requiereTodos: true,
      },
      estado: 'ACTIVA',
    },
    '10',
    '2026-11-01',
    '2027-02-01',
  ),
  promocion(
    3,
    {
      nombre: 'Cierre de año',
      tipo: 'CATEGORIA',
      aplicaA: 'Papelería',
      regla: { categoriaIds: [CATEGORIAS[0]?.id] },
      estado: 'PROGRAMADA',
    },
    '8',
    '2026-12-15',
    '2027-01-01',
  ),
  promocion(
    4,
    {
      nombre: 'Campaña escolar',
      tipo: 'CATEGORIA',
      aplicaA: 'Papelería, Escritura',
      regla: { categoriaIds: [CATEGORIAS[0]?.id, CATEGORIAS[4]?.id] },
      estado: 'VENCIDA',
    },
    '12',
    '2026-02-01',
    '2026-04-01',
  ),
];

const tipoDocumento = (
  codigo: string,
  abreviatura: string,
  longitudMin: number | null,
  longitudMax: number | null,
) => ({
  codigo,
  abreviatura,
  descripcion: abreviatura,
  longitudMin,
  longitudMax,
  soloDigitos: longitudMin !== null,
});
const DNI = tipoDocumento('1', 'DNI', 8, 8);
const RUC = tipoDocumento('6', 'RUC', 11, 11);

const CLIENTES = (
  [
    ['Comercial Andina S.A.C.', RUC, '20600000001', 'HABIDO', '10000', '3540', '6460', null],
    ['Distribuidora Rímac E.I.R.L.', RUC, '20600000002', 'HABIDO', '0', '0', '0', 'SIN_LINEA'],
    ['Inversiones Pacífico S.A.', RUC, '20600000003', 'NO_HABIDO', '5000', '0', '0', 'NO_HABIDO'],
    ['Ferretería Los Olivos S.A.C.', RUC, '20600000004', 'HABIDO', '4000', '1200', '2800', null],
    ['Juan Pérez Rojas', DNI, '40000001', 'NO_APLICA', '0', '0', '0', 'SIN_LINEA'],
  ] as const
).map(([nombre, tipo, numero, condicion, linea, usado, disponible, motivoBloqueo], i) => ({
  id: id('5', i),
  tipoDocumento: tipo,
  numeroDocumento: numero,
  nombre,
  nombreComercial: null,
  direccion: 'Av. Argentina 123, Lima',
  ubigeo: '150101',
  correos: ['compras@cliente.example'],
  telefono: '014445566',
  esClientesVarios: false,
  condicionSunat: condicion,
  estadoContribuyente: tipo === RUC ? 'ACTIVO' : null,
  condicionConsultadaEn: tipo === RUC ? '2026-11-11T15:00:00Z' : null,
  credito: {
    linea,
    usado,
    disponible,
    bloqueado: motivoBloqueo !== null,
    bloqueoManual: false,
    motivoBloqueo,
  },
  activo: true,
  version: 1,
}));

interface Filtro {
  readonly buscar?: string | null;
  readonly categoriaId?: string | null;
  readonly activo?: boolean | null;
  readonly pagina: number;
  readonly tamano: number;
}

const contiene = (texto: string, buscar?: string | null) =>
  texto.toLowerCase().includes((buscar ?? '').toLowerCase());

/** Página de un listado, con los mismos filtros que el servidor. */
function pagina<T extends { readonly nombre: string; readonly activo?: boolean }>(
  todos: readonly T[],
  { buscar, activo, pagina, tamano }: Filtro,
) {
  const hallados = todos.filter(
    (x) =>
      contiene(x.nombre + ('codigo' in x ? String(x.codigo) : ''), buscar) &&
      (activo ?? x.activo) === x.activo,
  );
  const items = hallados.slice(pagina * tamano, (pagina + 1) * tamano);
  return { total: hallados.length, pagina, tamano, items };
}

/** Raíz de `Query`: los campos con argumentos son funciones. El esquema valida lo que devuelven. */
export const RAIZ = {
  productos: ({ categoriaId, ...filtro }: Filtro) =>
    pagina(
      PRODUCTOS.filter(({ categoria }) => !categoriaId || categoria?.id === categoriaId),
      filtro,
    ),
  producto: ({ id }: { id: string }) => PRODUCTOS.find((p) => p.id === id) ?? null,
  categorias: (filtro: Filtro) => pagina(CATEGORIAS, filtro),
  marcas: (filtro: Filtro) =>
    pagina([{ id: id('9', 1), nombre: 'Atlas', activo: true, version: 1 }], filtro),
  presentaciones: (filtro: Filtro) =>
    pagina([{ id: id('8', 1), nombre: 'Resma', activo: true, version: 1 }], filtro),
  unidadesMedida: (filtro: Filtro) => pagina([UNIDAD, CAJA], filtro),
  unidadesSunat: [
    { codigo: 'NIU', descripcion: 'Unidad (bienes)', activo: true },
    { codigo: 'BX', descripcion: 'Caja', activo: true },
  ],
  afectacionesIgv: [
    { codigo: '10', descripcion: 'Gravado, operación onerosa', gratuita: false },
    { codigo: '20', descripcion: 'Exonerado, operación onerosa', gratuita: false },
    { codigo: '30', descripcion: 'Inafecto, operación onerosa', gratuita: false },
  ],
  tasasImpuesto: [{ id: id('7', 1), codigoTributo: 'IGV', nombre: 'IGV' }],
  listasPrecios: ({ activo }: { activo?: boolean | null }) =>
    LISTAS.filter((lista) => (activo ?? lista.activo) === lista.activo),
  itemsLista: ({ buscar, categoriaId }: Filtro) => {
    const items = PRODUCTOS.filter(
      ({ nombre, categoria }) =>
        contiene(nombre, buscar) && (!categoriaId || categoria?.id === categoriaId),
    ).map((producto, i) => ({
      id: id('6', i),
      valor: producto.unidadBase.precio.valorUnitario,
      valorUnitario: producto.unidadBase.precio.valorUnitario,
      precioConImpuesto: producto.unidadBase.precio.precioConImpuesto,
      producto,
      productoUnidad: producto.unidadBase,
    }));
    return { total: items.length, pagina: 0, tamano: 50, items };
  },
  promociones: PROMOCIONES,
  clientes: ({ buscar, ...filtro }: Filtro) =>
    pagina(
      CLIENTES.filter((c) => contiene(`${c.nombre} ${c.numeroDocumento}`, buscar)),
      filtro,
    ),
  cliente: ({ id }: { id: string }) => CLIENTES.find((c) => c.id === id) ?? null,
  tiposDocumentoIdentidad: [
    tipoDocumento('0', 'DOC.TRIB.NO.DOM', null, null),
    DNI,
    tipoDocumento('4', 'CARNET EXT.', null, 12),
    RUC,
    tipoDocumento('7', 'PASAPORTE', null, 12),
  ],
  politicaDescuento: [
    ['empresa-owner', null],
    ['empresa-admin', null],
    ['vendedor', '10'],
    ['cajero', '10'],
    ['almacenero', null],
    ['reportes-lectura', null],
  ].map(([rol, topePorcentaje]) => ({ rol, topePorcentaje })),
  /** Los dos casos del diseño: 10 cajas de papel cumplen el volumen; 9, no. */
  simular: ({ datos }: { datos: { cantidad: string } }) => {
    const cumple = Number(datos.cantidad) >= 10;
    return {
      incluyeImpuesto: false,
      precioLista: '92.00',
      cantidad: datos.cantidad,
      promocion: cumple ? PROMOCIONES[0] : null,
      descuento: cumple ? '46.00' : '0.00',
      subtotal: cumple ? '874.00' : '828.00',
      isc: '0.00',
      tasaIgv: '18',
      igv: cumple ? '157.32' : '149.04',
      icbper: '0.00',
      total: cumple ? '1031.32' : '977.04',
    };
  },
};
