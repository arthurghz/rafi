# RF-PED-009: Cambio de prioridad del pedido

| Campo | Valor |
|-------|-------|
| **Módulo** | Pedidos |
| **Estado en origen** | 🟡 Parcial |
| **Origen legado** | SRV `Server.py` acción `change_priority` (~845-860) — sólo setea `prioridad = 1` (bug, no togglea); SYS/KIT terminal de preparación `main.py` `retorno_prioridad` (~308) y bucle de lista (`x.prioridad += 1`, ~405); resaltado en `libs/minibox.py` (`prioridad >= 2` ⇒ color, ~22/64-65); cliente `client.py` (~281) |
| **Prioridad** | Media |
| **Depende de** | RF-PED-001 (alta de pedido), RF-PED-003 (estados), RF-PED-007 (tiempo real), RF-COC-003 (estaciones), RF-USR-001 (sesión) |

## 1. Propósito
Permitir que un operador eleve la **prioridad** de un pedido para que ascienda en el orden de atención
de las estaciones de preparación y quede resaltado visualmente, sin alterar su estado de avance. Sirve
para urgencias, reclamos o pedidos que deben adelantarse en la cola de producción.

## 2. Actores
- **Cajero/Vendedor**: marca un pedido como prioritario.
- **Encargado/Administrador**: ajusta prioridades para balancear la carga de las estaciones.
- **Preparador**: consume el orden priorizado y el resaltado en la vista de su estación.
- **Sistema**: persiste el cambio y lo difunde a todas las terminales (RF-PED-007).

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-1..4.)

## 3. Historias de usuario
- **Como** cajero **quiero** marcar un pedido como urgente **para** que la preparación lo adelante.
- **Como** preparador **quiero** ver resaltados los pedidos prioritarios **para** atenderlos primero.
- **Como** encargado **quiero** poder quitar la prioridad **para** corregir un marcado erróneo.

## 4. Comportamiento funcional
Flujo principal (marcar prioridad):

1. El operador ubica el pedido en el panel de pedidos o en la vista de una estación de preparación
   (requiere sesión válida, RN-SES-4).
2. Acciona el control "Marcar como prioritario".
3. El cliente envía la acción `change_priority` al servidor con el identificador del pedido.
4. El sistema eleva la `prioridad` del pedido y lo persiste (RN-1, RN-2).
5. El sistema difunde el pedido actualizado a todas las terminales (RF-PED-007); cada estación reordena
   y resalta el pedido prioritario (RN-3, RN-4).

**Comportamiento real del origen (parcial — ver §11):** el servidor (`change_priority`) **siempre asigna
`prioridad = 1`**: no incrementa ni alterna. La terminal de preparación, en cambio, incrementa la
prioridad **en memoria** (`x.prioridad += 1`) y resalta cuando `prioridad >= 2`. Como el servidor nunca
persiste un valor `>= 2`, el resaltado se pierde al recargar/resincronizar: cliente y servidor tienen
semánticas distintas y descoordinadas.

## 5. Reglas de negocio
- **RN-1:** La `prioridad` es un entero del pedido. Valor base (normal) = **1**; valores elevados:
  **2** = urgente, **3** = super-urgente (escala documentada en el origen). El default al crear es **1**
  (RF-PED-001).
- **RN-2:** Marcar como prioritario debe **elevar** la prioridad por encima del valor base (a `>= 2`);
  el origen consideraba "prioritario" al umbral `prioridad >= 2`.
- **RN-3:** La prioridad altera **únicamente** el orden relativo del pedido en las colas de las
  estaciones de preparación; **no** modifica el estado general ni la etapa del pipeline (RN-EST-2).
- **RN-4:** Un pedido prioritario se **resalta** visualmente en cada estación donde sea visible
  (en el origen, color asignado cuando `prioridad >= 2`).
- **RN-5:** El cambio debe **persistirse** en el servidor y sobrevivir a una recarga/resincronización;
  toda operación va acompañada de `user` + `token` (RN-SES-4) y queda auditable (autor del cambio).
- **RN-6:** La acción debe ser **reversible** (alternancia marcar/desmarcar) o tener **tope máximo**
  definido, evitando incrementos ilimitados. El origen no cumple esto (no togglea; el cliente incrementa
  sin tope).

## 6. Datos y entidades
Escribe el campo `prioridad` (int) de la entidad **Pedido**; no toca ítems. El orden de cola de cada
estación se deriva de `prioridad` combinada con la hora de ingreso (`tiempo`). Lee el pedido y su
visibilidad por estación (RF-COC-003). Ver `referencia/modelo-de-dominio.md`.

