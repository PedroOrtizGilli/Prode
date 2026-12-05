import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { F1Module } from './f1/f1.module';
import { ProdesModule } from './prodes/prodes.module';
import { PronosticosModule } from './pronosticos/pronosticos.module';
import { PuntajesModule } from './puntajes/puntajes.module';
import { UsuariosModule } from './usuarios/usuarios.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const url = config.get<string>('DATABASE_URL');

        if (!url) {
          throw new Error(
            'Falta DATABASE_URL en el archivo .env (cadena de conexión de Supabase).',
          );
        }

        return {
          type: 'postgres' as const,
          url,
          ssl:
            config.get<string>('DB_SSL') === 'false'
              ? false
              : { rejectUnauthorized: false },
          autoLoadEntities: true,
          // En producción (Vercel) NODE_ENV=production y el esquema ya existe:
          // nunca sincronizar automáticamente para evitar bloqueos entre instancias.
          synchronize:
            config.get<string>('DB_SYNC') !== undefined
              ? config.get<string>('DB_SYNC') === 'true'
              : process.env.NODE_ENV !== 'production',
          uuidExtension: 'pgcrypto',
          logging: config.get<string>('DB_LOGGING') === 'true',
          extra: {
            // Pool pequeño: cada instancia serverless abre sus propias conexiones.
            max: Number(config.get<string>('DB_POOL_MAX') ?? 1),
            idleTimeoutMillis: 10_000,
            connectionTimeoutMillis: 10_000,
          },
        };
      },
    }),
    AuthModule,
    UsuariosModule,
    ProdesModule,
    PronosticosModule,
    PuntajesModule,
    F1Module,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
