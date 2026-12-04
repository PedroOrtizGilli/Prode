import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import {
  DEFINICIONES_CONDICION,
  ETIQUETAS_TIPO_REGLA,
  Prodes,
  TIPOS_REGLA,
  definicionCondicion,
  type CondicionBooleana,
  type ProdeDetalle,
  type ReglaPuntaje,
  type ReglasProde,
  type TipoRegla,
} from '../../Servicios/prodes';
import { Equipo, F1, Piloto } from '../../Servicios/f1';
import { mensajeError } from '../../core/errores';

let contadorReglas = 0;

function nuevoIdRegla(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  contadorReglas += 1;
  return `regla-${Date.now()}-${contadorReglas}`;
}

@Component({
  selector: 'app-crear-prode',
  imports: [RouterLink],
  templateUrl: './crear-prode.html',
  styleUrl: './crear-prode.css',
})
export class CrearProde implements OnInit {
  private readonly prodes = inject(Prodes);
  private readonly f1 = inject(F1);
  private readonly router = inject(Router);

  protected readonly anioActual = new Date().getFullYear();

  protected readonly nombre = signal('');
  protected readonly descripcion = signal('');
  protected readonly reglas = signal<ReglaPuntaje[]>([]);
  protected readonly pilotos = signal<Piloto[]>([]);
  protected readonly equipos = signal<Equipo[]>([]);

  protected readonly tiposRegla = TIPOS_REGLA;
  protected readonly etiquetasTipo = ETIQUETAS_TIPO_REGLA;
  protected readonly definiciones = DEFINICIONES_CONDICION;
  protected readonly posicionesFinales = Array.from(
    { length: 20 },
    (_, indice) => indice + 1,
  );

  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly creado = signal<ProdeDetalle | null>(null);
  protected readonly codigoCopiado = signal(false);

  protected readonly totalMaximo = computed(() =>
    this.reglas().reduce(
      (total, regla) =>
        total +
        (regla.tipo === 'top'
          ? regla.puntos * (regla.posiciones ?? 0)
          : regla.puntos),
      0,
    ),
  );

  ngOnInit(): void {
    forkJoin({
      pilotos: this.f1.pilotos(),
      equipos: this.f1.equipos(),
    }).subscribe({
      next: ({ pilotos, equipos }) => {
        this.pilotos.set(pilotos);
        this.equipos.set(equipos);
      },
      error: () => {
        // Se puede crear igual; los selectores de piloto quedan vacíos.
      },
    });
  }

  protected agregarRegla(): void {
    this.reglas.update((lista) => [
      ...lista,
      {
        id: nuevoIdRegla(),
        nombre: ETIQUETAS_TIPO_REGLA.top,
        tipo: 'top',
        puntos: 5,
        posiciones: 3,
      },
    ]);
  }

  protected eliminarRegla(id: string): void {
    this.reglas.update((lista) => lista.filter((regla) => regla.id !== id));
  }

  protected setNombre(id: string, valor: string): void {
    this.actualizar(id, (regla) => ({ ...regla, nombre: valor }));
  }

  protected setTipo(id: string, tipo: TipoRegla): void {
    this.reglas.update((lista) =>
      lista.map((regla) => {
        if (regla.id !== id) return regla;

        const nombreSugerido = ETIQUETAS_TIPO_REGLA[tipo];
        const conservarNombre =
          regla.nombre.trim() !== '' &&
          regla.nombre !== ETIQUETAS_TIPO_REGLA[regla.tipo];

        const nueva: ReglaPuntaje = {
          id: regla.id,
          nombre: conservarNombre ? regla.nombre : nombreSugerido,
          tipo,
          puntos: regla.puntos,
        };

        if (tipo === 'top') nueva.posiciones = 3;
        if (tipo === 'posicion') nueva.pilotoId = this.pilotos()[0]?.id;
        if (tipo === 'booleano') nueva.condicion = 'pole_gana';

        return nueva;
      }),
    );
  }

  protected setPuntos(id: string, valor: string): void {
    this.actualizar(id, (regla) => ({
      ...regla,
      puntos: this.normalizar(valor),
    }));
  }

  protected setPosiciones(id: string, valor: string): void {
    const posiciones = Math.max(1, Math.min(20, this.normalizar(valor) || 1));
    this.actualizar(id, (regla) => ({ ...regla, posiciones }));
  }

  protected setPiloto(id: string, pilotoId: string): void {
    this.actualizar(id, (regla) => ({ ...regla, pilotoId }));
  }

