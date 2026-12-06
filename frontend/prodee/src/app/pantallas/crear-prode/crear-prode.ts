import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import {
  ETIQUETAS_TIPO_CONTROL,
  TIPOS_CONTROL,
  Prodes,
  definicionFuente,
  fuentesParaTipo,
  type FuenteDatoF1,
  type ProdeDetalle,
  type ReglaPuntaje,
  type ReglasProde,
  type TipoControl,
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

  protected readonly tiposControl = TIPOS_CONTROL;
  protected readonly etiquetasTipo = ETIQUETAS_TIPO_CONTROL;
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
        (regla.tipo === 'ranking'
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

  protected fuentes(tipo: TipoControl) {
    return fuentesParaTipo(tipo);
  }

  protected fuenteDef(regla: ReglaPuntaje) {
    return definicionFuente(regla.fuente);
  }

  protected agregarRegla(): void {
    this.reglas.update((lista) => [
      ...lista,
      {
        id: nuevoIdRegla(),
        nombre: 'Ganador de la carrera',
        tipo: 'seleccion',
        fuente: 'ganador',
        puntos: 5,
        permiteMultipleCorrectas: false,
      },
    ]);
  }

  protected eliminarRegla(id: string): void {
    this.reglas.update((lista) => lista.filter((regla) => regla.id !== id));
  }

  protected setNombre(id: string, valor: string): void {
    this.actualizar(id, (regla) => ({ ...regla, nombre: valor }));
  }

  protected setPermiteMultiple(id: string, valor: boolean): void {
    this.actualizar(id, (regla) => ({ ...regla, permiteMultipleCorrectas: valor }));
  }

  protected setTipo(id: string, tipo: TipoControl): void {
    this.reglas.update((lista) =>
      lista.map((regla) => {
        if (regla.id !== id) return regla;

        const fuentes = fuentesParaTipo(tipo);
        const fuenteActualCompatible = fuentes.some(
          (f) => f.valor === regla.fuente,
        );
        const fuente = fuenteActualCompatible ? regla.fuente : fuentes[0]!.valor;
        const fuenteInfo = definicionFuente(fuente);

        const nombreSugerido = fuenteInfo?.etiqueta ?? 'Nueva regla';
        const conservarNombre =
          regla.nombre.trim() !== '' &&
          regla.nombre !== (definicionFuente(regla.fuente)?.etiqueta ?? '');

        const nueva: ReglaPuntaje = {
          id: regla.id,
          nombre: conservarNombre ? regla.nombre : nombreSugerido,
          tipo,
          fuente,
          puntos: regla.puntos,
          permiteMultipleCorrectas: (tipo === 'ranking' || tipo === 'si_no' || fuente !== 'manual')
            ? false
            : (regla.permiteMultipleCorrectas ?? false),
        };

        if (tipo === 'ranking') nueva.posiciones = regla.posiciones ?? 3;
        if (fuente === 'posicion_piloto') {
          nueva.pilotoId = regla.pilotoId ?? this.pilotos()[0]?.id;
        }

        return nueva;
      }),
    );
  }

  protected setFuente(id: string, fuente: FuenteDatoF1): void {
    this.actualizar(id, (regla) => {
      const info = definicionFuente(fuente);
      const nombreSugerido = info?.etiqueta ?? regla.nombre;
      const conservarNombre =
        regla.nombre.trim() !== '' &&
        regla.nombre !== (definicionFuente(regla.fuente)?.etiqueta ?? '');

      const nueva: ReglaPuntaje = {
        ...regla,
        fuente,
        nombre: conservarNombre ? regla.nombre : nombreSugerido,
      };

      if (fuente === 'posicion_piloto') {
        nueva.pilotoId = regla.pilotoId ?? this.pilotos()[0]?.id;
      }
      if (fuente !== 'manual') {
        nueva.permiteMultipleCorrectas = false;
      } else {
        delete nueva.pilotoId;
      }

      if (regla.tipo === 'ranking') {
        nueva.posiciones = regla.posiciones ?? 3;
      } else {
        delete nueva.posiciones;
      }

      return nueva;
    });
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

      const fuentes = fuentesParaTipo(regla.tipo);
      if (!fuentes.some((f) => f.valor === regla.fuente)) {
        return `La fuente de dato de "${regla.nombre}" no es compatible con el tipo elegido.`;
      }

      if (
        regla.tipo === 'ranking' &&
        (!regla.posiciones || regla.posiciones < 1 || regla.posiciones > 20)
      ) {
        return `Indicá cuántas posiciones tiene "${regla.nombre}".`;
      }

      if (regla.fuente === 'posicion_piloto' && !regla.pilotoId) {
        return `Elegí un piloto para "${regla.nombre}".`;
      }
    }

    return null;
  }

  private limpiarRegla(regla: ReglaPuntaje): ReglaPuntaje {
    const base: ReglaPuntaje = {
      id: regla.id,
      nombre: regla.nombre.trim(),
      tipo: regla.tipo,
      fuente: regla.fuente,
      puntos: regla.puntos,
    };

    if (regla.tipo === 'ranking') base.posiciones = regla.posiciones;
    if (regla.fuente === 'posicion_piloto') base.pilotoId = regla.pilotoId;
    return base;
  }

  private normalizar(valor: string): number {
    const numero = Number(valor);
    if (!Number.isFinite(numero)) return 0;
    return Math.max(0, Math.min(100, Math.round(numero)));
  }
}
