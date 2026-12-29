import { TestBed } from '@angular/core/testing';
import { DialogoMotivo } from './dialogo-motivo';

describe('DialogoMotivo', () => {
  const boton = (texto: string) =>
    [...document.querySelectorAll<HTMLButtonElement>('.acciones button')].find(
      (b) => b.textContent.trim() === texto,
    );

  async function abrir() {
    const vista = TestBed.createComponent(DialogoMotivo);
    const motivos: string[] = [];
    vista.componentInstance.confirmado.subscribe((motivo) => motivos.push(motivo));
    vista.componentRef.setInput('titulo', 'Anular');
    vista.componentRef.setInput('accion', 'Anular');
    vista.componentRef.setInput('visible', true);
    await vista.whenStable();
    return {
      vista,
      motivos,
      area: document.getElementsByTagName('textarea')[0] ?? new HTMLTextAreaElement(),
    };
  }

  it('no confirma sin motivo (ni con espacios) y entrega el motivo limpio', async () => {
    const { motivos, area } = await abrir();
    boton('Anular')?.click();
    area.value = '   ';
    area.dispatchEvent(new Event('input'));
    boton('Anular')?.click();
    expect(motivos).toEqual([]);
    area.value = ' Error en el RUC ';
    area.dispatchEvent(new Event('input'));
    boton('Anular')?.click();
    expect(motivos).toEqual(['Error en el RUC']);
  });

  it('con el comando en curso no se puede confirmar otra vez; Cancelar cierra', async () => {
    const { vista } = await abrir();
    vista.componentRef.setInput('ocupado', true);
    await vista.whenStable();
    expect(boton('Anular')?.disabled).toBe(true);
    vista.componentRef.setInput('ocupado', false);
    await vista.whenStable();
    boton('Cancelar')?.click();
    expect(vista.componentInstance.visible()).toBe(false);
  });
});
