# Huecos de backend para la app móvil

Canal de cliente en producción: `https://innover-flow.vercel.app/api/app/*`
(`session`, `me`, `home`, `billing`, `pay-bootstrap`, `contracts`, `payments`,
`messages`, `tickets`, `devices`, `realtime-token`, `payment-instructions`).
La app **no** usa `/api/crm/*`.
`EXPO_PUBLIC_APP_CHANNEL_SECRET` debe coincidir con el de Vercel o el login
responde 401 «Secret de app inválido».

Fuente inspeccionada: Innover-Flow (`C:\Users\Oficce\Documents\Innover-Flow`)
para saldo Wispro, contratos, `crm_payments` y FAQ. No se fingen 200 de
`/api/app/*`.

## esto no existe en el CRM; hay que crearlo

### 0. Canal Innover Flow (`/api/app/session`, `/me`, `/home`, `/billing`, `/pay-bootstrap`, `/contracts`, `/payments`, `/messages`, `/tickets`, `/devices`, `/realtime-token`)

- **Estado en producción / repo Innover-Flow:** rutas `/api/app/*`.
  Login cédula + clave (`x-app-secret`), JWT 30 días, perfil/billing/contratos/
  pagos, chat texto/media, tickets de campo, registro de dispositivo y JWT
  de Supabase Realtime (`login.realtime` + `GET /api/app/realtime-token`).
  Bundles lean: `GET /api/app/home` (cliente + billing snapshot +
  `active_ticket` con stages + `connection`) y `GET /api/app/pay-bootstrap`
  (monto + métodos; no bloquea en Wispro/SAE). `billing_stale` avisa saldo
  en revisión sin tumbar la UI.
- **App:** `src/lib/api-client.ts` pega a esas rutas. Errores `{ error, code }`.
  `SESSION_EXPIRED` / 401 cierran sesión (salvo `WRONG_PASSWORD` e
  `INVALID_SECRET` en login). Fallo de transporte: «Sin conexión» (`NETWORK`).
  Abort por tiempo de espera del cliente (~12 s lecturas / ~20 s GET+POST
  chat / ~60 s multipart): «No se pudo cargar» (`TIMEOUT`). Chat: prefetch
  post-login, un reintento silencioso ante timeout y catch-up sin duplicar
  el GET si la query ya está en vuelo.
  Home: SWR con `customer-home` (+ seed de `account-quote` / open ticket).
  Wizard de pago: prefetch `pay-bootstrap` al tocar «Pagar»; Paso 2/3 leen
  caché (sin skeleton si el gesto ya calentó). Tickets: stepper de stages
  del servidor; detalle con cache + soft refresh si timeout.
  Chat: cada envío lleva `client_message_id` (UUID); cola local AsyncStorage;
  Reenviar reutiliza el mismo id; `duplicate:true` / mismo `message.id` →
  delivered sin segunda burbuja. Tras timeout se hace catch-up por
  `client_message_id`; si no está en CRM la burbuja queda `failed` + Reenviar.
  Prefetch lean al login según rol: cliente → `home` (+ idle contrato/
  payments/tickets/pay-bootstrap); técnico → cola (+ idle resueltos);
  supervisor → `supervisor-team` (+ idle métricas 7d). Caché persistida
  (AsyncStorage, 24 h) para home/billing/chat (~120 msgs)/colas campo/
  `supervisor-ticket`/métricas/incidencias. Poll de colas único en
  SessionServices. NetInfo ↔ `onlineManager`; banner offline;
  `networkMode: offlineFirst`. Catch-up chat con debounce (~20 s) sin
  invalidar tickets.
- **Realtime:** cliente Supabase con `login.realtime` (`setAuth(access_token)`,
  `persistSession: false`). Canal `app:{conversationId}:{channelKey}`. Catch-up
  `GET /messages?after_id=` al enfocar el chat, foreground y `CHANNEL_ERROR`
  (solo delta; tickets se invalidan por Realtime/push de tickets, no por chat).
  Si Realtime cae, poll REST cada ~8 s **solo delta** (`after_id`) mientras el
  chat está abierto y hay red. Al volver a foreground se renueva el JWT si
  faltan &lt; 10 min y se resubscribe.
