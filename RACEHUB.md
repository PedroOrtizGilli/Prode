# RaceHub — Especificación funcional y técnica

> **Estado:** borrador para revisión (no implementado).
> **Fecha:** 4 de diciembre de 2026.
> **Objetivo:** definir el alcance, la arquitectura y los contratos del RaceHub antes de escribir código.

---

## 1. Resumen

El RaceHub es una pantalla de **seguimiento de una sesión de F1 en vivo** integrada al Prode. Reúne tres bloques:

1. **Timing + mapa:** posiciones, gomas, tiempos, gaps y ubicación de cada auto en la pista.
2. **Feed de la carrera:** banderas, safety car, pits, adelantamientos, radios de equipo, vueltas rápidas y avisos de dirección de carrera.
3. **Panel de foco:** detalle de un piloto (edad de gomas, sectores, última vuelta, stints, paradas y telemetría).

La pantalla está pensada para verse en desktop y en una TV, con una versión mobile por pestañas.

### Recomendación corta

- Usar **OpenF1** como fuente de datos y **MultiViewer** para el trazado de los circuitos.
- Implementar **polling cada 3 s** con caché en el backend y caché CDN. Sin WebSocket en el MVP.
- Soportar **modo en vivo** (requiere el plan Sponsor de OpenF1, €9,90/mes) y **modo histórico** (gratis, para la última sesión o sesiones pasadas).
- Dejar el **replay con play/pause/velocidad** y el **“Mi prode en vivo”** para fases posteriores.
- Probar el MVP con la carrera de **Qatar 2026** (`session_key=11428`) y con los datos actuales de **Abu Dhabi** (`session_key=11430`, FP2).

---

## 2. Decisiones de producto propuestas

| Tema | Propuesta | Motivo |
|---|---|---|
| Ruta | `/racehub` | Pública, fácil de compartir. |
| Acceso | Lectura pública; “Mi prode” solo si hay sesión iniciada | Atrae gente nueva y no bloquea el uso básico. |
| Idioma | Español (es-AR) | Consistencia con el resto de la app. |
| Tema | Oscuro, tipo dashboard F1 | Mejor lectura de datos y de colores de equipo. |
| Layout | Desktop de 3 columnas; mobile por pestañas | La información es densa. |
| Modo TV | Pantalla completa, tipografía más grande | Para ver la carrera con amigos. |
| Datos | OpenF1 + MultiViewer | Única fuente práctica con timing, telemetría y mapa. |
| Actualización | Polling 3 s | Simple, compatible con Vercel y suficiente para el objetivo. |
| Replay | Fase 2 | El MVP prioriza el vivo. |
| Integración Prode | Fase 3 | No bloquea el RaceHub. |

---

## 3. Fuente de datos y límites

### 3.1 OpenF1

- Base: `https://api.openf1.org/v1`.
- Documentación: <https://openf1.org/docs/>.
- Datos históricos (desde 2023) **gratis y sin autenticación**.
- Datos en vivo **requieren plan Sponsor** (€9,90/mes).
- “En vivo” = desde 30 minutos antes del inicio de la sesión hasta 30 minutos después del final. Fuera de esa ventana, los datos se consideran históricos y son gratis.
- Límites:
  - Free: 3 req/s y 30 req/min.
  - Sponsor: 6 req/s y 60 req/min.
- Autenticación:
  - `POST https://api.openf1.org/token` con `username` y `password` (`application/x-www-form-urlencoded`).
  - Devuelve un `access_token` que dura 1 hora.
  - Se envía como `Authorization: Bearer <token>`.
  - **Las credenciales y el token viven solo en el backend.**
- Para live también ofrece MQTT/WebSocket (`mqtt.openf1.org`, WSS `:8084/mqtt`), pero el MVP usa REST.

### 3.2 Endpoints que vamos a usar

| Endpoint | Uso | Frecuencia sugerida | Notas |
|---|---|---|---|
| `/sessions` | Lista y detección de sesión | 60 s | `session_key=latest` para la última. |
| `/meetings` | Circuito, país, `circuit_info_url` | 1 h | Se puede tomar de la sesión. |
| `/drivers` | Pilotos, equipo, color, foto | 1 h | 22 pilotos en 2026. |
| `/position` | Posición actual | 6 s | Devuelve cambios, no un snapshot. |
| `/intervals` | Gap al líder y al de adelante | 6 s | **No pedir todo**: la carrera completa pesa ~4 MB. Usar ventana de tiempo. |
| `/laps` | Vueltas y sectores | 15 s | ~550 KB por carrera; usar filtros incrementales. |
| `/stints` | Compuesto, inicio/fin, edad inicial | 60 s | Clave para la edad de gomas. |
| `/pit` | Paradas | 30 s | `stop_duration` puede faltar en vivo en 2026. |
| `/race_control` | Banderas, SC, sanciones, incidentes | 15 s | Mensajes de FIA en inglés. |
| `/team_radio` | Audios de radio | 60 s | Cobertura irregular; no siempre hay. |
| `/overtakes` | Adelantamientos | 60 s | Puede ser incompleto. |
| `/weather` | Clima | 60 s | Última muestra. |
| `/location` | x, y, z de los autos | 5 s | ~3,7 Hz; pedir ventana reciente y animar la trayectoria. |
| `/car_data` | Velocidad, marcha, RPM, DRS, freno | 5 s (solo foco) | No pedir para los 22 autos. |
| `/session_result` | Clasificación final | 5 min | Disponible después de la sesión. |
| `/starting_grid` | Grilla de largada | 1 h | Disponible después de la clasificación. |

### 3.3 Mapa de la pista (MultiViewer)

- OpenF1 entrega en cada meeting un `circuit_info_url` con este formato:
  `https://api.multiviewer.app/api/v1/circuits/{circuit_key}/{year}`.
