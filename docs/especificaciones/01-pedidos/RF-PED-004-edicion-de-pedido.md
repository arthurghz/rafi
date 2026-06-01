# RF-PED-004: Edición de datos del pedido

| Campo | Valor |
|-------|-------|
| **Módulo** | Pedidos |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SRV `Server.py` acción `new_p` (rama de edición, ~444-591) y `set_personal_info` (~893-912); acción `editar_ubicacion_calle`; APP `screens/widgets/pedidoCard.dart` (diálogo `onLongPress`), `providers/pedido_provider.dart` |
| **Prioridad** | Alta |
| **Depende de** | RF-PED-001 (creación), RF-PED-003 (estados), RF-PED-007 (tiempo real), RF-MEN-001/002/003/004 (catálogo y resolución de precios), RF-CLI-001/003/004 (cliente, RUC, normalización), RF-DEL-001 (costo de envío), RF-USR-001/003 (sesión) |

## 1. Propósito
Permitir corregir o completar los datos de un pedido ya cargado —datos del cliente, modalidad de
entrega, ítems, observaciones, facturación y pago— sin tener que eliminarlo y volver a crearlo,
recalculando el total y propagando los cambios a todas las terminales en tiempo real.

## 2. Actores
- **Cajero/Vendedor**: corrige el pedido que tomó (errores de carga, agregados del cliente).
- **Administrador**: edita cualquier pedido sin restricción.
- **Atención al cliente**: ajusta datos de contacto/entrega.
- **Sistema**: revalida, recalcula el total y difunde los cambios (RF-PED-007).

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-1..4.)

## 3. Historias de usuario
- **Como** cajero **quiero** corregir un ítem mal cargado de un pedido **para** cobrar y preparar lo
  correcto sin recrear el pedido.
- **Como** cajero **quiero** agregar un producto que el cliente pidió después **para** sumarlo al
  mismo pedido y que el total se actualice solo.
- **Como** atención al cliente **quiero** corregir el nombre, teléfono, RUC o la ubicación de entrega
  **para** que el reparto y la facturación salgan bien.
- **Como** área de preparación/reparto **quiero** ver los cambios del pedido al instante **para** no
  trabajar sobre datos viejos.

## 4. Comportamiento funcional

En el sistema de origen la edición no es una operación separada: reutiliza la misma acción de alta
(`new_p`) sobre un pedido **que ya tiene identificador**. Existen además dos atajos de edición acotada
(`set_personal_info` y `editar_ubicacion_calle`). rafi unifica esto en una operación de edición
explícita con dos alcances.

### 4.1 Edición completa (reutiliza el flujo de alta sobre un pedido existente)
1. El usuario abre un pedido vigente desde el listado o tablero y entra a "editar" (en la app móvil,
   el diálogo de `onLongPress` sobre la tarjeta del pedido).
2. La pantalla se precarga con los datos actuales: cliente, modalidad (`para`), ítems con su
   contenido y precio resuelto, observaciones, facturación y pago.
3. El usuario modifica lo que necesite:
   - **Datos del cliente:** nombre, teléfono, RUC, dirección (puede re-disparar autocompletado de
     razón social por RUC, RF-CLI-003).
   - **Modalidad de entrega:** cambiar entre entrega a domicilio / retiro / consumo en el local. Si
     pasa a domicilio, vuelve a requerir ubicación y teléfono para el costo de envío (RF-DEL-001).
   - **Ítems:** agregar, quitar o reemplazar líneas (productos simples, con variantes, divisibles en
     fracciones y con modificadores/adicionales — RF-MEN-002/003/004).
   - **Observaciones** interna y de entrega.
   - **Facturación** y **pago** (RF-PAY-001).
4. Al guardar, el sistema **recalcula el total** (`precio`) a partir de los ítems vigentes más el
   costo de envío si la modalidad es a domicilio (RN-3), **reemplaza** el conjunto de ítems del
   pedido por el nuevo (el origen borra los detalles previos y reinserta), conserva el número, la hora
   de ingreso y el estado del pedido (RN-5), y persiste de forma atómica.
5. El sistema **difunde** la versión actualizada del pedido a todas las terminales con un envío que
   incluye los campos editables (`cliente`, `precio`, `para`, `factura`, `pago`, `tiempo`,
   `ubicacion`, `ubicacion_maps`, `estado`, observaciones y la lista de ítems) — RF-PED-007.

