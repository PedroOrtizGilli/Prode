import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { Usuario } from '../entities/usuario.entity';
import { CrearProdeDto } from './dto/crear-prode.dto';
import { UnirseProdeDto } from './dto/unirse-prode.dto';
import { GuardarCorreccionManualDto } from './dto/guardar-correccion-manual.dto';
import { ProdesService } from './prodes.service';

@Controller('prodes')
@UseGuards(JwtAuthGuard)
export class ProdesController {
  constructor(private readonly prodes: ProdesService) {}

  @Post()
  crear(@CurrentUser() usuario: Usuario, @Body() dto: CrearProdeDto) {
    return this.prodes.crear(usuario.id, dto);
  }

  @Get('mios')
  mios(@CurrentUser() usuario: Usuario) {
    return this.prodes.mios(usuario.id);
  }

  @Post('unirse')
  unirse(@CurrentUser() usuario: Usuario, @Body() dto: UnirseProdeDto) {
    return this.prodes.unirse(usuario.id, dto.codigo);
  }

  @Get(':id')
  detalle(
    @CurrentUser() usuario: Usuario,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.prodes.detalle(id, usuario.id);
  }

  @Get(':id/miembros')
  miembros(
    @CurrentUser() usuario: Usuario,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.prodes.miembrosDe(id, usuario.id);
  }

  @Get(':id/ranking')
  ranking(
    @CurrentUser() usuario: Usuario,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.prodes.ranking(id, usuario.id);
  }

  @Get(':id/carreras')
  carreras(
    @CurrentUser() usuario: Usuario,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.prodes.carrerasDe(id, usuario.id);
  }

  @Get(':id/correcciones/:carreraId')
  obtenerCorreccion(
    @CurrentUser() usuario: Usuario,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('carreraId', ParseUUIDPipe) carreraId: string,
  ) {
    return this.prodes.obtenerCorreccionManual(id, carreraId, usuario);
  }

  @Put(':id/correcciones/:carreraId')
  guardarCorreccion(
    @CurrentUser() usuario: Usuario,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('carreraId', ParseUUIDPipe) carreraId: string,
    @Body() dto: GuardarCorreccionManualDto,
  ) {
    return this.prodes.guardarCorreccionManual(id, carreraId, usuario, dto.respuestas);
  }

  @Post(':id/recalcular')
  recalcular(
    @CurrentUser() usuario: Usuario,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.prodes.recalcular(id, usuario.id);
  }

  @Delete(':id')
  eliminar(
    @CurrentUser() usuario: Usuario,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.prodes.eliminar(id, usuario.id);
  }
}
