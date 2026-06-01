# RF-DEL-006: Solicitud de ayuda de reparto

| Campo | Valor |
|-------|-------|
| **Módulo** | Entrega y Logística |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SRV `Server.py:delivery_help` (~1027-1046): recibe `message['telefono']`, busca el empleado en `Usuarios` por teléfono, responde al socket emisor con `send_to` y notifica al rol `BOT` con `let_to_know(dict, "BOT")`. Disparador: SYS `bot/wp.js:119-124` (comando `!h` de WhatsApp arma `{"type":"delivery_help","telefono":...}`). Cliente de back-office: SYS `libs/client.py:315-319` (`asistencia_delivery`). Helpers: `let_to_know` (`Server.py:257-261`), `send_to` (`Server.py:1119`) |
| **Prioridad** | Media |
| **Depende de** | RF-WA-001 (bot de WhatsApp / disparador `!h`), RF-USR-002 (rol Repartidor), RF-USR-001 (sesión), RF-CLI-004 (normalización de teléfono), RF-PED-007 (tiempo real), RF-DEL-004 (asignación de repartidor) |

## 1. Propósito
Permitir que un repartidor que ya está en la calle pida refuerzo cuando la carga de entregas lo
supera, enviando un aviso de asistencia al puesto de recepción/coordinación. El sistema identifica
al repartidor por su teléfono y notifica a quien coordina el reparto para que despache apoyo o
redistribuya pedidos, sin que el repartidor tenga que llamar por teléfono.

## 2. Actores
- **Repartidor**: dispara la solicitud de ayuda; se identifica por su **teléfono** (en el origen,
  enviando el comando `!h` por WhatsApp al bot). Actor principal.
- **Sistema (servidor)**: recibe el teléfono, lo resuelve contra el padrón de usuarios y emite el
  aviso de asistencia.
- **Recepción / Coordinación de reparto** (en el origen, las conexiones con rol `BOT` y el cliente
  de back-office): reciben el aviso y reaccionan (despachar apoyo, reasignar pedidos).

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-1..4.)

## 3. Historias de usuario
- **Como** repartidor saturado **quiero** pedir ayuda con un solo gesto desde mi teléfono **para**
  que recepción me mande refuerzo sin tener que detenerme a llamar.
- **Como** coordinación de reparto **quiero** recibir al instante el aviso de un repartidor que pide
  asistencia, **con su nombre identificado**, **para** despachar apoyo o redistribuir entregas.
- **Como** negocio **quiero** que el sistema confirme que quien pide ayuda es un repartidor
  registrado **para** no actuar sobre avisos de números desconocidos.

## 4. Comportamiento funcional
Flujo principal (tal como ocurre en el origen):

1. El repartidor envía la señal de ayuda. En el origen, escribe el comando **`!h`** por WhatsApp al
   bot; el bot toma el **teléfono del remitente** y arma la solicitud
   `{type: "delivery_help", telefono: <tel>}` hacia el servidor (RF-WA-001).
2. El servidor recibe la acción y **extrae el teléfono** (`message['telefono']`).
3. El servidor **busca al empleado** cuyo teléfono coincide en el padrón de usuarios (`Usuarios`).
4. **Resolución de identidad y permiso:**
   - Si **existe** el empleado: arma el aviso con `permission = 1`, agrega el **nombre del
     repartidor** (`delivery`) y el cuerpo `"Pedido de asistencia recibido"`.
   - Si **no existe**: deja `permission = 0` y cuerpo `"No se encontró el empleado"` (no se reconoce
     al solicitante).
5. El servidor **responde al socket emisor** (`send_to`) con ese aviso —en el flujo del bot, esto se
   devuelve al WhatsApp del repartidor como acuse— y además **notifica al rol de coordinación**
   (`let_to_know(dict, "BOT")`), que reenvía el aviso a todas las conexiones con ese rol.
6. La recepción/coordinación ve el aviso de asistencia con el nombre del repartidor y reacciona fuera
   de banda: despachar apoyo, reasignar pedidos (RF-DEL-004) o reagrupar lotes (RF-DEL-003).

