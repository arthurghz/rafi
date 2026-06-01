# RF-WA-001: Bot de WhatsApp (conexión y comandos)

| Campo | Valor |
|-------|-------|
| **Módulo** | Mensajería / Notificaciones |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SYS `bot/wp.js` (proceso Node.js con `whatsapp-web.js` sobre Puppeteer; sesión local vía `LocalAuth`); SYS `libs/server_chat.py` (acciones del servidor: `delivery_help`, `get_location`, `entregar_delivery`); SRV `Server.py` (servidor WebSocket al que el bot se conecta como usuario de servicio) |
| **Prioridad** | Media |
| **Depende de** | RF-USR-001 (autenticación del usuario de servicio), RF-USR-002 (rol BOT), RF-PED-007 (tiempo real), RF-DEL-005 (solicitud de ubicación al repartidor), RF-DEL-006 (solicitud de ayuda de reparto), RF-WA-002 (parsing de mensajes), RF-WA-003 (envío de datos al repartidor) |

## 1. Propósito
Mantener un canal automatizado de WhatsApp que conecta al negocio con sus repartidores y clientes: el
bot se loguea en WhatsApp, recibe los mensajes entrantes y atiende un conjunto acotado de **comandos
operativos** (ayuda, pedir la ubicación de un envío y marcar un envío como entregado), consultando al
servidor por cada mensaje y respondiendo al interlocutor sólo cuando el servidor lo autoriza.

## 2. Actores
- **Bot / Servicio (`BOT`)**: cuenta de servicio que ejecuta la sesión de WhatsApp y dialoga con el
  servidor. Actor automático principal.
- **Repartidor (`DELIVERY`)**: emite los comandos operativos desde su WhatsApp; se identifica ante el
  bot por su número de teléfono (RN-7).
- **Cliente final**: interlocutor que puede recibir respuestas del bot cuando el servidor lo autoriza
  (`permission=1`); no necesita conocer comandos.
- **Sistema / Servidor**: interpreta cada mensaje, ejecuta la acción de negocio y decide si el bot
  debe responder.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-*.)

## 3. Historias de usuario
- **Como** negocio **quiero** un bot de WhatsApp siempre conectado **para** atender mensajes
  operativos sin un operador humano dedicado.
- **Como** repartidor **quiero** escribir un comando corto en WhatsApp **para** pedir la ubicación de
  un pedido o marcarlo como entregado sin abrir otra aplicación.
- **Como** repartidor nuevo **quiero** pedir ayuda al bot **para** conocer los comandos disponibles.
- **Como** administrador **quiero** que el bot sólo responda cuando el servidor lo autoriza **para**
  evitar respuestas indebidas hacia los clientes.

## 4. Comportamiento funcional

### 4.1 Arranque y conexión a WhatsApp
1. El bot se inicia como un proceso independiente (en el origen, Node.js con `whatsapp-web.js` sobre
   Puppeteer) y abre una sesión de WhatsApp Web.
2. **Vinculación de dispositivo:** si no hay sesión válida, el bot genera un **código QR** para
   enlazar el número de WhatsApp del negocio. La sesión queda **persistida localmente** (en el origen
   vía `LocalAuth`), de modo que en arranques posteriores no se vuelve a escanear (RN-1).
3. El bot emite eventos de ciclo de vida (autenticando, autenticado, listo, fallo de autenticación) y
   queda a la escucha de los mensajes entrantes de WhatsApp.

### 4.2 Recepción de un mensaje y ciclo de comando
4. Ante cada mensaje entrante, el bot toma el **remitente** (número de teléfono, extraído del
   identificador de WhatsApp) y el **texto** del mensaje.
5. El bot decide, según el texto, **qué acción del servidor invocar** (RN-3) y **abre una conexión en
   tiempo real con el servidor por cada mensaje** (RN-5): en el origen es una conexión WebSocket
   nueva que, tras autenticarse como usuario de servicio, envía el sobre de acción y se cierra al
   recibir la respuesta.
