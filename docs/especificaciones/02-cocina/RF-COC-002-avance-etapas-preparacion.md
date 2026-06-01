# RF-COC-002: Avance por etapas de preparación (configurables)

| Campo | Valor |
|-------|-------|
| **Módulo** | Preparación / Cocina |
| **Estado en origen** | ✅ Real |
| **Origen legado** | KIT `main.py` (~801-834) método de recarga del tablero que, al marcar/avanzar un pedido, emite `change_kitchen`; SRV `Server.py` acción `change_kitchen` (actualiza la etapa `estado_cocina` y graba el timestamp de la transición `*Time`); KIT `libs/manager.py` (cola/orden) y `libs/pedidoTemplate.py` (comanda) |
| **Prioridad** | Alta |
| **Depende de** | RF-COC-001 (tablero de comandas), RF-COC-003 (estaciones), RF-PED-003 (máquina de estados), RF-PED-007 (tiempo real), RF-COC-005 (medición de tiempos), RF-COC-006 (impresión de comanda), RF-CFG-001/003 (configuración del pipeline e impresora), RF-USR-001/003 (sesión) |

## 1. Propósito
Permitir que el personal de producción haga **avanzar un pedido por las etapas de su pipeline de
preparación** (configurable por cada negocio), registrando quién y cuándo lo movió, de modo que el
estado real de cada pedido se refleje al instante en todas las terminales y se disparen las acciones
asociadas (impresión de comanda, liberación a reparto, medición de tiempos).

## 2. Actores
- **Personal de preparación** (cocinero/operario en una **estación**): avanza los pedidos de las
  etapas que su estación atiende. Actor principal.
- **Administrador**: puede mover pedidos en cualquier etapa y corregir avances erróneos.
- **Sistema**: valida la transición, graba el timestamp de la etapa, difunde el cambio a todas las
  terminales e imprime la comanda cuando corresponde.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-*.)

## 3. Historias de usuario
- **Como** operario de una estación **quiero** marcar un pedido como avanzado a la siguiente etapa
  **para** que el resto del equipo sepa en qué punto de la preparación está.
- **Como** operario **quiero** que al marcar un pedido "listo para entrega/retiro" se imprima la
  comanda automáticamente **para** no tener que dispararla a mano.
- **Como** administrador **quiero** que cada avance quede registrado con su hora **para** medir los
  tiempos de cada etapa (RF-COC-005) y detectar cuellos de botella.
- **Como** cajero/repartidor **quiero** ver en tiempo real cuándo un pedido quedó listo **para**
  coordinar el despacho sin recargar la pantalla.

## 4. Comportamiento funcional
Flujo principal (avanzar un pedido una etapa):

1. El operario ve el pedido en el **tablero de comandas** de su estación (RF-COC-001), filtrado a las
   etapas que esa estación atiende (RF-COC-003).
2. El operario acciona "avanzar" sobre el pedido (un toque/clic). La acción está disponible sólo si
   la **etapa actual** del pedido pertenece al tramo del pipeline que su estación puede operar
   (RN-3, RN-4).
3. La terminal emite la solicitud de avance (`change_kitchen` en el origen) con: identificador del
   pedido, etapa destino y la sesión del operario (`user` + `token`, RN-SES-4).
4. El servidor:
   - Valida la sesión y que la transición sea **legítima** según el pipeline configurado: la etapa
     destino debe ser la **siguiente** etapa habilitada (avance secuencial, RN-EST-2 / RN-1).
   - Actualiza la **etapa de preparación** del pedido (`estado_cocina`) a la etapa destino.
   - Graba el **timestamp** de esa transición (`*Time` = HH:MM:SS) — insumo de RF-COC-005 (RN-2,
     RN-EST-3).
   - Si la etapa destino está marcada como **"listo para despacho/retiro"** y el pedido es para
     entrega a domicilio o retiro en local, **dispara la impresión de la comanda** (RF-COC-006) y, si
     la modalidad es domicilio, deja el pedido **disponible para reparto** (RN-5, RN-EST-4).
   - **Difunde** el cambio a todas las terminales (RF-PED-007): tableros de cocina, back-office y
     móvil se actualizan sin recargar; el pedido desaparece de las estaciones que ya no lo atienden y
     aparece en la siguiente.
