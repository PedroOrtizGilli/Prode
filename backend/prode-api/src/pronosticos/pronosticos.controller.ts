import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { Usuario } from '../entities/usuario.entity';
import { GuardarPronosticoDto } from './dto/guardar-pronostico.dto';
import { PronosticosService } from './pronosticos.service';

@Controller('prodes/:prodeId/pronosticos')
@UseGuards(JwtAuthGuard)
export class PronosticosController {
  constructor(private readonly pronosticos: PronosticosService) {}

  @Get()
  listar(
    @CurrentUser() usuario: Usuario,
    @Param('prodeId', ParseUUIDPipe) prodeId: string,
  ) {
    return this.pronosticos.listar(prodeId, usuario.id);
  }

  @Get('carrera/:carreraId')
  obtener(
    @CurrentUser() usuario: Usuario,
    @Param('prodeId', ParseUUIDPipe) prodeId: string,
    @Param('carreraId', ParseUUIDPipe) carreraId: string,
  ) {
    return this.pronosticos.obtener(prodeId, carreraId, usuario.id);
  }

  @Get('carrera/:carreraId/todos')
  todos(
    @CurrentUser() usuario: Usuario,
    @Param('prodeId', ParseUUIDPipe) prodeId: string,
    @Param('carreraId', ParseUUIDPipe) carreraId: string,
  ) {
    return this.pronosticos.todos(prodeId, carreraId, usuario.id);
  }

  @Put('carrera/:carreraId')
  guardar(
    @CurrentUser() usuario: Usuario,
    @Param('prodeId', ParseUUIDPipe) prodeId: string,
    @Param('carreraId', ParseUUIDPipe) carreraId: string,
    @Body() dto: GuardarPronosticoDto,
  ) {
    return this.pronosticos.guardar(
      prodeId,
      carreraId,
      usuario.id,
      dto,
    );
  }
}
