import { describe, it } from 'node:test';
import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import reglas from './index.mjs';

RuleTester.describe = describe;
RuleTester.it = it;
const pruebas = new RuleTester({ languageOptions: { parser: tseslint.parser } });
const componente = (cuerpo) => `@Component({}) class C { m() { ${cuerpo} } }`;

pruebas.run('subscribe-en-componente', reglas.rules['subscribe-en-componente'], {
  valid: [
    componente('this.a$.pipe(map(f), takeUntilDestroyed(this.d)).subscribe(g);'),
    '@Injectable() class S { m() { this.a$.subscribe(g); } }',
    componente('this.a = toSignal(this.a$);'),
  ],
  invalid: [
    { code: componente('this.a$.subscribe(g);'), errors: [{ messageId: 'manual' }] },
    { code: componente('this.a$?.subscribe(g);'), errors: [{ messageId: 'manual' }] },
    { code: componente('this.a$.pipe(map(f)).subscribe(g);'), errors: [{ messageId: 'manual' }] },
    {
      code: componente('this.a$.pipe(takeUntilDestroyed(), switchMap(f)).subscribe(g);'),
      errors: [{ messageId: 'manual' }],
    },
    {
      code: '@Directive({}) class D { x = this.a$.subscribe(g); }',
      errors: [{ messageId: 'manual' }],
    },
  ],
});

pruebas.run('componente-corto', reglas.rules['componente-corto'], {
  valid: [
    '@Component({}) class C {}',
    { code: '@Injectable() class S {\n\n\n}', options: [2] },
    `@Component({}) class C {${'\n'.repeat(399)}}`,
  ],
  invalid: [
    { code: `@Component({}) class C {${'\n'.repeat(400)}}`, errors: [{ messageId: 'largo' }] },
  ],
});
