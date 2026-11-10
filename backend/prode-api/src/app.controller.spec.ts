import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('estado', () => {
    it('devuelve el estado del servicio', () => {
      const estado = appController.getHello();
      expect(estado.servicio).toBe('prode-api');
      expect(estado.estado).toBe('ok');
    });
  });
});
