import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Navegador } from './navegador';

it('recarga por versión como máximo una vez por minuto', () => {
  sessionStorage.clear();
  const location = { assign: vi.fn(), reload: vi.fn() };
  TestBed.configureTestingModule({ providers: [{ provide: DOCUMENT, useValue: { location } }] });
  const navegador = TestBed.inject(Navegador);
  navegador.recargarPorVersion();
  navegador.recargarPorVersion();
  expect(location.reload).toHaveBeenCalledTimes(1);
  sessionStorage.setItem('sv.recarga', String(Date.now() - 61_000));
  navegador.recargarPorVersion();
  expect(location.reload).toHaveBeenCalledTimes(2);
  navegador.ir('/x');
  expect(location.assign).toHaveBeenCalledWith('/x');
});
