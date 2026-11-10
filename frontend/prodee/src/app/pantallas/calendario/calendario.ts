import { Component, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Carrera, F1, Piloto } from '../../Servicios/f1';
import { mensajeError } from '../../core/errores';

@Component({
  selector: 'app-calendario',
  imports: [DatePipe],
  templateUrl: './calendario.html',
  styleUrl: './calendario.css',
})
export class Calendario implements OnInit {
  private readonly f1 = inject(F1);

  private readonly anioActual = new Date().getFullYear();

  protected readonly temporada = signal(this.anioActual);
  protected readonly anios = Array.from(
    { length: 9 },
    (_, indice) => this.anioActual - indice,
  );
  protected readonly carreras = signal<Carrera[]>([]);
  protected readonly pilotos = signal<Record<string, Piloto>>({});
  protected readonly proximaId = signal<string | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.f1.pilotos().subscribe({
      next: (pilotos) => {
        this.pilotos.set(
          Object.fromEntries(pilotos.map((piloto) => [piloto.id, piloto])),
        );
      },
      error: () => undefined,
    });

    this.f1.proximaCarrera().subscribe({
      next: (carrera) => this.proximaId.set(carrera?.id ?? null),
      error: () => undefined,
    });

    this.cargar();
  }

  protected cambiarTemporada(temporada: number): void {
    this.temporada.set(temporada);
    this.cargar();
  }

  protected nombrePiloto(id: string | null | undefined): string {
    if (!id) return '—';
    return this.pilotos()[id]?.nombreCompleto ?? id;
  }

  protected podio(carrera: Carrera): string[] {
    return (carrera.resultado?.clasificacion ?? []).slice(0, 3);
  }

  protected etiquetaEstado(carrera: Carrera): string {
    if (carrera.id === this.proximaId()) return 'Próxima';
    switch (carrera.estado) {
      case 'en_curso':
        return 'En curso';
      case 'finalizada':
        return 'Finalizada';
      default:
        return 'Programada';
    }
  }

  private cargar(): void {
    this.cargando.set(true);
    this.error.set(null);

    this.f1.calendario(this.temporada()).subscribe({
      next: (carreras) => {
        this.carreras.set(carreras);
        this.cargando.set(false);
      },
      error: (err) => {
        this.error.set(mensajeError(err));
        this.cargando.set(false);
      },
    });
  }
}
