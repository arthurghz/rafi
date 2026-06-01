# RF-COC-003: Estaciones de preparación (vistas por estación)

| Campo | Valor |
|-------|-------|
| **Módulo** | Preparación / Cocina |
| **Estado en origen** | ✅ Real |
| **Origen legado** | KIT `main.py` (~771–790): variable de modo de terminal (`MODE`) que define qué tramo del pipeline ve y avanza cada display; reutilizada para filtrar el tablero y para decidir a qué etapa promueve la acción de avance (`change_kitchen`) |
| **Prioridad** | Alta |
| **Depende de** | RF-COC-001 (tablero de comandas), RF-COC-002 (avance por etapas), RF-PED-003 (máquina de estados), RF-PED-007 (tiempo real), RF-CFG-001 (parámetros de la terminal), RF-USR-001 (sesión) |

## 1. Propósito
Permitir que **una misma data de pedidos en preparación** se muestre y opere desde **varias terminales
especializadas** ("estaciones"), donde cada estación ve sólo las etapas del pipeline que le competen y
sólo puede avanzar pedidos dentro de su tramo. Así, equipos distintos del flujo de producción trabajan
en paralelo sobre el mismo flujo sin estorbarse.

## 2. Actores
- **Operario de preparación (estación):** trabaja en una estación concreta; ve los pedidos de su tramo
  y los avanza a la siguiente etapa cuando los termina.
- **Administrador:** configura qué etapas atiende cada estación.
- **Sistema:** filtra el tablero según la estación, restringe las transiciones permitidas y difunde el
  avance al resto de las terminales en tiempo real (RF-PED-007).

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-1..4.)

## 3. Historias de usuario
- **Como** operario de una estación **quiero** ver sólo los pedidos que están en las etapas que me
  tocan **para** no distraerme con trabajo de otras estaciones.
- **Como** operario **quiero** que el botón de avanzar mueva el pedido a la etapa siguiente de mi tramo
  **para** pasar el trabajo a la estación siguiente sin ambigüedad.
- **Como** administrador **quiero** definir qué etapas atiende cada estación **para** adaptar el tablero
  a cómo trabaja realmente mi negocio (una sola estación, dos, o varias).

## 4. Comportamiento funcional
Cada terminal de preparación se inicia con una **identidad de estación** (parámetro de la terminal,
RF-CFG-001). La estación determina dos cosas: **qué se ve** y **qué se puede avanzar**.

1. **Carga del tablero (vista filtrada):**
   - La terminal pide los pedidos en preparación (`get_kitchen`, RF-COC-001) — **la misma fuente de
     datos para todas las estaciones**.
   - El sistema (o la propia terminal) **filtra** los pedidos cuya **etapa actual** (`estado_cocina`)
     pertenezca al **conjunto de etapas asignadas a la estación**.
   - Resultado: dos estaciones distintas miran el mismo conjunto de pedidos pero **proyectan tramos
     diferentes** del pipeline (vista, no copia).

2. **Avance dentro del tramo:**
   - Cuando el operario marca un pedido como terminado en su estación, se dispara el avance de etapa
     (`change_kitchen`, RF-COC-002): el pedido pasa a la **siguiente etapa** del pipeline.
   - Si esa etapa siguiente pertenece a **otra** estación, el pedido **desaparece** de la vista actual y
     **aparece** en la vista de la estación responsable de esa etapa (al difundirse el cambio, RF-PED-007).
   - Cada transición registra su timestamp por etapa (`*Time`), base de RF-COC-005 (RN-EST-3).

3. **Difusión:** todo avance se propaga a todas las terminales conectadas, de modo que el tablero de
   cada estación se mantiene coherente sin recargar (RF-PED-007).

4. **Configuración de estaciones:** un negocio puede operar con:
   - **Una sola estación** que ve y avanza todo el pipeline (caso mínimo), o
   - **Varias estaciones**, cada una dueña de un tramo contiguo de etapas (caso del origen: dos
     terminales para dos tramos del pipeline).
   La asignación etapa→estación es **dato de configuración**, no código.

