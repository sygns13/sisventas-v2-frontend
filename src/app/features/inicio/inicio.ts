import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Tag } from 'primeng/tag';

/** Página vacía del esqueleto (14-frontend T2). El tablero llega en T13. */
@Component({
  selector: 'sv-inicio',
  imports: [Tag],
  template: `
    <main>
      <h1>SisVentas</h1>
      <p-tag value="En construcción" severity="contrast" />
    </main>
  `,
  styles: `
    main {
      padding: 2rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Inicio {}
