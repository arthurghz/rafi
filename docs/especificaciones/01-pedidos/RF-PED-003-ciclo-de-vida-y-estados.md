# RF-PED-003: Ciclo de vida y máquina de estados del pedido

| Campo | Valor |
|-------|-------|
| **Módulo** | Pedidos |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SRV `models.py:41-42` (campos `estado` con valores 1–3 y `estado_cocina` = posición en el pipeline de preparación); SRV `Server.py` acciones `state_change` (líneas 652–671, fija `estado`+`estado_cocina` en lote), `change_kitchen` (líneas 673–691, avanza sólo `estado_cocina` y sella tiempo vía `update_kitchen_data`), `delivery_p` (líneas ~923–1020, despacho con guardas reales), `update_kitchen_data` (líneas 1145–1164, sella `KITCHEN_DATA[id][ESTADOS[estado_cocina]]`) |
| **Prioridad** | Alta |
| **Depende de** | RF-PED-001 (creación), RF-PED-007 (tiempo real), RF-COC-002 (avance por etapas), RF-COC-003 (estaciones), RF-COC-005 (tiempos por etapa), RF-DEL-004 (asignación a reparto), RF-PED-008 (vino a buscar), RF-USR-002 (permisos) |

## 1. Propósito
Definir el **ciclo de vida canónico de un pedido**: las dos dimensiones de estado (estado general y
etapa de preparación), sus transiciones permitidas y los registros de tiempo que cada transición
genera. Es la especificación de referencia de estados; las demás funcionalidades del módulo Pedidos y
Preparación se apoyan en ella en lugar de redefinir transiciones.

## 2. Actores
- **Área de preparación / Estaciones:** hacen avanzar la **etapa de preparación** (`estado_cocina`).
- **Cajero/Vendedor y Repartidor:** disparan el cambio del **estado general** (`estado`) al despachar
  o completar un pedido.
- **Administrador:** puede forzar correcciones de estado (incluidas inversas) con permiso.
- **Sistema:** fija el estado inicial al crear, valida transiciones, sella la marca de tiempo de cada
  transición y difunde el cambio a todas las terminales (RF-PED-007).

(Ver roles en `referencia/reglas-de-negocio-transversales.md`.)

## 3. Historias de usuario
- **Como** operario de una estación **quiero** marcar que un pedido avanzó de etapa **para** que las
  demás estaciones y el tablero vean su progreso en tiempo real.
- **Como** repartidor/cajero **quiero** marcar un pedido como despachado y luego como finalizado
  **para** sacarlo del flujo activo y registrar su cierre.
- **Como** administrador **quiero** corregir un estado mal avanzado **para** reparar errores
  operativos sin recrear el pedido.
- **Como** negocio **quiero** que cada paso quede sellado con su hora **para** medir tiempos de
  preparación y entrega (RF-COC-005).

## 4. Comportamiento funcional

Un pedido tiene **dos dimensiones de estado independientes pero coordinadas**:

1. **Estado general** (`estado`): posición macro en el ciclo de vida — Vigente, En tránsito,
   Finalizado (ver RN-EST en `referencia/reglas-de-negocio-transversales.md`, sección 1.1).
2. **Etapa de preparación** (`estado_cocina`): posición dentro del **pipeline de preparación
   configurable** del negocio (sección 1.2 de reglas transversales). El pipeline es una **secuencia
   ordenada de etapas definida por cada negocio**; no hay etapas fijas por rubro.

**Flujo principal del ciclo de vida:**

1. **Inicio (creación, RF-PED-001).** El pedido nace con `estado=1` (Vigente) y en la **primera
   etapa** del pipeline (`estado_cocina` = primera posición). Ver RN-1 / RN-EST-1.
2. **Avance de etapa de preparación.** Cada vez que una estación termina su tramo, el pedido avanza a
   la **siguiente etapa** del pipeline (acción legado `change_kitchen`). El avance es **secuencial**
   por el orden configurado (RN-EST-2). Cada avance **sella la marca de tiempo** de esa transición
   (RN-EST-3, RN-4). Las estaciones (RF-COC-003) son vistas filtradas: cada una atiende los tramos del
   pipeline que le correspondan.
3. **Listo para despacho.** Cuando el pedido alcanza la etapa marcada como "listo para despacho" y su
   modalidad es entrega a domicilio, queda habilitado para liberarse a reparto (RN-EST-4). Si la
   modalidad es retiro o consumo en local, "listo" equivale a fin de la preparación. En el origen esta
   guarda existe **sólo en el despacho** (`delivery_p`): rechaza el despacho si el pedido aún no está
   listo o si ya fue entregado (ver RN-5, RN-11).