> En el origen esto se resolvía con una variable de modo de terminal (`MODE`) con dos valores fijos
> (cada uno atado a un tramo del pipeline de un rubro). rafi lo generaliza a **estaciones configurables**:
> cada estación declara su conjunto de etapas y N puede ser 1, 2 o más.

## 5. Reglas de negocio
- **RN-1:** Una **estación** es una vista filtrada sobre la misma data de pedidos en preparación; **no**
  duplica ni mantiene su propia copia de pedidos.
- **RN-2:** Cada estación tiene asignado un **conjunto de etapas** del pipeline configurable (RF-COC-002,
  RN-EST-2). El tablero de la estación muestra **sólo** los pedidos cuya etapa actual está en ese conjunto.
- **RN-3:** Una estación **sólo** puede avanzar pedidos que estén en alguna de sus etapas asignadas; no
  puede operar pedidos de etapas ajenas (la acción de avance está acotada a su tramo).
- **RN-4:** El avance siempre promueve a la **etapa siguiente del pipeline** (RN-EST-2, secuencial); el
  pedido cambia de estación cuando esa etapa siguiente pertenece a otra estación.
- **RN-5:** El conjunto de etapas por estación es **dato de configuración** (no un valor cableado por
  rubro). El sistema debe soportar de **1 a N** estaciones cubriendo el pipeline sin solapamientos
  obligatorios; idealmente la unión de las estaciones cubre todas las etapas operables.
- **RN-6:** La identidad de estación se fija en los **parámetros de la terminal** (RF-CFG-001); cambiar
  de estación reconfigura el filtro y el alcance de avance, no la data.
- **RN-7:** Todo avance hecho en una estación se **difunde** a las demás terminales (RF-PED-007); la
  coherencia entre vistas es responsabilidad del servidor, no de cada terminal.
- **RN-8:** Qué se resalta, cuenta o imprime en cada tablero depende de **atributos de la categoría o del
  producto** (RN-CAT-1/2), no de números mágicos de tipo ni del rubro.

## 6. Datos y entidades
Lee: **Pedido** (`Pedidos`) en preparación, en particular su **etapa de preparación** (`estado_cocina`)
para filtrar, y sus **marcas de tiempo por etapa** (`*Time`). Escribe (vía RF-COC-002): el avance de
`estado_cocina` y el timestamp de la transición. Lee el **catálogo** para presentar el contenido de cada
ítem (`Detallespedido.contenido`, `tipo`/categoría). Ver `referencia/modelo-de-dominio.md`.

Configuración propia de esta funcionalidad (en rafi, dato administrable): **definición de estaciones** =
`{ estación: [etapas del pipeline] }`, más la **estación activa** de cada terminal (RF-CFG-001). No
introduce entidades de pedido nuevas: opera sobre las estructuras vivas de preparación (`kitchen_data`).

## 7. Estados y transiciones
No define estados propios: **proyecta** y **avanza** la dimensión de etapa de preparación
(`estado_cocina`) de la máquina de estados transversal (RN-EST-1..6). La estación delimita **qué subconjunto
de transiciones** de etapa puede ejecutar un operario:
- El avance respeta la secuencia del pipeline (RN-EST-2).
- Una transición que cruza el límite entre dos estaciones es el mecanismo de **traspaso** de un tramo al
  siguiente (handoff): sale de una vista y entra en otra.
- No hay transiciones inversas en el flujo normal (RN-EST-6).