- Ese JSON trae:
  - `x[]` e `y[]`: el trazado completo (cientos de puntos).
  - `corners[]`: curvas con número y posición.
  - `marshalSectors[]` y `marshalLights[]`.
  - `rotation`: orientación oficial del mapa.
- **El sistema de coordenadas coincide con `/location` de OpenF1.** Verificado con Yas Marina 2026: los límites del trazado y de las posiciones reales son prácticamente iguales.
- El trazado es estático: se puede cachear 24 h o preguardar en el repo.
- Si por alguna razón no coincide, hay un plan B: dibujar el trazado a partir de las posiciones de una vuelta completa de un piloto (`/location` histórico). Eso se autocalibra.

### 3.4 Limitaciones conocidas

- **Radios:** OpenF1 avisa que la cobertura bajó mucho en 2026 y que muchos eventos no tienen radio. Cuando no hay, el bloque simplemente no muestra radios.
- **Sectores/minisectores:** los `segments_sector_*` no están disponibles durante carreras. Para colorear sectores usamos `duration_sector_1/2/3`.
- **`stop_duration`:** puede no estar en vivo en 2026; se completa después. Mostramos `lane_duration` como fallback.
- **Posiciones/adelantamientos:** pueden ser incompletos o llegar con delay. La UI debe tolerar datos faltantes.
- **Datos no oficiales:** OpenF1 es un proyecto comunitario. El RaceHub es informativo; el puntaje del Prode se sigue calculando con los resultados oficiales de Jolpica.
- **Licencia:** OpenF1 usa CC BY-NC-SA 4.0 y está pensado para uso personal/no comercial. Si el Prode se monetiza, hay que contactar a OpenF1. Evitar logos oficiales de F1; usar atribución a OpenF1 y MultiViewer.
- **Fotos de pilotos:** las URLs vienen de Formula1.com. Se pueden usar con fallback a iniciales, pero conviene revisar el uso de imágenes de terceros antes de un lanzamiento grande.

---

## 4. Experiencia de usuario

