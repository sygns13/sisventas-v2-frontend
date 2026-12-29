import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { crearAppConfig } from './app/app.config';
import { cargarConfiguracion } from './app/core/config/configuracion';

async function iniciar(): Promise<void> {
  const configuracion = await cargarConfiguracion();
  await bootstrapApplication(App, crearAppConfig(configuracion));
}

iniciar().catch((error: unknown) => {
  console.error(error);
  const aviso = document.createElement('p');
  aviso.setAttribute('role', 'alert');
  aviso.textContent = 'No se pudo iniciar la aplicación. Vuelve a cargar la página.';
  document.body.replaceChildren(aviso);
});
