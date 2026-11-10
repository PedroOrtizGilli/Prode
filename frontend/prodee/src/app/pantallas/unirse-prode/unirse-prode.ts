import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Prodes } from '../../Servicios/prodes';
import { mensajeError } from '../../core/errores';

@Component({
  selector: 'app-unirse-prode',
  imports: [RouterLink],
  templateUrl: './unirse-prode.html',
  styleUrl: './unirse-prode.css',
})
export class UnirseProde {
  private readonly prodes = inject(Prodes);
  private readonly router = inject(Router);

  protected readonly codigo = signal('');
  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected actualizarCodigo(valor: string): void {
    this.codigo.set(valor.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8));
  }

  protected unirse(): void {
    const codigo = this.codigo().trim();

    if (codigo.length < 4) {
      this.error.set('Ingresá un código de invitación válido.');
      return;
    }

    this.cargando.set(true);
    this.error.set(null);

    this.prodes.unirse(codigo).subscribe({
      next: (prode) =>
        void this.router.navigate(['/ver-prode', prode.id]),
      error: (err) => {
        this.error.set(mensajeError(err));
        this.cargando.set(false);
      },
    });
  }
}