Notas de flujo:
- Es un **evento efímero de coordinación**: notifica, pero **no** crea ni modifica pedidos ni cambia
  su estado.
- El aviso se dirige al **puesto de coordinación** (rol `BOT` en el origen) y al **emisor** como
  acuse; **no** es un broadcast a todas las terminales.

## 5. Reglas de negocio
- **RN-1:** La solicitud de ayuda se identifica por el **teléfono del repartidor** que la emite (no
  por id de pedido ni de lote). El servidor sólo recibe ese teléfono (`message['telefono']`).
- **RN-2:** El servidor **resuelve el teléfono** contra el padrón de usuarios. Si encuentra al
  empleado: `permission = 1` y se adjunta su **nombre** (`delivery`). Si no: `permission = 0` y
  cuerpo `"No se encontró el empleado"`.
- **RN-3:** El cuerpo del aviso al reconocer al repartidor es `"Pedido de asistencia recibido"`.
- **RN-4:** La solicitud **no** modifica el estado del pedido (`estado`/`estado_cocina`) ni reasigna
  repartidores por sí sola; es sólo un aviso de coordinación. Toda reasignación es manual (RF-DEL-004).
- **RN-5:** El aviso se entrega a **dos destinos**: (a) acuse al **socket emisor** (`send_to`); (b)
  notificación a las conexiones con rol de **coordinación** (`let_to_know(..., "BOT")`). No es un
  broadcast general (RF-PED-007).
- **RN-6:** El teléfono debería normalizarse a +595 antes de la búsqueda (RF-CLI-004) para que el
  match contra `Usuarios.telefono` sea fiable. (Ver Notas de migración: el origen compara el string
  crudo.)
- **RN-7:** Es un evento efímero: el origen **no** persiste la solicitud de ayuda (no hay registro
  histórico).

## 6. Datos y entidades
- **Lee:** **Usuario** (repartidor), buscando por `telefono` para resolver su `nombre` y confirmar
  que existe (ver `referencia/modelo-de-dominio.md`, entidad Usuario: `telefono` identifica
  repartidores).
- **No escribe** ninguna entidad persistente: no toca **Pedido**, ni **Ítem**, ni estructuras de
  lote. Sólo emite mensajes de tiempo real.

Entrada mínima: `telefono` (obligatorio). Salida: aviso `{type: "delivery_help", body, permission,
[delivery]}` — al socket emisor (acuse) y al rol de coordinación.

## 7. Estados y transiciones
No aplica a la máquina de estados del pedido: esta funcionalidad **no** cambia `estado` ni
`estado_cocina` de ningún pedido (RN-4). La máquina de estados transversal
(`referencia/reglas-de-negocio-transversales.md`, RN-EST-1..6) queda intacta. El único "estado" que
maneja es el flag `permission` (repartidor reconocido / no reconocido) del aviso.

## 8. Casos borde y manejo de errores
- **Teléfono no corresponde a ningún repartidor:** el origen igual emite el aviso con
  `permission = 0` y cuerpo `"No se encontró el empleado"`; la coordinación recibe un aviso "no
  reconocido". En rafi conviene decidir si se descarta o se muestra como alerta de número desconocido.
- **Teléfono ausente / clave `telefono` faltante:** el origen accede directo a `message['telefono']`
  y fallaría; rafi debe validar presencia antes de procesar.
- **Teléfono sin normalizar (con/sin prefijo +595):** el origen compara el string crudo contra
  `Usuarios.telefono`, por lo que un mismo número con distinto formato **no** matchea; normalizar
  antes (RN-6, RF-CLI-004).
- **Solicitudes repetidas (spam de `!h`):** un repartidor podría disparar varias seguidas; conviene
  un **anti-rebote / cooldown** para no saturar a la coordinación (no existe en el origen).
- **Sin conexiones de coordinación activas:** `let_to_know(..., "BOT")` no alcanza a nadie y, al no
  persistirse el aviso (RN-7), la solicitud se pierde; nadie la verá al reconectar.
- **Emisor sin sesión / rol incorrecto:** el origen no verifica sesión ni rol en esta acción (entra
  por el bot); rafi debería exigir emisor válido.

