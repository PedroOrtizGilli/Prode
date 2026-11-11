import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
  Router,
} from '@angular/router';
import { of, throwError } from 'rxjs';
import { Prodes } from '../../Servicios/prodes';
import { UnirseProde } from './unirse-prode';

describe('UnirseProde', () => {
  let fixture: ComponentFixture<UnirseProde>;
  let prodes: { unirse: ReturnType<typeof vi.fn> };
  let router: Router;

  beforeEach(async () => {
    prodes = { unirse: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [UnirseProde],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({}) } },
        },
        { provide: Prodes, useValue: prodes },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UnirseProde);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();
  });

  it('normaliza el código a mayúsculas y solo caracteres alfanuméricos', () => {
    const c = fixture.componentInstance as any;

    c.actualizarCodigo(' ab-c1 23!x ');

    expect(c.codigo()).toBe('ABC123X');
  });

  it('limita el código a 8 caracteres', () => {
    const c = fixture.componentInstance as any;

    c.actualizarCodigo('abcdefghijkl');

    expect(c.codigo()).toBe('ABCDEFGH');
  });

  it('no se une con un código demasiado corto', () => {
    const c = fixture.componentInstance as any;
    c.codigo.set('ABC');

    c.unirse();

    expect(prodes.unirse).not.toHaveBeenCalled();
    expect(c.error()).toContain('código de invitación válido');
  });

  it('se une con un código válido y navega al prode', () => {
    prodes.unirse.mockReturnValue(of({ id: 'p1' }));
    const c = fixture.componentInstance as any;
    c.codigo.set('ABC123');

    c.unirse();

    expect(prodes.unirse).toHaveBeenCalledWith('ABC123');
    expect(router.navigate).toHaveBeenCalledWith(['/ver-prode', 'p1']);
  });

  it('muestra el error si el código no existe', () => {
    prodes.unirse.mockReturnValue(
      throwError(() => ({ error: { message: 'Código inválido' } })),
    );
    const c = fixture.componentInstance as any;
    c.codigo.set('ZZZZZZ');

    c.unirse();

    expect(c.error()).toBe('Código inválido');
    expect(c.cargando()).toBe(false);
  });
});