4. **Despacho (estado general).** Al asignarse a reparto / salir a la calle (acción legado `delivery_p`,
   en coordinación con RF-DEL-004), el **estado general pasa a `estado=2`** (En tránsito), la etapa
   salta a la posición de "despacho" del pipeline y se sella la marca de tiempo de salida (RN-EST-5,
   RN-4).
5. **Finalización.** Al completarse la entrega o el retiro, el **estado general pasa a `estado=3`**
   (Finalizado) y se sella la marca de tiempo de entrega (RN-EST-5). El pedido sale del flujo activo.

**Variantes:**
- **Retiro en local / "vino a buscar" (RF-PED-008):** el cierre no pasa por reparto; el pedido se
  finaliza directamente cuando el cliente retira.
- **Corrección manual:** un administrador puede mover el estado/etapa en sentido inverso o saltado,
  sólo con permiso (RN-EST-6, RN-7). El flujo normal **no** contempla transiciones inversas.
- **Difusión:** todo cambio de `estado` o `estado_cocina` se difunde a las terminales (preparación,
  reparto, móvil, back-office) sin recargar (RF-PED-007).

## 5. Reglas de negocio
- **RN-1:** Un pedido nuevo arranca con `estado=1` y en la **primera etapa** del pipeline configurado
  (= RN-EST-1).
- **RN-2:** Las **dos dimensiones son independientes:** `estado` (general) y `estado_cocina` (etapa).
  En el origen conviven tres mecanismos: `change_kitchen` avanza **sólo** la etapa (y sella tiempo);
  `state_change` fija **ambos** valores a la vez para un **lote** de pedidos sin guardas; `delivery_p`
  hace el despacho con guardas. Coordinación: el paso de `estado` a 2/3 ocurre en/después de alcanzar
  la etapa de "listo para despacho" (RN-EST-4/5).
- **RN-3:** El avance de **etapa de preparación** es **secuencial** según el pipeline configurado:
  desde la posición N a la posición N+1 (= RN-EST-2). No se cablean números de etapa por rubro: las
  etapas son **dato de configuración** (ver RF-CFG, RF-COC-002).
- **RN-4:** El avance de etapa (`change_kitchen`) y el despacho (`delivery_p`) **sellan la marca de
  tiempo** de la etapa alcanzada. En el origen el sellado se hace en una estructura viva
  (`KITCHEN_DATA[id][ESTADOS[estado_cocina]]`), mapeando la posición de etapa a un nombre de campo de
  tiempo atado al rubro (`repositorioTime`, `hornoTime`, `sobreHorno`, `salidaTime`, `entregaTime`).
  En rafi son **timestamps genéricos por etapa del pipeline** (= RN-EST-3) y son la base de los
  reportes de tiempos (RF-COC-005). **Nota del origen:** `state_change` cambia el estado **sin** sellar
  tiempo; sólo `change_kitchen`/`delivery_p` sellan.
- **RN-5:** Un pedido sólo puede liberarse a reparto cuando alcanzó la etapa marcada como "listo para
  despacho" **y** su modalidad es entrega a domicilio (= RN-EST-4). En el origen, `delivery_p` rechaza
  el despacho si el pedido aún no está listo (en el ejemplo de 6 etapas, `estado_cocina != 4`).
- **RN-6:** **Despacho ⇒ `estado=2`; finalización ⇒ `estado=3`** (= RN-EST-5). La finalización retira
  el pedido del flujo activo.
- **RN-7:** El flujo normal **no** contempla transiciones inversas; sólo correcciones manuales con
  permiso de administrador (= RN-EST-6). Ver RF-USR-002. (En el origen `state_change` no valida esto:
  escribe cualquier par `estado`/`estado_cocina` que reciba — deuda a corregir, ver §11.)
- **RN-8:** Toda transición (de `estado` o de `estado_cocina`) se **difunde en tiempo real** a todas
  las terminales (RF-PED-007) y va acompañada de `user` + `token` (RN-SES-4).
- **RN-9:** La **prioridad** (`prioridad`) del pedido es ortogonal al estado: no es una transición de
  la máquina, sino un atributo que afecta el resaltado/orden (ver RF-PED-009). Un cambio de prioridad
  no altera ni `estado` ni `estado_cocina`.
- **RN-10:** El cambio de estado general puede aplicarse a un **lote** de pedidos en una sola
  operación (el origen acepta una lista de `id_pedidos` en `state_change`). El resultado se difunde
  para todos los pedidos afectados.
- **RN-11:** Despachar un pedido ya finalizado (`estado=3`) se **rechaza** (guarda real de
  `delivery_p`); la operación no re-sella tiempos ni reabre el pedido (idempotencia del cierre).

> La tabla canónica de valores y transiciones **no se duplica aquí**: ver
> `referencia/reglas-de-negocio-transversales.md` §1 (RN-EST-1..6) para estado general,
> pipeline de etapas y transiciones.