5. El tablero reordena la cola según prioridad y antigüedad (RF-COC-001) y refleja el nuevo estado.

Variantes:
- **Última etapa del pipeline:** al avanzar desde la última etapa de preparación, el pedido queda
  "terminado de preparar". El paso a tránsito/finalizado (`estado=2/3`) lo gobierna el reparto
  (RF-DEL-004) y la máquina de estados general (RF-PED-003, RN-EST-5).
- **Corrección (retroceso):** sólo con permiso (administrador) puede moverse un pedido a una etapa
  anterior para corregir un avance erróneo (RN-6 / RN-EST-6). No es parte del flujo normal.
- **Consumo en el local:** el pipeline puede configurar que estos pedidos no impriman comanda de
  despacho ni se liberen a reparto al llegar a "listo" (RN-5).

## 5. Reglas de negocio
- **RN-1:** El avance mueve el pedido a la **siguiente etapa habilitada** del pipeline configurado.
  Las etapas son **datos de configuración** (nombre, orden, banderas), no valores fijos por rubro
  (ver RN-EST-2 y RF-CFG; el origen tenía etapas cableadas en el cliente).
- **RN-2:** Cada transición registra el **timestamp** de la etapa alcanzada (`*Time` = HH:MM:SS).
  Estos timestamps son la base de la medición de tiempos (RF-COC-005, RN-EST-3).
- **RN-3:** Qué transiciones puede ejecutar un operario depende de la **estación** desde la que opera
  (RF-COC-003): cada estación es responsable de un tramo del pipeline (RN-EST-2).
- **RN-4:** El avance es **secuencial** (no se saltan etapas en el flujo normal, RN-EST-2). Un intento
  de avanzar fuera de orden se rechaza o se ignora.
- **RN-5:** Al alcanzar la etapa marcada **"listo para despacho/retiro"**:
  - si la modalidad es **entrega a domicilio** ⇒ se imprime la comanda (RF-COC-006) y el pedido queda
    **disponible para reparto** (RN-EST-4);
  - si la modalidad es **retiro en local** ⇒ se imprime la comanda para entregar en mostrador;
  - si la modalidad es **consumo en el local** ⇒ según configuración, puede no imprimir comanda de
    despacho.
- **RN-6:** El **retroceso** de etapa (corrección) requiere permiso de administrador (RN-EST-6); no
  está disponible para operarios.
- **RN-7:** Toda solicitud de avance va acompañada de la sesión del operario (`user` + `token`,
  RN-SES-4); el sistema puede registrar el autor del avance para trazabilidad (RN-ROL-3).
- **RN-8:** Los **comportamientos por categoría** del pedido (qué se resalta o se imprime en la
  comanda al avanzar) se derivan de **atributos de la categoría/producto** (RN-CAT-2), nunca de
  códigos fijos de tipo.
- **RN-9:** Si dos terminales intentan avanzar el mismo pedido casi simultáneamente, el resultado
  debe ser **idempotente**: el pedido queda una sola vez en la etapa destino y no se duplican
  timestamps ni impresiones (ver Casos borde).

> Las transiciones permitidas y los estados generales se definen en
> `referencia/reglas-de-negocio-transversales.md` (RN-EST-1..6). Esta spec no duplica esa tabla.

## 6. Datos y entidades
Escribe sobre **Pedido**: `estado_cocina` (posición en el pipeline configurable) y la **marca de
tiempo de la etapa** alcanzada (`*Time` — en el origen `repositorioTime`, `hornoTime`, `sobreHorno`,
`salidaTime`, `entregaTime`; en rafi mapean a las etapas configuradas). Puede tocar `impreso` cuando
dispara la comanda y, en domicilio, deja el pedido disponible para reparto (estado vivo de jornada
`kitchen_data`). Lee: la modalidad (`para`), la **categoría** de los ítems (RN-CAT-1) y la
configuración del pipeline/estaciones.

