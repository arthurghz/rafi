# RF-COC-001: Display de pedidos en preparación (tablero de comandas)

| Campo | Valor |
|-------|-------|
| **Módulo** | Preparación / Cocina |
| **Estado en origen** | ✅ Real |
| **Origen legado** | KIT `main.py` (función organizadora del tablero, ~líneas 580-648: armado de la grilla y reparto de pedidos en celdas); KIT `minibox.py` `draw_pedido` (render de una comanda individual: cliente, ítems, observaciones, color por modalidad y prioridad) |
| **Prioridad** | Alta |
| **Depende de** | RF-PED-003 (estados), RF-PED-007 (tiempo real), RF-COC-002 (avance por etapas), RF-COC-003 (estaciones), RF-COC-004 (alertas), RF-PED-009 (prioridad), RF-MEN-001 (catálogo y categorías) |

## 1. Propósito
Mostrar, en una pantalla dedicada del área de producción, todos los pedidos que están en preparación,
presentados como comandas legibles a distancia, de modo que el personal vea de un vistazo qué hay que
preparar, para quién, con qué observaciones y con qué urgencia, sin tener que consultar papeles ni el
sistema de caja.

## 2. Actores
- **Personal de preparación / cocina**: lee el tablero para producir los pedidos. Actor principal.
- **Administrador**: configura el tablero (capacidad de la grilla, etapas/estación que muestra,
  colores) y lo supervisa.
- **Sistema**: recibe los pedidos vigentes y sus cambios en tiempo real (RF-PED-007), los ordena en la
  grilla y resuelve color, contenido y resaltado de cada comanda.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-*.)

## 3. Historias de usuario
- **Como** personal de preparación **quiero** ver todas las comandas activas en una sola pantalla
  **para** saber qué producir sin recurrir a papeles.
- **Como** personal de preparación **quiero** distinguir de un vistazo la modalidad (domicilio /
  retiro / consumo en el local) y los pedidos urgentes **para** priorizar correctamente.
- **Como** personal de preparación **quiero** leer las observaciones del pedido junto a sus ítems
  **para** preparar exactamente lo pedido.
- **Como** administrador **quiero** que el tablero se actualice solo cuando entra o cambia un pedido
  **para** no depender de recargas manuales.

## 4. Comportamiento funcional
Flujo principal (visualización del tablero):

1. La pantalla de preparación se abre en una estación (RF-COC-003) con sesión válida (RF-USR-001,
   RN-SES-4) y se suscribe al flujo de pedidos en tiempo real (RF-PED-007).
2. El sistema obtiene los pedidos **en preparación**: aquellos con `estado=1` (Vigente) cuya **etapa**
   (`estado_cocina`) está dentro del tramo del pipeline que esta estación atiende (RN-EST-2,
   RF-COC-003). Los pedidos ya despachados/finalizados (`estado` 2 o 3) no se muestran.
3. **Disposición en grilla:** las comandas se acomodan en una grilla de capacidad configurable. El
   sistema de origen usaba una grilla fija de 6×3 = **18** celdas; en rafi la capacidad (filas ×
   columnas) es **parámetro de configuración** (RN-3). Las comandas se llenan en orden (por ingreso /
   posición en cola) hasta la capacidad de la grilla.
4. **Render de cada comanda** (una celda = un pedido), con:
   - **Cliente:** nombre del pedido (`cliente`).
   - **Ítems:** lista de productos del pedido (`Detallespedido.contenido`), uno por línea, con su
     contenido ya **legible** (ver RN-5: limpieza de la codificación de fracciones y modificadores).
     La **categoría** del ítem (RN-CAT-1) decide qué se lista en el cuerpo de la comanda: en el origen
     sólo se mostraban los ítems de un tipo fijo (`tipo == 1`) y se omitían los demás; en rafi esto
     debe ser una **bandera de categoría** ("se muestra en comanda"), no un número mágico (RN-10,
     RN-CAT-2).
   - **Observaciones:** se muestran las notas del pedido. El origen **combina** la observación interna
     (`observacion_mostrador`) y la de entrega (`observacion_calle`) en un solo bloque visible para
     producción (RN-4).
