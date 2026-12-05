# Prode F1

Aplicación para armar y gestionar **pronósticos de carreras de Fórmula 1** entre amigos. Permite crear prodes, ingresar predicciones por carrera y llevar el puntaje de forma automática.

## Funcionalidades

- Registro e inicio de sesión con JWT y contraseñas hasheadas (bcrypt).
- Crear y unirse a prodes con código de invitación.
- Reglas de puntaje configurables **solo al crear** el prode y luego bloqueadas.
- Reglas genéricas: el creador elige el **control** (selección de una lista, selección múltiple/checkboxes, ranking/orden, número, texto o Sí/No), el **dato de F1** para la corrección automática y los puntos.
- Corrección automática con resultados oficiales (Jolpica/Ergast) cuando la regla tiene un dato de F1 asociado; también permite corrección manual.
- Pronósticos por carrera y cierre automático al inicio de la clasificación.
- Puntaje automático por carrera y ranking del grupo.
- Calendario, pilotos y equipos oficiales de F1.
- Panel de administración con usuarios, estadísticas y sincronización de datos.
- Noticias de F1 desde el feed oficial de Formula1.com.
- El prode usa siempre la **temporada en curso** (sin selector manual).

## Stack

| Capa | Tecnología |
|------|-----------|
| Frontend | Angular 21 (SSR) |
| Backend | NestJS 11 |
| Base de datos | PostgreSQL en [Supabase](https://supabase.com) vía TypeORM |
| Autenticación | JWT + bcryptjs |
| Datos de F1 | [Jolpica / Ergast](https://api.jolpi.ca/ergast/f1) |
| Noticias | [RSS2JSON](https://rss2json.com) + feed oficial de [Formula1.com](https://www.formula1.com/en/latest/all.xml) |

## Arquitectura

```text
├── backend/
│   └── prode-api/        API NestJS (puerto 3000, prefijo /api)
├── frontend/
│   └── prodee/           App Angular (puerto 4200)
└── README.md
```

### Fuentes de datos

- **Jolpica (compatible Ergast)**: calendario, pilotos, equipos, resultados, pole y vuelta rápida.
- **RSS2JSON**: noticias y actualizaciones de F1 (feed oficial).

## Puesta en marcha

### 1. Crear la base de datos en Supabase

1. Entrá a [supabase.com](https://supabase.com) y creá un proyecto (el plan gratuito alcanza).
2. En **Project Settings → Database → Connection string** copiá la cadena del **Session pooler** (puerto `5432`). Es la recomendada para que TypeORM pueda crear y sincronizar las tablas.
3. Guardá la cadena: se usa como `DATABASE_URL`.

### 2. Configurar el backend

```bash
cd backend/prode-api
npm install
```

Copiá `.env.example` a `.env` y completá los valores:

```env
PORT=3000

# Cadena del Session pooler de Supabase (puerto 5432)
DATABASE_URL=postgresql://postgres.TU_PROYECTO:TU_PASSWORD@aws-0-sa-east-1.pooler.supabase.com:5432/postgres
DB_SSL=true
# Crea/actualiza las tablas automáticamente al iniciar (desarrollo)
DB_SYNC=true
DB_LOGGING=false

JWT_SECRET=cambia-esto-por-una-cadena-larga-y-aleatoria
JWT_EXPIRES=7d

# Administrador inicial (se crea solo si no existe)
ADMIN_USERNAME=admin
ADMIN_EMAIL=admin@prode.local
ADMIN_PASSWORD=Admin1234!

# Orígenes autorizados del frontend, separados por comas.
# Vacío = permite cualquier origen (útil para probar desde otra PC o el celular).
CORS_ORIGIN=
```

Iniciá la API:

```bash
npm run start:dev
```

Al arrancar, TypeORM crea/actualiza las tablas (`DB_SYNC=true`) y se crea el usuario administrador si no existe.

### 3. Configurar el frontend

```bash
cd frontend/prodee
npm install
npm start
```

La app queda disponible en `http://localhost:4200` y consume la API en `http://localhost:3000/api`.

## Deploy

La guía completa para publicar en Vercel (frontend + API) está en **[DEPLOY.md](DEPLOY.md)**.

Resumen:

1. Proyecto Vercel `prode-api` con Root Directory `backend/prode-api` y las variables de entorno de producción (`DB_SYNC=false`, `CORS_ORIGIN`, etc.).
2. Proyecto Vercel `prode` con Root Directory `frontend/prodee` y `API_URL=https://<api>.vercel.app/api`.
3. Actualizar `CORS_ORIGIN` del backend con la URL del frontend.
4. Ejecutar `scripts/limpiar-datos-prueba.sql` y cambiar `ADMIN_PASSWORD` / `JWT_SECRET` antes de invitar gente.

## Cargar datos de F1

Los datos de F1 no vienen incluidos: hay que sincronizarlos una vez.

1. Iniciá sesión con el usuario administrador (`admin@prode.local` / `Admin1234!` por defecto).
2. Andá a **Admin → Estadísticas** (`/admin/estadisticas`).
3. Elegí la temporada y usá:
   - **Sincronizar todo**: calendario + pilotos/equipos + resultados.
   - **Sincronizar calendario**: fechas y circuitos.
   - **Sincronizar pilotos**: grilla y equipos con colores.
   - **Sincronizar resultados**: resultados de carreras ya disputadas y recálculo de puntajes.

También se puede llamar directo a la API (requiere JWT de administrador):

```http
POST /api/f1/sync
{ "que": "todo", "temporada": 2026 }
```

> Después de cada carrera, ejecutá **Sincronizar resultados** para actualizar posiciones, pole, vuelta rápida y ranking.

## Endpoints principales

| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/api/auth/registro` | Crear cuenta |
| POST | `/api/auth/login` | Iniciar sesión |
| GET/PATCH | `/api/auth/perfil` | Ver / editar perfil |
| GET | `/api/prodes/mios` | Prodes del usuario |
| POST | `/api/prodes` | Crear prode |
| POST | `/api/prodes/unirse` | Unirse por código |
| GET | `/api/prodes/:id/ranking` | Ranking del prode |
| GET | `/api/prodes/:id/carreras` | Carreras + mi pronóstico |
| PUT | `/api/prodes/:id/pronosticos/carrera/:carreraId` | Guardar pronóstico |
| GET | `/api/f1/calendario` | Calendario por temporada |
| GET | `/api/f1/pilotos` | Pilotos y equipos |
| POST | `/api/f1/sync` | Sincronizar datos (admin) |
| GET | `/api/usuarios` | Listar usuarios (admin) |
| GET | `/api/usuarios/estadisticas` | Estadísticas (admin) |

## Sistema de puntaje

Cada prode define sus reglas al crearse (quedan bloqueadas). Cada regla tiene:

- **Nombre** libre (lo que ve el jugador).
- **Tipo de control**: selección de una lista, selección múltiple (checkboxes), ranking/orden, número, texto o Sí/No.
- **Dato de F1** para corrección automática (ganador, pole, vuelta rápida, equipo ganador, clasificación final/top, podio, abandonos, posición de un piloto) o **corrección manual**.
- **Puntos** por acierto (en ranking, puntos por cada posición acertada).

El pronóstico se cierra al inicio de la clasificación (`fechaClasificacion`) o, si no hay dato, al inicio de la carrera. Una vez cerrado no se puede editar.

## Verificación

```bash
# Backend
cd backend/prode-api
npm run build
npm test

# Frontend
cd frontend/prodee
npm run build
npx ng test --watch=false
```

## Visión

El proyecto está diseñado con una capa de datos abstracta que permite conectar nuevas fuentes por deporte. El objetivo a mediano plazo es soportar múltiples disciplinas (fútbol, tenis, etc.) reutilizando la lógica de prodes y puntaje.
