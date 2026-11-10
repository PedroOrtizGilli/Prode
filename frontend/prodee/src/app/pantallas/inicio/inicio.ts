import {
  Component,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Noticias, Noticia } from '../../Servicios/noticias';
import { Carrera, F1 } from '../../Servicios/f1';

@Component({
  selector: 'app-inicio',
  imports: [RouterLink, DatePipe],
  templateUrl: './inicio.html',
  styleUrl: './inicio.css',
})
export class Inicio implements OnInit, OnDestroy {
  private readonly noticiasService = inject(Noticias);
  private readonly f1 = inject(F1);

  private readonly ITEMS_POR_TANDA = 6;

  protected readonly anio = new Date().getFullYear();
  protected readonly noticias = signal<Noticia[]>([]);
  protected readonly cargando = signal(false);
  protected readonly hayMas = signal(true);
  protected readonly errorNoticias = signal(false);

  protected readonly proxima = signal<Carrera | null>(null);
  protected readonly proximasCarreras = signal<Carrera[]>([]);
  protected readonly cuentaRegresiva = signal('—');

  private paginaActual = 0;
  private intervalo?: ReturnType<typeof setInterval>;

  ngOnInit(): void {
    this.cargarNoticias();

    this.f1.proximaCarrera().subscribe({
      next: (carrera) => {
        this.proxima.set(carrera);
        if (carrera) this.iniciarCuentaRegresiva(carrera);
      },
      error: () => undefined,
    });

    this.f1.calendario().subscribe({
      next: (carreras) => {
        const ahora = Date.now();
        this.proximasCarreras.set(
          carreras
            .filter((carrera) => new Date(carrera.fechaCarrera).getTime() > ahora)
            .slice(0, 3),
        );
      },
      error: () => undefined,
    });
  }

  ngOnDestroy(): void {
    if (this.intervalo) clearInterval(this.intervalo);
  }

  protected cargarNoticias(): void {
    if (this.cargando() || !this.hayMas()) return;

    this.cargando.set(true);
    this.errorNoticias.set(false);
    const desde = this.paginaActual * this.ITEMS_POR_TANDA;

    this.noticiasService
      .obtenerNoticias(desde, this.ITEMS_POR_TANDA)
      .subscribe({
        next: (nuevas) => {
          this.noticias.update((actuales) => [...actuales, ...nuevas]);
          this.paginaActual++;
          this.hayMas.set(nuevas.length === this.ITEMS_POR_TANDA);
          this.cargando.set(false);
        },
        error: () => {
          this.errorNoticias.set(true);
          this.cargando.set(false);
        },
      });
  }

  protected trackByNoticia(_: number, noticia: Noticia): number {
    return noticia.id;
  }

  private iniciarCuentaRegresiva(carrera: Carrera): void {
    const actualizar = () => {
      const diferencia = new Date(carrera.fechaCarrera).getTime() - Date.now();

      if (diferencia <= 0) {
        this.cuentaRegresiva.set('En curso');
        return;
      }

      const dias = Math.floor(diferencia / 86_400_000);
      const horas = Math.floor((diferencia % 86_400_000) / 3_600_000);
      const minutos = Math.floor((diferencia % 3_600_000) / 60_000);
      const segundos = Math.floor((diferencia % 60_000) / 1000);

      this.cuentaRegresiva.set(
        `${dias}d ${horas}h ${minutos}m ${segundos}s`,
      );
    };

    actualizar();

    if (typeof window !== 'undefined') {
      this.intervalo = setInterval(actualizar, 1000);
    }
  }
}
