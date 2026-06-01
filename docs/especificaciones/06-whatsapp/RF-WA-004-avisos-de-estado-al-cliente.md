# RF-WA-004: Avisos de estado al cliente

| Campo | Valor |
|-------|-------|
| **Módulo** | Mensajería / Notificaciones |
| **Estado en origen** | 🟡 Parcial |
| **Origen legado** | SYS `wp.js` (cliente de WhatsApp con `whatsapp-web.js`; respuesta vía `msg.reply` condicionada por un flag de `permission`; recordatorios/avisos de estado quedaron como TODO sin implementar). Campo `avisar` del Pedido (`Pedidos.avisar`, "marca de notificación") nunca cableado a un flujo de salida. |
| **Prioridad** | Media |
| **Depende de** | RF-WA-001 (bot/conexión), RF-WA-002 (parsing y vínculo teléfono↔cliente), RF-PED-003 (máquina de estados), RF-COC-002 (avance de etapas), RF-PED-007 (tiempo real), RF-CLI-004 (normalización de teléfono +595), RF-PED-008 (vino a buscar) |

## 1. Propósito
Mantener informado al cliente final sobre el progreso de su pedido (confirmado, en preparación,
listo, en camino, entregado) enviándole avisos automáticos por mensajería —principalmente WhatsApp,
con la posibilidad de degradar a mensaje normal/SMS— reduciendo llamados de "¿cómo va mi pedido?" y
mejorando la percepción de servicio. Dirigido al negocio gastronómico que quiere comunicación
proactiva sin intervención manual.

## 2. Actores
- **Cliente final**: destinatario de los avisos (no es usuario del sistema; se identifica por su
  teléfono normalizado).
- **Sistema / Servicio de notificaciones**: detecta los cambios de estado/etapa del pedido y dispara
  el aviso. Actor principal.
- **Bot de mensajería (`BOT`)**: canal de salida (cuenta de WhatsApp del negocio) que entrega el
  mensaje (RF-WA-001).
- **Administrador (`ADMIN`)**: configura qué transiciones notifican, las plantillas de texto y los
  canales habilitados; puede activar/desactivar el aviso por pedido (flag `avisar`).
- **Cajero / Vendedor (`CALLE`)**: al cargar el pedido marca si el cliente desea recibir avisos.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-x.)

## 3. Historias de usuario
- **Como** cliente final **quiero** recibir un mensaje cuando mi pedido se confirma, sale a reparto y
  se entrega **para** saber en qué punto está sin tener que llamar.
- **Como** administrador **quiero** elegir qué cambios de estado generan aviso y con qué texto
  **para** adaptar la comunicación a mi negocio sin tocar código.
- **Como** cajero **quiero** activar o silenciar los avisos de un pedido puntual **para** respetar la
  preferencia del cliente o evitar molestar a quien está en el mostrador.
- **Como** negocio **quiero** que, si WhatsApp no está disponible, el aviso intente otro canal
  (mensaje normal/SMS) **para** no perder la notificación.

## 4. Comportamiento funcional

> **Estado real (origen).** El sistema de origen **sólo** tiene salida de mensajería reactiva: el bot
> responde con `msg.reply` a comandos entrantes (RF-WA-001/002) y, condicionado por un flag de
> `permission`, puede contestar consultas. Existe el campo `avisar` en el pedido y los eventos de
> cambio de estado en tiempo real (RF-PED-007), pero **no hay un flujo que, al cambiar el estado,
> emita un aviso saliente al cliente**: los recordatorios/avisos quedaron como TODO. Esta spec
> describe el comportamiento **ideal** y marca los huecos en la sección 11.

Flujo principal (avance de un aviso de estado):

1. **Suscripción al aviso.** Al crear el pedido (RF-PED-001) o desde el bot, el sistema registra que
   el cliente quiere avisos (`avisar = verdadero`) y dispone de un **teléfono válido** normalizado a
   +595 (RF-CLI-004). Sin teléfono válido o con `avisar = falso`, no se notifica.
