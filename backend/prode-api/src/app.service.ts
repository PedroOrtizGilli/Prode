import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getEstado() {
    return {
      servicio: 'prode-api',
      estado: 'ok',
      version: '1.0.0',
      fecha: new Date().toISOString(),
    };
  }
}