### 4.2 Edición acotada de datos personales (`set_personal_info`)
Atajo para corregir sólo los datos del cliente/contacto y de facturación sin tocar los ítems: nombre,
teléfono, RUC, dirección/ubicación, indicador de factura. El sistema actualiza esos campos del pedido
(normalizando texto y teléfono, RF-CLI-004), reaplica RN-FAC-1 si cambió el RUC y difunde el cambio.
No recalcula el total salvo que el cambio de modalidad/ubicación afecte el costo de envío.

### 4.3 Edición acotada de ubicación de entrega (`editar_ubicacion_calle`)
Atajo para corregir la observación/ubicación de calle de un pedido a domicilio (útil cuando el
repartidor o el cliente precisan una dirección). Si cambia la ubicación de coordenadas, puede
recalcularse el costo de envío (RF-DEL-001).

## 5. Reglas de negocio
- **RN-1:** La edición opera sobre un pedido **existente** (con `id_pedidos`); conserva número, hora
  de ingreso (`tiempo`), `tomado_por` y el estado/etapa actuales (no se reinician).
- **RN-2:** Campos editables del pedido: `cliente`, `telefono`, `ruc`, modalidad (`para`),
  `ubicacion`/`ubicacion_maps`, `factura`, `pago`, `observacion_mostrador`, `observacion_calle`,
  `horario`, `prioridad`, y el **conjunto de ítems**.
- **RN-3:** Al editar ítems o el envío, `precio` se **recalcula** = suma de los precios resueltos de
  los ítems vigentes (variantes, combinaciones y modificadores ya aplicados, RN-COMB-1..4) **+** costo
  de envío de la zona cuando la modalidad es a domicilio (RN-DEL-1). El total **no** se edita a mano.
- **RN-4:** Reemplazo de ítems: el origen **elimina** los detalles previos del pedido y **reinserta**
  el nuevo conjunto. La operación (borrado + inserción + actualización de total) debe ser **atómica**.
- **RN-5:** La edición de datos **no** cambia por sí sola el estado general ni la etapa de preparación
  (eso es RF-PED-003 / RF-COC-002).
- **RN-6:** Si tras la edición el pedido tiene **RUC**, se fuerza `factura = Si` (RN-FAC-1).
- **RN-7:** Para modalidad a domicilio se requieren ubicación y teléfono; sin ubicación no se puede
  recalcular el costo de envío (igual que en el alta, RN-DEL-2).
- **RN-8:** Texto a mayúsculas y teléfono normalizado a +595 al editar datos de contacto (RF-CLI-004).
- **RN-9:** Cada ítem editado pertenece a una **categoría configurable** del catálogo; los
  comportamientos derivados se determinan por atributos de la categoría/producto, no por códigos fijos
  (RN-CAT-1/2).
- **RN-10:** Toda operación de edición va con `user` + `token` válidos (RN-SES-4) y se difunde a las
  terminales (RF-PED-007).

## 6. Datos y entidades
Lee y escribe **Pedido** y sus **Ítems**; puede leer/escribir **Cliente**; lee el **catálogo**. Ver
`referencia/modelo-de-dominio.md`.

- **Inmutables en edición:** `id_pedidos`, `tiempo` (hora de ingreso), `tomado_por`, número de pedido.
- **Editables:** ver RN-2. Recalculado por el sistema: `precio` (RN-3).
- **Identificación obligatoria:** la operación debe referenciar el `id_pedidos` a editar; sin él no es
  edición sino alta (RF-PED-001).

## 7. Estados y transiciones
La edición de datos **no** dispara transiciones de la máquina de estados (`estado`) ni del pipeline de
preparación (`estado_cocina`). El pedido permanece en su estado y etapa actuales. Las transiciones se
gobiernan en RF-PED-003 (estado general) y RF-COC-002 (etapas). En la práctica del origen, la edición
es razonable mientras el pedido esté **Vigente** (`estado=1`); editar un pedido ya despachado
(`estado=2`) o finalizado (`estado=3`) es un caso borde (ver §8).

## 8. Casos borde y manejo de errores
- **Editar un pedido ya despachado/finalizado:** el origen no lo bloquea explícitamente; rafi debería
  **restringir** la edición de pedidos en `estado=2/3` (o exigir permiso de administrador y dejar
  traza).