### 4.1 Layout desktop (≥ 1280 px)

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ RACEHUB · GP ABU DHABI 2026 · CARRERA · VUELTA 34 · 🟢 VERDE · EN VIVO 3s  │
│ [Selector de sesión] [Modo TV] [Mi prode ▾]                                 │
├───────────────┬──────────────────────────────────────────────┬───────────────┤
│ POSICIONES    │                 MAPA DE PISTA                │  EN VIVO      │
│               │                                              │               │
│ 1  NOR  +0.0  │        ● 4   ● 3    ● 16                     │ 🟡 Vuelta 34  │
│ 2  VER  +1.2  │              ● 1                             │ 🔧 PIT LEC    │
│ 3  LEC  +3.8  │        (trazado SVG + autos)                 │ 📻 Radio VER  │
│ ...           │                                              │ 🏁 Vuelta ráp.│
│               │  [Leyenda] [Clima] [Sectores]                │ ...           │
│ Gomas/Tiempos │                                              │ [Filtros]     │
├───────────────┴──────────────────────────────────────────────┴───────────────┤
│ FOCO: VER · P2 · MEDIO 12 vueltas · Última 1:24.512 · S1 23.1 · S2 30.2 ... │
│ [Resumen] [Vueltas] [Stints] [Telemetría] [Radio]                           │
└──────────────────────────────────────────────────────────────────────────────┘
```

- La página ocupa el alto disponible debajo del navbar.
- Cada columna scrollea de forma independiente.
- El panel de foco puede ser una fila inferior fija o un drawer; en desktop conviene una fila de ~220–280 px.
- El mapa es el protagonista visual: ocupa el centro y se adapta al alto.

### 4.2 Mobile (< 768 px)

Pestañas fijas:

1. **Mapa** (con un mini-tower de top 5 y el piloto enfocado).
2. **Posiciones** (tabla compacta).
3. **En vivo** (feed).
4. **Piloto** (panel de foco).

Header fijo con: sesión, vuelta, bandera, estado de conexión y selector de sesión. El resto scrollea.

### 4.3 Barra superior

- Nombre del evento y sesión: “GP de Abu Dhabi 2026 · Carrera”.
- Vuelta actual: “Vuelta 34” (o “34/58” si hay total disponible).
- Bandera/estado: verde, amarilla, doble amarilla, roja, safety car, VSC, bandera a cuadros.
- Badge **EN VIVO** con punto pulsante, o **HISTÓRICO** / **PRÓXIMA**.
- “Actualizado hace 2 s” y estado de conexión.
- Selector de sesión (meeting + sesión).
- Botón **Modo TV** (pantalla completa, sin navbar/footer, fuentes más grandes).
- Si hay sesión iniciada: acceso a “Mi prode” (fase 3).

### 4.4 Torre de posiciones

Columnas en desktop:

| Pos | Piloto | Gap | Int | Última | S1 | S2 | S3 | Goma | Edad | Pits |
|---|---|---|---|---|---|---|---|---|---|---|

- El piloto se muestra con barra de color del equipo, número y acrónimo.
- Goma: letra + color (`S` rojo, `M` amarillo, `H` blanco, `I` verde, `W` azul) y edad en vueltas.
- Gap al líder e intervalo al de adelante; `+1 VUELTA` cuando corresponda.
- Sector times coloreados:
  - **Violeta:** mejor del session.
  - **Verde:** mejor personal.
  - **Amarillo:** más lento que su mejor personal.
  - **Gris:** sin dato.
- Toggle “Sectores” para mostrar/ocultar S1/S2/S3 en desktop.
- Click en una fila → foco del piloto; la fila queda resaltada.
- En mobile: tabla compacta con Pos, Piloto, Gap, Última y Goma; el resto va al panel de foco.

### 4.5 Mapa

- SVG con el trazado, curvas numeradas (opcional), línea de meta y autos.
- Cada auto: círculo del color del equipo, con número o acrónimo; el piloto enfocado tiene un anillo.
- Tooltip al hover/tap: posición, nombre, goma y última vuelta.
- Los autos se mueven con transición suave. En fase 2 se puede animar sobre la trayectoria real de los últimos segundos.
- Leyenda: colores de equipo, compuestos y estado de bandera.
- No se dibujan imágenes oficiales del circuito; se usa el trazado vectorial.

### 4.6 Feed “En vivo”

- Orden: más reciente arriba.
- Filtros: **Todo**, **Pits**, **Banderas/SC**, **Adelantamientos**, **Radios**, **Vueltas rápidas**.
- Cada ítem: icono, título en español, detalle, vuelta, hora local, piloto (si aplica) y fuente.
- Radios: reproductor de audio inline (play/pause, duración). Si el audio no carga, se muestra “Audio no disponible”.
- Si el usuario está mirando el feed y llegan eventos nuevos, no se mueve el scroll: aparece un botón “N eventos nuevos”.
- Botón de pausa de actualización.
- Los mensajes de FIA se muestran con un resumen en español cuando el caso es conocido; el texto original queda como detalle. Para mensajes libres no se traduce automáticamente.

Ejemplos de copy:

- `Verstappen entró a boxes en la vuelta 5 · detención 2.2 s`
- `Leclerc adelantó a Hamilton por P3 en la vuelta 12`
- `Bandera amarilla en el sector 2`
- `Safety Car desplegado`
- `Vuelta rápida de Norris: 1:24.512 (vuelta 30)`
- `Hamilton cambió a neumáticos duros en la vuelta 20`
- `Radio de Verstappen` + audio.

### 4.7 Panel de foco

Header:

- Foto/iniciales, número, nombre, equipo y color.
- Posición, gap al líder, intervalo.
- Goma actual: compuesto, edad, stint y vueltas en el stint.
- Estado: en pista / en boxes / abandonó / sin datos.

Tabs o secciones:

1. **Resumen**
   - Última vuelta: tiempo total + S1/S2/S3 + trampa de velocidad.
   - Mejor vuelta y mejor teórica (suma de mejores sectores).
   - Últimos 5 tiempos.
   - Paradas: vuelta, duración de lane y detención.
2. **Vueltas**
   - Tabla de las últimas 10–15 vueltas: número, tiempo, S1, S2, S3, trampa, edad de goma, si fue pit-out.
3. **Stints**
   - Timeline de compuestos: stint, desde/hasta, vueltas, edad inicial.
4. **Telemetría** (en vivo)
   - Velocidad, marcha, RPM, acelerador, freno, DRS.
   - Mini gráfico de velocidad de los últimos 30 s.
5. **Radio**
   - Últimos 3 audios del piloto con reproductor.

En mobile, el panel es una pestaña; en desktop, una fila inferior o un drawer lateral.

### 4.8 Estados

| Estado | Qué se muestra |
|---|---|
| **Próxima sesión** | Cuenta regresiva, horario local, circuito y botón “Ver última sesión”. |
| **En vivo** | Dashboard completo + badge LIVE + “actualizado hace Xs”. |
| **Histórico** | Dashboard con los datos finales de la sesión + badge HISTÓRICO. Sin controles de reproducción en el MVP. |
| **Sin datos** | Mensaje “Todavía no hay datos de esta sesión” y botón de reintentar. |
| **Degradado** | Último snapshot conocido + aviso “Datos demorados / reintentando”. |
| **Sin conexión** | Banner y backoff exponencial; se mantiene el último estado. |
| **Sesión cancelada** | Badge “Cancelada” y sin polling. |

### 4.9 Accesibilidad

- No depender solo del color: compuestos con letra, banderas con texto e icono.
- Navegación por teclado en la torre y en el feed.
- Contraste AA en textos y badges.
- Respetar `prefers-reduced-motion` (desactivar animaciones de autos).
- Tooltips accesibles (`aria-label`).

---

## 5. Modelo de datos normalizado

El backend transforma las respuestas crudas de OpenF1 a modelos estables para el frontend. El frontend nunca ve los nombres de campos de OpenF1.

```ts
export type ModoSesion = 'en_vivo' | 'historico' | 'proxima';
export type EstadoSesion = 'programada' | 'en_vivo' | 'finalizada' | 'cancelada';
export type EstadoPiloto = 'en_pista' | 'en_boxes' | 'abandonó' | 'desconocido';
export type Compuesto =
  | 'SOFT' | 'MEDIUM' | 'HARD' | 'INTERMEDIATE' | 'WET' | 'UNKNOWN';

export interface Neumatico {
  compuesto: Compuesto;
  edad: number | null;          // vueltas totales de la goma
  stint: number | null;
  inicioStint: number | null;   // vuelta en la que empezó el stint
}

export interface PilotoEnPista {
  numero: number;
  acronimo: string;
  nombre: string;
  nombreCompleto: string;
  equipo: string;
  color: string;                // #RRGGBB
  posicion: number | null;
  gapLider: number | string | null;   // número o '+1 VUELTA'
  intervalo: number | string | null;
  vueltas: number | null;
  ultimaVuelta: number | null;
  mejorVuelta: number | null;
  sectores: [number | null, number | null, number | null];
  sectoresMeta: [number | null, number | null, number | null];
  neumatico: Neumatico;
  paradas: number;
  estado: EstadoPiloto;
  posicionPista: { x: number; y: number; z: number } | null;
  trayectoria?: Array<[number, number, number]>; // x, y, t (segundos)
}

export type TipoEvento =
  | 'bandera' | 'safety_car' | 'sesion' | 'pit' | 'adelantamiento'
  | 'radio' | 'vuelta_rapida' | 'sancion' | 'abandono'
  | 'posicion' | 'neumatico';