## 8. Casos borde y manejo de errores
- **Terminal sin estación configurada:** debe asumirse un comportamiento seguro (p. ej. estación "todo
  el pipeline" o bloqueo con aviso), nunca un tramo arbitrario por defecto.
- **Etapa huérfana (sin estación asignada):** si una etapa del pipeline no pertenece a ninguna estación,
  esos pedidos no serían visibles en ninguna terminal; la configuración debe advertirlo/impedirlo.
- **Solape de etapas entre estaciones:** un mismo pedido podría verse en dos estaciones; debe permitirse
  de forma explícita y definir quién puede avanzarlo, o evitarse por validación de configuración.
- **Avance de un pedido fuera del tramo:** rechazar (RN-3); la UI no debería siquiera ofrecer la acción.
- **Desconexión / reconexión:** al reconectar, la terminal recarga la data completa (`get_kitchen`) y
  vuelve a aplicar su filtro; no debe perder ni duplicar pedidos (RF-PED-007).
- **Cambio de pipeline en caliente:** si se reconfiguran las etapas o las estaciones, las terminales
  deben recomputar su filtro sin reiniciarse.

## 9. Criterios de aceptación
- [ ] DADO un pedido cuya etapa actual está en el tramo de la estación A, CUANDO se carga el tablero de A,
      ENTONCES el pedido aparece en A.
- [ ] DADO ese mismo pedido, CUANDO se mira el tablero de la estación B (otro tramo), ENTONCES el pedido
      **no** aparece en B (misma data, vista filtrada distinta).
- [ ] DADO un pedido en la última etapa del tramo de A, CUANDO el operario de A lo avanza, ENTONCES pasa a
      la etapa siguiente, **desaparece** de A y **aparece** en la estación responsable de esa etapa, sin
      recargar manualmente.
- [ ] DADO un pedido en una etapa que no pertenece a la estación, ENTONCES esa estación no puede avanzarlo.
- [ ] DADO un negocio configurado con **una sola** estación, ENTONCES esa estación ve y avanza todo el
      pipeline.
- [ ] DADO un negocio con **dos o más** estaciones, ENTONCES la unión de sus vistas cubre el pipeline y
      cada avance que cruza un límite traspasa el pedido a la estación siguiente.
- [ ] DADO un avance hecho en una estación, ENTONCES se refleja en todas las terminales conectadas
      (RF-PED-007) y registra el timestamp de la etapa (RN-EST-3).

## 10. Fuera de alcance
- Render del tablero, agrupación y resaltado → RF-COC-001.
- Lógica de avance de etapa y secuencia del pipeline → RF-COC-002.
- Definición/edición del pipeline de etapas en sí → RF-CFG / RF-COC-002.
- Alertas sonoras de nuevas solicitudes → RF-COC-004.
- Medición y reportes de tiempos por etapa → RF-COC-005.
- Impresión de comanda → RF-COC-006.
- Liberación a reparto y estado general → RF-PED-003, módulo Entrega (RF-DEL-*).

## 11. Notas de migración / diferencias con el origen
- **Modo de terminal cableado → estaciones configurables.** El origen usaba una variable de modo
  (`MODE`) con **dos** valores fijos, cada uno representando un tramo del pipeline de un rubro concreto;
  el filtro del tablero y el destino del avance estaban decididos por ese entero. En rafi esto debe ser
  **configuración**: cada estación declara su conjunto de etapas, y el número de estaciones es libre
  (1..N). No cablear "dos modos".
- **Filtro y avance derivados de la misma fuente.** Conviene que el **servidor** sea la autoridad del
  filtrado y de qué transiciones permite cada estación (hoy parte de esa lógica vive en el cliente KIT);
  así se evita que dos terminales con builds distintos discrepen sobre qué ve cada una.
- **Etapas atadas al rubro.** Los nombres de tramo del origen (y su número) reflejaban un proceso de
  producción específico; rafi los reemplaza por etapas y estaciones genéricas (RN-EST-2, RN-CAT-1/2).
- **Validación de cobertura.** El origen no validaba que los modos cubrieran todo el pipeline ni que no
  se solaparan; rafi debería validar la configuración (sin etapas huérfanas, solapes explícitos) para
  no "esconder" pedidos.
- **Mismo data, vista filtrada (a conservar).** El principio bueno del origen —no duplicar pedidos por
  terminal, sino proyectar la misma data— se mantiene tal cual; sólo se generaliza la regla de filtrado.
