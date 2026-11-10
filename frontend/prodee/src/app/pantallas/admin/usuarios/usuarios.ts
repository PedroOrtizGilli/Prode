import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Admin } from '../../../Servicios/admin';
import { Usuario } from '../../../core/modelos';
import { mensajeError } from '../../../core/errores';

@Component({
  selector: 'app-admin-usuarios',
  imports: [DatePipe],
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.css',
})
export class AdminUsuarios implements OnInit {
  private readonly admin = inject(Admin);

  protected readonly usuarios = signal<Usuario[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly busqueda = signal('');

  protected readonly filtrados = computed(() => {
    const termino = this.busqueda().trim().toLowerCase();
    if (!termino) return this.usuarios();

    return this.usuarios().filter(
      (usuario) =>
        usuario.username.toLowerCase().includes(termino) ||
        usuario.nombre.toLowerCase().includes(termino) ||
        usuario.email.toLowerCase().includes(termino),
    );
  });

  protected readonly cantidadAdmins = computed(
    () => this.usuarios().filter((u) => u.rol === 'administrador').length,
  );

  ngOnInit(): void {
    this.admin.usuarios().subscribe({
      next: (usuarios) => {
        this.usuarios.set(usuarios);
        this.cargando.set(false);
      },
      error: (err) => {
        this.error.set(mensajeError(err));
        this.cargando.set(false);
      },
    });
  }

  protected actualizarBusqueda(valor: string): void {
    this.busqueda.set(valor);
  }
}