- **Campo (technician/supervisor):** login deja `conversation`/`realtime`
  null; el primer `GET /api/app/technician/messages` (o
  `GET /api/app/realtime-token`) crea el hilo `technician_app` y persiste
  JWT en sesión. Composer de campo = solo texto (sin media en backend).
- **Notas internas** (`type=note`) se ocultan. Ubicación se envía como texto
  porque el POST no acepta lat/long.
- **Push (app):** tras login / sesión / resume pide permiso, obtiene
  `ExponentPushToken` con `eas.projectId`, canales `star-chat` /
  `star-ticket`, y `POST /api/app/devices` con reintentos. Expo Go y web
  no registran. Logs `[push]` / `[push:register]` también en APK release
  (Logcat). Si el registro falla tras login, Alert con el motivo
  (`permission_denied`, `token_error`, HTTP, etc.).
  Tap: `chat_message` → Chat; `field_ticket` → Mi ticket (también cold start).
- **Push (CRM):** el envío a Expo Push al `type=out` / INSERT de ticket
  vive en Innover-Flow. Si `app_devices` está vacío, el CRM no tiene a
  quién empujar: hay que instalar APK EAS (no Expo Go), aceptar permiso
  y verificar fila en `app_devices`.

### 0b. Push de mensaje de chat (`type=out` → Expo Push)

- **Estado en Innover Flow:** el CRM envía Expo Push al persistir
  `type=out` (canal app). La app registra el token en `app_devices`.
- **App:** `registerPushIfPossible` + listeners. Silencia banner de chat
  si Chat está enfocado. Tap abre Chat + catch-up.
- **Contrato data:** `{ kind: "chat_message", conversationId, messageId,
  direction: "out" }`, `channelId: "star-chat"`.

### 0c. Push de ticket de campo (`field_tickets` INSERT / ASSIGN → Expo Push)

- **Estado en Innover Flow:**
  - Abonado: el CRM envía Expo Push al INSERT de ticket (`kind="field_ticket"`, canal `star-ticket`).
  - Técnico: **esto no existe en el CRM; hay que crearlo**. Cuando se crea un ticket asignado a un técnico o se actualiza / reasigna (`updateFieldTicket`, `reassignFieldTicket`), falta despachar la notificación push a los dispositivos registrados en `app_devices` con `technician_id = employee_id` y `role = 'technician'`.
- **App:** soporte completo para abonado, técnico y supervisor:
  - Canal `star-ticket` ("Visitas técnicas") de alta importancia con sonido y vibración.
  - Recepción en segundo plano y tap (cold start / resume): si el usuario es técnico, enruta directo a `TechnicianApp -> Caso` (`casoId`) e invalida la cola de tickets. Si es supervisor, a `SupervisorApp -> TicketDetalle`. Si es cliente, a `Mi ticket`.
  - Recepción en primer plano y Supabase Realtime: `onTicket` detecta alta y asignación a favor del técnico, ejecuta feedback háptico (`safeHaptics.success()`), invalida caché y presenta notificación / alerta interactiva con acción «Ver caso».
- **Contrato data:** `{ kind: "field_ticket", targetRole: "technician", ticketId, publicId, title, clientName, addressText, priority, action: "assigned" }`, `channelId: "star-ticket"`.

### 1. Login de abonado (cédula + clave)

- **Estado en producción:** `POST /api/app/session` con `x-app-secret` +
  `{ action: "login", cedula, password }`. La clave es dígitos de cédula + iniciales.
- **App:** `session-gateway.ts` llama al API. No pide `organization_slug`.
  No hay login por teléfono ni «solicitar clave». El registro opcional
  (`action: register`) no es el flujo principal y no está en la UI.

### 1b. Avisos de red al abonado (`GET /api/app/notices` + FCM)

