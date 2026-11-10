import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProdeResumen, Prodes } from '../../Servicios/prodes';
import { mensajeError } from '../../core/errores';

@Component({
  selector: 'app-mis-prodes',
  imports: [RouterLink],
  templateUrl: './mis-prodes.html',
  styleUrl: './mis-prodes.css',
})
export class MisProdes implements OnInit {
  private readonly prodes = inject(Prodes);

  protected readonly lista = signal<ProdeResumen[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly copiadoId = signal<string | null>(null);

  ngOnInit(): void {
    this.cargar();
  }

  protected copiarCodigo(prode: ProdeResumen): void {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;

    void navigator.clipboard.writeText(prode.codigoInvitacion).then(() => {
      this.copiadoId.set(prode.id);
      setTimeout(() => this.copiadoId.set(null), 2000);
    });
  }

  private cargar(): void {
    this.cargando.set(true);
    this.error.set(null);

    this.prodes.mios().subscribe({
      next: (lista) => {
        this.lista.set(lista);
        this.cargando.set(false);
      },
      error: (err) => {
        this.error.set(mensajeError(err));
        this.cargando.set(false);
      },
    });
  }
}
