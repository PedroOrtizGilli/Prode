import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Usuario } from '../../entities/usuario.entity';

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ user?: Usuario }>();
    return request.user?.rol === 'administrador';
  }
}