- **Estado en CRM:** **esto no existe en el CRM; hay que crearlo**. No hay
  catálogo de avisos de corte / potencia / trabajo en zona / restablecido.
- **Mock en la app:** `service-notice-gateway.ts` + store de UI. Los 4
  botones de simulación solo aparecen en `__DEV__`. La campana y el estado
  de conexión leen el mismo aviso. «Mostrar en el teléfono» dispara una
  notificación **local** (  `expo-notifications`); no es FCM. En Expo Go
  (Android SDK 53+) no se importa ese módulo: falta
  `ExpoTopicSubscriptionModule`. El APK de EAS se genera desde
  `apps/mobile` (`pnpm build:android:preview`): perfil `preview`,
  JS embebido, sin Metro. Un build desde la raíz del monorepo no
  enlaza `react-native-gesture-handler` y arranca en rojo.
- **Propuesta mínima:** `GET /api/app/notices` con `{ id, kind, severity,
  title, body, created_at }` y push FCM `data.kind`. La app no inventa el
  copy en producción.

### 2. Resolución de perfil desde el JWT

- **Estado en CRM:** no existen `profiles` / `app_users`. Técnicos y supervisores se resuelven por last10 de WhatsApp.
- **Mock:** el gateway de auth devuelve `AppRole` (`customer` | `technician` | `supervisor`).
- **Propuesta mínima:** `app_profiles` (un rol por usuario) + RPC `app_my_profile()`.

### 3. Marca de canal en `conversations`

- **Estado en CRM:** no hay `conversations.channel` ni `messages.metadata.channel`. Hay una conversación activa por `client_id`.
- **Mock:** el chat asume canal `app` en memoria.
- **Propuesta mínima:** `channel text CHECK ('whatsapp','app')` + índice único `(client_id, channel)` en hilos abiertos.

### 4. Ingreso `channel=app` hacia Nova (sin Graph / Meta)

- **Estado en Innover-Flow:** `POST /api/app/messages` escribe el `type=in` y,
  si `human_mode === false`, la IA responde en background. La respuesta
  **no** viene en el POST: llega por Realtime (`INSERT type=out`) o por GET.
- **CRM sibling (innovercorp):** `replyToConversationWithAi` sigue atado a
  Graph / Meta. No se llama desde esta app.
- **Aislamiento legado:** `src/lib/channel-app-ingress.ts` con
  `TODO(channel=app)` (solo el mock de `chat-gateway.ts`, no el canal REST).

### 5. Cotización de saldo / perfil / contratos / pagos (app)

- **Estado en Innover-Flow:** implementado.
  - `GET /api/app/me` (+ `?refresh=1`) — perfil enriquecido + resumen billing.
  - `GET /api/app/billing` (+ `?refresh=1`) — deuda formateada VE, facturas
    pendientes (Wispro), `fecha_corte` / `suscripcion` (SAE),
    `service_linked`, `billing_system`, `billing_stale`, horario de oficina.
  - `GET /api/app/contracts` — contratos/servicios normalizados (Wispro o SAE)
    vía `service_linked` + `primary` / `contracts`. Empty solo si
    `service_linked === false`.
  - `GET /api/app/payments` — historial `crm_payments` del `client_id` de sesión.
  - `POST /api/app/session` — `client` enriquecido (account, plan, zone, debt,
    `service_linked`, `billing_system`, `sae_*` / `wispro_*`, `fecha_corte`,
    `suscripcion`…) y el perfil `organization` (`id`, `name`, `slug`,
    `legal_name`, `tax_id`, `email`, `phone`, `address`, `logo_url`,
    `timezone`, `currency`, `parent`). `parent` es `{ id, name, logo_url }`
    de la organización principal cuando la sesión es una franquicia
    (`organizations.parent_organization_id`); si la sesión ya es la
    principal, `parent` es null. Hay que desplegar Innover-Flow para que
    el header deje de mostrar el nombre de la franquicia. No hay
    `POST /api/app/organization`: el objeto viene dentro de la sesión.
  - La app **no** llama a Wispro ni a SAE: solo consume el DTO normalizado
    de Innover-Flow. El banner “Cuenta no vinculada” usa `service_linked`
    (fallback: `wispro_linked || sae_linked || wispro_id || sae_abonado_id`).
  - `GET /api/app/organization` — el mismo perfil. Con Bearer refresca
    la sesión. Sin Bearer, con `x-app-secret` (y `?slug=` si la app está
    fijada a una organización), identifica al proveedor en la pantalla de
    acceso. `401` de una sesión cierra esa sesión. `403` con
    `code: ORGANIZATION_INACTIVE` indica que el proveedor no está
    disponible. El CRM ya administra logo y datos en Ajustes de la
    organización. Hay que desplegar Innover-Flow para que la sesión, el
    acceso y el GET devuelvan el perfil.