export interface EventoRaceHub {
  id: string;                   // estable, para deduplicar
  tipo: TipoEvento;
  fecha: string;                // ISO UTC
  vuelta: number | null;
  piloto: {
    numero: number;
    acronimo: string;
    nombre: string;
    color: string;
  } | null;
  titulo: string;
  detalle: string | null;
  severidad: 'info' | 'advertencia' | 'critico';
  icono: string;
  fuente: 'FIA' | 'OpenF1' | 'Derivado';
  audioUrl?: string;
}

export interface MapaCircuito {
  circuitoKey: number;
  nombre: string;
  rotacion: number;
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
  path: string;                 // path SVG ya construido
  curvas: Array<{ numero: number; x: number; y: number }>;
  meta: { x: number; y: number };
  sectores: Array<{ numero: number; x: number; y: number }>;
}

export interface MetaRaceHub {
  sessionKey: number;
  meetingKey: number;
  modo: ModoSesion;
  degradado: boolean;
  actualizadoEn: string;
  fuente: string;
  ttlMs: number;
}
```

### 5.1 Reglas de cálculo

- **Posición actual:** última fila de `/position` por piloto. Si falta, usar la grilla de largada o el orden por `gapLider`.
- **Gap/intervalo:** última fila de `/intervals` por piloto. Si el valor es `'+1 LAP'`, se muestra tal cual.
- **Edad de goma:** `vueltaActual - stint.lap_start + (stint.tyre_age_at_start ?? 0)`. Si el stint ya terminó, usar el siguiente.
- **Última vuelta:** máximo `lap_number` con `lap_duration` no nulo.
- **Mejor vuelta:** mínimo `lap_duration` no nulo.
- **Mejor teórica:** suma de los mejores `duration_sector_1/2/3` del piloto.
- **Sectores:** de la última vuelta completada; si la vuelta actual ya tiene S1/S2, se pueden mostrar como “en curso” en el foco.
- **Paradas:** cantidad de filas de `/pit` del piloto.
- **Vuelta actual de la sesión:** máximo `lap_number` de `/laps` (o el de la sesión si hay un dato de estado).
- **Bandera actual:** último evento de `/race_control` con `flag` o categoría `SafetyCar`/`SessionStatus`.
- **Total de vueltas:** no viene en OpenF1. En el MVP se muestra solo “Vuelta N”. Si se quiere “N/Total”, se agrega una tabla estática de distancias por circuito (fase 2).

### 5.2 Eventos derivados

Además de los eventos crudos, el backend genera:

- **Pit:** de `/pit`, con título “X entró a boxes” y detalle con detención/lane.
- **Adelantamiento:** de `/overtakes`, con “X adelantó a Y por Pn”.
- **Vuelta rápida:** cuando aparece un nuevo mejor tiempo de sesión en `/laps`.
- **Cambio de goma:** de `/stints`, solo si no hay un pit event en ±2 vueltas (para no duplicar).
- **Abandono:** de mensajes de `/race_control` que contengan `RETIRED`, `STOPPED`, `WITHDRAWN`.
- **Posición:** opcional, solo para cambios en el top 10 y si no hay un overtake asociado. Se puede omitir en el MVP para no generar ruido.

Todos los eventos se deduplican por `id` estable y se ordenan por fecha descendente.

---

## 6. API del backend

Módulo nuevo: `backend/prode-api/src/racehub/`.

### 6.1 Endpoints

| Método | Ruta | Descripción | Caché |
|---|---|---|---|
| GET | `/api/racehub/sesiones?temporada=2026` | Meetings y sesiones de la temporada | 1 h |
| GET | `/api/racehub/sesion-actual` | Sesión viva o última completada + próxima | 30 s |
| GET | `/api/racehub/sesiones/:key` | Detalle de una sesión | 1 h |
| GET | `/api/racehub/sesiones/:key/live` | Snapshot agregado (pilotos, clima, estado) | 3 s (CDN) |
| GET | `/api/racehub/sesiones/:key/eventos?limite=100&antesDe=` | Feed paginado | 5 s |
| GET | `/api/racehub/sesiones/:key/pilotos/:numero` | Detalle de un piloto | 2–10 s |
| GET | `/api/racehub/sesiones/:key/mapa` | Trazado + curvas + meta | 24 h |
| GET | `/api/racehub/sesiones/:key/clima` | Clima actual | 30 s |
| GET | `/api/racehub/sesiones/:key/resultado` | Resultado final | 5 min |
| GET | `/api/racehub/salud` | Estado de OpenF1/auth/caché | 0 |

Validaciones:

- `key`: entero positivo.
- `numero`: entero 1–99.
- `limite`: 1–200.
- `antesDe`: ISO 8601.
- `temporada`: 2023–2026.
- No se aceptan parámetros desconocidos (el `ValidationPipe` global ya tiene `forbidNonWhitelisted`).

### 6.2 Ejemplo de `/live`

```json
{
  "meta": {
    "sessionKey": 11436,
    "meetingKey": 1302,
    "modo": "en_vivo",
    "degradado": false,
    "actualizadoEn": "2026-12-06T13:34:05.123Z",
    "fuente": "OpenF1",
    "ttlMs": 3000
  },
  "sesion": {
    "nombre": "Race",
    "nombreEs": "Carrera",
    "circuito": "Yas Marina Circuit",
    "pais": "Emiratos Árabes Unidos",
    "inicio": "2026-12-06T13:00:00Z",
    "fin": "2026-12-06T15:00:00Z",
    "estado": "en_vivo",
    "vueltaActual": 34,
    "vueltasTotales": null,
    "bandera": "VERDE",
    "safetyCar": false
  },
  "clima": {
    "aire": 26.1,
    "pista": 31.2,
    "humedad": 55,
    "viento": 2.1,
    "lluvia": 0
  },
  "pilotos": [
    {
      "numero": 4,
      "acronimo": "NOR",
      "nombre": "Lando Norris",
      "nombreCompleto": "Lando Norris",
      "equipo": "McLaren",
      "color": "#F47600",
      "posicion": 1,
      "gapLider": 0,
      "intervalo": null,
      "vueltas": 34,
      "ultimaVuelta": 84.512,
      "mejorVuelta": 83.901,
      "sectores": [23.1, 30.2, 31.2],
      "sectoresMeta": [2051, 2049, 2049],
      "neumatico": {
        "compuesto": "MEDIUM",
        "edad": 12,
        "stint": 2,
        "inicioStint": 23
      },
      "paradas": 1,
      "estado": "en_pista",
      "posicionPista": { "x": 1217, "y": 10870, "z": -226 },
      "trayectoria": [[1217, 10870, 0.0], [1196, 10803, 0.2]]
    }
  ]
}
```

### 6.3 Ejemplo de evento

```json
{
  "id": "pit-11436-16-31",
  "tipo": "pit",
  "fecha": "2026-12-06T14:12:33.000Z",
  "vuelta": 31,
  "piloto": {
    "numero": 16,
    "acronimo": "LEC",
    "nombre": "Charles Leclerc",
    "color": "#E8002D"
  },
  "titulo": "Leclerc entró a boxes",
  "detalle": "Detención de 2.2 s · vuelta 31",
  "severidad": "info",
  "icono": "🔧",
  "fuente": "OpenF1"
}
```

### 6.4 Ejemplo de `/pilotos/:numero`

```json
{
  "piloto": {
    "numero": 3,
    "acronimo": "VER",
    "nombre": "Max Verstappen",
    "equipo": "Red Bull Racing",
    "color": "#4781D7"
  },
  "posicion": 2,
  "gapLider": 1.234,
  "intervalo": 0.876,
  "neumaticoActual": {
    "compuesto": "MEDIUM",
    "edad": 12,
    "stint": 2,
    "inicioStint": 23
  },
  "stints": [
    { "numero": 1, "compuesto": "SOFT", "desde": 1, "hasta": 22, "edadInicial": 0 },
    { "numero": 2, "compuesto": "MEDIUM", "desde": 23, "hasta": null, "edadInicial": 0 }
  ],
  "paradas": [
    { "vuelta": 22, "lane": 22.4, "detencion": 2.2 }
  ],
  "vueltas": [
    {
      "numero": 34,
      "tiempo": 84.512,
      "s1": 23.1,
      "s2": 30.2,
      "s3": 31.2,
      "trampa": 312,
      "edadNeumatico": 12,
      "pitOut": false
    }
  ],
  "mejorVuelta": 83.901,
  "mejorTeorica": 83.8,
  "telemetria": {
    "velocidad": 312,
    "marcha": 8,
    "rpm": 11500,
    "acelerador": 100,
    "freno": 0,
    "drs": 10,
    "fecha": "2026-12-06T13:34:04.900Z"
  },
  "radios": [
    {
      "fecha": "2026-12-06T13:30:00Z",
      "audioUrl": "https://livetiming.formula1.com/..."
    }
  ]
}
```

### 6.5 Autenticación, caché y límites

- `OpenF1AuthService`:
  - Solo se activa si `OPENF1_LIVE_ENABLED=true` y hay usuario/password.
  - Token en memoria, renovado 60 s antes de vencer.
  - En 401, refresca una vez y reintenta.
- `OpenF1Client`:
  - `fetch` nativo de Node 22 (sin dependencias nuevas).
  - Timeout de 8 s con `AbortController`.
  - Reintentos con backoff en 429/5xx (máx. 2).
  - Normaliza `{"detail":"No results found."}` a `[]`.
  - Añade `Authorization` solo si está configurado.
- `CacheService`:
  - TTL por endpoint.
  - Devuelve el último valor bueno si el upstream falla (`degradado: true`).
  - Deduplica fetches concurrentes con una `Promise` en vuelo.
- `RateLimiter`:
  - Cola con mínimo 200 ms entre requests y contador por minuto.
  - Si se supera el límite, espera o sirve caché.
- Cache HTTP:
  - `/live`: `Cache-Control: public, s-maxage=3, stale-while-revalidate=10`.
  - `/eventos`: `s-maxage=5, stale-while-revalidate=15`.
  - `/mapa`: `public, max-age=86400, immutable`.
  - `ETag` con hash del body para responder 304 cuando no cambió.
- No se cachean respuestas con datos sensibles. Los endpoints son públicos.

### 6.6 Detección de sesión

1. Pedir `/sessions?session_key=latest`.
2. Si `now` está entre `date_start - 30 min` y `date_end + 30 min` → `en_vivo`.
3. Si `now < date_start` → `proxima` (mostrar cuenta regresiva).
4. Si `now > date_end` → `historico`.
5. Para “última sesión”, buscar en `/sessions?year=2026` la última con `date_end < now` y datos disponibles.
6. Si la sesión “latest” es futura (por ejemplo, la carrera del domingo), no pedir `/live` con datos vacíos: usar la última completada y mostrar un banner con la próxima.

### 6.7 Seguridad

- Credenciales y token solo en el backend.
- URLs construidas con parámetros numéricos validados; no aceptar URLs arbitrarias.
- Rate limit por IP en los endpoints públicos (simple, en memoria; suficiente para el MVP).
- No exponer stack traces ni detalles internos en producción.
- Logs sin credenciales ni tokens.

### 6.8 Variables de entorno

```env
# OpenF1
OPENF1_BASE_URL=https://api.openf1.org/v1
OPENF1_USERNAME=
OPENF1_PASSWORD=
OPENF1_LIVE_ENABLED=false

