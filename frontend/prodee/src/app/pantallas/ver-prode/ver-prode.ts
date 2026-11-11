import {
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import {
  CarreraProde,
  MiembroProde,
  ProdeDetalle,
  Prodes,
  Pronostico,
  RankingProde,
} from '../../Servicios/prodes';
import { F1, Piloto } from '../../Servicios/f1';
import { Auth } from '../../Servicios/auth';
import { mensajeError } from '../../core/errores';

type Tab = 'pronosticos' | 'ranking' | 'miembros' | 'reglas';

interface FilaComparativa {
  posicion: number;
  realId: string | null;
  mioId: string | null;
  acerto: boolean;
}

@Component({
  selector: 'app-ver-prode',
  imports: [DatePipe, RouterLink],
  templateUrl: './ver-prode.html',
  styleUrl: './ver-prode.css',
})
export class VerProde implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly prodesSvc = inject(Prodes);
  private readonly f1 = inject(F1);
  protected readonly auth = inject(Auth);

  protected readonly prode = signal<ProdeDetalle | null>(null);
  protected readonly carreras = signal<CarreraProde[]>([]);
  protected readonly pilotos = signal<Piloto[]>([]);
  protected readonly ranking = signal<RankingProde[]>([]);
  protected readonly miembros = signal<MiembroProde[]>([]);
  protected readonly pronosticosGrupo = signal<Pronostico[]>([]);

  protected readonly tab = signal<Tab>('pronosticos');
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly guardando = signal(false);
  protected readonly mensaje = signal<string | null>(null);
  protected readonly errorForm = signal<string | null>(null);
  protected readonly copiado = signal(false);
  protected readonly cargandoGrupo = signal(false);

  protected readonly carreraSel = signal<CarreraProde | null>(null);
  protected readonly seleccion = signal<Array<string | null>>([]);
  protected readonly pole = signal<string | null>(null);
  protected readonly vuelta = signal<string | null>(null);

  protected readonly esCreador = computed(
    () => this.prode()?.miRol === 'creador',
  );

  protected readonly pilotoPorId = computed<Record<string, Piloto>>(() =>
    Object.fromEntries(this.pilotos().map((piloto) => [piloto.id, piloto])),
  );

  protected readonly carrerasOrdenadas = computed(() =>
    [...this.carreras()].sort((a, b) => {
      const cerradaA = this.cerrada(a);
      const cerradaB = this.cerrada(b);
      if (cerradaA !== cerradaB) return cerradaA ? 1 : -1;
      return cerradaA ? b.ronda - a.ronda : a.ronda - b.ronda;
    }),
  );

  protected readonly comparativa = computed<FilaComparativa[]>(() => {
    const carrera = this.carreraSel();
    const prode = this.prode();
    const resultado = carrera?.resultado;
    if (!carrera || !prode || !resultado) return [];

    return Array.from({ length: prode.reglas.posiciones }, (_, indice) => {
      const realId = resultado.clasificacion[indice] ?? null;
      const mioId = carrera.miPronostico?.pilotoIds[indice] ?? null;
      return {
        posicion: indice + 1,
        realId,
        mioId,
        acerto: Boolean(mioId) && mioId === realId,
      };
    });
  });

  protected readonly totalPronosticos = computed(
    () => this.carreras().filter((carrera) => carrera.miPronostico).length,
  );

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      void this.router.navigate(['/mis-prodes']);
      return;
    }

    forkJoin({
      prode: this.prodesSvc.detalle(id),
      carreras: this.prodesSvc.carreras(id),
      ranking: this.prodesSvc.ranking(id),
      miembros: this.prodesSvc.miembros(id),
      pilotos: this.f1.pilotos(),
    }).subscribe({
      next: ({ prode, carreras, ranking, miembros, pilotos }) => {
        this.prode.set(prode);
        this.carreras.set(carreras);
        this.ranking.set(ranking);
        this.miembros.set(miembros);
        this.pilotos.set(pilotos);

        const proxima =
          carreras.find((carrera) => !this.cerrada(carrera)) ??
          carreras[carreras.length - 1] ??
          null;

        if (proxima) this.seleccionarCarrera(proxima);

        this.cargando.set(false);
      },
      error: (err) => {
        this.error.set(mensajeError(err));
        this.cargando.set(false);
      },
    });
  }

  protected cambiarTab(tab: Tab): void {
    this.tab.set(tab);
  }

  protected cerrada(carrera: CarreraProde): boolean {
    const limite = carrera.fechaClasificacion ?? carrera.fechaCarrera;
    return new Date(limite).getTime() <= Date.now();
  }

  protected seleccionarCarrera(
    carrera: CarreraProde,
    limpiarMensaje = true,
  ): void {
    const prode = this.prode();
    if (!prode) return;

    this.carreraSel.set(carrera);
    this.pronosticosGrupo.set([]);
    if (limpiarMensaje) this.mensaje.set(null);
    this.errorForm.set(null);

    const existente = carrera.miPronostico;
    const base = existente?.pilotoIds ?? [];

    this.seleccion.set(
      Array.from(
        { length: prode.reglas.posiciones },
        (_, indice) => base[indice] ?? null,
      ),
    );
    this.pole.set(existente?.polePilotoId ?? null);
    this.vuelta.set(existente?.vueltaRapidaPilotoId ?? null);
  }

  protected opciones(indice: number): Piloto[] {
    const usados = new Set(
      this.seleccion().filter(
        (id, posicion) => posicion !== indice && Boolean(id),
      ),
    );
    return this.pilotos().filter((piloto) => !usados.has(piloto.id));
  }

  protected setPiloto(indice: number, valor: string): void {
    const pilotoId = valor || null;
    this.seleccion.update((actual) => {
      const copia = [...actual];
      copia[indice] = pilotoId;
      return copia;
    });
  }

  protected setPole(valor: string): void {
    this.pole.set(valor || null);
  }

  protected setVuelta(valor: string): void {
    this.vuelta.set(valor || null);
  }

  protected guardar(): void {
    const prode = this.prode();
    const carrera = this.carreraSel();

    if (!prode || !carrera) return;

    if (this.seleccion().some((id) => !id)) {
      this.errorForm.set('Completá todas las posiciones antes de guardar.');
      return;
    }

    this.guardando.set(true);
    this.errorForm.set(null);
    this.mensaje.set(null);

    this.prodesSvc
      .guardarPronostico(prode.id, carrera.id, {
        pilotoIds: this.seleccion() as string[],
        polePilotoId: this.pole(),
        vueltaRapidaPilotoId: this.vuelta(),
      })
      .subscribe({
        next: (pronostico) => {
          this.carreras.update((lista) =>
            lista.map((item) =>
              item.id === carrera.id
                ? { ...item, miPronostico: pronostico }
                : item,
            ),
          );

          const actualizada = this.carreras().find(
            (item) => item.id === carrera.id,
          );
          if (actualizada) this.carreraSel.set(actualizada);

          this.mensaje.set('Pronóstico guardado correctamente.');
          this.guardando.set(false);
          this.refrescarResumen();
        },
        error: (err) => {
          this.errorForm.set(mensajeError(err));
          this.guardando.set(false);
        },
      });
  }

  protected verPronosticosDelGrupo(): void {
    const prode = this.prode();
    const carrera = this.carreraSel();
    if (!prode || !carrera) return;

    this.cargandoGrupo.set(true);
    this.prodesSvc.pronosticosDelGrupo(prode.id, carrera.id).subscribe({
      next: (pronosticos) => {
        this.pronosticosGrupo.set(pronosticos);
        this.cargandoGrupo.set(false);
      },
      error: (err) => {
        this.errorForm.set(mensajeError(err));
        this.cargandoGrupo.set(false);
      },
    });
  }

  protected recalcular(): void {
    const prode = this.prode();
    if (!prode) return;

    this.prodesSvc.recalcular(prode.id).subscribe({
      next: (respuesta) => {
        this.mensaje.set(
          `Puntajes recalculados (${respuesta.actualizados} pronósticos).`,
        );
        this.refrescarResumen();
        this.recargarCarreras(prode.id);
      },
      error: (err) => this.errorForm.set(mensajeError(err)),
    });
  }

  protected eliminar(): void {
    const prode = this.prode();
    if (!prode) return;

    const confirmado =
      typeof window === 'undefined' ||
      window.confirm(
        `¿Eliminar "${prode.nombre}"? Se borrarán todos los pronósticos y no se puede deshacer.`,
      );
    if (!confirmado) return;

    this.prodesSvc.eliminar(prode.id).subscribe({
      next: () => void this.router.navigate(['/mis-prodes']),
      error: (err) => this.errorForm.set(mensajeError(err)),
    });
  }

  protected copiarCodigo(): void {
    const codigo = this.prode()?.codigoInvitacion;
    if (!codigo || typeof navigator === 'undefined' || !navigator.clipboard) {
      return;
    }

    void navigator.clipboard.writeText(codigo).then(() => {
      this.copiado.set(true);
      setTimeout(() => this.copiado.set(false), 2000);
    });
  }

  protected nombrePiloto(id: string | null | undefined): string {
    if (!id) return '—';
    return this.pilotoPorId()[id]?.nombreCompleto ?? id;
  }

  protected colorPiloto(id: string | null | undefined): string {
    if (!id) return '#888888';
    return this.pilotoPorId()[id]?.equipo?.color ?? '#888888';
  }

  protected siglasPiloto(id: string | null | undefined): string {
    if (!id) return '—';
    return this.pilotoPorId()[id]?.codigo ?? '—';
  }

  protected puntosCarrera(carrera: CarreraProde): number | null {
    return carrera.miPronostico ? carrera.miPronostico.puntos : null;
  }

  protected esMiUsuario(usuarioId: string): boolean {
    return this.auth.usuario()?.id === usuarioId;
  }

  private refrescarResumen(): void {
    const prode = this.prode();
    if (!prode) return;

    this.prodesSvc.ranking(prode.id).subscribe({
      next: (ranking) => this.ranking.set(ranking),
      error: () => undefined,
    });
    this.prodesSvc.detalle(prode.id).subscribe({
      next: (detalle) => this.prode.set(detalle),
      error: () => undefined,
    });
  }

  private recargarCarreras(prodeId: string): void {
    this.prodesSvc.carreras(prodeId).subscribe({
      next: (carreras) => {
        this.carreras.set(carreras);
        const seleccionada = this.carreraSel();
        if (seleccionada) {
          const actualizada = carreras.find(
            (carrera) => carrera.id === seleccionada.id,
          );
          if (actualizada) this.seleccionarCarrera(actualizada, false);
        }
      },
      error: () => undefined,
    });
  }
}
