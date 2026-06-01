# RF-PED-010: Pedidos rápidos de mostrador (registro y gestión)

| Campo | Valor |
|-------|-------|
| **Módulo** | Pedidos |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SRV `Server.py` acción `new_p_calle` (~593-615, alta), `get_pedidos_calle` (~432-436, listado), `editar_ubicacion_calle` (~760-772, edición de referencia). Almacén `self.PEDIDOS_CALLE` (dict) cargado desde Redis (`pedidos_calle`, ~233), persistido (~610) y reseteado a `{}` (~1073/`kill`). Promoción a pedido firme: `new_p` con `id_pedido_calle` → `delete_pedido_calle` (~580-585, ~792-796). |
| **Prioridad** | Alta |
| **Depende de** | RF-PED-001 (creación de pedido), RF-PED-002 (consulta/listado), RF-MEN-001 (catálogo), RF-USR-001 (sesión), RF-PED-007 (tiempo real) |

## 1. Propósito
Permitir registrar y seguir un **pedido rápido de retiro en mostrador**: un alta liviana, optimizada
para atención presencial de alta rotación (el cliente espera o retira en barra), sin exigir el ciclo
completo de datos de un pedido de envío. Estos pedidos se mantienen en una lista de "pendientes de
retiro" consultable por el mostrador, con la posibilidad de ajustar una **referencia de
ubicación/identificación** del cliente mientras espera.

## 2. Actores
- **Cajero / Vendedor**: da de alta el pedido rápido, lo consulta y edita su referencia de ubicación. Actor principal.
- **Administrador**: sin restricción.
- **Sistema**: asigna identificador propio, mantiene el almacén de pendientes de retiro y lo difunde a las terminales.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-x.)

## 3. Historias de usuario
- **Como** cajero **quiero** registrar en pocos pasos un pedido de retiro **para** no demorar al cliente que espera en barra.
- **Como** cajero **quiero** ver la lista de pedidos pendientes de retiro **para** saber qué entregar y a quién.
- **Como** cajero **quiero** corregir la referencia de ubicación/identificación del cliente **para** localizarlo al momento de entregar.

## 4. Comportamiento funcional
Flujo principal (alta de pedido rápido — origen `new_p_calle`):

1. El cajero abre la pantalla de **pedido rápido de mostrador** (requiere sesión válida, RN-SES-1/4).
2. Agrega uno o más **ítems** del catálogo seleccionando categoría → producto (RF-MEN-001): producto
   simple, con variantes, **divisible** en fracciones (RF-MEN-002/003) y con **modificadores/adicionales** (RF-MEN-004).
3. Opcionalmente ingresa una **referencia de ubicación/identificación** del cliente (texto libre: nombre, número de espera, "barra", etc.). No es obligatoria.
4. El sistema calcula subtotales por ítem y el **total** en Guaraníes (Gs) según precios vigentes (RN-COMB-1..4).
5. Al confirmar, el sistema:
   - Asigna un **identificador propio** al pedido rápido.
   - Lo agrega al almacén de pendientes de retiro (`self.PEDIDOS_CALLE`) y lo **persiste** (en el origen, en Redis bajo `pedidos_calle`).
   - **Difunde** el cambio a las terminales (RF-PED-007).
6. El pedido aparece en la **lista de pendientes de retiro** para seguimiento (origen `get_pedidos_calle`).

Variantes:
- **Promoción a pedido firme** (origen `new_p` recibiendo `id_pedido_calle`): cuando el pedido rápido se
  completa y confirma como pedido normal, el sistema lo crea en el almacén de pedidos y **lo elimina** del
  almacén de pendientes de retiro (`delete_pedido_calle`). Es el camino normal para que el pedido entre al
  pipeline de preparación (RF-PED-001).
- **Edición de referencia** (origen `editar_ubicacion_calle`): el cajero selecciona el pedido y modifica
  su referencia de ubicación/identificación; el sistema la actualiza y difunde, **sin** alterar ítems ni
  total. (Nota del origen: esta acción escribe sobre el campo `observacion_calle` del pedido **ya firme**
  en base, por `id_pedidos`; ver Notas de migración sobre la confusión de identificadores.)