# Opcionales
RACEHUB_CACHE_TTL_MS=3000
RACEHUB_HTTP_TIMEOUT_MS=8000
RACEHUB_MAX_REQUESTS_PER_MIN=55
```

Sin `OPENF1_USERNAME`/`OPENF1_PASSWORD`, el RaceHub funciona en modo histórico con los límites free.

---

## 7. Frontend

### 7.1 Ruta y navegación

- Ruta lazy: `/racehub` en `app.routes.ts`.
- Link “RaceHub” en el navbar, visible para todos.
- Sin guard por defecto. Si se agrega “Mi prode”, esa parte usa `auth.estaLogueado()`.
- `app.routes.server.ts` ya renderiza todo en cliente; no hace falta cambiar nada.

### 7.2 Componentes

```text
pantallas/racehub/
  racehub.ts|html|css|spec.ts
  componentes/
    barra-sesion/
    torre-posiciones/
    mapa-pista/
    feed-eventos/
    panel-piloto/
    tarjeta-clima/
    selector-sesion/
    badge-neumatico/
    tiempo-sector/
```

- `RaceHub`: orquesta datos, polling, selección y layout.
- `BarraSesion`: título, vuelta, bandera, estado, última actualización, selector, modo TV.
- `TorrePosiciones`: tabla, filtros de sectores, selección.
- `MapaPista`: SVG, autos, tooltip, leyenda.
- `FeedEventos`: filtros, lista, audio, “nuevos eventos”.
- `PanelPiloto`: tabs y detalle.
- `TarjetaClima`: clima compacto.
- `SelectorSesion`: meeting + sesión.
- `BadgeNeumatico` y `TiempoSector`: piezas reutilizables.

### 7.3 Servicio `RaceHub`

- `src/app/Servicios/racehub.ts` + `racehub.spec.ts`.
- Usa `API_URL` de `core/config.ts`.
- Signals para estado:
  - `sesion`, `snapshot`, `eventos`, `mapa`, `detallePiloto`, `pilotoSeleccionado`.
  - `cargando`, `error`, `degradado`, `ultimaActualizacion`.
- Polling con RxJS:
  - `interval(3000).pipe(exhaustMap(...))` para `/live`.
  - `interval(5000).pipe(exhaustMap(...))` para `/eventos`.
  - `interval(2500).pipe(switchMap(...))` para el piloto enfocado.
  - `takeUntilDestroyed()` para limpiar.
  - Pausa cuando `document.hidden` y reanuda al volver.
  - Backoff exponencial (3 s → 6 s → 12 s → 30 s) ante errores.
- No hacer requests si la sesión es `proxima` o `cancelada`.
- Evitar requests solapados; si uno falla, mantener el último snapshot.

### 7.4 Formato y helpers

- `formatearTiempo(segundos)` → `1:24.512`; `—` si es null.
- `formatearGap(segundos)` → `+1.234`; `LÍDER` para el primero; `+1 VUELTA` para strings.
- `formatearIntervalo` → `+0.876`; `—` si es null.
- `nombreCompuesto` → `Blando`, `Medio`, `Duro`, `Intermedio`, `Lluvia`.
- `colorCompuesto` → mapa de colores.
- `etiquetaSesion` → `Entrenamientos libres 1`, `Clasificación`, `Carrera`, etc.
- `etiquetaBandera` → `Verde`, `Amarilla`, `Doble amarilla`, `Roja`, `Safety Car`, `VSC`, `A cuadros`.
- `haceCuanto(fechaIso)` → `hace 2 s`.

### 7.5 Estilos

- Mantener la tipografía `Titillium Web` y el rojo `#e10600`.
- Tokens locales del RaceHub:
  - `--rh-fondo: #0b0b10`
  - `--rh-panel: #15151e`
  - `--rh-panel-2: #1d1d28`
  - `--rh-borde: #2a2a36`
  - `--rh-texto: #f5f5f7`
  - `--rh-texto-suave: #9a9aa5`
  - `--rh-verde: #00d26a`
  - `--rh-amarillo: #ffd166`
  - `--rh-rojo: #e10600`