## 6. Datos y entidades
Lee y escribe la entidad **Pedido** (ver `referencia/modelo-de-dominio.md`). Campos involucrados:
- `estado` (int): estado general; valores 1 (Vigente), 2 (En tránsito), 3 (Finalizado).
- `estado_cocina` (int): posición en el pipeline de preparación configurable.
- Marcas de tiempo por etapa: en el origen se guardan en la estructura viva `KITCHEN_DATA`
  (`KITCHEN_DATA[id][ESTADOS[estado_cocina]]`), con nombres atados al rubro (`repositorioTime`,
  `hornoTime`, `sobreHorno`, `salidaTime`, `entregaTime`) → timestamps **genéricos por etapa** en rafi,
  formato `HH:MM:SS`.
- `asignado` (FK Usuario): repartidor, se relaciona con el paso a `estado=2` (vía RF-DEL-004).
- `busca` (bool): cierre por retiro directo (RF-PED-008).

No modifica el catálogo ni los ítems. Sólo lee `para` (modalidad) para decidir RN-5.

## 7. Estados y transiciones
Esta es la spec canónica de estados. La máquina completa (valores, nombres y transiciones permitidas)
está en `referencia/reglas-de-negocio-transversales.md` §1, **RN-EST-1..6**. Resumen de transiciones
gobernadas aquí:

- **Estado general:** `1 → 2` (despacho), `2 → 3` (entrega), y `1 → 3` directo en retiro/consumo en
  local (sin pasar por reparto). Inversas: sólo corrección manual con permiso (RN-EST-6 / RN-7).
- **Etapa de preparación:** `N → N+1` secuencial sobre el pipeline configurado (RF-COC-002), cada
  paso sellando su timestamp. La cantidad y nombres de etapas son **configurables** (el origen usaba 6
  etapas a modo de ejemplo).

El detalle del avance por etapas y su UI vive en RF-COC-002; aquí se fija la regla de la máquina.

## 8. Casos borde y manejo de errores
- **Avance fuera de orden:** intentar saltar de la etapa N a N+2 en el flujo normal se rechaza; sólo
  un administrador con permiso puede forzarlo (RN-7). *(En el origen no hay esta guarda: `state_change`
  escribe el valor recibido sin validar — rafi debe agregarla, §11.)*
- **Despacho prematuro:** intentar pasar a `estado=2` antes de la etapa "listo para despacho" o con
  modalidad no-domicilio se bloquea (RN-5; guarda real de `delivery_p`).
- **Despacho de un pedido ya entregado:** se rechaza (RN-11; guarda real de `delivery_p`).
- **Doble avance concurrente:** dos estaciones que avanzan el mismo pedido a la vez deben converger en
  un único estado consistente (la transición debe ser idempotente respecto del destino y resolverse
  de forma determinista); el resultado difundido es uno solo (RN-8).
- **Transición inversa accidental:** sin permiso de administrador, se rechaza (RN-7).
- **Finalizar un pedido ya finalizado:** operación idempotente; no genera segundo cierre ni re-sella
  el timestamp de entrega (RN-11).
- **Cambio de estado en lote parcialmente fallido:** si uno de los `id_pedidos` del lote no existe o
  falla, la operación no debe dejar el lote a medias sin reportarlo (en el origen el lote se procesa
  en bucle con commit por ítem; rafi debe definir atomicidad o reporte por pedido).
- **Desconexión durante la transición:** la difusión en tiempo real puede perderse; al reconectar, la
  terminal debe reconciliar el estado real del pedido (RF-PED-007), no asumir el último visto.
- **Pedido sin etapa "listo para despacho" configurada:** el pipeline debe garantizar al menos una
  etapa terminal; si no, RN-5 no puede evaluarse (validación de configuración, RF-COC-002).

## 9. Criterios de aceptación
- [ ] DADO un pedido recién creado, ENTONCES su `estado=1` y su `estado_cocina` es la primera etapa
      del pipeline configurado (RN-1 / RN-EST-1).
- [ ] DADO un pedido en la etapa N, CUANDO una estación lo avanza, ENTONCES pasa a la etapa N+1 y se
      sella la marca de tiempo de esa transición (RN-3 / RN-4).
- [ ] DADO un intento de avanzar saltando etapas en el flujo normal, ENTONCES el sistema lo rechaza
      (RN-3 / RN-7).
- [ ] DADO un pedido a domicilio que alcanzó la etapa "listo para despacho", CUANDO se asigna a
      reparto, ENTONCES `estado=2` y se sella la hora de salida (RN-5 / RN-6).
- [ ] DADO un pedido en `estado=2`, CUANDO se completa la entrega, ENTONCES `estado=3` y se sella la
      hora de entrega (RN-6).
