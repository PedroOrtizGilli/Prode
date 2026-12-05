# 🚀 Guía de deploy en Vercel

Esta guía deja la app publicada para probar con personas usando **dos proyectos de Vercel** sobre el mismo repositorio de GitHub:

| Proyecto | Carpeta | Qué es |
|----------|---------|--------|
| `prode-api` | `backend/prode-api` | API NestJS (una Vercel Function) |
| `prode` | `frontend/prodee` | Angular 21 + SSR |

La base de datos es el **mismo proyecto de Supabase** que ya usás en desarrollo.

> ⚠️ Antes de invitar gente, hacé la limpieza y el cambio de contraseñas de la sección [Seguridad y limpieza](#-seguridad-y-limpieza).

---

## 1. Requisitos

- El repo `PedroOrtizGilli/Prode` pusheado a GitHub con estos cambios.
- Cuenta en [Vercel](https://vercel.com) (plan Hobby es suficiente para probar).
- Acceso al proyecto de Supabase (`ekypjdiklsiufpigcvlu`).

---

## 2. Deploy del backend (API)

1. En Vercel: **Add New → Project** e importá el repo `Prode`.
2. En **Root Directory** elegí `backend/prode-api`.
3. Vercel detecta NestJS solo. Dejá:
   - **Framework Preset**: NestJS
   - **Build Command**: `npm run build`
   - **Install Command**: `npm install`
   - **Node.js Version**: `22.x`
4. Cargá estas **Environment Variables** (Production):

| Variable | Valor |
|----------|-------|
| `DATABASE_URL` | Cadena **Transaction pooler** de Supabase (puerto `6543`) |
| `DB_SSL` | `true` |
| `DB_SYNC` | `false` |
| `DB_POOL_MAX` | `1` (serverless: una conexión por instancia) |
| `JWT_SECRET` | Cadena larga y aleatoria (ver abajo) |
| `JWT_EXPIRES` | `7d` |
| `ADMIN_USERNAME` | `admin` |
| `ADMIN_EMAIL` | Tu email real de administrador |
| `ADMIN_PASSWORD` | Contraseña nueva y fuerte |
| `CORS_ORIGIN` | `https://<tu-frontend>.vercel.app` (lo completás en el paso 3) |

Para generar el `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

5. **Deploy**. Cuando termine, anotá la URL, por ejemplo:
   `https://prode-api-xxxx.vercel.app`
6. Verificá el healthcheck:
   `https://prode-api-xxxx.vercel.app/api` → debe devolver un JSON de estado.

### Cadena de conexión de Supabase

En Supabase: **Project Settings → Database → Connection string → Transaction pooler**. Queda con esta forma:

```
postgresql://postgres.ekypjdiklsiufpigcvlu:<TU_PASSWORD>@aws-1-us-east-1.pooler.supabase.com:6543/postgres
```

> En producción serverless usá **siempre** el Transaction pooler (puerto `6543`) con `DB_POOL_MAX=1`.
> El Session pooler (puerto `5432`) limita a ~15 clientes y se agota con varias instancias de Vercel
> (`EMAXCONNSESSION: max clients reached in session mode`). El Session pooler queda solo para
> desarrollo local, donde `DB_SYNC=true` necesita una sesión estable.

> La contraseña de la base **no se pega en el chat ni se commitea**: va directo en la variable `DATABASE_URL` de Vercel.
>
> Si el transaction pooler diera problemas con TypeORM, usá el **Session pooler** (puerto `5432`). Para el volumen de pruebas funciona bien.

---

## 3. Deploy del frontend (Angular SSR)

1. En Vercel: **Add New → Project** e importá **el mismo repo** otra vez.
2. En **Root Directory** elegí `frontend/prodee`.
3. Configuración:
   - **Framework Preset**: Angular
   - **Build Command**: `npm run build`
   - **Install Command**: `npm install`
   - **Output Directory**: dejá el que detecta Vercel (`dist/Prode/browser`)
   - **Node.js Version**: `22.x`
4. Cargá esta **Environment Variable** (Production):

| Variable | Valor |
|----------|-------|
| `API_URL` | `https://prode-api-xxxx.vercel.app/api` |

> `API_URL` se usa en tiempo de build: `scripts/set-env.mjs` genera `src/environments/environment.prod.ts` y Angular lo reemplaza por el de desarrollo. Si cambiás la URL de la API, tenés que **redeployar el frontend**.

5. **Deploy**. Anotá la URL pública, por ejemplo `https://prode-xxxx.vercel.app`.
6. Volvé al proyecto del **backend** → Settings → Environment Variables → editá `CORS_ORIGIN` con esa URL exacta y **redeployá** el backend.

---

## 4. Primer arranque

> Antes del primer deploy, verificá que la base tenga las columnas nuevas del modelo dinámico: `pronosticos.respuestas`, `resultados_carrera.abandonos` y `resultados_carrera.equipo_ganador_id`. En desarrollo se crean solas con `DB_SYNC=true`; en producción (`DB_SYNC=false`) tienen que existir de antemano. Podés aplicarlas corriendo una vez el backend en local contra la misma base con `DB_SYNC=true`, o con este SQL:
>
> ```sql
> alter table pronosticos add column if not exists respuestas jsonb not null default '[]'::jsonb;
> alter table resultados_carrera add column if not exists equipo_ganador_id varchar(40);
> alter table resultados_carrera add column if not exists abandonos jsonb not null default '[]'::jsonb;
> ```

1. Abrí `https://<tu-frontend>.vercel.app`.
2. Registrate como usuario normal y probá crear un prode.
3. Para cargar los datos de F1, iniciá sesión con el admin (`ADMIN_EMAIL` / `ADMIN_PASSWORD`) y andá a **Admin → Admin** (`/admin/estadisticas`).
4. Elegí la temporada y ejecutá **Sincronizar todo**.

También podés hacerlo por API:

```bash
curl -X POST https://prode-api-xxxx.vercel.app/api/f1/sync \
  -H "Authorization: Bearer <TOKEN_ADMIN>" \
  -H "Content-Type: application/json" \
  -d '{"que":"todo","temporada":2026}'
```

> La sincronización de resultados ahora hace throttling y reintentos automáticos cuando Jolpica responde `429`, así que una temporada completa no se corta por límite de pedidos.

### Smoke test local (recomendado antes de desplegar)

Con el backend corriendo en `http://localhost:3000/api`:

```bash
cd backend/prode-api
npm run test:smoke
```

El script recorre login, sincronización de F1, creación de un prode con todos los tipos de regla, pronóstico de una carrera abierta, cálculo automático de puntajes sobre una carrera finalizada, ranking y limpieza de los datos de prueba. Debe terminar con `22/22 verificaciones OK`.

---

## 5. Seguridad y limpieza

Antes de invitar personas, hacé esto **una sola vez**:

### 5.1 Borrar los datos de prueba

Hoy la base tiene solo:

- `admin` (`admin@prode.local`)
- `prode_test1`, `prode_test2`
- Prode `Prode Smoke Test` (`C4K4UN`)

El script [`scripts/limpiar-datos-prueba.sql`](scripts/limpiar-datos-prueba.sql) borra esos usuarios y todo lo que cuelga de ellos (prodes, miembros, pronósticos).

**Orden recomendado:**

1. Ejecutá el script en **Supabase → SQL Editor** (así no queda el admin viejo y el primer arranque de producción crea el admin nuevo).
2. Desplegá el backend con las variables `ADMIN_*` nuevas.
3. Abrí la app: en el primer request, la API crea el admin con la contraseña nueva.

> Si ya abriste la API desplegada antes de limpiar, después de ejecutar el SQL hacé un **Redeploy** del backend para forzar una instancia nueva y que vuelva a crear el admin.
>
> Si después vas a seguir usando el backend en local contra la misma base, actualizá también `ADMIN_PASSWORD` en `backend/prode-api/.env` para que no vuelva a crear el admin con la contraseña vieja.

Si preferís conservar el admin actual, comentá el `DELETE FROM usuarios ...` y cambiá la contraseña desde **Perfil** en la app.

### 5.2 Contraseñas y secretos

- `ADMIN_PASSWORD`: una contraseña nueva, distinta de `Admin1234!`.
- `JWT_SECRET`: una cadena aleatoria nueva (nunca la de desarrollo).
- `CORS_ORIGIN`: solo el dominio real del frontend.
- No subir `backend/prode-api/.env` al repo (ya está en `.gitignore`).

### 5.3 Sesiones existentes

Al cambiar `JWT_SECRET`, todos los tokens emitidos antes dejan de ser válidos. Es lo esperado: los usuarios de prueba van a tener que volver a iniciar sesión.

---

## 6. Checklist de smoke test

- [ ] `GET https://<api>.vercel.app/api` responde 200.
- [ ] Registro de usuario nuevo funciona.
- [ ] Login funciona y el token persiste al recargar.
- [ ] Crear prode con reglas dinámicas (top, posición, pole, vuelta rápida, sí/no) funciona.
- [ ] Unirse con el código funciona.
- [ ] Guardar un pronóstico de la próxima carrera funciona.
- [ ] Admin sincroniza F1 y los resultados muestran equipo ganador y abandonos.
- [ ] **Recalcular** asigna puntajes y el desglose por regla coincide.
- [ ] El ranking ordena por puntos y muestra a todos los miembros.
- [ ] La app carga desde el celular.

---

## 7. Notas y límites de Vercel

- **Cold starts**: la primera request después de un rato puede tardar unos segundos (NestJS + conexión a Supabase).
- **Sincronización de F1**: el plan Hobby permite hasta 300 s por función. Si una sincronización completa tarda más, ejecutala desde local apuntando a la misma base.
- **SSR**: las rutas están configuradas como `RenderMode.Client`, así que Vercel sirve el shell y Angular renderiza en el navegador. El servidor SSR sigue siendo necesario para servir la app.
- **Preview deployments**: tienen URLs distintas y no están incluidos en `CORS_ORIGIN`. Para probar previews, agregá esa URL a `CORS_ORIGIN` (separadas por coma) o dejá solo producción.
- **Dominio propio**: podés agregarlo en Vercel → Settings → Domains. Acordate de sumarlo a `CORS_ORIGIN`, a `API_URL` si corresponde y a los hosts permitidos del SSR: agregalo en `security.allowedHosts` de `angular.json` (y redeployá) o definí `NG_ALLOWED_HOSTS` en Vercel con el dominio separado por comas.

---

## 8. Alternativa: backend fuera de Vercel

Si en el futuro la API necesita más control (por ejemplo, procesos largos o websockets), se puede mover solo el backend a **Render** o **Railway** sin tocar el frontend:

1. Crear un Web Service con Root Directory `backend/prode-api`.
2. Build: `npm install && npm run build`.
3. Start: `npm run start:prod`.
4. Cargar las mismas variables de entorno.
5. Actualizar `API_URL` en Vercel y redeployar el frontend.