- Grid desktop:
  `grid-template-columns: minmax(260px, 0.9fr) minmax(420px, 2fr) minmax(300px, 1fr);`
- Altura: `calc(100vh - var(--navbar-alto))`; `overflow: hidden`; cada panel con `overflow: auto`.
- Mobile: una columna + tabs; header sticky.
- Modo TV: `position: fixed; inset: 0; z-index: 1000;` y tipografía más grande.
- Cuidado con el budget de CSS por componente (10 kB warning / 16 kB error): dividir estilos entre componentes.

### 7.6 SSR y rendimiento

- La ruta es client-only (ya configurado).
- El mapa se renderiza una vez y no se rehace en cada poll: solo se actualizan las posiciones de los autos.
- `@for` con `track` por número de piloto/ID de evento.
- `ChangeDetectionStrategy.OnPush` y signals.
- Evitar `setInterval` sin limpieza; usar `takeUntilDestroyed`.
- Pausar polling con la pestaña oculta.
- Limitar el feed a 100–150 eventos en memoria; “Cargar más” para históricos.

---

## 8. Arquitectura del backend

```text
src/racehub/
  racehub.module.ts
  racehub.controller.ts
  racehub.service.ts
  openf1.client.ts
  openf1-auth.service.ts
  cache.service.ts
  rate-limiter.ts
  normalizadores/
    eventos.ts
    pilotos.ts
    tiempos.ts
    mapa.ts
  dto/
    sesiones-query.dto.ts
    eventos-query.dto.ts
  types.ts
  racehub.service.spec.ts
  normalizadores/*.spec.ts
  openf1.client.spec.ts
```

