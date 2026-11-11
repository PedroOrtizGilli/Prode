import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { Auth } from './Servicios/auth';
import { App } from './app';

describe('App', () => {
  it('crea la aplicación y pide cargar el perfil', async () => {
    const auth = {
      cargarPerfil: vi.fn(),
      usuario: signal(null),
      estaLogueado: signal(false),
      esAdmin: signal(false),
      cerrarSesion: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({}) } },
        },
        { provide: Auth, useValue: auth },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    expect(fixture.componentInstance).toBeTruthy();
    expect(auth.cargarPerfil).toHaveBeenCalledTimes(1);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Prode F1',
    );
  });
});