- **App:** `account-quote-gateway`, `payments-gateway`, Home / Facturación /
  Contrato leen esos endpoints. Sin mocks de saldo/plan/factura. La sesión
  guarda el perfil. Al abrir la app y al entrar a Datos de la empresa se
  vuelve a llamar `GET /api/app/organization`. El encabezado, la pantalla de
  arranque y el perfil usan `logo_url`; si es null, muestran `name`.
  `legal_name`, `tax_id`, `email`, `phone` y `address` solo se muestran si
  tienen valor. La marca Innover sigue visible. Los datos son de solo lectura.
- **Pendiente:** `POST /api/app/payments` para reportar pago con comprobante
  (hoy el intake es chat → Nova → `intakeCrmReceipt`; no hay `source: "app"`).

### 5b. Instrucciones de pago (banco destino, RIF, teléfono, métodos)

- **Estado en Innover-Flow:** implementado.
  `GET /api/app/pay-bootstrap` — bundle del wizard (monto + `methods` +
  `billing_stale`); preferido por la app al abrir el flujo.
  `GET /api/app/payment-instructions` (+ `?method=<method_key>`) — fallback /
  listado puntual.
  Une dos catálogos de la organización de la sesión:
  1. **Manual** — `organization_payment_methods` vía
     `listEnabledPaymentMethodsForApp` → `toAppPaymentMethodDto`.
     Solo si hay fila real, `is_enabled` y datos de destino.
     DTO: `id` = `method_key` (`pago_movil` | `transferencia` | `zelle` |
     `binance` | `paypal`), `title`, `description`, `bank_name`, `currency`,
     `fields[{label,value}]`, `updated_at`.
  2. **SAE** — `organization_sae_accounts` activas → `toSaeAppPaymentMethod`.
     Importar no publica. Sale solo si `app_method` es `pago_movil` o
     `transferencia` y está completo (pago móvil exige `phone` + `document` +
     `holder_name`). DTO: `id` = `sae:<id_cuba>`, `method_key`, `source: "sae"`,
     mismos campos de presentación. Si falta la tabla, responde `{ methods: [] }`.
- **App:** `payment-instructions-gateway.ts` normaliza ambos shapes a
  `optionId` + `methodKey` (antes filtraba por `id === method_key` y descartaba
  SAE). La lista muestra todas las filas; el flujo de pago pasa `optionId` +
  `methodKey`. Montos desde `/billing` / `account-quote`; no inventa banco/RIF/
  teléfono ni calcula Bs/tasa BCV. Empty state si `methods` viene vacío.
  **Defensa cliente:** si `pay-bootstrap` trae `debt_*_formatted` null pero
  `account-quote` (home/billing) ya tiene los strings, el wizard coalese esos
  montos (`mergeAccountQuoteAmounts`) y no pisa la cotización buena con null.
- **Publicar en CRM:** Ajustes → Métodos de pago (activar + destino) y/o
  Bancos de SAE (importar → asignar a la franquicia del cliente → elegir
  `app_method` → completar pago móvil). Importar no publica.
