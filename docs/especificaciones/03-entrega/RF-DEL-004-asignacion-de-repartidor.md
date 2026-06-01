# RF-DEL-004: Asignación de repartidor a pedido/lote

| Campo | Valor |
|---|---|
| **Módulo** | 03-entrega |
| **Estado en origen** | ✅ Real |
| **Origen legado** | `sglg-server` → `delivery_p` (~L811-843: setea repartidor asignado, `estado=2`, remueve el pedido del lote pendiente); `sglg-system` → vista de reparto (panel del despachante); `sglg-server/libs/empleados.py` (consulta de empleados con rol repartidor) |
| **Prioridad** | Alta |
| **Depende de** | RF-PED-001 (creación de pedido), RF-DEL-001 (definición de envío y zonas), RF-DEL-003 (armado de lote / hoja de ruta), RF-AUTH-002 (roles y permisos), RF-RPT-002 (reportes por repartidor) |

---

## 1. Resumen

Permite que un usuario con perfil de despacho asigne un **repartidor** (empleado con rol de reparto) a un pedido individual o a un **lote** de pedidos que comparten ruta. Al confirmar la asignación, el pedido (o cada pedido del lote) registra el repartidor responsable, avanza su estado de entrega a *En camino / Asignado* y deja de figurar en la bandeja de pedidos listos sin asignar. La asignación es el punto donde la trazabilidad operativa pasa de la preparación a la entrega: a partir de aquí el pedido queda vinculado al repartidor para el seguimiento, el cierre de entrega (RF-DEL-005) y los reportes por repartidor (RF-RPT-002).

El origen implementaba esto de forma directa: el endpoint `delivery_p` recibía el pedido (o conjunto) y el repartidor, escribía el campo de repartidor asignado, fijaba el estado a un valor fijo (`2`) y quitaba el pedido de la cola de "listos para repartir". rafi generaliza este flujo manteniendo la semántica pero parametrizando estados y permisos.

---

## 2. Actores y permisos

| Actor | Interacción |
|---|---|
| **Despachante / Caja** | Asigna y reasigna repartidores; arma y despacha lotes. |
| **Encargado / Administrador** | Misma capacidad que despacho, más reasignación correctiva y reversión. |
| **Repartidor** | No asigna; es el sujeto de la asignación. Visualiza los pedidos/lotes que le fueron asignados (vista filtrada propia). |

- El rol con permiso de despacho controla la operación de asignar (ver RN-ROL del catálogo de roles: `referencia/reglas-de-negocio-transversales.md` → **RN-ROL-1/RN-ROL-2**).
- Solo los empleados marcados con **rol de reparto** son candidatos a ser asignados (RN-3).
- La sesión/turno del usuario que asigna queda registrada para auditoría (ver **RN-SES-1**, **RN-FAC-1** en transversales).

---

## 3. Precondiciones

1. El pedido existe y está marcado como **listo para entrega** por el pipeline de preparación (ver estados en `referencia/reglas-de-negocio-transversales.md` → **RN-EST-x**; estado de entrega previo = *Listo / Pendiente de asignación*).
2. El pedido es de **modalidad envío a domicilio** (no retiro en local ni consumo en salón). Pedidos de otras modalidades no entran en la cola de asignación de reparto.
3. Existe al menos un empleado activo con **rol de reparto** disponible (RN-3).
4. El usuario que asigna tiene permiso de despacho y una **sesión/turno abierto** (RN-SES-1).
5. (Para asignación por lote) El lote/hoja de ruta fue armado según RF-DEL-003 y aún no fue despachado.

---

## 4. Flujo principal

### 4.1 Asignación de un pedido individual