2. **Detección del cambio.** Cuando el pedido transiciona de estado general (RF-PED-003) o de **etapa
   de preparación** configurable (RF-COC-002) —p. ej. confirmado → en preparación → listo → en
   camino → entregado— el sistema de tiempo real emite el evento de negocio correspondiente
   (RN-1) y el servicio de notificaciones lo escucha.
3. **¿Esta transición notifica?** El servicio consulta la **configuración de avisos** (RN-2): cada
   negocio define qué transiciones generan mensaje. Si la transición no está marcada como
   "notificable", se descarta sin enviar.
4. **Resolución del destinatario.** Toma el teléfono del pedido/cliente (normalizado +595). Si no hay
   teléfono válido, registra el motivo y no envía (RN-4).
5. **Composición del mensaje.** Renderiza la **plantilla** asociada a esa transición (RN-3) con los
   datos del pedido: número de pedido, nombre del cliente, estado/etapa alcanzada, y opcionalmente
   demora estimada (RF-DEL-007) o instrucciones de retiro. El texto **no** debe contener vocabulario
   de un rubro: habla de "pedido", "preparación", "listo", "en camino", "entregado".
6. **Selección de canal.** Intenta el canal primario (WhatsApp vía el bot, RF-WA-001). Si el canal no
   está disponible o el número no tiene WhatsApp, intenta el **canal de respaldo** configurado
   (mensaje normal/SMS) si está habilitado (RN-6).
7. **Envío y registro.** Entrega el mensaje y registra el resultado (enviado / fallido / sin canal)
   junto con la transición, para auditoría y para no reenviar el mismo aviso (RN-5, idempotencia).
8. **Marca de notificado.** El sistema deja constancia de que esa transición ya fue avisada para ese
   pedido, evitando duplicados ante reintentos o re-emisión del evento.

Variantes relevantes:
- **Aviso "listo para retiro" / "vino a buscar".** Para modalidad retiro en local, la transición
  "listo" puede disparar un aviso de "tu pedido está listo para retirar"; se coordina con RF-PED-008.
- **Aviso "en camino" con datos de reparto.** En entrega a domicilio, al pasar a `estado=2` (en
  tránsito) puede avisarse que el pedido salió; este aviso al **cliente** es distinto del envío de
  datos al **repartidor** (RF-WA-003).
- **Cancelación/eliminación.** Si el pedido se elimina (RF-PED-005), puede configurarse un aviso de
  cancelación (opcional).
- **Recordatorio (TODO del origen).** Aviso programado para pedidos `horario` (programados) o cuando
  un pedido lleva demasiado tiempo en una etapa. El origen lo dejó como TODO; en rafi es opcional y
  configurable.

## 5. Reglas de negocio
- **RN-1:** El disparador del aviso es una **transición** de estado general (RF-PED-003) o de etapa de
  preparación (RN-EST-2/RF-COC-002), no un estado en reposo. Las transiciones candidatas se observan
  en los eventos de negocio de tiempo real (`state_change`, `change_kitchen`, `delivery_p`,
  `vino_a_buscar`, `delete_p`; ver protocolo en `reglas-de-negocio-transversales.md`).
- **RN-2:** Qué transiciones notifican es **configurable por negocio** (mapa transición → notifica
  sí/no). No se cablean estados ni etapas: las etapas son del pipeline configurable (RN-EST-x). Por
  defecto se sugieren: confirmado, en preparación, listo, en camino, entregado.
- **RN-3:** Cada transición notificable tiene una **plantilla de texto editable** con marcadores
  (número de pedido, nombre, etapa, demora). El texto es agnóstico de rubro.
- **RN-4:** Sólo se notifica si el pedido tiene `avisar = verdadero` **y** un teléfono válido
  normalizado a +595 (RF-CLI-004). Falta cualquiera de los dos ⇒ no se envía y se registra el motivo.
