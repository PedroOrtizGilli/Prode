import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { Carrera, Equipo, F1, GuardarResultadoPayload, Piloto } from '../../../Servicios/f1';
import { mensajeError } from '../../../core/errores';

@Component({
  selector: 'app-admin-resultados',
  imports: [DatePipe, FormsModule, RouterLink],
  templateUrl: './resultados.html',
  styleUrl: './resultados.css',
})
export class AdminResultados implements OnInit {
  private readonly f1 = inject(F1);

  protected readonly anioActual = new Date().getFullYear();
  protected readonly temporada = signal(this.anioActual);
  protected readonly cargando = signal(true);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal<string | null>(null);

  protected readonly carreras = signal<Carrera[]>([]);
  protected readonly pilotos = signal<Piloto[]>([]);
  protected readonly equipos = signal<Equipo[]>([]);
  protected readonly carreraSel = signal<Carrera | null>(null);

  protected readonly polePilotoId = signal<string>('');
  protected readonly vueltaRapidaPilotoId = signal<string>('');
  protected readonly equipoGanadorId = signal<string>('');
  protected readonly clasificacion = signal<string[]>([]);
  protected readonly abandonos = signal<string[]>([]);

  protected readonly posiciones = Array.from({ length: 20 }, (_, i) => i);

  protected readonly pilotoPorId = computed<Record<string, Piloto>>(() =>
    Object.fromEntries(this.pilotos().map((p) => [p.id, p])),
  );

  ngOnInit(): void {
    this.cargar();
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.mensaje.set(null);
    forkJoin({
      carreras: this.f1.calendario(this.temporada()),
      pilotos: this.f1.pilotos(),
      equipos: this.f1.equipos(),
    }).subscribe({
      next: ({ carreras, pilotos, equipos }) => {
        this.carreras.set([...carreras].sort((a, b) => a.ronda - b.ronda));
        this.pilotos.set(pilotos);
        this.equipos.set(equipos);
        this.cargando.set(false);
        const actual = this.carreraSel();
        if (actual) {
          const refrescada = carreras.find((c) => c.id === actual.id) ?? null;
          this.carreraSel.set(refrescada);
        }
      },
      error: (err) => {
        this.error.set(mensajeError(err));
        this.cargando.set(false);
      },
    });
  }

  protected cambiarTemporada(valor: string): void {
    const numero = Number(valor);
    if (Number.isInteger(numero) && numero >= 1950 && numero <= 2100) {
      this.temporada.set(numero);
      this.carreraSel.set(null);
      this.limpiarFormulario();
      this.cargar();
    }
  }

  protected seleccionar(carrera: Carrera): void {
    this.carreraSel.set(carrera);
    this.error.set(null);
    this.mensaje.set(null);
    this.cargando.set(true);

    this.f1.resultado(carrera.id).subscribe({
      next: (resultado) => {
        this.polePilotoId.set(resultado?.polePilotoId ?? '');
        this.vueltaRapidaPilotoId.set(resultado?.vueltaRapidaPilotoId ?? '');
        this.equipoGanadorId.set(resultado?.equipoGanadorId ?? '');
        this.abandonos.set(resultado?.abandonos ?? []);
        const clas = resultado?.clasificacion ?? [];
        this.clasificacion.set(
          Array.from({ length: 20 }, (_, i) => clas[i] ?? ''),
        );
        this.cargando.set(false);
      },
      error: (err) => {
        this.error.set(mensajeError(err));
        this.cargando.set(false);
      },
    });
  }

  protected setClasificacion(indice: number, valor: string): void {
    this.clasificacion.update((actual) => {
      const copia = [...actual];
      copia[indice] = valor;
      return copia;
    });
  }

  protected opcionesClasificacion(indice: number): Piloto[] {
    const actual = this.clasificacion()[indice];
    const usados = new Set(
      this.clasificacion().filter((id, i) => i !== indice && Boolean(id)),
    );
    return this.pilotos().filter((p) => p.id === actual || !usados.has(p.id));
  }

  protected toggleAbandono(id: string): void {
    this.abandonos.update((actual) => {
      if (actual.includes(id)) return actual.filter((x) => x !== id);
      return [...actual, id];
    });
  }

  protected esAbandono(id: string): boolean {
    return this.abandonos().includes(id);
  }

  protected guardar(): void {
    const carrera = this.carreraSel();
    if (!carrera) return;

    const clasificacion = this.clasificacion().filter((id) => id && id.trim());
    const vistos = new Set<string>();
    for (const id of clasificacion) {
      if (vistos.has(id)) {
        this.error.set('La clasificación no puede tener pilotos repetidos.');
        return;
      }
      vistos.add(id);
    }

    const payload: GuardarResultadoPayload = {
      polePilotoId: this.polePilotoId() || null,
      vueltaRapidaPilotoId: this.vueltaRapidaPilotoId() || null,
      equipoGanadorId: this.equipoGanadorId() || null,
      abandonos: this.abandonos(),
      clasificacion,
    };

    this.guardando.set(true);
    this.error.set(null);
    this.mensaje.set(null);

    this.f1.guardarResultado(carrera.id, payload).subscribe({
      next: (res) => {
        this.guardando.set(false);
        this.mensaje.set(
          `Resultado guardado. Pronósticos recalculados: ${res.pronosticosActualizados}.`,
        );
        this.cargar();
      },
      error: (err) => {
        this.error.set(mensajeError(err));
        this.guardando.set(false);
      },
    });
  }

  protected nombrePiloto(id: string | null | undefined): string {
    if (!id) return '—';
    return this.pilotoPorId()[id]?.nombreCompleto ?? id;
  }

  private limpiarFormulario(): void {
    this.polePilotoId.set('');
    this.vueltaRapidaPilotoId.set('');
    this.equipoGanadorId.set('');
    this.abandonos.set([]);
    this.clasificacion.set(Array.from({ length: 20 }, () => ''));
  }
}