6. **Comandos soportados** (RN-3), mapeados a acciones del servidor:
   - **`!h` — Ayuda** → acción `delivery_help` (RF-DEL-006): el servidor devuelve el texto de ayuda
     con los comandos disponibles.
   - **`!<id>` — Pedir ubicación** → acción `get_location` (RF-DEL-005): solicita al repartidor que
     comparta la ubicación del pedido `<id>`; la ubicación recibida luego se asocia al pedido.
   - **`!!<id>` — Marcar entregado** → acción `entregar_delivery`: marca el pedido `<id>` como
     **entregado/finalizado** (transición a `estado=3`, ver §7). *(Ver nota de bug RN-3 / §8 / §11: en
     el origen este comando no se alcanza por un defecto de detección de prefijo.)*
7. **Autenticación de servicio (RN-2):** al abrir la conexión, el bot se identifica como usuario de
   servicio (acción `connect` con usuario de rol BOT y su credencial), y a continuación envía el sobre
   de la acción correspondiente al comando.
8. **Contrato de respuesta del servidor** (RN-4): el servidor responde al bot con un sobre que
   incluye, entre otros, **`{type, permission, body}`**:
   - `type`: tipo de respuesta/acción; las respuestas de tipo `connect` (handshake) se ignoran.
   - `permission`: bandera de autorización para responder por WhatsApp. **Si `permission=1`**, el bot
     **envía `body` al interlocutor** que escribió. Si `permission≠1`, el bot **no responde**.
   - `body`: contenido a enviar. Puede ser **un texto** (se envía como una respuesta) o **una lista de
     textos** (se envía cada elemento como respuesta separada) (RN-4a).
9. Tras enviar la respuesta autorizada, el bot **cierra la conexión** con el servidor (RN-5).

### 4.3 Mensajes salientes iniciados por el servidor
10. Independientemente de los comandos, el servidor puede ordenar el **envío de un mensaje** por
    WhatsApp sin un mensaje entrante previo (p. ej. mandar los datos del pedido al repartidor
    asignado, RF-WA-003). Ese flujo de salida se especifica en RF-WA-003/RF-WA-004.

## 5. Reglas de negocio
- **RN-1:** La sesión de WhatsApp se **persiste** localmente; el QR sólo se requiere en la primera
  vinculación o si la sesión caduca/se invalida.
- **RN-2:** El bot se conecta al servidor como **usuario de servicio (rol BOT)**; toda interacción con
  el servidor lleva la identidad de servicio + credencial/token (RN-SES-4, RN-ROL-1). No es un usuario
  humano.
- **RN-3:** El **prefijo de comando** es `!`. Comandos previstos:
  - `!h` → ayuda (`delivery_help`).
  - `!<id>` → solicitar ubicación del pedido `<id>` (`get_location`).
  - `!!<id>` → marcar el pedido `<id>` como entregado (`entregar_delivery`).
  - **Bug del origen:** la detección usa el **primer carácter** del texto, por lo que `!!<id>` queda
    capturado por la rama `!` (se interpreta como `get_location` con un `<id>` que arrastra un `!`
    inicial) y la rama `entregar_delivery` es **código muerto** en el cliente. rafi debe corregir la
    detección para distinguir `!!` de `!` (ver §8 y §11).
- **RN-4:** El servidor responde con `{type, permission, body}`. El bot **sólo** responde por WhatsApp
  cuando **`permission=1`**; si `permission≠1` no envía nada al interlocutor. Las respuestas de tipo
  `connect` se ignoran.
- **RN-4a:** `body` puede ser un **texto** o una **lista de textos**; en el segundo caso el bot envía
  cada elemento como una respuesta separada.
- **RN-5:** En el origen, el bot **abre y cierra una conexión por cada mensaje** procesado (conexión
  efímera, no persistente). El parsing/decisión de la acción de negocio vive en el **servidor**; el
  bot es esencialmente **transporte** entre WhatsApp y el servidor.
- **RN-6:** Los mensajes que **no** empiezan con `!` no son comandos operativos; se derivan al flujo
  de extracción de datos de pedido (RF-WA-002).
- **RN-7:** El remitente se identifica por su **número de teléfono**; esa identidad permite reconocer a
  un **repartidor** registrado (`Usuarios.telefono`). El teléfono debe normalizarse a +595
  (RF-CLI-004).