1. El despachante abre la **bandeja de pedidos listos sin asignar** (vista de reparto del panel de despacho).
2. Selecciona un pedido y elige un repartidor del listado de empleados con rol de reparto (RN-3).
3. Confirma la asignación.
4. El sistema:
   - Escribe el **repartidor asignado** en el pedido (RN-1).
   - Avanza el **estado de entrega** del pedido al estado parametrizado *Asignado / En camino* (RN-2; en el origen el valor fijo era `2`, ahora resuelto contra el catálogo de estados **RN-EST-x**).
   - **Remueve** el pedido de la cola de "listos sin asignar" (RN-4).
   - Registra el evento en el historial del pedido y en el historial del repartidor (RN-7).
5. El pedido aparece ahora en la **vista filtrada del repartidor** asignado (RN-6).

### 4.2 Asignación por lote / hoja de ruta

1. El despachante arma o selecciona un **lote** de pedidos con destino compatible (RF-DEL-003).
2. Asigna **un repartidor al lote completo**.
3. El sistema aplica RN-1, RN-2, RN-4 y RN-7 a **cada pedido del lote** de forma atómica (RN-5): o se asignan todos o ninguno.
4. El lote pasa a estado *Despachado / Asignado* y todos sus pedidos quedan bajo el mismo repartidor.

---

## 5. Flujos alternativos y de excepción

- **5.1 No hay repartidores con rol de reparto disponibles:** el sistema impide confirmar y muestra aviso; el pedido permanece en la cola (RN-3, RN-8).
- **5.2 Pedido ya asignado:** si el pedido ya tiene repartidor, la acción se trata como **reasignación** (RF-DEL-004 cubre el alta; la reversión/reasignación correctiva se detalla en RN-9). Se exige permiso de encargado/admin si el pedido ya salió.
- **5.3 Pedido no está listo:** si el estado de preparación no alcanzó *Listo*, la asignación se rechaza (precondición 1, RN-8).
- **5.4 Asignación de lote parcialmente inválida:** si algún pedido del lote dejó de ser elegible (cancelado, ya asignado por otro), la operación atómica falla y se informa qué pedido bloqueó (RN-5).
- **5.5 Concurrencia:** dos despachantes intentan asignar el mismo pedido; el segundo recibe conflicto porque el pedido ya salió de la cola (RN-4, RN-10).
- **5.6 Repartidor inactivo/sin turno:** no aparece como candidato (RN-3).

---

## 6. Reglas de negocio

| # | Regla |
|---|---|
| **RN-1** | Al confirmar, se persiste en el pedido la referencia al **repartidor asignado** (identidad del empleado de reparto). Origen: `delivery_p` setea el campo de repartidor asignado. |
| **RN-2** | La asignación **avanza el estado de entrega** del pedido al estado parametrizado *Asignado / En camino*. El origen cableaba el valor fijo `estado=2`; rafi resuelve el estado contra el catálogo configurable de estados (no usar números mágicos). Ver **RN-EST-x** en `referencia/reglas-de-negocio-transversales.md`. |
| **RN-3** | Solo son candidatos los empleados con **rol de reparto activo** (consulta equivalente a `libs/empleados.py`). El catálogo de roles y su gobierno está en **RN-ROL-1/RN-ROL-2** (transversales); no duplicar aquí. |
| **RN-4** | Confirmada la asignación, el pedido **se remueve de la cola de "listos sin asignar"** y deja de ofrecerse a otros despachantes. Origen: `delivery_p` saca el pedido del lote pendiente. |
| **RN-5** | La **asignación por lote es atómica**: se aplica a todos los pedidos del lote o a ninguno. Si un pedido del lote no es elegible, la operación completa se rechaza con el detalle del pedido bloqueante. |
| **RN-6** | El pedido asignado pasa a ser visible en la **vista filtrada del repartidor** correspondiente (estación/vista de reparto por repartidor). |
| **RN-7** | Cada asignación registra un **evento de historial** (pedido y repartidor): quién asignó, a quién, cuándo y desde qué turno/sesión. Este historial **alimenta los reportes por repartidor** (ver RF-RPT-002 y **RN-FAC-1**). |
| **RN-8** | La asignación se **bloquea** si: no hay repartidores elegibles (RN-3), el pedido no está *Listo* (precondición 1) o la modalidad no es envío (precondición 2). |
| **RN-9** | **Reasignación / reversión:** un pedido ya asignado puede reasignarse a otro repartidor o volver a la cola. Antes del despacho lo puede hacer el despachante; una vez despachado/En camino requiere rol de encargado/admin (RN-ROL). Toda reasignación deja rastro en el historial (RN-7). |
| **RN-10** | **Control de concurrencia:** la salida del pedido de la cola (RN-4) es la operación que evita doble asignación; el segundo intento sobre el mismo pedido devuelve conflicto. |
| **RN-11** | La **demora / estimación de entrega** asociada se calcula por **categoría de producto** y por **zona de cobertura configurable**, no por atributos de un rubro específico (ver RN-CAT-x y RN-DEL-x en transversales). La asignación no recalcula precio; solo cambia responsable y estado. |

