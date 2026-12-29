// Reglas propias de 14-frontend (requirements §5).
const DECORADORES = new Set(['Component', 'Directive']);

const decorador = (clase) =>
  clase.decorators?.find((d) => DECORADORES.has(d.expression.callee?.name))?.expression.callee.name;

const nombre = (llamada) => llamada.callee.property?.name ?? llamada.callee.name;

/** FE-R2: en componentes y directivas, subscribe() solo tras un pipe() que termina en takeUntilDestroyed(). */
const subscribeEnComponente = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      manual:
        'subscribe manual en un componente (FE-R2): usa toSignal, async o pipe(…, takeUntilDestroyed()).',
    },
  },
  create(contexto) {
    const clases = [];
    const entrar = (nodo) => clases.push(Boolean(decorador(nodo)));
    const salir = () => clases.pop();
    return {
      ClassDeclaration: entrar,
      'ClassDeclaration:exit': salir,
      ClassExpression: entrar,
      'ClassExpression:exit': salir,
      CallExpression(nodo) {
        if (!clases.includes(true) || nombre(nodo) !== 'subscribe') return;
        const origen = nodo.callee.object;
        const ultimo =
          origen?.type === 'CallExpression' && nombre(origen) === 'pipe'
            ? origen.arguments.at(-1)
            : undefined;
        if (ultimo?.type === 'CallExpression' && nombre(ultimo) === 'takeUntilDestroyed') return;
        contexto.report({ node: nodo, messageId: 'manual' });
      },
    };
  },
};

/** FE-R6: el archivo de un componente no pasa de 400 líneas (las plantillas, con max-lines). */
const componenteCorto = {
  meta: {
    type: 'suggestion',
    schema: [{ type: 'integer', minimum: 1 }],
    messages: {
      largo:
        'Componente de {{lineas}} líneas (máximo {{maximo}}, FE-R6): mueve la lógica a un store o servicio.',
    },
  },
  create(contexto) {
    const maximo = contexto.options[0] ?? 400;
    const lineas = contexto.sourceCode.lines.length;
    return {
      ClassDeclaration(nodo) {
        if (lineas > maximo && decorador(nodo) === 'Component') {
          contexto.report({ node: nodo, messageId: 'largo', data: { lineas, maximo } });
        }
      },
    };
  },
};

export default {
  rules: { 'subscribe-en-componente': subscribeEnComponente, 'componente-corto': componenteCorto },
};