- **RN-8:** Marcar entregado (`!!<id>`) debe producir la misma transición de estado que la entrega
  manual (RN-EST-5: `estado=3`); el bot no introduce un estado paralelo.

## 6. Datos y entidades
- **Pedido** (vía servidor): `!<id>` gestiona/asocia `ubicacion_maps` (RF-DEL-005/RF-DEL-008);
  `!!<id>` cambia `estado` a finalizado (ver `referencia/modelo-de-dominio.md`).
- **Usuario**: identifica al repartidor por `telefono`; el propio bot es un Usuario con rol BOT y su
  credencial/token.
- **Estado de sesión de WhatsApp**: artefacto de sesión persistido localmente.
- **Sobre de acción** (bot → servidor): tipo de acción (`delivery_help` / `get_location` /
  `entregar_delivery`), `telefono` del remitente y, cuando aplica, `id_pedidos`.
- **Sobre de respuesta** (servidor → bot): `{type, permission, body}` (RN-4 / RN-4a).

No define entidades propias; opera sobre Pedido, Usuario y el estado vivo de la jornada
(`referencia/modelo-de-dominio.md`).

## 7. Estados y transiciones
El bot no posee máquina de estados propia de pedido. Sus comandos disparan transiciones gobernadas por
la máquina de estados transversal:
- `!!<id>` (marcar entregado) ⇒ transición a **`estado=3` (Finalizado)** (RN-EST-5), equivalente a la
  finalización manual del pedido (ver RF-PED-003).
- `!<id>` (pedir ubicación) y `!h` (ayuda) **no** cambian el estado del pedido.

Estado interno del propio bot (operativo, no de pedido): *desconectado → vinculando (QR) →
autenticado → listo (escuchando WhatsApp)*. Por cada mensaje abre una conexión efímera al servidor y
la cierra tras responder (RN-5).

## 8. Casos borde y manejo de errores
- **`!!<id>` no funciona en el origen:** por el bug de detección de prefijo (RN-3) el comando "marcar
  entregado" nunca llega a `entregar_delivery`; se trata como `get_location` con un `<id>` corrupto
  (lleva un `!` inicial). rafi debe corregir esto y validar `<id>` numérico.
- **Comando con `<id>` inexistente o mal formado:** el servidor responde con un `body` de error que se
  envía sólo si `permission=1`; de lo contrario se ignora.
- **`permission≠1`:** el mensaje se procesó del lado servidor pero el bot **no** contesta; no debe
  filtrarse `body` al interlocutor.
- **Remitente desconocido / no repartidor:** un comando operativo de un número no autorizado no
  debería ejecutar la acción; la autorización es responsabilidad del servidor (RN-5). En rafi conviene
  exigir que `!`/`!!` sólo los acepte un repartidor identificado.
- **Sesión de WhatsApp caducada / fallo de autenticación:** el bot vuelve a exigir QR; mientras tanto
  no procesa mensajes.
- **Caída de la conexión al servidor:** como la conexión es por mensaje (RN-5), un fallo de apertura
  impide resolver ese comando; el bot no debe responder con datos obsoletos.
- **`body` como lista:** debe respetarse el envío de cada elemento como respuesta separada (RN-4a);
  una lista vacía no debe romper el flujo.
- **Mensajes duplicados / reenvíos:** marcar dos veces `!!<id>` no debe re-finalizar ni duplicar
  efectos (idempotencia sobre la transición de estado).
- **`<id>` ambiguo entre pedido normal y pedido rápido de mostrador:** el servidor debe resolver el
  espacio de identificadores correcto (ver RF-PED-010).

## 9. Criterios de aceptación
- [ ] DADO el bot iniciado sin sesión previa, CUANDO arranca, ENTONCES expone un QR y, tras
      vincularse, persiste la sesión para no re-escanear en el próximo arranque.
- [ ] DADO el bot listo, CUANDO recibe `!h`, ENTONCES consulta al servidor (`delivery_help`) y, con
      `permission=1`, envía la ayuda al interlocutor.