- **Listado**: `get_pedidos_calle` devuelve el contenido actual del almacén para poblar la vista.

## 5. Reglas de negocio
- **RN-1:** El alta de un pedido rápido **no exige** cliente registrado ni zona de cobertura; la referencia de ubicación/identificación es **opcional** (a diferencia de domicilio, RN-DEL-1/2).
- **RN-2:** Un pedido rápido debe tener al menos un ítem para confirmarse (consistente con RF-PED-001 RN-1/casos borde).
- **RN-3:** El total = suma de subtotales de ítems (cantidad × precio resuelto, con fracciones y modificadores aplicados, RN-COMB-1..4), en Gs.
- **RN-4:** Cada pedido rápido recibe un **identificador propio** correlativo dentro del almacén (origen: `id_pedido_calle = max(claves)+1`); es independiente de la numeración del pedido firme.
- **RN-5:** El almacén de pendientes de retiro es un conjunto consultable (origen: dict `PEDIDOS_CALLE`); toda alta o reset debe **persistirse** y difundirse (RF-PED-007).
- **RN-6:** La **referencia de ubicación/identificación** es editable, sin recalcular ítems ni total.
- **RN-7:** Las categorías de los ítems y el pipeline de preparación son **configurables**; no se cablean tipos fijos ni etapas fijas (RN-CAT-1/2, RN-EST-2).
- **RN-8:** Al **promover** un pedido rápido a pedido firme (RF-PED-001), el sistema lo retira del almacén de pendientes de retiro (origen: `delete_pedido_calle`).
- **RN-9:** El cierre de jornada (`kill`) **vacía** el almacén de pendientes de retiro (origen: `set_to_redis('pedidos_calle', {})`, ~1073), de forma consistente con el reinicio de numeración de RF-PED-001 RN-1.

## 6. Datos y entidades
Escribe/lee el **almacén de pedidos rápidos de mostrador** (`pedidos_calle`): colección de pedidos de
retiro con **id propio** (ver `referencia/modelo-de-dominio.md`, "Estructuras operativas"). Cada
entrada referencia los **ítems** del pedido (producto, fracciones, modificadores, subtotal) y una
**referencia de ubicación/identificación** (generalización del campo de ubicación del origen,
`ubicacion`/`ubicacion_calle`). Lee el **catálogo** (productos, categorías, modificadores,
combinaciones). En este flujo **cliente** es opcional.

## 7. Estados y transiciones
El pedido rápido vive como entrada del almacén de pendientes de retiro: nace **pendiente**, puede
editarse su referencia, y sale del almacén al **promoverse a pedido firme** (RN-8, vía RF-PED-001) o al
**vaciarse** el almacén en el cierre de jornada (RN-9). Al promoverse, recién entra a la máquina de
estados del pedido (RN-EST-1: `estado=1` + primera etapa del pipeline). Si el cliente decide envío,
debe completarse con cliente, dirección y zona (RN-DEL-1).

## 8. Casos borde y manejo de errores
- **Pedido sin ítems:** no debe poder confirmarse (RN-2).
- **Producto sin precio vigente:** impedir agregar el ítem y advertir (RF-MEN-001).
- **Edición de un pedido inexistente/ya retirado:** la edición de referencia debe validar que la entrada siga en el almacén.
- **Pérdida de conexión / reinicio del servicio:** el almacén debe sobrevivir (en el origen se respalda en Redis, ~233 carga / ~610 / ~796 guarda); evitar que un reinicio pierda pendientes.
- **Concurrencia:** dos cajeros editando la misma entrada — última escritura difundida gana; conviene bloqueo/optimista en rafi.