- **Dejar el pedido sin ítems al editar:** no debe poder guardarse un pedido sin ítems (consistente
  con RF-PED-001).
- **Cambiar a domicilio sin ubicación válida:** bloquear o advertir; no se puede recalcular el envío
  (RN-7).
- **RUC modificado sin respuesta de turuc:** permitir guardar con el RUC ingresado a mano; la consulta
  es asistencia, no bloqueo (RF-CLI-003).
- **Edición concurrente** (dos terminales editando el mismo pedido): el origen aplica "último que
  guarda gana" sin control; rafi debería detectar conflicto o re-difundir el estado autoritativo.
- **Reemplazo de ítems interrumpido:** si falla la reinserción tras borrar los previos, el pedido
  podría quedar sin ítems; por eso la operación debe ser atómica (RN-4).
- **Pérdida de conexión al guardar:** la edición es atómica o no ocurre; al reconectar, las terminales
  reciben el estado vigente (RF-PED-007).

## 9. Criterios de aceptación
- [ ] DADO un pedido vigente, CUANDO el usuario cambia un ítem y guarda, ENTONCES el conjunto de ítems
      se reemplaza, el total se recalcula (RN-3) y el cambio se difunde a todas las terminales.
- [ ] DADO un pedido editado, ENTONCES su número, hora de ingreso, `tomado_por` y estado/etapa
      **no** cambian (RN-1, RN-5).
- [ ] DADO que en la edición se agrega un RUC, ENTONCES `factura` queda en `Si` automáticamente (RN-6).
- [ ] DADO que se cambia la modalidad a domicilio con ubicación dentro de una zona, ENTONCES el total
      recalculado incluye la tarifa de esa zona (RN-3, RN-DEL-1).
- [ ] DADO el atajo de datos personales, CUANDO se corrige nombre/teléfono/RUC, ENTONCES esos campos
      se actualizan normalizados (RN-8) sin alterar los ítems ni el total (salvo envío).
- [ ] DADO un intento de guardar un pedido sin ítems, ENTONCES el sistema lo impide.
- [ ] DADO un producto divisible reeditado con dos fracciones de distinto precio, ENTONCES el ítem se
      recobra por la matriz de combinación (RN-COMB-1), no por suma directa.
- [ ] DADO un pedido en `estado=2/3`, CUANDO un usuario sin permiso intenta editarlo, ENTONCES la
      edición se restringe (comportamiento objetivo de rafi).

## 10. Fuera de alcance
- Alta de pedido → RF-PED-001. Eliminación → RF-PED-005.
- Avance de etapas/estado → RF-PED-003, RF-COC-002. Cambio de prioridad → RF-PED-009.
- Reasignación de repartidor / lotes → RF-DEL-003/004.
- Resolución detallada de precios del catálogo → RF-MEN-002/003/004.
- Difusión en tiempo real (mecanismo) → RF-PED-007. Cobro/comprobante → módulo Pagos (RF-PAY-*).

## 11. Notas de migración / diferencias con el origen
- **Crear y editar comparten la acción `new_p`** en el origen, con lógica de UI y de precios mezclada.
  rafi debería exponer **editar** como operación propia, con su propio contrato y validaciones, y mover
  el cálculo de total al dominio (no a la vista).
- **Reemplazo destructivo de ítems** (borrar todos los detalles y reinsertar) es frágil y pierde
  trazabilidad de qué cambió; rafi debería editar el conjunto de ítems de forma diferencial y atómica,
  o al menos versionar el cambio.
- **Tres caminos de edición** (`new_p` editando, `set_personal_info`, `editar_ubicacion_calle`) hacen
  que la lógica de qué se puede editar y cuándo esté dispersa; conviene **unificar** en una operación
  con alcances (completa / sólo contacto / sólo ubicación) y reglas claras de permiso por estado.
- **Sin control de concurrencia ni de permisos por estado:** el origen permite editar prácticamente
  cualquier pedido y resuelve conflictos con "el último gana". rafi debería restringir la edición
  según estado/rol y manejar ediciones concurrentes.
- **Categoría del ítem por entero fijo** en el origen; rafi usa **categorías configurables**
  (RN-CAT-1/2) también al reeditar ítems.
- **Auditoría:** el origen no registra quién editó ni qué cambió (sólo guarda `tomado_por` del alta);
  rafi debería dejar traza de las ediciones (autor, momento, campos).