No crea entidades nuevas. Ver `referencia/modelo-de-dominio.md` (Pedido, Ítem de pedido y
"Tiempos de preparación / kitchen_data").

## 7. Estados y transiciones
Esta funcionalidad **mueve la dimensión "etapa de preparación"** (`estado_cocina`) del pedido a lo
largo del pipeline configurable; **no** cambia por sí sola el estado general (`estado`), salvo el
disparo de "disponible para reparto" al llegar a "listo" en domicilio. El paso a `estado=2`
(despachado) y `estado=3` (finalizado) lo gobiernan RF-DEL-004 y RF-PED-003.

Transiciones permitidas:
- **Avance:** etapa N ⇒ etapa N+1 (secuencial, RN-EST-2), por la estación responsable (RN-3).
- **Llegada a "listo para despacho":** habilita reparto (domicilio) y/o impresión (RN-EST-4, RN-5).
- **Retroceso/corrección:** sólo con permiso (RN-EST-6).

Ver máquina de estados transversal: `referencia/reglas-de-negocio-transversales.md` (sección 1,
RN-EST-1..6).

## 8. Casos borde y manejo de errores
- **Doble avance / doble clic:** la operación debe ser **idempotente** (RN-9); si el pedido ya está
  en la etapa destino, no se reescribe el timestamp ni se reimprime la comanda.
- **Avance desde una estación no autorizada:** la acción no debe estar disponible; si llega igual, el
  servidor la rechaza (RN-3, RN-4).
- **Salto de etapa:** rechazar avances no secuenciales en el flujo normal (RN-4).
- **Pedido eliminado o ya finalizado:** un avance sobre un pedido inexistente/cerrado se ignora con
  aviso, sin alterar datos.
- **Fallo de impresión al marcar "listo":** la actualización de etapa **no** debe perderse por un
  error de impresora; la comanda se debe poder reimprimir (RF-COC-006) sin volver a avanzar.
- **Desconexión de la terminal:** al reconectar, la terminal recarga el tablero (RF-COC-001 /
  RF-PED-007) y refleja el estado real del servidor; los avances no confirmados no quedan "a medias".
- **Concurrencia entre estaciones:** dos estaciones que tocan el mismo pedido en momentos cercanos se
  resuelven en el servidor de forma serializada; gana el primer avance válido (RN-9).
- **Sesión expirada:** si el token venció, se renueva de forma transparente (RN-SES-2) y se reintenta;
  si no, se pide reautenticación antes de aplicar el avance.

## 9. Criterios de aceptación
- [ ] DADO un pedido en la etapa N de su pipeline, CUANDO el operario de la estación responsable lo
      avanza, ENTONCES `estado_cocina` pasa a N+1 y se graba el timestamp de esa etapa.
- [ ] DADO el avance, ENTONCES el cambio aparece en todas las terminales (cocina, back-office, móvil)
      sin recargar (RF-PED-007).
- [ ] DADO un pedido a domicilio que alcanza la etapa "listo para despacho", ENTONCES se imprime la
      comanda y el pedido queda disponible para reparto.
- [ ] DADO un pedido de retiro en local que llega a "listo", ENTONCES se imprime la comanda de
      entrega en mostrador.
- [ ] DADO un operario en una estación que no atiende la etapa actual del pedido, ENTONCES no puede
      avanzarlo (acción no disponible o rechazada).
- [ ] DADO un doble clic/doble envío de avance, ENTONCES el pedido queda una sola vez en la etapa
      destino, con un único timestamp y una única impresión (idempotencia).
- [ ] DADO un intento de saltar una etapa, ENTONCES el avance se rechaza.
- [ ] DADO un fallo de impresora al marcar "listo", ENTONCES la etapa igualmente avanza y la comanda
      se puede reimprimir sin re-avanzar.