- [ ] DADO un pedido `<id>` válido, CUANDO un repartidor envía `!<id>`, ENTONCES se gestiona la
      solicitud de ubicación de ese pedido (RF-DEL-005) sin cambiar su estado.
- [ ] DADO un pedido `<id>` válido, CUANDO un repartidor envía `!!<id>`, ENTONCES el pedido pasa a
      `estado=3` (Finalizado) y se confirma al repartidor. *(En el origen falla por el bug RN-3; en
      rafi debe cumplirse.)*
- [ ] DADO cualquier mensaje, CUANDO el servidor responde con `permission≠1`, ENTONCES el bot **no**
      envía nada por WhatsApp.
- [ ] DADO un `body` que es una lista de textos con `permission=1`, ENTONCES el bot envía cada
      elemento como una respuesta separada.
- [ ] DADO un mensaje que **no** empieza con `!`, ENTONCES el bot no lo trata como comando y lo deriva
      al parsing de pedido (RF-WA-002).
- [ ] DADO un `<id>` inexistente con `!<id>` o `!!<id>`, ENTONCES no se ejecuta la acción y, si
      `permission=1`, se informa el error.
- [ ] DADO un fallo de autenticación de WhatsApp, ENTONCES el bot deja de procesar mensajes y solicita
      re-vinculación (QR).

## 10. Fuera de alcance
- Extracción de datos estructurados (nombre, RUC, teléfono, ubicación) de mensajes libres → RF-WA-002.
- Construcción y envío del detalle del pedido al repartidor → RF-WA-003.
- Avisos automáticos de estado al cliente → RF-WA-004.
- Captura/enlace de la ubicación en el mapa y su asociación al pedido → RF-DEL-005 / RF-DEL-008.
- Lógica de la solicitud de ayuda de reparto en sí → RF-DEL-006.
- Transiciones de estado del pedido en sí mismas → RF-PED-003.
- Autenticación y emisión de token del usuario de servicio → RF-USR-001/003.

## 11. Notas de migración / diferencias con el origen
- **Conexión por mensaje:** el origen **abre y cierra una conexión WebSocket por cada mensaje** y se
  re-autentica cada vez como usuario de servicio. Es ineficiente y frágil; en rafi conviene una
  **conexión persistente** (o un cliente de mensajería del servicio) reutilizable, con reconexión
  automática.
- **Bug `!!` (marcar entregado):** la detección usa el primer carácter del texto, de modo que `!!<id>`
  nunca activa `entregar_delivery` (lo captura la rama `!` y el `<id>` arrastra un `!`). En rafi la
  detección de comandos debe ser explícita (parsear el prefijo completo y validar el `<id>`).
- **Credenciales embebidas:** el origen lleva el usuario de servicio y su contraseña **hardcodeados en
  el cliente del bot** (hash SHA-256 calculado en el propio `wp.js`). Es una fuga de credenciales; en
  rafi debe usarse una cuenta de servicio dedicada con secreto **fuera del código** y permisos mínimos
  (RN-ROL-2: no replicar credenciales por defecto del origen).
- **Pila doble y dependencia no oficial:** el bot corre en Node.js (`whatsapp-web.js` sobre Puppeteer,
  con versión de WhatsApp Web fijada por URL remota) y convive con orquestación Python en el
  back-office. Depende de WhatsApp Web no oficial, lo que es **frágil**; en rafi conviene aislarlo como
  **servicio de mensajería independiente** y evaluar la **API oficial de WhatsApp Business**.
- **Contrato `{type, permission, body}`:** mezcla autorización (`permission`, entero mágico) con
  contenido. rafi puede mantener la semántica pero conviene nombrarla claramente (p. ej. `reply:
  true/false`) y tratar la respuesta al cliente como un efecto explícito.
- **Encuadre de protocolo:** el origen antepone un **encabezado de 10 bytes** a las tramas y lo recorta
  manualmente; ese detalle de transporte no debe trasladarse al modelo de rafi.
- **Idempotencia y autorización:** `!!<id>` debe reutilizar exactamente la transición de finalización
  (RN-EST-5) y ser idempotente ante reenvíos de WhatsApp; y sólo un repartidor identificado (RN-7)
  debería poder ejecutar comandos operativos.