5. **Color de la comanda:**
   - **Por modalidad** (`para`): cada modalidad (domicilio / retiro en local / consumo en el local)
     tiene un color distinto para identificarla a distancia (RN-6). La paleta es configurable
     (RF-CFG-002).
   - **Por prioridad** (`prioridad`): un pedido con `prioridad >= 2` (urgente) se **resalta** sobre el
     color de modalidad (RN-7). `prioridad = 1` es normal.
6. **Actualización en vivo:** ante un pedido nuevo, un cambio de etapa, de prioridad o una baja, el
   tablero se reorganiza sin recargar (RF-PED-007). Un pedido nuevo dispara además la alerta sonora
   (RF-COC-004).
7. Cuando un pedido sale del tramo de la estación (avanza de etapa, RF-COC-002) o se despacha
   (`estado=2`), desaparece de este tablero y libera su celda.

Variante — **desborde de capacidad:** si hay más pedidos en preparación que celdas, ver RN-3 y
sección 8 (los excedentes esperan turno / se paginan según configuración).

## 5. Reglas de negocio
- **RN-1:** El tablero muestra únicamente pedidos **en preparación**: `estado=1` (Vigente) y `estado_cocina`
  dentro del tramo de etapas que la estación atiende (RN-EST-2, RF-COC-003). No muestra `estado` 2/3.
- **RN-2:** El orden de las comandas sigue el orden de la cola de preparación (ingreso / posición en
  el pipeline); los urgentes se resaltan pero el orden base es por cola (la priorización fina es
  RF-PED-009 / RF-COC-002).
- **RN-3:** La capacidad de la grilla (filas × columnas) es **configurable**. Valor de ejemplo del
  origen: **6×3 = 18** celdas; es sólo dato de carga inicial, no una regla del producto. Si los
  pedidos superan la capacidad, el comportamiento de desborde (esperar turno o paginar) es
  configurable.
- **RN-4:** Las **observaciones** mostradas combinan la nota interna (`observacion_mostrador`) y la de
  entrega (`observacion_calle`) en un único bloque legible para producción.
- **RN-5:** El **contenido** de cada ítem se muestra ya legible: se limpia la codificación de origen
  del campo `contenido`. En el origen, la limpieza recorría el texto y **ocultaba** el tramo que iba
  desde el separador de **fracciones** (`/`) hasta el separador de **modificadores/adicionales**
  (`#`), de modo que en la comanda no se mostraran ni los delimitadores crudos ni la segunda fracción
  detallada. En rafi esto se traduce a texto humano (p. ej. "fracción A + fracción B" y "con
  <modificador>"). (Ver codificación en `referencia/modelo-de-dominio.md`; en rafi conviene render
  estructurado, sección 11.)
- **RN-6:** El **color de fondo** de la comanda se determina por la **modalidad** (`para`). Cada
  modalidad tiene un color; la paleta es configurable (RF-CFG-002).
- **RN-7:** Un pedido con `prioridad >= 2` se **resalta** (color/contorno de urgencia) por encima del
  color de modalidad. `prioridad = 1` = normal. El umbral de resaltado es ≥2.
- **RN-8:** El tablero es **de sólo lectura para visualización**; el avance de etapa y otras acciones
  se gobiernan en RF-COC-002. (Si la misma pantalla ofrece tocar para avanzar, esa acción pertenece a
  RF-COC-002, no a esta RF.)
- **RN-9:** El tablero refleja en tiempo real altas, cambios de etapa, cambios de prioridad y bajas de
  pedidos (RF-PED-007); no requiere recarga manual.
