import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ProdeDetalle, Prodes } from '../../Servicios/prodes';
import { mensajeError } from '../../core/errores';

const PUNTOS_POR_DEFECTO = [10, 6, 4, 3, 2, 1, 0, 0, 0, 0];

@Component({
  selector: 'app-crear-prode',
  imports: [RouterLink],
  templateUrl: './crear-prode.html',
  styleUrl: './crear-prode.css',
})
export class CrearProde {
  private readonly prodes = inject(Prodes);
  private readonly router = inject(Router);

  private readonly anioActual = new Date().getFullYear();

  protected readonly nombre = signal('');
  protected readonly descripcion = signal('');
  protected readonly temporada = signal(this.anioActual);
  protected readonly temporadas = [
    this.anioActual,
    this.anioActual + 1,
    this.anioActual - 1,
  ];

  protected readonly posiciones = signal(10);
  protected readonly puntos = signal<number[]>([...PUNTOS_POR_DEFECTO]);
  protected readonly puntosPole = signal(3);
  protected readonly puntosVueltaRapida = signal(2);

  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly creado = signal<ProdeDetalle | null>(null);
  protected readonly codigoCopiado = signal(false);

  protected readonly totalMaximo = computed(
    () =>
      this.puntos().reduce((total, punto) => total + punto, 0) +
      this.puntosPole() +
      this.puntosVueltaRapida(),
  );

  protected cambiarPosiciones(valor: number): void {
    const actuales = this.puntos();
    const nuevos = Array.from(
      { length: valor },
      (_, indice) => actuales[indice] ?? PUNTOS_POR_DEFECTO[indice] ?? 0,
    );
    this.posiciones.set(valor);
    this.puntos.set(nuevos);
  }

  protected setPunto(indice: number, valor: string): void {
    const numero = this.normalizar(valor);
    this.puntos.update((actuales) => {
      const copia = [...actuales];
      copia[indice] = numero;
      return copia;
    });
  }

  protected setPuntosPole(valor: string): void {
    this.puntosPole.set(this.normalizar(valor));
  }

  protected setPuntosVueltaRapida(valor: string): void {
    this.puntosVueltaRapida.set(this.normalizar(valor));
  }

  protected crear(): void {
    if (this.nombre().trim().length < 3) {
      this.error.set('El nombre del prode debe tener al menos 3 caracteres.');
      return;
    }

    this.cargando.set(true);
    this.error.set(null);

    this.prodes
      .crear({
        nombre: this.nombre().trim(),
        descripcion: this.descripcion().trim() || undefined,
        temporada: this.temporada(),
        reglas: {
          posiciones: this.posiciones(),
          puntosPorPosicion: this.puntos(),
          puntosPole: this.puntosPole(),
          puntosVueltaRapida: this.puntosVueltaRapida(),
        },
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

  private normalizar(valor: string): number {
    const numero = Number(valor);
    if (!Number.isFinite(numero)) return 0;
    return Math.max(0, Math.min(100, Math.round(numero)));
  }
}
