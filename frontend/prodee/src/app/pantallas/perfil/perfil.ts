import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Auth } from '../../Servicios/auth';
import { ProdeResumen, Prodes } from '../../Servicios/prodes';
import { mensajeError } from '../../core/errores';

function passwordsIguales(group: AbstractControl): ValidationErrors | null {
  const nueva = group.get('nuevaPassword')?.value;
  const confirmar = group.get('confirmarPassword')?.value;
  if (!nueva && !confirmar) return null;
  return nueva === confirmar ? null : { noCoinciden: true };
}

@Component({
  selector: 'app-perfil',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './perfil.html',
  styleUrl: './perfil.css',
})
export class Perfil implements OnInit {
  private readonly fb = inject(FormBuilder);
  protected readonly auth = inject(Auth);
  private readonly prodesSvc = inject(Prodes);

  protected readonly guardandoDatos = signal(false);
  protected readonly guardandoPassword = signal(false);
  protected readonly errorDatos = signal<string | null>(null);
  protected readonly okDatos = signal<string | null>(null);
  protected readonly errorPassword = signal<string | null>(null);
  protected readonly okPassword = signal<string | null>(null);

  protected readonly prodes = signal<ProdeResumen[]>([]);
  protected readonly cargandoProdes = signal(true);

  protected readonly totalPuntos = computed(() =>
    this.prodes().reduce((total, prode) => total + prode.misPuntos, 0),
  );

  protected readonly totalPronosticos = computed(() =>
    this.prodes().reduce(
      (total, prode) => total + prode.pronosticosCargados,
      0,
    ),
  );

  protected readonly datosForm = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
  });

  protected readonly passwordForm = this.fb.nonNullable.group(
    {
      passwordActual: ['', [Validators.required]],
      nuevaPassword: ['', [Validators.required, Validators.minLength(8)]],
      confirmarPassword: ['', [Validators.required]],
    },
    { validators: passwordsIguales },
  );

  ngOnInit(): void {
    const usuario = this.auth.usuario();
    if (usuario) {
      this.datosForm.setValue({
        nombre: usuario.nombre,
        email: usuario.email,
      });
    }

    this.prodesSvc.mios().subscribe({
      next: (lista) => {
        this.prodes.set(lista);
        this.cargandoProdes.set(false);
      },
      error: () => this.cargandoProdes.set(false),
    });
  }

  protected guardarDatos(): void {
    if (this.datosForm.invalid) {
      this.datosForm.markAllAsTouched();
      return;
    }

    this.guardandoDatos.set(true);
    this.errorDatos.set(null);
    this.okDatos.set(null);

    this.auth.actualizarPerfil(this.datosForm.getRawValue()).subscribe({
      next: () => {
        this.okDatos.set('Datos actualizados correctamente.');
        this.guardandoDatos.set(false);
      },
      error: (err) => {
        this.errorDatos.set(mensajeError(err));
        this.guardandoDatos.set(false);
      },
    });
  }

  protected cambiarPassword(): void {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }

    this.guardandoPassword.set(true);
    this.errorPassword.set(null);
    this.okPassword.set(null);

    const { passwordActual, nuevaPassword } =
      this.passwordForm.getRawValue();

    this.auth
      .actualizarPerfil({ passwordActual, nuevaPassword })
      .subscribe({
        next: () => {
          this.okPassword.set('Contraseña actualizada correctamente.');
          this.passwordForm.reset();
          this.guardandoPassword.set(false);
        },
        error: (err) => {
          this.errorPassword.set(mensajeError(err));
          this.guardandoPassword.set(false);
        },
      });
  }
}