> Tablas grandes referenciadas, no duplicadas: estados (**RN-EST-x**), zonas de cobertura (**RN-DEL-x**), roles (**RN-ROL-x**), sesión/turno (**RN-SES-x**), facturación/auditoría (**RN-FAC-x**), categorías (**RN-CAT-x**) — todas en `referencia/reglas-de-negocio-transversales.md`.

---

## 7. Datos y entidades

- **Pedido**: gana/actualiza los atributos `repartidor_asignado` (FK a Empleado de reparto) y `estado_entrega` (FK al catálogo de estados, RN-EST-x). Ver `referencia/modelo-de-dominio.md`.
- **Empleado (repartidor)**: empleado con flag/rol de reparto; sujeto de la asignación (RN-3).
- **Lote / Hoja de ruta**: agrupa pedidos con destino compatible y un único repartidor (RF-DEL-003).
- **Evento de historial de asignación**: { pedido, repartidor, usuario_despacho, turno/sesión, timestamp, acción (asignar/reasignar/revertir) } — fuente para RF-RPT-002 (RN-7).

---

## 8. Interfaz / UX

- **Vista de reparto (panel de despacho):** lista de pedidos *listos sin asignar*, con selector de repartidor por pedido y acción de asignar.
- **Armado de lote:** selección múltiple de pedidos + asignación de un repartidor al conjunto (RF-DEL-003 + RN-5).
- **Vista filtrada del repartidor:** muestra únicamente los pedidos/lotes asignados a ese repartidor (RN-6).
- Confirmación con feedback inmediato (pedido sale de la cola; aparece bajo el repartidor). Mensajes de error para los casos de la sección 5.

---

## 9. Integraciones

- **Notificación al repartidor / cliente:** la asignación puede disparar aviso (p. ej. WhatsApp) según la configuración de canales del comercio. Ver catálogo de integraciones **RN-INT-x** en transversales; no duplicar el protocolo aquí.
- **Reportes:** el historial de asignación es consumido por RF-RPT-002 (rendimiento por repartidor, entregas por turno).
- Sin acoplamiento a pasarela de pago en este paso: la asignación no toca facturación ni Bancard; el cobro/cierre ocurre en la entrega (RF-DEL-005).

---

## 10. Criterios de aceptación

