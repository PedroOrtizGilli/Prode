import { Component, inject, OnInit, signal } from '@angular/core';
import { JsonPipe } from '@angular/common';
import { Admin, EstadisticasAdmin } from '../../../Servicios/admin';
import { F1, ResumenSincronizacion } from '../../../Servicios/f1';
import { mensajeError } from '../../../core/errores';

type TrabajoSync = 'todo' | 'calendario' | 'pilotos' | 'resultados';

@Component({
  selector: 'app-admin-estadisticas',
  imports: [JsonPipe],
  templateUrl: './estadisticas.html',
  styleUrl: './estadisticas.css',
})
export class AdminEstadisticas implements OnInit {
  private readonly admin = inject(Admin);
  private readonly f1 = inject(F1);

  protected readonly anioActual = new Date().getFullYear();
  protected readonly temporada = signal(this.anioActual);

  protected readonly estadisticas = signal<EstadisticasAdmin | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly sincronizando = signal<TrabajoSync | null>(null);
  protected readonly errorSync = signal<string | null>(null);
  protected readonly okSync = signal<string | null>(null);
  protected readonly ultimoResumen = signal<ResumenSincronizacion | null>(null);

  ngOnInit(): void {
    this.cargarEstadisticas();
  }

  protected cambiarTemporada(valor: string): void {
    const numero = Number(valor);
    if (Number.isInteger(numero) && numero >= 1950 && numero <= 2100) {
      this.temporada.set(numero);
    }
  }

  protected sincronizar(que: TrabajoSync): void {
    this.sincronizando.set(que);
    this.errorSync.set(null);
    this.okSync.set(null);
    this.ultimoResumen.set(null);

    this.f1.sincronizar(que, this.temporada()).subscribe({
      next: (resumen) => {
        this.ultimoResumen.set(resumen);
        this.okSync.set(this.describirResultado(que, resumen));
        this.sincronizando.set(null);
        this.cargarEstadisticas();
      },
      error: (err) => {
        this.errorSync.set(mensajeError(err));
        this.sincronizando.set(null);
      },
    });
  }

  protected etiquetaBoton(que: TrabajoSync): string {
    if (this.sincronizando() === que) return 'Sincronizando…';
    switch (que) {
      case 'calendario':
        return 'Sincronizar calendario';
      case 'pilotos':
        return 'Sincronizar pilotos';
      case 'resultados':
        return 'Sincronizar resultados';
      default:
        return 'Sincronizar todo';
    }
  }

  private describirResultado(
    que: TrabajoSync,
    resumen: ResumenSincronizacion,
  ): string {
    switch (que) {
      case 'calendario':
        return `Calendario ${resumen.temporada}: ${resumen.carreras ?? 0} carreras.`;
      case 'pilotos':
        return `Pilotos ${resumen.temporada}: ${resumen.pilotos?.pilotos ?? 0} pilotos, ${
          resumen.pilotos?.equipos ?? 0
        } equipos.`;
      case 'resultados':
        return `Resultados ${resumen.temporada}: ${
          resumen.carrerasConResultados ?? 0
        } carreras actualizadas.`;
      default:
        return `Sincronización completa de ${resumen.temporada}: ${
          resumen.calendario?.carreras ?? 0
        } carreras, ${resumen.pilotos?.pilotos ?? 0} pilotos y ${
          resumen.resultados?.carrerasConResultados ?? 0
        } resultados.`;
    }
  }

  private cargarEstadisticas(): void {
    this.cargando.set(true);
    this.admin.estadisticas().subscribe({
      next: (estadisticas) => {
        this.estadisticas.set(estadisticas);
        this.cargando.set(false);
      },
      error: (err) => {
        this.error.set(mensajeError(err));
        this.cargando.set(false);
      },
    });
  }
}