- **Bug corregido (Innover-Flow):** el CRM listaba/publicaba SAE solo con
  `context.organizationId` (padre). Si el banco estaba en una franquicia,
  desaparecía de la UI y `PATCH` no podía setear `app_method` → la app
  recibía `methods: []`. Ahora lista/actualiza en todo el scope
  (padre + franquicias). `payment-instructions` sigue filtrando por la org
  del cliente; si falta la tabla manual, aún intenta SAE.

### 6. Bucket de adjuntos y políticas

- **Estado en CRM:** bucket de facto `whatsapp-media`, uploads con service role. Sin políticas en el repo. **`app-attachments` no existe.**
- **Mock:** `src/features/chat/attachments-gateway.ts` intenta subir si hay anon key; si el bucket o RLS fallan, deja el `file://` local y el mensaje vive en memoria. **esto no existe en el CRM; hay que crearlo**
- **Propuesta mínima:** bucket privado `app-attachments` + RLS por `auth.uid()`. Paths `{user_id}/{timestamp}.{ext}`.

### 7. RLS por rol y ocultar `type='note'`

- **Estado en CRM:** cero `CREATE POLICY` en el repo. `loadMessages` y Nova leen notas internas.
- **Mock:** el chat gateway nunca emite `type='note'`.
- **Propuesta mínima:** policies JWT; `messages` SELECT `type <> 'note'` y solo hilo `channel='app'` del perfil.

### 8. INSERT de mensajes channel=app (comprobante, audio, ubicación)

- **Estado en CRM:** el webhook de Meta inserta `messages`. No hay endpoint JWT de app. La conversación mock `9001` no se persiste (evitar FK / hilo ajeno).
- **Mock:** `sendClientDraft` arma el payload real (`type='in'`, `sender_type='client'`, `metadata.channel='app'`, `media_type`, `media_url`, lat/long) y solo inserta si hay conversación real.
- **Propuesta mínima:** el ingreso `channel=app` (ítem 4) debe persistir y disparar Nova. Entonces el comprobante aparece en el CRM con su `client_id`.

### 9. Ticket del cliente (`GET /api/app/tickets` + stages en `/home`)

- **Estado en producción:** listado y detalle (`:id` UUID o `public_id`).
  El cliente no crea tickets. `/home` y detalle incluyen `stage` /
  `stages[]` (Reportado → Asignado → Agendado → Visita → Cierre).
- **App:** `ticket-gateway.ts` + `TicketStageStepper`. Home usa
  `active_ticket` del bootstrap. Mi ticket lista todos, pinta stages /
  status del servidor y abre `maps_url` si existe. Soft refresh: si el
  detalle hace timeout se mantiene la última data. Un INSERT por Realtime
  avisa al cliente.

### 10. Contrato: titular, cédula, IP

- **Estado en Innover-Flow:** `clients.cedula` existe. `GET /api/app/contracts`
  devuelve titular, cédula, plan/PPP, estado (`enabled|alerted|…` → labels ES)
  y `pppoe_username`. **IP no está** en el contrato Wispro tipado → `null`.
- **App:** Contrato / Home no inventan IP ni número FTTH de ejemplo.

### 11. Tickets de técnico (`field_tickets` vía API)

- **Estado en Innover-Flow:** `GET/PATCH /api/app/technician/tickets` sobre
  `field_tickets` (no `crm_wispro_casos`). La app ya no hace fallback a
  Supabase directo; mock solo si `userId` empieza con `mock-`.
- **Media en chat de campo:** `POST /api/app/technician/messages` acepta
  solo texto. **esto no existe en el CRM; hay que crearlo** si se quiere
  foto/audio/ubicación en el hilo `technician_app`. La app oculta adjuntos
  y muestra copy claro.

### 12. Cierre de visita desde la app (`observation` + transcripción)

- **Estado en Innover-Flow:**
  - `PATCH /api/app/technician/tickets/[id]` con
    `{ action: "close", observation }` (mín. 3 / máx. 2000 caracteres).
  - `POST /api/app/technician/transcribe` (multipart `file`, JWT app) →
    `{ text }` (STT en servidor). La transcripción **no** cierra el caso.