- **RN-10:** Qué ítems se listan en el cuerpo de la comanda y cuáles se resaltan/invierten lo decide
  un **atributo de la categoría/producto** ("se muestra en comanda", "se resalta"), no un código fijo
  de tipo. (El origen mostraba sólo `tipo == 1` y resaltaba/invertía `tipo == 2`; RN-CAT-2.)
- **RN-11:** Un pedido tomado por otra estación (en el origen, `estado_cocina == 2`, "bloqueado")
  puede mostrarse con un **indicador visual** (en el origen, un candado) para señalar que ya está en
  manos de otra etapa/estación. El indicador es informativo, no una acción (RF-COC-002/003).

## 6. Datos y entidades
**Lee** (no escribe) **Pedido** y sus **Ítems**. Ver `referencia/modelo-de-dominio.md`.

Campos de **Pedido** consumidos: `cliente` (nombre a mostrar), `para` (modalidad → color, RN-6),
`prioridad` (resaltado, RN-7), `estado` y `estado_cocina` (filtro de visibilidad, RN-1),
`observacion_mostrador` + `observacion_calle` (bloque de notas, RN-4), `id_pedidos` (identificación de
la celda).

Campos de **Ítem** (`Detallespedido`) consumidos: `contenido` (texto del producto, con limpieza
RN-5), `tipo` → **categoría** del producto (RN-CAT-1, para agrupar/ordenar, opcional).

Configuración leída: capacidad de grilla (RN-3), paleta de colores por modalidad y de urgencia
(RF-CFG-002), tramo de etapas de la estación (RF-COC-003).

## 7. Estados y transiciones
Esta funcionalidad **no cambia estados**: es una vista. Reacciona a los estados que gobiernan
RF-PED-003 (`estado`) y RF-COC-002 (`estado_cocina`). Un pedido aparece al entrar a una etapa del
tramo de la estación (RN-EST-1/2) y desaparece al avanzar fuera de ese tramo o al despacharse
(`estado=2`, RN-EST-5). Ver máquina de estados transversal (RN-EST-1..6).

## 8. Casos borde y manejo de errores
- **Más pedidos que celdas:** según RN-3, los excedentes esperan turno o se paginan; nunca se
  descartan ni se ocultan urgentes de forma silenciosa.
- **Pedido sin observaciones:** se muestra la comanda sin el bloque de notas (no se muestra texto
  vacío ni delimitadores).
- **Contenido con codificación cruda inesperada** (`/` o `##` mal formados): el render debe degradar a
  texto legible sin romper la celda (RN-5).
- **Modalidad o prioridad ausentes / fuera de rango:** usar color por defecto y tratar `prioridad`
  ausente como 1 (normal).
- **Pérdida de conexión en tiempo real:** la pantalla debe indicar estado de conexión y
  reconciliar el tablero al reconectar (no quedar mostrando comandas obsoletas) — ver RF-PED-007.
- **Cambio de etapa concurrente:** si un pedido avanza mientras se renderiza, el tablero se reordena
  según el último estado recibido (RN-9); no debe mostrar la misma comanda duplicada en dos celdas.
- **Nombre o ítems muy largos:** la celda debe truncar/ajustar manteniendo legibilidad a distancia.

## 9. Criterios de aceptación
- [ ] DADO un pedido con `estado=1` cuya etapa pertenece al tramo de la estación, CUANDO se abre el
      tablero, ENTONCES aparece una comanda con su cliente, ítems y observaciones.
- [ ] DADO un pedido a domicilio y otro de consumo en el local, ENTONCES sus comandas se muestran con
      **colores de fondo distintos** según modalidad (RN-6).
- [ ] DADO un pedido con `prioridad >= 2`, ENTONCES su comanda se **resalta** por encima del color de
      modalidad (RN-7); con `prioridad = 1`, no.
- [ ] DADO un ítem cuyo `contenido` trae el separador de fracciones (`/`) o de modificadores (`##`),
      ENTONCES la comanda lo muestra como texto legible, sin delimitadores crudos (RN-5).