- [ ] DADO un pedido de retiro/consumo en local, CUANDO el cliente retira, ENTONCES pasa a `estado=3`
      sin pasar por `estado=2` (RN-6 / RF-PED-008).
- [ ] DADO un intento de pasar a `estado=2` sin alcanzar "listo para despacho" o con modalidad no
      domicilio, ENTONCES el sistema lo bloquea (RN-5).
- [ ] DADO un pedido ya en `estado=3`, CUANDO se intenta despacharlo, ENTONCES el sistema lo rechaza
      sin re-sellar tiempos (RN-11).
- [ ] DADO un avance de etapa (`change_kitchen`), ENTONCES se sella la marca de tiempo de esa etapa,
      mientras que un cambio por `state_change` cambia el estado sin sellar tiempo (RN-4).
- [ ] DADO un lote de pedidos, CUANDO se les aplica un cambio de estado general, ENTONCES todos quedan
      en el nuevo estado y el cambio se difunde para cada uno (RN-10).
- [ ] DADO cualquier cambio de `estado` o `estado_cocina`, ENTONCES se difunde a todas las terminales
      sin recargar (RN-8 / RF-PED-007).
- [ ] DADO un administrador con permiso, CUANDO corrige un estado en sentido inverso, ENTONCES la
      transición se permite y queda registrada (RN-7).
- [ ] DADO un cambio de prioridad, ENTONCES `estado` y `estado_cocina` permanecen inalterados (RN-9).

## 10. Fuera de alcance
- Creación y estado inicial del pedido → RF-PED-001 (esta spec sólo fija la regla de arranque).
- UI y operativa del avance por etapas y del tablero → RF-COC-001 / RF-COC-002.
- Definición de estaciones y sus tramos del pipeline → RF-COC-003.
- Cálculo y reporte de los tiempos sellados → RF-COC-005.
- Asignación de repartidor / lotes que disparan el despacho → RF-DEL-003 / RF-DEL-004.
- Cambio de prioridad → RF-PED-009.
- Configuración del pipeline de etapas → RF-CFG / RF-COC-002.
- Sincronización/transporte en tiempo real → RF-PED-007.

## 11. Notas de migración / diferencias con el origen
- **Tres caminos para cambiar de estado en el origen, con guardas inconsistentes.** `change_kitchen`
  avanza la etapa y sella tiempo; `state_change` fija `estado` **y** `estado_cocina` a la vez para un
  **lote** de pedidos **sin ninguna validación** (escribe lo que reciba); `delivery_p` es el único que
  valida (no despachar si ya entregado o si aún no está listo). rafi debe **unificar la máquina de
  estados en el dominio** con guardas consistentes para todos los caminos, no dispersas.
- **Sin validación de transición en `state_change`:** el servidor confía en el valor que envía el
  cliente. rafi debe **validar "N → N+1"** y los saltos `estado` 1→2→3 en el servidor, y rechazar lo
  no autorizado.
- **Valores y etapas cableados por rubro:** el despacho codifica literalmente `estado=2` y
  `estado_cocina=5` (la "5.ª etapa" de un pipeline de 6 fijo), y los timestamps se guardan bajo nombres
  de campo atados al rubro (`repositorioTime`, `hornoTime`, `sobreHorno`, `salidaTime`, `entregaTime`)
  vía el mapeo `ESTADOS[estado_cocina]`. rafi debe modelar el **pipeline como dato de configuración**,
  referir las etapas por su rol ("listo para despacho", "entregado") y usar **timestamps genéricos por
  etapa**, eliminando los números/nombres mágicos (RN-3 / RN-4, RN-CAT-2).
- **`state_change` no sella tiempos:** sólo `change_kitchen`/`delivery_p` lo hacen, por lo que las
  correcciones de estado por esa vía dejan huecos en los reportes de tiempo. rafi debe sellar (o marcar
  como corrección) toda transición relevante.
- **Transiciones inversas sin protección ni auditoría:** el origen no chequea rol en estos handlers.
  rafi debe exigir **permiso de administrador** para correcciones inversas y **dejar traza** del cambio
  (auditoría hoy inexistente).
- **Estado vivo fuera de la base:** las marcas de tiempo se guardan en `KITCHEN_DATA` (estructura viva,
  en Redis) y no en la fila del pedido; rafi debe decidir la persistencia única de la verdad de
  tiempos para que reportes y reinicios sean consistentes (ver RF-CFG-004 cierre de jornada).
- **Concurrencia:** el origen no resuelve avances concurrentes del mismo pedido desde dos terminales
  (commit por ítem en bucle); rafi debe hacer la transición determinista e idempotente respecto del
  destino.
- **Reconciliación tras desconexión:** la sincronización del origen asume entrega de eventos; rafi
  debe reconciliar el estado real al reconectar en vez de confiar en el último evento visto.
