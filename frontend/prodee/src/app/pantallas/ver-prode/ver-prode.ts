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
  ETIQUETAS_TIPO_CONTROL,
  MiembroProde,
  ProdeDetalle,
  Prodes,
  Pronostico,
  RankingProde,
  ReglaPuntaje,
  RespuestaRegla,
  ValorRespuesta,
  definicionFuente,
} from '../../Servicios/prodes';
import { Equipo, F1, Piloto } from '../../Servicios/f1';
import { Auth } from '../../Servicios/auth';
import { mensajeError } from '../../core/errores';

type Tab = 'pronosticos' | 'ranking' | 'miembros' | 'reglas';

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
  protected readonly equipos = signal<Equipo[]>([]);
  protected readonly ranking = signal<RankingProde[]>([]);
  protected readonly miembros = signal<MiembroProde[]>([]);
  protected readonly pronosticosGrupo = signal<Pronostico[]>([]);

  protected readonly etiquetasTipo = ETIQUETAS_TIPO_CONTROL;
  protected readonly posicionesFinales = Array.from(
    { length: 20 },
    (_, indice) => indice + 1,
  );

  protected readonly tab = signal<Tab>('pronosticos');
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly guardando = signal(false);
  protected readonly mensaje = signal<string | null>(null);
  protected readonly errorForm = signal<string | null>(null);
  protected readonly copiado = signal(false);
  protected readonly cargandoGrupo = signal(false);

  protected readonly carreraSel = signal<CarreraProde | null>(null);
  protected readonly respuestas = signal<Record<string, ValorRespuesta>>({});

  protected readonly esCreador = computed(
    () => this.prode()?.miRol === 'creador',
  );

  protected readonly reglas = computed<ReglaPuntaje[]>(() => {
    const prode = this.prode();
    return Array.isArray(prode?.reglas?.reglas) ? prode.reglas.reglas : [];
  });

  protected readonly pilotoPorId = computed<Record<string, Piloto>>(() =>
    Object.fromEntries(this.pilotos().map((piloto) => [piloto.id, piloto])),
  );

  protected readonly equipoPorId = computed<Record<string, Equipo>>(() =>
    Object.fromEntries(this.equipos().map((equipo) => [equipo.id, equipo])),
  );

  protected readonly carrerasOrdenadas = computed(() =>
    [...this.carreras()].sort((a, b) => {
      const cerradaA = this.cerrada(a);
      const cerradaB = this.cerrada(b);
      if (cerradaA !== cerradaB) return cerradaA ? 1 : -1;
      return cerradaA ? b.ronda - a.ronda : a.ronda - b.ronda;
    }),
  );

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
      equipos: this.f1.equipos(),
    }).subscribe({
      next: ({ prode, carreras, ranking, miembros, pilotos, equipos }) => {
        this.prode.set(prode);
        this.carreras.set(carreras);
        this.ranking.set(ranking);
        this.miembros.set(miembros);
        this.pilotos.set(pilotos);
        this.equipos.set(equipos);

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

    const existentes = new Map(
      (carrera.miPronostico?.respuestas ?? []).map((respuesta) => [
        respuesta.reglaId,
        respuesta.valor,
      ]),
    );

    const inicial: Record<string, ValorRespuesta> = {};
    for (const regla of this.reglas()) {
      inicial[regla.id] = this.valorInicial(
        regla,
        existentes.get(regla.id),
      );
    }

    this.respuestas.set(inicial);
  }

  protected valor(reglaId: string): ValorRespuesta {
    return this.respuestas()[reglaId] ?? null;
  }

  protected valorTexto(reglaId: string): string {
    const valor = this.respuestas()[reglaId];
    return typeof valor === 'string' ? valor : '';
  }

  protected valorNumero(reglaId: string): number | null {
    const valor = this.respuestas()[reglaId];
    return typeof valor === 'number' ? valor : null;
  }

  protected valorTop(reglaId: string, indice: number): string {
    const valor = this.respuestas()[reglaId];
    return Array.isArray(valor) ? (valor[indice] ?? '') : '';
  }

  protected opcionesTop(reglaId: string, indice: number): Piloto[] {
    const valor = this.respuestas()[reglaId];
    const todos = Array.isArray(valor) ? valor : [];
    const usados = new Set(
      todos.filter(
        (id, posicion) => posicion !== indice && Boolean(id),
      ) as string[],
    );
    const actual = todos[indice];
    return this.pilotos().filter(
      (piloto) => piloto.id === actual || !usados.has(piloto.id),
    );
  }

  protected opcionesMultiple(reglaId: string): Piloto[] {
    return this.pilotos();
  }

  protected estaSeleccionadoMultiple(reglaId: string, id: string): boolean {
    const valor = this.respuestas()[reglaId];
    return Array.isArray(valor) && valor.includes(id);
  }

  protected toggleMultiple(reglaId: string, id: string): void {
    this.respuestas.update((actuales) => {
      const valor = actuales[reglaId];
      const lista = Array.isArray(valor) ? [...valor] : [];
      const indice = lista.indexOf(id);
      if (indice >= 0) {
        lista.splice(indice, 1);
      } else {
        lista.push(id);
      }
      return { ...actuales, [reglaId]: lista };
    });
  }

  protected setTop(
    reglaId: string,
    indice: number,
    pilotoId: string,
  ): void {
    this.respuestas.update((actuales) => {
      const valor = actuales[reglaId];
      const copia = Array.isArray(valor) ? [...valor] : [];
      copia[indice] = pilotoId;
      return { ...actuales, [reglaId]: copia };
    });
  }

  protected setPosicion(reglaId: string, valor: string): void {
    this.setValor(reglaId, valor ? Number(valor) : null);
  }

  protected setTexto(reglaId: string, valor: string): void {
    this.setValor(reglaId, valor);
  }

  protected setPilotoRespuesta(reglaId: string, valor: string): void {
    this.setValor(reglaId, valor || null);
  }

  protected setSiNo(reglaId: string, valor: boolean): void {
    this.setValor(reglaId, valor);
  }

  protected rangoPosiciones(regla: ReglaPuntaje): number[] {
    return Array.from({ length: regla.posiciones ?? 0 }, (_, i) => i + 1);
  }

  protected fuenteDef(regla: ReglaPuntaje) {
    return definicionFuente(regla.fuente);
  }

  protected usaEquipos(regla: ReglaPuntaje): boolean {
    return this.fuenteDef(regla)?.usaEquipos === true;
  }

  protected guardar(): void {
    const prode = this.prode();
    const carrera = this.carreraSel();

    if (!prode || !carrera) return;

    const respuestas: RespuestaRegla[] = [];

    for (const regla of this.reglas()) {
      const valor = this.respuestas()[regla.id];

      if (regla.tipo === 'ranking') {
        const pilotos = Array.isArray(valor) ? valor : [];
        const cantidad = regla.posiciones ?? 0;

        if (pilotos.length !== cantidad || pilotos.some((id) => !id)) {
          this.errorForm.set(
            `Completá las ${cantidad} posiciones de "${regla.nombre}".`,
          );
          return;
        }

        if (new Set(pilotos).size !== pilotos.length) {
          this.errorForm.set(`No repitas pilotos en "${regla.nombre}".`);
          return;
        }

        respuestas.push({ reglaId: regla.id, valor: pilotos });
        continue;
      }

      if (regla.tipo === 'seleccion') {
        if (typeof valor !== 'string' || !valor) {
          this.errorForm.set(`Elegí una opción en "${regla.nombre}".`);
          return;
        }
        respuestas.push({ reglaId: regla.id, valor });
        continue;
      }

      if (regla.tipo === 'seleccion_multiple') {
        const ids = Array.isArray(valor) ? valor.filter(Boolean) : [];
        if (new Set(ids).size !== ids.length) {
          this.errorForm.set(`No repitas opciones en "${regla.nombre}".`);
          return;
        }
        respuestas.push({ reglaId: regla.id, valor: ids });
        continue;
      }

      if (regla.tipo === 'numero') {
        if (typeof valor !== 'number' || !Number.isInteger(valor) || valor < 1) {
          this.errorForm.set(`Ingresá un número válido en "${regla.nombre}".`);
          return;
        }
        respuestas.push({ reglaId: regla.id, valor });
        continue;
      }

      if (regla.tipo === 'texto') {
        if (typeof valor !== 'string' || !valor.trim()) {
          this.errorForm.set(`Completá "${regla.nombre}".`);
          return;
        }
        respuestas.push({ reglaId: regla.id, valor: valor.trim() });
        continue;
      }

      if (regla.tipo === 'si_no') {
        if (typeof valor !== 'boolean') {
          this.errorForm.set(`Respondé "${regla.nombre}".`);
          return;
        }
        respuestas.push({ reglaId: regla.id, valor });
        continue;
      }
    }

    this.guardando.set(true);
    this.errorForm.set(null);
    this.mensaje.set(null);

    this.prodesSvc
      .guardarPronostico(prode.id, carrera.id, { respuestas })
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

  protected nombreEquipo(id: string | null | undefined): string {
    if (!id) return '—';
    return this.equipoPorId()[id]?.nombre ?? id;
  }

  protected colorPiloto(id: string | null | undefined): string {
    if (!id) return '#888888';
    return this.pilotoPorId()[id]?.equipo?.color ?? '#888888';
  }

  protected siglasPiloto(id: string | null | undefined): string {
    if (!id) return '—';
    return this.pilotoPorId()[id]?.codigo ?? '—';
  }

  protected descripcionRegla(regla: ReglaPuntaje): string {
    const fuente = this.fuenteDef(regla)?.etiqueta ?? 'Dato F1';
    if (regla.tipo === 'ranking') {
      return `${fuente} · Top ${regla.posiciones ?? 0} · ${regla.puntos} pts por posición`;
    }
    if (regla.fuente === 'posicion_piloto') {
      return `${fuente}: ${this.nombrePiloto(regla.pilotoId)}`;
    }
    return fuente;
  }

  protected formatearValor(
    regla: ReglaPuntaje,
    valor: ValorRespuesta | undefined,
  ): string {
    if (valor === null || valor === undefined) return '—';

    if (regla.tipo === 'ranking') {
      return Array.isArray(valor) && valor.length
        ? valor.map((id) => this.nombrePiloto(String(id))).join(', ')
        : '—';
    }

    if (regla.tipo === 'seleccion_multiple') {
      return Array.isArray(valor) && valor.length
        ? valor.map((id) => this.nombrePiloto(String(id))).join(', ')
        : 'Ninguno';
    }

    if (regla.tipo === 'seleccion') {
      const id = String(valor);
      return this.usaEquipos(regla) ? this.nombreEquipo(id) : this.nombrePiloto(id);
    }

    if (regla.tipo === 'numero') {
      return `${valor}`;
    }

    if (regla.tipo === 'texto') {
      return String(valor);
    }

    if (regla.tipo === 'si_no') {
      if (typeof valor === 'boolean') return valor ? 'Sí' : 'No';
      return '—';
    }

    return String(valor);
  }

  protected valorDePronostico(
    pronostico: Pronostico,
    reglaId: string,
  ): ValorRespuesta | undefined {
    return pronostico.respuestas?.find(
      (respuesta) => respuesta.reglaId === reglaId,
    )?.valor;
  }

  protected detalleDe(reglaId: string) {
    return (
      this.carreraSel()?.miPronostico?.desglose?.reglas.find(
        (detalle) => detalle.reglaId === reglaId,
      ) ?? null
    );
  }

  protected puntosCarrera(carrera: CarreraProde): number | null {
    return carrera.miPronostico ? carrera.miPronostico.puntos : null;
  }

  protected esMiUsuario(usuarioId: string): boolean {
    return this.auth.usuario()?.id === usuarioId;
  }

  private valorInicial(
    regla: ReglaPuntaje,
    previo: ValorRespuesta | undefined,
  ): ValorRespuesta {
    switch (regla.tipo) {
      case 'ranking': {
        const valores = Array.isArray(previo) ? previo : [];
        return Array.from(
          { length: regla.posiciones ?? 0 },
          (_, indice) =>
            typeof valores[indice] === 'string' ? valores[indice] : '',
        );
      }
      case 'seleccion_multiple':
        return Array.isArray(previo)
          ? previo.filter((v): v is string => typeof v === 'string')
          : [];
      case 'numero':
        return typeof previo === 'number' ? previo : null;
      case 'seleccion':
      case 'texto':
        return typeof previo === 'string' ? previo : null;
      case 'si_no':
        return typeof previo === 'boolean' ? previo : false;
      default:
        return null;
    }
  }

  private setValor(reglaId: string, valor: ValorRespuesta): void {
    this.respuestas.update((actuales) => ({
      ...actuales,
      [reglaId]: valor,
    }));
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
