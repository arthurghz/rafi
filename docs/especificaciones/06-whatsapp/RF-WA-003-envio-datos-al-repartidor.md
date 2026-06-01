# RF-WA-003: Envío de datos del pedido al repartidor

| Campo | Valor |
|-------|-------|
| **Módulo** | Mensajería / Notificaciones |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SRV `Server.py` `get_location` (~líneas 914-1020): arma el cuerpo del mensaje al repartidor — enlace de mapa vía `functions.getGoogleMaps(ubicacion_maps)`, teléfono, indicador `Tiene Factura`, avisos e ítems pertinentes; soporta lote; setea `estado/estado_cocina/asignado`; difunde con `let_to_know(dict, "BOT")`. SYS `libs/server_chat.py` `ChatServer` (relay TCP `broadcast_to_all_clients`, `listen(5)` = máx 5 clientes, excluye al emisor). SYS `bot/wp.js` (transporte WhatsApp) |
| **Prioridad** | Media |
| **Depende de** | RF-WA-001 (bot de mensajería), RF-DEL-004 (asignación de repartidor), RF-DEL-005 (solicitud de ubicación), RF-DEL-008 (enlace de ubicación), RF-PED-007 (tiempo real), RF-PAY-003 (indicador de factura) |

## 1. Propósito
Entregar al repartidor, por mensajería, toda la información necesaria para completar una entrega a
domicilio: a quién entregar, a qué teléfono, a qué ubicación (enlace de mapa navegable), si la venta
requiere factura, los avisos operativos vigentes y los ítems del pedido que son pertinentes para el
reparto. Evita que el repartidor tenga que volver al local o llamar para confirmar datos.

## 2. Actores
- **Sistema / Bot de mensajería (`BOT`)**: arma el cuerpo del mensaje y lo envía al canal del repartidor.
- **Repartidor (`DELIVERY`)**: recibe el mensaje; identificado por su teléfono (RF-DEL-004).
- **Cajero / Vendedor (`CALLE`)** o **Administrador (`ADMIN`)**: dispara el despacho que genera el envío.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-1..4.)

## 3. Historias de usuario
- **Como** repartidor **quiero** recibir en un solo mensaje el destino, el teléfono del cliente y el
  enlace de mapa **para** salir a entregar sin volver a consultar al local.
- **Como** repartidor **quiero** saber de antemano si la venta requiere factura **para** llevar el
  comprobante correcto y no tener que regresar.
- **Como** cajero **quiero** que al despachar un pedido el repartidor reciba los datos automáticamente
  **para** no transcribirlos a mano por chat.

## 4. Comportamiento funcional
Flujo principal (despacho de un pedido a domicilio hacia un repartidor):

1. Un pedido a domicilio alcanza la etapa "listo para despacho" y se asigna a un repartidor
   (RF-DEL-004, RN-EST-4).
2. El sistema **arma el cuerpo del mensaje** del repartidor a partir de los datos del pedido. El cuerpo
   reúne, como mínimo:
   - **Enlace de mapa navegable** construido a partir de las coordenadas del cliente
     (`ubicacion_maps` = `lat,lon`), para abrir la ruta en la app de mapas del teléfono (RF-DEL-008).
   - **Teléfono del cliente** (normalizado a +595, RF-CLI-004), para contactarlo en la puerta.
   - **Indicador de factura**: si la venta requiere factura (`factura = Si`, derivado de RUC, RN-FAC-1
     / RF-PAY-003), se señala explícitamente para que el repartidor lleve el comprobante.
   - **Avisos operativos** vigentes del pedido (ver RN-4): observación de entrega, marca de prioridad
     y cualquier nota configurada que deba acompañar al reparto.
   - **Ítems pertinentes** del pedido: el detalle relevante para la entrega (qué se entrega y, si
     corresponde, el monto a cobrar), no necesariamente toda la comanda de preparación.
3. El mensaje se **envía por el canal de mensajería** al repartidor asignado, identificándolo por su
   teléfono (transporte WhatsApp en el origen, RF-WA-001).
4. En la operación interna, el cambio resultante se **difunde a las terminales**: el servidor recorre
   las terminales conectadas y reenvía el evento a todas excepto al emisor (`BOT`), de modo que
   back-office y display queden sincronizados con el despacho (relación con RF-PED-007). En el origen
   coexiste además un relay TCP local que retransmite (`broadcast`) a los clientes conectados.

Variante — **reparto en lote** (RF-DEL-003): cuando varios pedidos se agrupan para un mismo
repartidor, el sistema arma el cuerpo de cada pedido del lote y los envía como una sola tanda de
datos al repartidor.

Variante — **solicitud de ubicación al repartidor** (RF-DEL-005): el mismo canal de mensajería se usa
en sentido inverso para pedirle al repartidor su ubicación; la respuesta se persiste en el pedido
(`set_location` → `ubicacion_maps`).