  protected setCondicion(id: string, condicion: CondicionBooleana): void {
    this.actualizar(id, (regla) => {
      const definicion = definicionCondicion(condicion);
      const objetivo =
        definicion?.objetivo === 'equipo'
          ? this.equipos()[0]?.id
          : definicion?.objetivo === 'piloto'
            ? this.pilotos()[0]?.id
            : undefined;

      return { ...regla, condicion, objetivoId: objetivo };
    });
  }

  protected setObjetivo(id: string, objetivoId: string): void {
    this.actualizar(id, (regla) => ({ ...regla, objetivoId }));
  }

  protected definicion(regla: ReglaPuntaje) {
    return definicionCondicion(regla.condicion);
  }

  protected rangoPosiciones(regla: ReglaPuntaje): number[] {
    return Array.from({ length: regla.posiciones ?? 0 }, (_, i) => i + 1);
  }

  protected crear(): void {
    const problema = this.validar();
    if (problema) {
      this.error.set(problema);
      return;
    }

    this.cargando.set(true);
    this.error.set(null);

    this.prodes
      .crear({
        nombre: this.nombre().trim(),
        descripcion: this.descripcion().trim() || undefined,
        reglas: {
          reglas: this.reglas().map((regla) => this.limpiarRegla(regla)),
        } satisfies ReglasProde,
      })
      .subscribe({
        next: (prode) => {
          this.creado.set(prode);
          this.cargando.set(false);
        },
        error: (err) => {
          this.error.set(mensajeError(err));
          this.cargando.set(false);
        },
      });
  }

  protected copiarCodigo(): void {
    const codigo = this.creado()?.codigoInvitacion;
    if (!codigo || typeof navigator === 'undefined' || !navigator.clipboard) {
      return;
    }

    void navigator.clipboard.writeText(codigo).then(() => {
      this.codigoCopiado.set(true);
      setTimeout(() => this.codigoCopiado.set(false), 2000);
    });
  }

  protected irAlProde(): void {
    const prode = this.creado();
    if (prode) void this.router.navigate(['/ver-prode', prode.id]);
  }

  private actualizar(
    id: string,
    cambio: (regla: ReglaPuntaje) => ReglaPuntaje,
  ): void {
    this.reglas.update((lista) =>
      lista.map((regla) => (regla.id === id ? cambio(regla) : regla)),
    );
  }

  private validar(): string | null {
    if (this.nombre().trim().length < 3) {
      return 'El nombre del prode debe tener al menos 3 caracteres.';
    }

    const reglas = this.reglas();
    if (!reglas.length) {
      return 'Agregá al menos una regla de puntaje.';
    }

    for (const regla of reglas) {
      if (!regla.nombre.trim()) {
        return 'Todas las reglas necesitan un nombre.';
      }

      if (!Number.isInteger(regla.puntos) || regla.puntos < 0) {
        return `Revisá los puntos de "${regla.nombre}".`;
      }

      if (
        regla.tipo === 'top' &&
        (!regla.posiciones || regla.posiciones < 1 || regla.posiciones > 20)
      ) {
        return `Indicá cuántas posiciones tiene "${regla.nombre}".`;
      }

      if (regla.tipo === 'posicion' && !regla.pilotoId) {
        return `Elegí un piloto para "${regla.nombre}".`;
      }

      if (regla.tipo === 'booleano') {
        const definicion = definicionCondicion(regla.condicion);
        if (!definicion) {
          return `Elegí una condición para "${regla.nombre}".`;
        }
        if (definicion.objetivo && !regla.objetivoId) {
          return `Elegí un ${definicion.objetivo} para "${regla.nombre}".`;
        }
      }
    }

    return null;
  }

  private limpiarRegla(regla: ReglaPuntaje): ReglaPuntaje {
    const base: ReglaPuntaje = {
      id: regla.id,
      nombre: regla.nombre.trim(),
      tipo: regla.tipo,
      puntos: regla.puntos,
    };

    if (regla.tipo === 'top') return { ...base, posiciones: regla.posiciones };
    if (regla.tipo === 'posicion')
      return { ...base, pilotoId: regla.pilotoId };
    if (regla.tipo === 'booleano') {
      return {
        ...base,
        condicion: regla.condicion,
        objetivoId: regla.objetivoId,
      };
    }

    return base;
  }

  private normalizar(valor: string): number {
    const numero = Number(valor);
    if (!Number.isFinite(numero)) return 0;
    return Math.max(0, Math.min(100, Math.round(numero)));
  }
}