- `RaceHubService` no toca la base de datos. Es independiente del Prode.
- Se importa en `AppModule` junto con los demás módulos.
- No se agregan dependencias nuevas: `fetch` nativo, `rxjs` ya está, `class-validator` ya está.
- Si en el futuro se usa MQTT, se evalúa `mqtt` y un worker aparte (no en Vercel Functions).

### 8.1 Estrategia de actualización

**MVP (recomendado):**

- El frontend llama a `/live` cada 3 s.
- El backend cachea 3 s y Vercel CDN cachea 3 s más (`s-maxage`).
- Los endpoints lentos (`laps`, `stints`, `weather`, `radio`) tienen TTL mayor y se consultan con menos frecuencia.
- Si el upstream falla, se sirve el último snapshot con `degradado: true`.

**Fase 2 (si hace falta más escala o menor latencia):**

- Worker long-lived (Render/Fly/Railway) conectado a MQTT de OpenF1.
- Mantiene el estado en memoria y expone `/snapshot` + SSE.
- Vercel solo sirve el frontend; el worker se encarga del vivo.
- Esta opción evita el problema de estado en serverless y reduce requests.

No se implementa MQTT en el MVP para no sumar infraestructura.

### 8.2 Presupuesto de requests (live)

Con plan Sponsor (60 req/min), una configuración posible:

| Dato | TTL | Req/min |
|---|---:|---:|
| `/position` (ventana de 30 s) | 6 s | 10 |
| `/intervals` (ventana de 10 s) | 6 s | 10 |
| `/location` (ventana de 5 s) | 5 s | 12 |
| `/laps` (incremental) | 15 s | 4 |
| `/race_control` | 15 s | 4 |
| `/pit` | 30 s | 2 |
| `/weather` | 60 s | 1 |
| `/stints` | 60 s | 1 |
| `/team_radio` | 60 s | 1 |
| `/overtakes` | 60 s | 1 |
| `/car_data` (solo foco, pestaña visible) | 5 s | 12 |
| **Total** | | **~58** |

Queda justo, pero entra en los 60 req/min del plan Sponsor. La telemetría del foco solo se pide cuando la pestaña “Telemetría” está visible; si el usuario no la abre, hay margen extra. Si se supera el límite, subir `location` a 6 s y `position`/`intervals` a 8 s. Con CDN, estos requests son globales, no por usuario. Para el plan free (30/min) no se puede sostener este ritmo: el modo free es histórico, sin polling agresivo.

Importante: `/intervals`, `/position` y `/laps` deben pedirse con filtros incrementales cuando sea posible (`date>=`, `lap_number>`) y mergearse con el último estado cacheado; pedir la sesión completa en cada poll multiplica el peso (la carrera de Qatar 2026 tiene ~4 MB de intervals y ~550 KB de laps). En un arranque en frío se hace una carga completa y luego se actualiza por ventana.

Alternativa para bajar requests: usar MQTT en un worker (fase 2). En el MVP, si hay problemas de rate limit, el RaceHub prioriza `position`, `intervals`, `location` y `laps`, y reduce la frecuencia del resto.

---

## 9. Plan de pruebas

### 9.1 Backend

- **Unitarias (Jest):**
  - Normalización de pilotos: posición, gap, última vuelta, goma, edad.
  - Edad de goma con stints incompletos y `tyre_age_at_start` nulo.
  - Sectores: última vuelta, mejor vuelta, mejor teórica, colores.
  - Eventos: pit, overtake, radio, bandera, vuelta rápida, abandono, deduplicación.
  - Mapa: construcción del path SVG, bounds, rotación.
  - Detección de sesión: live, próxima, histórica, latest futura.
  - `OpenF1Client`: 429, 5xx, timeout, `No results found`, token 401 → refresh.
  - Caché: TTL, stale, deduplicación de fetches concurrentes.
- **Integración (supertest):**
  - `/live`, `/eventos`, `/pilotos/:numero`, `/mapa` con OpenF1 mockeado.
  - Validación de parámetros inválidos.
  - Respuesta degradada cuando el upstream falla.
- **Fixtures:** guardar respuestas reales de Qatar 2026 (`11428`) y Abu Dhabi FP2 (`11430`) en `test/fixtures/racehub/`. Los tests no deben llamar a la red.

### 9.2 Frontend

- **Unitarias (Vitest):**
  - Helpers de formato (tiempos, gaps, compuestos, banderas).
  - `RaceHub` service: polling, cleanup, backoff, pausa por visibilidad.
  - `TorrePosiciones`: orden, selección, columnas de sectores.
  - `MapaPista`: proyección de coordenadas, autos, selección.
  - `FeedEventos`: filtros, deduplicación, “nuevos eventos”, audio.
  - `PanelPiloto`: tabs, última vuelta, stints, telemetría.
  - Estados: cargando, error, degradado, próxima, sin datos.
- **Manual/E2E:**
  - Histórico Qatar 2026: datos completos, radios, 57 vueltas.
  - Abu Dhabi FP2: sesión actual, datos parciales.
  - Live (si hay suscripción): durante una sesión real.
  - Mobile: tabs, scroll, selección de piloto.
  - Red lenta / offline: mantener último snapshot y reintentar.
  - 429 simulado: no romper la UI.

### 9.3 Rendimiento y accesibilidad

- 22 autos actualizándose cada 3 s sin tirones.
- No re-renderizar el path del mapa en cada poll.
- Lighthouse: contraste, labels, navegación por teclado.
- `prefers-reduced-motion` respetado.

---

## 10. Fases y estimación

| Fase | Alcance | Estimación |
|---|---|---|
| **0. Spike** | Verificar live con Sponsor, grabar fixtures, probar alineación del mapa, PoC SVG | 0,5–1 día |
| **1. MVP** | Backend (sesiones, live, eventos, piloto, mapa, clima) + frontend (barra, torre, mapa, feed, foco) + tests + deploy | 4–6 días |
| **2. Replay y análisis** | Selector de sesiones pasadas, play/pause/velocidad, timeline de gomas, gráfico de telemetría, coloreado de sectores en el mapa | 3–4 días |
| **3. Integración Prode** | “Mi prode en vivo”, proyección de puntos, alertas, notificaciones | 2–3 días |

