import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  FUENTES_DATO_F1,
  TIPOS_CONTROL,
  type FuenteDatoF1,
  type TipoControl,
} from '../../common/types';

export class ReglaPuntajeDto {
  @IsString()
  @Length(1, 60)
  id: string;

  @IsString()
  @Length(1, 80)
  nombre: string;

  @IsIn(TIPOS_CONTROL, { message: 'El tipo de control no es válido' })
  tipo: TipoControl;

  @IsIn(FUENTES_DATO_F1, { message: 'La fuente de dato no es válida' })
  fuente: FuenteDatoF1;

  @IsInt()
  @Min(0)
  @Max(100)
  puntos: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  posiciones?: number;

  @IsOptional()
  @IsString()
  @Length(1, 40)
  pilotoId?: string;
}

export class ReglasProdeDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'Agregá al menos una regla de puntaje' })
  @ArrayMaxSize(20, { message: 'Se pueden agregar hasta 20 reglas' })
  @ValidateNested({ each: true })
  @Type(() => ReglaPuntajeDto)
  reglas: ReglaPuntajeDto[];
}

export class CrearProdeDto {
  @IsString()
  @Length(3, 60, { message: 'El nombre debe tener entre 3 y 60 caracteres' })
  nombre: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  descripcion?: string;

  @ValidateNested()
  @Type(() => ReglasProdeDto)
  reglas: ReglasProdeDto;
}