- **RN-5:** **Idempotencia:** cada par (pedido, transición) se notifica **una sola vez**. La
  re-emisión del evento o un reintento no debe duplicar el mensaje al cliente.
- **RN-6:** **Degradación de canal:** el canal primario es WhatsApp (RF-WA-001). Si falla o el número
  no tiene WhatsApp, se intenta el canal de respaldo (mensaje normal/SMS) **si está habilitado**; el
  respaldo es configurable y puede estar apagado.
- **RN-7:** El aviso saliente **no** depende del flag de `permission` que en el origen gobernaba las
  **respuestas reactivas** del bot: ese flag controla si el bot contesta comandos entrantes, no los
  avisos proactivos de estado. (Deuda: en el origen no existía el flujo proactivo; ver §11.)
- **RN-8:** Los avisos al **cliente** son independientes del envío de datos al **repartidor**
  (RF-WA-003) y de la solicitud de ubicación al repartidor (RF-DEL-005): distinto destinatario,
  distinto contenido.
- **RN-9:** Si la transición es a un estado terminal de cancelación (RF-PED-005), el aviso de
  cancelación es opcional y configurable (puede no enviarse para no exponer errores internos).

## 6. Datos y entidades
Lee del **Pedido** (`referencia/modelo-de-dominio.md`): `id_pedidos` (número a mostrar), `cliente`/
`nombre`, `telefono` (normalizado +595), `avisar` (flag de notificación), `estado`, `estado_cocina`
(etapa), `para` (modalidad), `horario` (programados), y opcionalmente `demora` (estimación, RF-DEL-007).

Escribe/mantiene (estado nuevo respecto del origen): un **registro de avisos enviados** por pedido y
transición (para idempotencia y auditoría): `{id_pedidos, transición, canal, resultado, marca de
tiempo}`. En el origen esto **no existe**; es estado a introducir en rafi.

Lee de **Configuración**: mapa de transiciones notificables (RN-2), plantillas de texto (RN-3),
canales habilitados y orden de respaldo (RN-6).

Campos obligatorios para notificar: `avisar = verdadero`, `telefono` válido. Valores por defecto:
canal primario = WhatsApp; respaldo = deshabilitado salvo configuración explícita.

## 7. Estados y transiciones
Esta funcionalidad **no modifica** el estado del pedido; **reacciona** a las transiciones que
gobiernan RF-PED-003 (estado general 1→2→3) y RF-COC-002 (avance de etapas del pipeline configurable,
RN-EST-1..6). Para cada transición marcada como notificable (RN-2) produce, a lo sumo, **un** aviso
saliente (RN-5). No contempla transiciones inversas como disparador salvo configuración explícita.

## 8. Casos borde y manejo de errores
- **Sin teléfono o teléfono inválido:** no se envía; se registra el motivo (RN-4). No bloquea el
  avance del pedido.
- **Cliente sin WhatsApp:** se intenta el canal de respaldo si está habilitado (RN-6); si no, se
  marca "sin canal".
- **Bot desconectado (sesión de WhatsApp caída, RF-WA-001):** el aviso queda pendiente/encolado para
  reintento o se degrada a respaldo; no debe perderse silenciosamente como en el origen.
- **Evento de transición re-emitido o reintento:** no duplicar el mensaje (RN-5).
- **Avances de varias etapas casi simultáneos:** cada transición notificable genera su propio aviso;
  evitar ráfagas configurando qué etapas notifican (RN-2) o agrupando.
- **Pedido editado y vuelto a una etapa anterior (corrección manual):** no reenviar avisos ya
  emitidos; tratar como mismo par (pedido, transición).
- **Plantilla con marcadores ausentes:** renderizar de forma segura (omitir el marcador) sin abortar
  el envío.
- **`avisar` apagado a mitad de flujo:** dejar de notificar a partir de ese momento.
- **Número compartido por varios pedidos:** los avisos identifican el pedido por su número para evitar
  confusión.