### 10.1 MVP mínimo para Abu Dhabi (si se quiere usar este domingo)

La carrera es el **domingo 6/12 a las 13:00 UTC** (10:00 en Argentina). En ~2 días se puede apuntar a:

- Ruta `/racehub` + link en navbar.
- Barra de sesión con vuelta/bandera/estado.
- Torre de posiciones con gomas, gaps y última vuelta.
- Mapa con autos.
- Feed con pits, banderas, radios y adelantamientos.
- Panel de foco con edad de goma, última vuelta, sectores, últimos 5 tiempos y stints.

Quedarían afuera: replay, telemetría en gráfico, “Mi prode en vivo”, modo TV pulido y traducción automática. Es un alcance exigente pero posible si se prioriza. Si no se llega, la carrera se puede usar como prueba interna y el RaceHub se publica completo después.

---

## 11. Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| No pagar OpenF1 Sponsor | No hay live | Modo histórico/replay; decidir antes de implementar. |
| Rate limit 60 req/min | Datos incompletos o 429 | TTLs, CDN, priorizar endpoints, servir stale, worker en fase 2. |
| Serverless sin estado compartido | Caché por instancia | CDN + agregación stateless; worker si escala. |
| Cobertura irregular de radios | Feed pobre | Mostrar solo cuando hay; no prometer radios completas. |
| `stop_duration` ausente en vivo | Detalle incompleto | Usar `lane_duration`; mostrar “—”. |
| Desalineación del mapa en algún circuito | Autos fuera de pista | Verificar bounds; fallback con trazado desde `/location`. |
| Payload y consumo de datos | Costo/velocidad en mobile | ETag/304, polling pausado en pestaña oculta, TTLs. |
| Zona horaria | Horarios incorrectos | Guardar UTC, formatear con `Intl`/DatePipe en es-AR. |
| Supabase pausado | La API no arranca | Reanudar el proyecto antes de probar; el RaceHub no usa DB pero el backend sí. |
| Licencia/uso de imágenes | Problema legal | Atribución, sin logos oficiales, revisar fotos. |
| Datos no oficiales | Expectativas incorrectas | Aviso “datos no oficiales”; el Prode puntúa con resultados oficiales. |
| Complejidad mobile | Mala experiencia | Pestañas, tabla compacta, foco como pantalla completa. |

---

## 12. Decisiones abiertas

Estas son las definiciones que faltan antes de implementar:

1. **OpenF1 Sponsor:** ¿se paga el plan de €9,90/mes para tener live? Sin eso, el RaceHub puede ser histórico/replay, pero no live.
2. **Alcance y fecha:** ¿se apunta a un MVP para Abu Dhabi (6/12) o se hace completo sin apuro?
3. **Acceso:** ¿RaceHub público o solo usuarios logueados? (Recomendado: público; “Mi prode” solo logueados.)
4. **Replay:** ¿se incluye reproducción con play/pause/velocidad en el MVP o queda para fase 2?
5. **Radios:** ¿alcanza con audio o se quiere transcripción/traducción automática (costo extra)?
6. **“Mi prode en vivo”:** ¿se agrega en el MVP, en fase 3 o no se quiere?
7. **Modo TV:** ¿es prioritario para ver la carrera en pantalla grande?

---

## 13. Criterios de aceptación del MVP

- [ ] `/racehub` carga una sesión viva o la última completada sin errores.
- [ ] La torre muestra posición, gap, intervalo, última vuelta, goma y edad de los 22 pilotos.
- [ ] El mapa muestra el trazado y la posición de cada auto, actualizado cada ≤ 5 s.
- [ ] El feed muestra pits, banderas/SC, radios (cuando hay), adelantamientos y vueltas rápidas, con filtros.
- [ ] Al seleccionar un piloto, el panel muestra goma actual, última vuelta, S1/S2/S3, últimos 5 tiempos, stints y paradas.
- [ ] Si OpenF1 falla o se corta la red, la UI mantiene el último estado y avisa.
- [ ] En mobile se puede usar con pestañas.
- [ ] Tests backend y frontend pasan; build de producción pasa.
- [ ] No se exponen credenciales de OpenF1 en el frontend.
- [ ] El modo histórico funciona con Qatar 2026 sin depender de una suscripción.

---

## 14. Anexo: datos de prueba

- **Qatar 2026 — Carrera:** `session_key=11428`, `meeting_key=1301`, circuito Lusail, 57 vueltas, radios disponibles, ideal para fixtures completos.
- **Abu Dhabi 2026 — FP2:** `session_key=11430`, `meeting_key=1302`, Yas Marina, datos actuales para probar la sesión en curso.
- **Abu Dhabi 2026 — Carrera:** `session_key=11436`, `meeting_key=1302`, inicio `2026-12-06T13:00:00Z`, fin `15:00:00Z`.
- **Circuito Yas Marina:** `https://api.multiviewer.app/api/v1/circuits/70/2026` (devuelve el trazado vigente, 771 puntos, rotación 280).
- **Admin del Prode:** `admin@prode.local` / `Admin1234!` (cambiar antes de invitar gente).

---

## 15. Atribución

- Datos: [OpenF1](https://openf1.org/) — proyecto no oficial, licencia CC BY-NC-SA 4.0.
- Trazados: [MultiViewer](https://multiviewer.app/) / [FastF1](https://docs.fastf1.dev/).
- F1, FORMULA 1 y relacionados son marcas de Formula One Licensing B.V. Este proyecto no está afiliado a la F1, la FIA ni a Formula One Management.