```
CA-1  Asignación individual exitosa
  DADO un pedido en estado "Listo", modalidad envío, sin repartidor
  Y un repartidor con rol de reparto activo
  CUANDO el despachante lo asigna y confirma
  ENTONCES el pedido registra ese repartidor (RN-1),
    su estado de entrega pasa a "Asignado/En camino" resuelto por catálogo (RN-2, RN-EST-x),
    y desaparece de la cola de "listos sin asignar" (RN-4).

CA-2  Visibilidad en la vista del repartidor
  DADO un pedido recién asignado al repartidor R
  CUANDO R abre su vista filtrada de reparto
  ENTONCES el pedido aparece en su lista y en la de ningún otro repartidor (RN-6).

CA-3  Asignación por lote atómica
  DADO un lote de 3 pedidos elegibles
  CUANDO se asigna un repartidor al lote
  ENTONCES los 3 quedan con el mismo repartidor y estado actualizado (RN-5);
  Y SI uno de los 3 ya no es elegible, ENTONCES ningún pedido del lote se modifica
    y se informa cuál bloqueó la operación (RN-5).

CA-4  Bloqueo sin repartidores
  DADO que no hay empleados con rol de reparto activos
  CUANDO el despachante intenta asignar
  ENTONCES la confirmación se impide y el pedido permanece en la cola (RN-3, RN-8).

CA-5  Bloqueo por pedido no listo
  DADO un pedido cuya preparación no llegó a "Listo"
  CUANDO se intenta asignar
  ENTONCES se rechaza (precondición 1, RN-8).

CA-6  Reasignación con rastro
  DADO un pedido ya asignado al repartidor R1
  CUANDO un encargado lo reasigna a R2
  ENTONCES el pedido pasa a R2 y queda un evento de historial con quién/cuándo (RN-7, RN-9).

CA-7  Concurrencia
  DADO un pedido en la cola
  CUANDO dos despachantes confirman su asignación casi simultáneamente
  ENTONCES solo la primera tiene efecto y la segunda recibe conflicto (RN-4, RN-10).

CA-8  Trazabilidad para reportes
  DADO cualquier asignación confirmada
  CUANDO se consulta el reporte por repartidor (RF-RPT-002)
  ENTONCES la asignación figura atribuida al repartidor, turno y fecha (RN-7, RN-FAC-1).
```

---

## 11. Notas de migración

- **Número mágico de estado:** el origen cablea `estado=2` dentro de `delivery_p`. rafi **debe** sustituirlo por una referencia al catálogo configurable de estados (RN-EST-x). Es deuda técnica directa: cualquier comercio con un pipeline distinto rompía con el `2` fijo.
- **Acción acoplada en un solo endpoint:** `delivery_p` (~L811-843) mezcla tres responsabilidades —setear repartidor, cambiar estado y sacar de la cola— sin transacción explícita ni control de concurrencia visible. rafi debe envolver la operación en transacción y resolver doble asignación (RN-5, RN-10).
- **Atomicidad de lote ausente:** en el origen la salida del "lote pendiente" se hacía pedido por pedido; conviene formalizar la asignación de lote como operación atómica (RN-5) para evitar lotes a medio asignar.
- **Selección de repartidor por consulta directa:** la elegibilidad sale de `libs/empleados.py` filtrando por rol; rafi debe centralizar esto en el gobierno de roles (RN-ROL-x) e incluir estado de turno/disponibilidad para no listar repartidores inactivos.
- **Historial → reportes:** el historial por repartidor ya alimenta reportes en el origen; conviene modelar un **evento de asignación** explícito (sección 7) en lugar de inferirlo de cambios de campo, para que RF-RPT-002 sea preciso y soporte reasignaciones (RN-7, RN-9).
- **Reversión/reasignación poco formalizada:** el origen prioriza el alta de asignación; rafi debe definir reglas de permiso para revertir/reasignar antes y después del despacho (RN-9).
- **Generalización:** la estimación de demora debe basarse en **categoría de producto** y **zona configurable** (RN-CAT-x, RN-DEL-x), no en atributos de un rubro; las zonas del origen son solo ejemplos.

> Nota sobre fundamentación: el árbol de código fuente (`sglg-server`/`sglg-system`/`sglg-kitchen`/`sglg-app`) no estaba materializado en el entorno al redactar esta spec; el comportamiento se reconstruyó a partir de las pistas de origen provistas (`delivery_p` ~L811-843, vista de reparto de `sglg-system`, `libs/empleados.py`) y de las referencias canónicas (`modelo-de-dominio.md`, `reglas-de-negocio-transversales.md`). Verificar L811-843 y los símbolos citados al reintegrar el código.
