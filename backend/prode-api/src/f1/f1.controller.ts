import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminGuard } from '../common/guards/admin.guard';
import { GuardarResultadoDto } from './dto/guardar-resultado.dto';
import { SincronizarF1Dto } from './dto/sincronizar-f1.dto';
import { F1Service } from './f1.service';

@Controller('f1')
export class F1Controller {
  constructor(private readonly f1: F1Service) {}

  @Get('calendario')
  calendario(@Query('temporada') temporada?: string) {
    const anio = this.parsearTemporada(temporada);
    return this.f1.calendario(anio);
  }

  @Get('pilotos')
  pilotos() {
    return this.f1.pilotosConEquipo();
  }

  @Get('equipos')
  equipos() {
    return this.f1.equiposDeLaGrilla();
  }

  @Get('proxima')
  proxima() {
    return this.f1.proximaCarrera();
  }

  @Get('carreras/:id')
  carrera(@Param('id', ParseUUIDPipe) id: string) {
    return this.f1.carrera(id);
  }

  @Get('carreras/:id/resultado')
  resultado(@Param('id', ParseUUIDPipe) id: string) {
    return this.f1.resultado(id);
  }

  @Put('carreras/:id/resultado')
  @UseGuards(JwtAuthGuard, AdminGuard)
  guardarResultado(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: GuardarResultadoDto,
  ) {
    return this.f1.guardarResultado(id, dto);
  }

  @Post('sync')
  @UseGuards(JwtAuthGuard, AdminGuard)
  sincronizar(@Body() dto: SincronizarF1Dto) {
    const temporada = dto.temporada ?? new Date().getFullYear();

    switch (dto.que ?? 'todo') {
      case 'calendario':
        return this.f1.sincronizarCalendario(temporada);
      case 'pilotos':
        return this.f1.sincronizarPilotos(temporada);
      case 'resultados':
        return this.f1.sincronizarResultados(temporada);
      default:
        return this.f1.sincronizarTodo(temporada);
    }
  }

  private parsearTemporada(temporada?: string): number | undefined {
    if (!temporada) return undefined;

    const anio = Number(temporada);
    if (!Number.isInteger(anio) || anio < 1950 || anio > 2100) {
      throw new BadRequestException('Temporada inválida');
    }
    return anio;
  }
}