- [ ] DADO un pedido con observación interna y observación de entrega, ENTONCES ambas se muestran
      combinadas en el bloque de notas (RN-4).
- [ ] DADO el ingreso de un pedido nuevo, ENTONCES aparece en el tablero sin recargar y dispara la
      alerta (RF-COC-004, RN-9).
- [ ] DADO que un pedido avanza fuera del tramo de la estación o se despacha (`estado=2`), ENTONCES su
      comanda desaparece y libera la celda.
- [ ] DADO una capacidad de grilla configurada en N celdas, ENTONCES se muestran hasta N comandas y el
      excedente se gestiona según la política de desborde configurada (RN-3).
- [ ] DADO un pedido finalizado o en tránsito (`estado` 2/3), ENTONCES **no** aparece en el tablero
      (RN-1).
- [ ] DADO un producto de una categoría marcada como "se muestra en comanda" y otro de una categoría
      que no lo está, ENTONCES sólo el primero se lista en el cuerpo de la comanda (RN-10).
- [ ] DADO un pedido ya tomado por otra estación, ENTONCES su comanda muestra el indicador de
      bloqueado (RN-11).

## 10. Fuera de alcance
- Avance de etapas / tocar la comanda para marcarla lista → RF-COC-002.
- Definición de qué etapas atiende cada estación y filtrado por estación → RF-COC-003.
- Alertas sonoras y aviso de nuevas solicitudes → RF-COC-004.
- Medición de tiempos por etapa → RF-COC-005.
- Impresión de la comanda en papel (ESC/POS) → RF-COC-006.
- Cambio de prioridad → RF-PED-009. Sincronización tiempo real (transporte) → RF-PED-007.
- Definición de modalidades, categorías y colores → RF-CFG-002 / RF-MEN-001.

## 11. Notas de migración / diferencias con el origen
- **Grilla fija atada al rubro:** el origen cableaba 6×3 = 18 celdas en el cliente de preparación
  (`main.py`); en rafi la capacidad debe ser **configuración** (RN-3) y, idealmente, responsiva al
  tamaño de pantalla.
- **Acoplamiento a un rubro en `draw_pedido` / `get_items`:** el render del origen filtraba los ítems
  por un entero fijo (`get_items` sólo listaba `tipo == 1`; el ticket invertía `tipo == 2`) y ataba
  los colores a modalidades y etapas de un rubro puntual. En rafi: color por **modalidad** y
  **prioridad** (genéricos), y la decisión de qué ítems se muestran/resaltan por **atributos de
  categoría configurable** (RN-10, RN-CAT-1/2), nunca por números mágicos de tipo.
- **Bandera `just_ten` muerta:** `get_color()` consultaba un flag `just_ten` (siempre `False`) que
  forzaba el color de prioridad; es código muerto del origen, descartar en rafi.
- **Codificación de contenido por strings:** mostrar el ítem requería parsear `/` (fracciones) y `##`
  (modificadores) del campo `contenido`. En rafi conviene **render estructurado** a partir del modelo
  (producto + variante + fracciones + modificadores) en lugar de limpiar strings delimitados
  (`referencia/modelo-de-dominio.md`).
- **Observaciones combinadas en la vista:** la combinación de `observacion_mostrador` +
  `observacion_calle` ocurría en la capa de presentación; en rafi conviene que la vista decida qué
  notas son relevantes para producción (la interna) vs. para reparto (la de entrega), permitiendo
  separarlas por estación.
- **Lógica de visibilidad en el cliente:** el origen decidía qué pedidos mostrar leyendo estados
  cableados; en rafi el filtro (estado + tramo de etapas de la estación) debe derivarse del pipeline y
  la estación configurados (RN-EST-2, RF-COC-002/003), no de constantes en el cliente.
- **Desborde de la grilla:** el origen, al ser de capacidad fija, no tenía política clara para más de
  18 pedidos. rafi debe definir explícitamente paginación o cola (RN-3) para no ocultar comandas.