- [ ] DADO un administrador, CUANDO corrige un avance erróneo retrocediendo de etapa, ENTONCES el
      pedido vuelve a la etapa anterior (con el permiso correspondiente).
- [ ] DADO cualquier avance, ENTONCES queda registrado el autor y la hora para la medición de tiempos
      (RF-COC-005).

## 10. Fuera de alcance
- Definición de cuáles etapas atiende cada estación y filtrado de vistas → RF-COC-003.
- Render del tablero, orden de la cola y resaltados → RF-COC-001.
- Alertas sonoras de nuevas solicitudes → RF-COC-004.
- Cálculo y reporte de tiempos a partir de los timestamps → RF-COC-005.
- Formato y emisión física de la comanda (ESC/POS) → RF-COC-006.
- Configuración del pipeline (alta/orden/banderas de etapas) → RF-CFG.
- Asignación a reparto y paso a `estado=2/3` → RF-DEL-003/004, RF-PED-003.
- Creación y edición del pedido → RF-PED-001/004.

## 11. Notas de migración / diferencias con el origen
- **Etapas cableadas → pipeline configurable.** El origen tenía las etapas fijas y atadas a un rubro,
  codificadas en el cliente de cocina (KIT) y reflejadas en columnas de timestamp con nombres de
  rubro (`repositorioTime`, `hornoTime`, `sobreHorno`, `salidaTime`, `entregaTime`). En rafi el
  pipeline es **dato de configuración** (nombre, orden y banderas como "listo para despacho") y los
  timestamps se asocian a la etapa por su identificador, no por un nombre fijo (RN-1, RN-EST-2).
- **Lógica de transición repartida entre cliente y servidor.** En el origen la terminal (KIT,
  `recarga` ~801-834) **decidía la etapa destino según el modo de la terminal** (cocina/no-cocina) y
  la enviaba con `change_kitchen`; el servidor (`Server.py` `change_kitchen` 673-691) **confiaba en el
  valor recibido**, escribía `estado_cocina` sin validar secuencialidad ni permisos, sellaba el
  timestamp y difundía (`send_to` + `let_to_know`). En rafi la **validez de la transición**
  (secuencialidad, permisos por estación) debe vivir en el servidor/dominio, no en la UI, para evitar
  avances inválidos o saltos.
- **El timestamp se guarda por nombre de etapa cableado.** `update_kitchen_data` (Server.py 1145-1166)
  indexa el `kitchen_data` por un mapa fijo `ESTADOS` de nombres de etapa atados a un rubro; en rafi
  debe indexarse por el **identificador de la etapa configurada** (RN-2).
- **Envío sin autor.** El `recarga` del cliente arma el sobre `change_kitchen` sin `user`, mientras el
  servidor lee `message['user']` (673-691): inconsistencia latente. En rafi todo avance debe llevar la
  sesión del operario y registrar el autor (RN-7, RN-ROL-3).
- **Idempotencia ausente.** El origen no protegía contra doble avance/doble clic ni contra dos
  estaciones tocando el mismo pedido; rafi debe garantizar idempotencia y serialización (RN-9).
- **Impresión acoplada al avance.** El origen imprimía la comanda como efecto del marcado "listo"; si
  la impresora fallaba, el flujo quedaba inconsistente. En rafi conviene **desacoplar** el avance de
  etapa de la impresión (el avance siempre persiste; la comanda se reimprime, RF-COC-006).
- **Permisos por estación no configurables.** El origen ataba el tramo de etapas a la terminal por
  convención; rafi debe hacerlo configurable (RF-COC-003, RN-ROL-4) y registrar el autor del avance
  (RN-ROL-3) para trazabilidad y reportes por persona.
- **Comportamientos por "tipo" fijo → por categoría/atributos.** Lo que el origen resaltaba o
  imprimía según un entero de tipo de producto debe expresarse por atributos de la categoría/producto
  (RN-CAT-2).