## 9. Criterios de aceptación
- [ ] DADO un cajero autenticado, CUANDO agrega ≥1 ítem y confirma sin cargar cliente, ENTONCES se crea el pedido rápido con id propio y aparece en pendientes de retiro.
- [ ] DADO un pedido rápido pendiente, CUANDO el cajero edita su referencia de ubicación/identificación, ENTONCES el sistema la actualiza sin modificar ítems ni total, y persiste el cambio.
- [ ] DADO un pedido rápido sin ítems, CUANDO el cajero intenta confirmar, ENTONCES el sistema lo impide.
- [ ] DADO un conjunto de pedidos rápidos pendientes, CUANDO el cajero abre la lista de pendientes de retiro, ENTONCES el sistema muestra todos los no entregados con su referencia.
- [ ] DADO un producto divisible con modificadores por fracción, CUANDO se agrega al pedido rápido, ENTONCES el subtotal refleja cada fracción y sus modificadores (RN-COMB-1/3).
- [ ] DADO un pedido rápido pendiente, CUANDO se promueve a pedido firme, ENTONCES entra al flujo de preparación (RF-PED-001) y sale del almacén de pendientes de retiro (RN-8).
- [ ] DADO el cierre de jornada, ENTONCES el almacén de pendientes de retiro queda vacío (RN-9).

## 10. Fuera de alcance
- Alta general de pedidos de envío/consumo → RF-PED-001.
- Listado/consulta general de pedidos y vistas en tiempo real → RF-PED-002 / RF-PED-007.
- Avance de etapas de preparación → RF-PED-003 / RF-COC-002. Cobro y comprobante → módulo Pagos (RF-PAY-*).
- Cálculo detallado de precios del catálogo → RF-MEN-002/003/004.

## 11. Notas de migración / diferencias con el origen
- **Flujo paralelo duplicado:** el origen implementa el alta de retiro como acción separada
  (`new_p_calle`) y un **almacén aparte** (`PEDIDOS_CALLE` / Redis `pedidos_calle`) en vez de reusar
  el alta y el modelo de pedidos general. En rafi conviene **unificar**: tratar el pedido rápido como
  un pedido normal con modalidad "retiro en local" (RF-PED-001), evitando código y validaciones
  divergentes. La lista de "pendientes de retiro" pasa a ser una **vista filtrada** sobre los pedidos,
  no un almacén separado.
- **Persistencia:** el almacén es un `dict` en memoria respaldado en Redis (carga ~233, guarda
  ~610, reset ~1073). Para rafi debería vivir en el **mismo almacén transaccional** que el resto
  de pedidos; el respaldo volátil tipo cache no debe ser la fuente de verdad.
- **Bug/confusión de identificadores en la edición de referencia:** `editar_ubicacion_calle` (~760-772)
  **no** edita la entrada del almacén `PEDIDOS_CALLE` (que se indexa por `id_pedido_calle`), sino que
  escribe `observacion_calle` sobre la tabla `Pedidos` filtrando por `id_pedidos` (pedido **ya firme**).
  Es decir, mientras el pedido sigue siendo "rápido de mostrador" no hay un camino consistente para
  editar su referencia en el propio almacén, y la edición sólo aplica tras la promoción. rafi debe
  unificar el identificador y permitir editar la referencia tanto en estado pendiente como firme.
- **Código muerto:** persiste un `save_json(...)` comentado (~612) como respaldo a archivo; descartarlo.
- **Generalización de "ubicación":** el campo del origen estaba atado al contexto de un rubro/ciudad;
  en rafi es una **referencia de ubicación/identificación** de texto libre, sin zonas cableadas (las
  zonas son configurables y aplican sólo a envío, RN-DEL-3).
- **Categorías y pipeline configurables:** no cablear tipos fijos de ítem ni etapas fijas de
  preparación; usar categorías (RN-CAT-1/2) y pipeline configurable, con estaciones como vistas filtradas.
- **Estados unificados:** "pendiente de retiro / firme" debe mapear a los estados transversales
  (RN-EST-x), no a un sub-estado ad hoc del almacén.
- **Sin validación de ítems en el origen:** `new_p_calle` guarda el `message` tal cual sin validar que
  haya ítems ni recalcular el total en servidor (confía en el cliente); rafi debe validar y calcular el
  total en el dominio (RN-2/RN-3).
- **Cruces:** RF-PED-001 (alta general), RF-PED-002 (listado/consulta), RF-PED-007 (tiempo real).