- **App:** el técnico escribe o dicta; al detener el audio se llama a
  `transcribe`, se rellena la observación (editable) y el cierre sigue siendo
  el PATCH. Preferido: `recording.m4a` / `audio/m4a` (~12 MB). Sin keys de
  Groq ni service role en el cliente.
- **Mock:** perfiles `mock-*` reciben un texto de ejemplo.

### 13. Zona en la cola

- **Estado en CRM:** no hay columna `zone` en `crm_wispro_casos`. La cola de WhatsApp usa `address_text` como ubicación.
- **Mock:** la app muestra `address_text` con etiqueta «Zona». Si viene vacío, «Sin zona».

### 14. Vista de supervisor (equipo / técnico / métricas)

- **Estado en Innover-Flow:** `GET /api/app/supervisor/technicians`,
  `GET /api/app/supervisor/tickets?status=pending|done|today&technician_id=`,
  `GET /api/app/supervisor/metrics?range=today|7d|30d`. Chat compartido:
  `/api/app/technician/messages`.
- **App:** Equipo / Resueltos / Métricas. Filtro por técnico en Equipo y
  Resueltos. Detalle de ticket en solo lectura (sin cierre ajeno). Mock solo `mock-*`.

### 15. Preguntas frecuentes

- **Estado en CRM:** **esto no existe en el CRM; hay que crearlo**. No hay tabla ni endpoint JWT de FAQ para la app.
- **Mock:** `src/features/customer/faq-gateway.ts` (lista fija en español VE).
- **Propuesta mínima:** `GET /api/app/faqs` con `{ id, question, answer }` publicados por el backoffice.

### 16. Límite de 2 dispositivos

- **Estado en CRM:** **esto no existe en el CRM; hay que crearlo**. `POST /api/app/devices` del contrato es para push token, no para cupo de sesiones.
- **Mock:** `src/features/devices/devices-gateway.ts` persiste un registro por cédula en SecureStore. Si hay 2 equipos ajenos, el login no entra.
- **Propuesta mínima:**
  1. Tabla `app_devices` (`user_id`, `device_id`, `platform`, `last_seen`).
  2. Login: si `count >= 2` y `device_id` no está, responder `409 DEVICE_LIMIT` con la lista.
  3. Revocar: `DELETE /api/app/devices/:id` (el más antiguo u otro elegido).

### 17. Centro de Incidencias de Red y Monitoreo PON (`/api/app/supervisor/incidents`)

- **Estado en Innover-Flow:**
  - `GET /api/app/supervisor/incidents?board=&port=&status=all|LOS|Potencia alterada|Power fail|Offline` con métricas de red, cortes masivos, resumen por puerto y abonados desconectados.
  - `POST /api/app/supervisor/incidents` con acciones operativas:
    - `{ action: "acknowledge", incidentId }`
    - `{ action: "resolve", board, port }`
    - `{ action: "simulate_push", board, port }`
- **Realtime / Push:** Canal Supabase Realtime `crm-incidents-${organizationId}` con eventos `postgres_changes` sobre `pon_incident_alerts` y broadcasts `incident_push` / `incident_resolved`. Push notifications en canales Android `innover-critical` (#EF4444), `innover-warning` (#F59E0B) e `innover-success` (#10B981).
- **App:** `src/features/supervisor/incidents-gateway.ts` consume el backend o provee mock con datos en memoria para perfiles `mock-*` y en desarrollo. Pantalla `SupervisorIncidentsScreen` con cabecera ejecutiva en vivo, KPI cards, chips horizontales con barra de salud, lista FlatList optimizada de abonados, banner de contingencia activa y banner in-app superior.

## Discrepancias ya aplicadas en tipos de la app

- Cierre de caso: columna real `resolution_observation` (no `observation`).
- Status SQL de caso: `open` | `scheduled` | `done` | `cancelled`.
- `clients.account`: `Al día` | `Con deuda` | `Suspendido` | `Prospecto`.