## 5. Reglas de negocio
- **RN-1:** El envío de datos al repartidor aplica **sólo a la modalidad entrega a domicilio**; retiro
  en local y consumo en el local no lo disparan (ver modalidades en `modelo-de-dominio.md`).
- **RN-2:** El **enlace de mapa** se deriva de `ubicacion_maps` (`lat,lon`). Sin coordenadas válidas no
  puede generarse el enlace; el cuerpo se envía sin enlace o el envío se posterga hasta tener
  ubicación (RF-DEL-008).
- **RN-3:** El **indicador de factura** se incluye cuando `factura = Si` (regla transversal RN-FAC-1).
- **RN-4:** **Avisos (generalizado).** El cuerpo incorpora los avisos operativos configurables del
  pedido. En el origen eran textos fijos atados a un rubro; en rafi son **avisos parametrizables** que
  el negocio define (p. ej. observación de entrega `observacion_calle`, marca de prioridad
  `prioridad ≥ 2`, indicadores de pago pendiente). No se cablean leyendas de un rubro concreto.
- **RN-5:** Los **ítems pertinentes** son los relevantes para la entrega, determinados por
  **atributos/banderas de la categoría o del producto** (RN-CAT-2), no por códigos de tipo fijos. En
  el origen sólo se listaban en el mensaje los ítems con `tipo == 2` (categoría cableada del rubro); en
  rafi el negocio marca qué categorías se listan en el mensaje del repartidor.
- **RN-6:** El repartidor destinatario se identifica por su **teléfono** (RF-DEL-004); el mensaje viaja
  por el canal de mensajería asociado a ese teléfono (RF-WA-001). Si el teléfono no corresponde a un
  usuario, no hay destinatario y no se arma el cuerpo (`permission = 0` en el origen).
- **RN-7:** **Difusión a terminales.** Tras enviar el cuerpo al repartidor, el cambio resultante se
  **difunde** a las demás terminales conectadas, excluyendo al emisor (en el origen, `let_to_know`
  recorre la lista de clientes y omite al usuario `BOT`). En paralelo, el bot puede publicar en un
  relay TCP local (`ChatServer` en `server_chat.py`) que retransmite (`broadcast_to_all_clients`) a los
  demás clientes, también excluyendo al emisor. El relay no persiste ni autentica (best-effort).
- **RN-8:** **Límite del relay.** El relay TCP local acepta un backlog/máximo de **5 clientes**
  (`listen(5)` en el origen); conexiones por encima del límite quedan fuera. La difusión es
  best-effort: un cliente con error se ignora sin abortar al resto.
- **RN-9:** El cuerpo se arma con los datos del pedido en el momento del despacho; cambios posteriores
  del pedido no reescriben un mensaje ya enviado (reenviar genera un mensaje nuevo).

## 6. Datos y entidades
Lee del **Pedido** (`referencia/modelo-de-dominio.md`): `ubicacion_maps` (coords), `telefono`,
`factura`, `observacion_calle`, `prioridad`, `cliente`, `pago`, y sus **Ítems** (`contenido`, `precio`,
categoría). Lee del **Usuario** repartidor: `telefono`, `rol` (RF-DEL-004). Puede **escribir**
`ubicacion_maps` cuando la variante de RF-DEL-005 devuelve la ubicación del repartidor (`set_location`).

No define entidades nuevas. El **canal de relay** y la lista de clientes conectados son estado vivo en
memoria (no tabla), análogo a las estructuras operativas de `modelo-de-dominio.md`.

## 7. Estados y transiciones
No cambia por sí mismo la máquina de estados del pedido. Es **consecuencia** de las transiciones de
despacho: el envío se dispara cuando el pedido se libera a reparto y se asigna repartidor
(`estado=2`, RN-EST-4/RN-EST-5). La variante de captura de ubicación (RF-DEL-005) sí escribe
`ubicacion_maps` pero no altera `estado` ni la etapa de preparación.

## 8. Casos borde y manejo de errores
- **Sin coordenadas (`ubicacion_maps` vacío):** no se puede armar el enlace de mapa (RN-2); enviar el
  resto del cuerpo y/o disparar la solicitud de ubicación al cliente o repartidor (RF-DEL-005/008).
- **Teléfono del repartidor ausente o inválido:** no hay destinatario; el envío no puede completarse
  y debe alertarse al operador (depende de RF-DEL-004).
- **Bot de mensajería desconectado** (sesión de WhatsApp caída, RF-WA-001): el mensaje no sale;
  reintentar al reconectar; no perder el despacho.
- **Relay saturado (≥5 clientes, RN-8):** una nueva terminal no logra suscribirse al canal local y no
  recibe la copia; el envío al repartidor por mensajería no debe depender de ello.