## 9. Criterios de aceptación
- [ ] DADO un repartidor registrado, CUANDO envía la señal de ayuda (`!h`) con su teléfono, ENTONCES
      el servidor lo reconoce (`permission = 1`), adjunta su **nombre** y emite el aviso
      `"Pedido de asistencia recibido"`.
- [ ] DADO un teléfono que no pertenece a ningún usuario, ENTONCES el aviso sale con `permission = 0`
      y cuerpo `"No se encontró el empleado"`.
- [ ] DADO un aviso de asistencia reconocido, ENTONCES llega tanto al **emisor** (acuse) como al
      **puesto de coordinación** (rol correspondiente), y **no** a todas las terminales del sistema.
- [ ] DADO que se emite una solicitud de ayuda, ENTONCES **ningún** pedido cambia de estado ni de
      etapa de preparación, ni se reasigna repartidor automáticamente.
- [ ] DADO un teléfono con formato distinto al almacenado, ENTONCES el sistema lo normaliza a +595
      (RF-CLI-004) antes de buscar al repartidor, de modo que igual lo reconozca.
- [ ] DADO un repartidor que dispara la ayuda varias veces en pocos segundos, ENTONCES el sistema
      aplica un cooldown y no satura a la coordinación con avisos duplicados.

## 10. Fuera de alcance
- Reasignación efectiva de pedidos/lotes a otro repartidor → RF-DEL-004 (asignación) y RF-DEL-003
  (lotes).
- Solicitud de **ubicación** al repartidor → RF-DEL-005 (otra acción del bot, `get_location` / `!`).
- Marcar un pedido como entregado por el repartidor → acción `entregar_delivery` (comando `!!`),
  parte del ciclo de vida (RF-PED-003).
- Conexión y comandos del bot de WhatsApp en sí → RF-WA-001 / RF-WA-002.
- Estimación de demora / ETA que justifique el refuerzo → RF-DEL-007.
- Persistencia y reporte histórico de solicitudes de ayuda (no existe en el origen; ver Notas de
  migración).

## 11. Notas de migración / diferencias con el origen
- **Acoplada al bot de WhatsApp.** En el origen, la única forma de pedir ayuda es el comando `!h`
  por WhatsApp (`bot/wp.js`); el aviso vuelve al WhatsApp del repartidor y se notifica al rol `BOT`.
  rafi debería ofrecer la solicitud como **acción de primera clase** desde la app del repartidor
  (botón "pedir ayuda"), con el bot como un canal más, no el único.
- **Sin validación de sesión ni rol.** La acción no comprueba `user`/`token` ni que el emisor sea
  repartidor (confía en que viene del bot). rafi debe **autenticar y autorizar** al emisor (RN-ROL,
  RN-SES).
- **Comparación de teléfono cruda.** El origen filtra `Usuarios.telefono == telefono` con el string
  tal cual; sin normalización (+595) un mismo número puede no matchear. Centralizar la normalización
  como regla de dominio (RF-CLI-004) antes de la búsqueda.
- **Aviso ambiguo cuando no reconoce.** Igual emite el evento con `permission = 0` en vez de
  rechazar; rafi debería distinguir claramente "repartidor desconocido" y no generar ruido en la
  coordinación.
- **Destino acoplado al rol `BOT`.** El aviso se dirige al rol `BOT` (recepción/coordinación). rafi
  debería **dirigirlo explícitamente al puesto de coordinación de reparto** y permitir que alguien lo
  **tome / acuse recibo**, cerrando el lazo (hoy es aviso sin acuse de la coordinación).
- **Evento efímero, sin persistencia.** No queda traza de quién pidió ayuda ni cuándo. rafi debería
  **registrar** la solicitud (repartidor, hora, pedidos pendientes del momento) para auditoría y
  reportes de saturación de reparto.
- **Falta anti-rebote.** No hay control de frecuencia; agregar **cooldown / deduplicación**.
- **Generalización de rubro:** la funcionalidad ya es agnóstica de rubro; no arrastra conceptos de
  producto ni de etapas. Sólo depende de la noción genérica de **repartidor**, **coordinación de
  reparto** y **mensajería en tiempo real**.