## 7. Estados y transiciones
No cambia `estado` (general) ni `estado_cocina` (etapa del pipeline). Sólo modifica el atributo
transversal `prioridad`, que es ortogonal a la máquina de estados (RN-EST-1..6). Transición esperada:
`prioridad: 1 → 2` (marcar) y `2 → 1` (desmarcar). En el origen sólo existe la escritura fija a `1`.

## 8. Casos borde y manejo de errores
- **Quitar prioridad:** debe volver al valor base. En el origen **no existe** (no togglea; §11).
- **Pedido finalizado/cancelado:** rechazar el cambio sobre pedidos en estado final (RN-EST).
- **Doble marcado:** debe ser idempotente o acotado; en el origen el cliente incrementa sin tope
  (`+= 1`) mientras el servidor fija `1`, produciendo divergencia cliente/servidor.
- **Fallo de red/sin confirmación:** el resaltado optimista del cliente debe revertirse si el servidor
  no confirma; en el origen la actualización es local y no espera confirmación coherente.
- **Sesión expirada:** la operación se rechaza (RN-SES-4); refrescar token (RN-SES-2).

## 9. Criterios de aceptación
- [ ] DADO un pedido en prioridad base (1), CUANDO el operador lo marca como prioritario, ENTONCES su
      `prioridad` queda en `>= 2`, se **persiste** y queda auditada (corrige el bug de fijar a 1).
- [ ] DADO un pedido prioritario, CUANDO se recarga o resincroniza la vista de la estación, ENTONCES el
      pedido **sigue resaltado** (la prioridad persiste).
- [ ] DADO un pedido prioritario, CUANDO el operador acciona de nuevo el control, ENTONCES la prioridad
      vuelve al valor base (alternancia; no existe en el origen).
- [ ] DADO un pedido prioritario, CUANDO un preparador abre su estación, ENTONCES aparece por encima de
      los pedidos normales y resaltado (RN-3, RN-4).
- [ ] DADO un fallo de confirmación del servidor, CUANDO se intentó marcar prioridad, ENTONCES la
      interfaz **no** muestra el pedido como prioritario.
- [ ] DADO marcados repetidos, ENTONCES la prioridad no supera el tope definido (RN-6).

## 10. Fuera de alcance
- Avance de etapas y estados → RF-PED-003 / RF-COC-002.
- Difusión en tiempo real (mecanismo) → RF-PED-007.
- Definición de estaciones y vistas filtradas → RF-COC-003.
- Estimación de demora por categoría → módulo de preparación (RF-COC-*).

## 11. Notas de migración / diferencias con el origen
- **Bug del servidor (no togglea):** `change_priority` **siempre** ejecuta `pedido.prioridad = 1`, sin
  importar el valor previo ni el mensaje recibido. Nunca eleva la prioridad ni la alterna. Dado que el
  resaltado del cliente exige `prioridad >= 2`, **el servidor jamás persiste un valor prioritario**:
  tras recargar/resincronizar, el resaltado desaparece. rafi debe implementar elevar/alternar de verdad
  y persistir el valor correcto.
- **Desfase cliente/servidor:** la terminal de preparación incrementa la prioridad **en memoria**
  (`x.prioridad += 1`) y resalta con `prioridad >= 2` (`minibox.py`), pero esa elevación no coincide con
  lo que el servidor guarda (1). Hay **dos semánticas** descoordinadas. rafi debe tener **una única
  fuente de verdad** (el servidor) y reflejar el resaltado a partir del valor persistido difundido.
- **Sin reversión ni tope:** no hay forma de quitar prioridad, y el incremento del cliente no tiene tope
  (`+= 1` ilimitado). rafi debe definir **alternar (marcar/desmarcar)** o una escala acotada (1/2/3 con
  tope), según RN-6.
- **Orden de cola no implementado en el servidor:** el origen sólo **resalta** (color), no garantiza
  reordenar las colas de estación por prioridad. rafi debe ordenar las vistas por `prioridad` +
  antigüedad (RN-3) y difundir el pedido actualizado (RF-PED-007) para refrescar todas las estaciones.
- **Auditoría ausente:** el cambio no registra quién ni cuándo. rafi debe auditar autor y timestamp
  (RN-5).
- **Generalización:** el resaltado y el orden aplican a cualquier **estación** de preparación
  configurable (vista filtrada del pipeline de etapas), no a una terminal fija de un rubro; la escala de
  prioridad (1/2/3) es un dato del origen, configurable en rafi.
