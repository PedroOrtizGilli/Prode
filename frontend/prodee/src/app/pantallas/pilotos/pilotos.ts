import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { Equipo, F1, Piloto } from '../../Servicios/f1';
import { mensajeError } from '../../core/errores';

interface GrupoEquipo {
  equipo: Equipo | null;
  pilotos: Piloto[];
}

@Component({
  selector: 'app-pilotos',
  imports: [],
  templateUrl: './pilotos.html',
  styleUrl: './pilotos.css',
})
export class Pilotos implements OnInit {
  private readonly f1 = inject(F1);

  protected readonly pilotos = signal<Piloto[]>([]);
  protected readonly equipos = signal<Equipo[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly grupos = computed<GrupoEquipo[]>(() => {
    const mapa = new Map<string, GrupoEquipo>();

    for (const piloto of this.pilotos()) {
      const clave = piloto.equipoId ?? 'sin-equipo';
      const grupo = mapa.get(clave) ?? {
        equipo: piloto.equipo,
        pilotos: [],
      };
      grupo.pilotos.push(piloto);
      mapa.set(clave, grupo);
    }

    return [...mapa.values()]
      .map((grupo) => ({
        ...grupo,
        pilotos: grupo.pilotos.sort((a, b) => {
          const numeroA = a.numero ?? 999;
          const numeroB = b.numero ?? 999;
          return numeroA - numeroB;
        }),
      }))
      .sort((a, b) =>
        (a.equipo?.nombre ?? 'zzz').localeCompare(
          b.equipo?.nombre ?? 'zzz',
        ),
      );
  });

  ngOnInit(): void {
    this.cargando.set(true);

    this.f1.pilotos().subscribe({
      next: (pilotos) => {
        this.pilotos.set(pilotos);
        this.cargando.set(false);
      },
      error: (err) => {
        this.error.set(mensajeError(err));
        this.cargando.set(false);
      },
    });

    this.f1.equipos().subscribe({
      next: (equipos) => this.equipos.set(equipos),
      error: () => undefined,
    });
  }
}