## 9. Criterios de aceptación
- [ ] DADO un pedido con `avisar = verdadero` y teléfono +595 válido, CUANDO transiciona a una etapa
      marcada como notificable, ENTONCES el cliente recibe un único mensaje con el número de pedido y
      el estado alcanzado.
- [ ] DADO un pedido con `avisar = falso`, CUANDO cambia de estado, ENTONCES no se envía ningún aviso.
- [ ] DADO un pedido sin teléfono válido, CUANDO transiciona, ENTONCES no se envía y queda registrado
      el motivo, sin bloquear el avance del pedido.
- [ ] DADO el mismo evento de transición emitido dos veces, ENTONCES el cliente recibe el aviso una
      sola vez (idempotencia, RN-5).
- [ ] DADO un número sin WhatsApp y respaldo SMS habilitado, ENTONCES el aviso se entrega por el canal
      de respaldo; si el respaldo está deshabilitado, se marca "sin canal".
- [ ] DADO que el administrador configura que sólo "listo" y "en camino" notifican, ENTONCES las demás
      transiciones no generan mensaje.
- [ ] DADO el bot de WhatsApp desconectado, ENTONCES el aviso no se pierde silenciosamente (se encola/
      reintenta o se degrada a respaldo).
- [ ] DADO un mensaje compuesto, ENTONCES su texto no contiene vocabulario atado a un rubro y usa los
      datos del pedido vía plantilla configurable.

## 10. Fuera de alcance
- Conexión y comandos del bot, sesión de WhatsApp Web → RF-WA-001.
- Parsing de mensajes entrantes y vínculo teléfono↔cliente → RF-WA-002.
- Envío de los datos del pedido al **repartidor** y solicitud de ubicación → RF-WA-003, RF-DEL-005.
- Definición de la máquina de estados y del pipeline de etapas → RF-PED-003, RF-COC-002.
- Estimación de la demora/ETA que el aviso pueda mostrar → RF-DEL-007.
- Portal de seguimiento online para el cliente → Aspiracional (catálogo).
- Facturación/comprobante enviados al cliente → módulo Pagos (RF-PAY-*).

## 11. Notas de migración / diferencias con el origen
- **Hueco principal:** el origen **no implementa** el flujo proactivo. Sólo hay respuestas reactivas
  por `msg.reply` en `wp.js`, condicionadas por un flag de `permission`, y los avisos/recordatorios
  de estado quedaron como **TODO**. rafi debe construir el flujo completo: escuchar transiciones
  (RF-PED-007) → resolver destinatario → plantilla → canal → registro.
- **Flag `avisar` huérfano:** existe en el modelo (`Pedidos.avisar`) pero nunca se cableó a una
  salida. En rafi pasa a ser la suscripción real del cliente a los avisos (RN-4).
- **No confundir `permission` con la suscripción:** el `permission` del origen gobierna si el bot
  **contesta** comandos entrantes, no los avisos salientes. En rafi son conceptos separados (RN-7).
- **Configurabilidad:** qué transiciones notifican, los textos y los canales deben ser **datos de
  configuración** (RN-2/3/6), no constantes en el cliente. El origen ni siquiera tenía el flujo, así
  que es diseño nuevo: hacerlo agnóstico de rubro desde el inicio.
- **Idempotencia y auditoría:** introducir un registro (pedido, transición, canal, resultado) que el
  origen no tiene, para no duplicar mensajes y poder diagnosticar entregas fallidas (RN-5).
- **Canal de respaldo (mensaje normal/SMS):** idea mencionada pero ausente en el origen. Especificada
  como degradación opcional (RN-6); su implementación concreta (proveedor SMS) es decisión de
  producto. Conviene desacoplar el envío de avisos del transporte (WhatsApp/SMS) detrás de una
  interfaz de "canal de notificación".
- **Fragilidad del transporte:** el bot corre sobre `whatsapp-web.js`/Puppeteer (WhatsApp Web), frágil
  ante caídas de sesión; el flujo de avisos debe tolerar desconexiones (encolar/reintentar) en vez de
  asumir entrega inmediata.