- **Relay caído o cliente que se desconecta:** `broadcast` ignora el cliente con error y lo retira de
  la lista; el resto sigue recibiendo. Sin entrega garantizada (best-effort, sin acuse).
- **Pedido que no es a domicilio:** no se arma ni se envía cuerpo (RN-1).
- **Reenvío / doble despacho:** cada envío produce un mensaje independiente (RN-9); evitar disparos
  duplicados al confirmar el despacho una sola vez.

## 9. Criterios de aceptación
- [ ] DADO un pedido a domicilio con `ubicacion_maps` válido asignado a un repartidor, CUANDO se
      despacha, ENTONCES el repartidor recibe un mensaje con enlace de mapa, teléfono del cliente,
      indicador de factura (si aplica) e ítems pertinentes.
- [ ] DADO un pedido con `factura = Si`, ENTONCES el mensaje al repartidor señala explícitamente que
      requiere factura.
- [ ] DADO un pedido con `factura = No`, ENTONCES el mensaje no marca requerimiento de factura.
- [ ] DADO un pedido sin `ubicacion_maps`, ENTONCES no se incluye enlace de mapa y el sistema ofrece/
      dispara la captura de ubicación (RF-DEL-005/008) sin bloquear el resto del cuerpo.
- [ ] DADO un aviso operativo configurado (p. ej. observación de entrega o prioridad ≥ 2), ENTONCES
      ese aviso aparece en el mensaje del repartidor (RN-4) sin leyendas atadas a un rubro.
- [ ] DADO un despacho exitoso, ENTONCES el evento se difunde a todas las demás terminales conectadas
      y **no** al emisor (`BOT`).
- [ ] DADO el relay TCP local con su límite de clientes, CUANDO un cliente excede el backlog (5),
      ENTONCES queda fuera y la difusión sigue siendo best-effort para el resto (RN-8).
- [ ] DADO un teléfono que no corresponde a un usuario, CUANDO se intenta enviar, ENTONCES no se arma
      el cuerpo y no hay destinatario (RN-6).
- [ ] DADO un repartidor identificado por teléfono, ENTONCES el mensaje se dirige a ese teléfono
      (RN-6).
- [ ] DADO un lote de reparto, ENTONCES el repartidor recibe los datos de cada pedido del lote.

## 10. Fuera de alcance
- Conexión y comandos del bot de mensajería → RF-WA-001.
- Parsing de mensajes entrantes (nombre, RUC, teléfono, ubicación) → RF-WA-002.
- Avisos de estado al cliente final → RF-WA-004.
- Solicitud y captura de la ubicación del repartidor → RF-DEL-005 / RF-DEL-008.
- Asignación del repartidor y agrupación en lotes → RF-DEL-004 / RF-DEL-003.
- Cálculo del costo de envío y zonas → RF-DEL-001 / RF-DEL-002.
- Generación/impresión del comprobante fiscal → módulo Pagos (RF-PAY-*).

## 11. Notas de migración / diferencias con el origen
- **Avisos atados a un rubro (deuda dura).** El origen **cablea** en `get_location` leyendas y emojis
  propios de un rubro directamente en el armado del `body` (p. ej. textos fijos del tipo "llevar X" y
  marcadores por ítem con emoji). Eso obliga a editar código para cambiar un aviso. En rafi los avisos
  deben ser **plantillas configurables** por negocio (RN-4): nada de leyendas ni emojis fijos en el
  constructor del mensaje.
- **Lógica de mensaje en el servidor.** El cuerpo se arma dentro del método del servidor mezclando
  consulta, validación de estado y formato de texto. Conviene extraer un **constructor de mensaje del
  dominio** (entrada: pedido; salida: cuerpo) testeable de forma aislada y reutilizable por RF-DEL-005.
- **Ítems "pertinentes" por número mágico.** El origen elegía qué ítems mostrar al repartidor según un
  `tipo` entero cableado. Sustituir por **atributos de categoría/producto** (RN-CAT-2): el negocio
  marca qué se lista en el mensaje de reparto.
- **Relay TCP frágil.** `server_chat.py` es un relay `broadcast` en `127.0.0.1:9090`, **sin
  autenticación, sin persistencia, sin acuse de recibo y con tope de 5 clientes** (RN-7/8). Es
  best-effort y un punto único de fallo. En rafi conviene reemplazarlo por el bus de tiempo real ya
  usado para pedidos (RF-PED-007) con entrega confiable y control de acceso, y dejar el envío al
  repartidor sobre un transporte de mensajería desacoplado.
- **Construcción del enlace de mapa.** Centralizar la generación del enlace a partir de `lat,lon` en
  un único utilitario compartido con RF-DEL-008 (el origen lo armaba en varios lugares).
- **Idempotencia del despacho.** Garantizar que confirmar el despacho dispare **un solo** envío
  (RN-9), evitando mensajes duplicados al repartidor.
