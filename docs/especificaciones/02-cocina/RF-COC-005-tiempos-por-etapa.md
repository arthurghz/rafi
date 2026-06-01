# RF-COC-005: Medición de tiempos por etapa

| Campo | Valor |
|-------|-------|
| **Módulo** | Preparación / Cocina |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SRV `Server.py` acción `change_kitchen` (registra el timestamp de cada transición en `kitchen_data`) y acción `get_kitchen` (devuelve los tiempos vivos); marcas genéricas `*Time` por etapa persistidas en el pedido (`repositorioTime`, `hornoTime`, `sobreHorno`, `salidaTime`, `entregaTime`). APP `Models/Pedido.dart` método `calcularTiempoDeEstadoPedido` (calcula el tiempo transcurrido por etapa, con manejo de cruce de medianoche). KIT `libs/algorithms.py` / `pedidoTemplate.py` (presentación del tiempo en el tablero). |
| **Prioridad** | Media |
| **Depende de** | RF-COC-002 (avance por etapas), RF-PED-003 (ciclo de vida y estados), RF-COC-003 (estaciones), RF-PED-007 (sincronización en tiempo real), RF-PED-001 (hora de ingreso del pedido) |

## 1. Propósito
Capturar el instante en que cada pedido cruza cada etapa del pipeline de preparación para poder medir
cuánto tiempo permaneció en cada una y cuánto lleva en total. Provee la base de datos cruda para el
control operativo en vivo (resaltar pedidos demorados en el tablero) y para los reportes de
desempeño por etapa, por estación y por persona.

## 2. Actores
- **Sistema:** registra automáticamente el timestamp en cada transición de etapa y al ingresar el
  pedido. Actor principal (sin intervención humana).
- **Personal de preparación / Estación:** consume el tiempo transcurrido por etapa en el tablero
  (RF-COC-001/003) para priorizar.
- **Administrador:** consulta los tiempos acumulados como insumo de reportes operativos (módulo
  Reportes, RF-REP-*).

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-*.)

## 3. Historias de usuario
- **Como** personal de preparación **quiero** ver cuánto tiempo lleva cada pedido en su etapa actual
  **para** atender primero a los que más esperaron.
- **Como** administrador **quiero** conocer cuánto demora en promedio cada etapa **para** detectar
  cuellos de botella y dimensionar al equipo.
- **Como** sistema **quiero** sellar la hora exacta de cada transición **para** que los tiempos sean
  exactos y auditables sin que nadie deba cargarlos a mano.

## 4. Comportamiento funcional
La medición es un efecto colateral del avance por etapas (RF-COC-002); no es una acción que el
usuario dispare por separado.

1. **Marca de ingreso.** Al crearse el pedido (RF-PED-001) se registra su hora de ingreso (`tiempo`,
   `HH:MM:SS`). Esta marca es el origen del cronómetro de la primera etapa.
2. **Marca por transición.** Cada vez que un pedido avanza a la siguiente etapa del pipeline
   (RF-COC-002), el sistema sella el timestamp de esa transición (`HH:MM:SS`) en una **marca de
   tiempo por etapa** asociada al pedido. En el origen son campos genéricos por posición de etapa
   (`repositorioTime`, `hornoTime`, `sobreHorno`, `salidaTime`, `entregaTime`); en rafi son **una
   marca por cada etapa del pipeline configurado** (RN-EST-2, RN-CAT-2), no campos cableados.
3. **Tiempo vivo por etapa.** Mientras el pedido está en una etapa, el tiempo transcurrido en esa
   etapa = ahora − (marca de la etapa anterior, o la hora de ingreso si es la primera). Este valor se
   recalcula al vuelo para mostrarse en el tablero y resaltar demoras.
4. **Tiempo por etapa cerrada.** Una vez que el pedido dejó una etapa, la duración de esa etapa =
   marca de la etapa siguiente − marca de la etapa anterior (o ingreso). Queda fija.
5. **Tiempo total.** Tiempo total en preparación = marca de la última etapa alcanzada (o ahora si
   sigue abierto) − hora de ingreso.
6. **Difusión en vivo.** Los tiempos forman parte del estado vivo de preparación que el servidor
   devuelve al consultar el tablero y que se difunde por tiempo real (RF-PED-007): cualquier
   terminal/estación ve el mismo cronómetro.
7. **Persistencia.** Las marcas se guardan junto al pedido, de modo que los tiempos sobreviven a
   reconexiones y quedan disponibles para reportes posteriores aun cerrada la jornada.

Variante — **cruce de medianoche:** las marcas son horas del día (`HH:MM:SS`) sin fecha. Cuando una
etapa empieza antes de medianoche y termina después, la resta directa daría un valor negativo; el
sistema detecta ese caso y suma 24 h para devolver la duración real (ver RN-4).

## 5. Reglas de negocio
- **RN-1:** Cada transición de etapa registra su timestamp en `HH:MM:SS` en la marca de la etapa
  correspondiente (corresponde a RN-EST-3). La marca de ingreso (`tiempo`) es el ancla de la primera
  etapa.
- **RN-2:** Hay **una marca de tiempo por etapa del pipeline configurado**; el número y nombre de las
  marcas se derivan del pipeline (RN-EST-2), no de un conjunto fijo por rubro. Las marcas genéricas
  del origen (`repositorioTime`, `hornoTime`, `sobreHorno`, `salidaTime`, `entregaTime`) se mapean a
  las etapas configuradas por posición.
- **RN-3:** Duración de una etapa = marca de la etapa posterior − marca de la etapa anterior (o
  ingreso para la primera). Tiempo en la etapa actual (abierta) = ahora − marca de la etapa anterior.
  Tiempo total = última marca (o ahora) − ingreso.
- **RN-4 (cruce de medianoche):** si una resta de horas da un resultado negativo, se le suma 24 h
  (86 400 s) para obtener la duración real. (Comportamiento real de `calcularTiempoDeEstadoPedido`.)
- **RN-5:** La marca se sella en el momento de la transición confirmada por el servidor (fuente de
  hora única), no en el reloj del cliente, para evitar discrepancias entre terminales.
- **RN-6:** Las marcas son monótonas dentro de un pedido: la marca de una etapa no puede ser anterior
  a la de una etapa previa (salvo cruce de medianoche, RN-4). Una corrección manual de etapa
  (RN-EST-6) reescribe la marca correspondiente.
- **RN-7:** El umbral a partir del cual el tablero considera un pedido "demorado" y lo resalta es
  **configurable** por etapa (no un número cableado); por defecto puede derivarse de la demora
  estimada por categoría (RF-DEL-007) o de un valor fijo de configuración.
- **RN-8:** Los tiempos son **datos de solo registro/lectura**: ningún actor los edita directamente;
  sólo cambian como consecuencia de transiciones de etapa.

## 6. Datos y entidades
Escribe/lee sobre **Pedido**: la hora de ingreso (`tiempo`) y las **marcas de tiempo por etapa**
(`repositorioTime`, `hornoTime`, `sobreHorno`, `salidaTime`, `entregaTime` en el origen → una marca
por etapa configurada en rafi). Ver `referencia/modelo-de-dominio.md` (entidad Pedido, fila "Marcas
de tiempo por etapa").

Estado vivo de la jornada: **Tiempos de preparación** (`kitchen_data` en el origen, en memoria/Redis)
— colección de timestamps de cada etapa por pedido, devuelta por la consulta del tablero. Formato de
cada marca: `HH:MM:SS`. Valor por defecto: ausente/vacío hasta que el pedido alcanza esa etapa.

No introduce entidades nuevas: reutiliza campos del Pedido y el estado vivo de preparación.

## 7. Estados y transiciones
Esta funcionalidad no cambia estados por sí misma: **observa** las transiciones de etapa
(`estado_cocina`) gobernadas por RF-COC-002/RF-PED-003 y, en cada una, escribe una marca de tiempo.
La secuencia de marcas refleja la máquina de estados transversal (RN-EST-1..6): primera marca al
nacer (etapa inicial), una marca por cada avance, y la última al alcanzar la etapa terminal /
despacho. Ver `referencia/reglas-de-negocio-transversales.md` §1.

## 8. Casos borde y manejo de errores
- **Cruce de medianoche:** resta negativa ⇒ sumar 24 h (RN-4). Sin esto, un pedido que cruza la
  medianoche mostraría tiempos negativos o absurdos (bug histórico mitigado en la app móvil).
- **Etapa saltada / avance múltiple:** si un pedido salta una etapa, las marcas intermedias quedan
  vacías; las duraciones deben calcularse contra la última marca **no vacía** anterior, no contra una
  posición fija.
- **Marca ausente para la etapa actual:** el tiempo vivo se ancla en la última marca disponible (o en
  la hora de ingreso si no hay ninguna).
- **Reloj/zona horaria:** todas las marcas usan la hora del servidor (RN-5); evita derivas entre
  terminales con relojes distintos. rafi debería persistir fecha+hora (no sólo `HH:MM:SS`) para
  eliminar de raíz el problema de medianoche (ver sección 11).
- **Reconexión:** al reconectarse una terminal, recibe el estado vivo de tiempos completo
  (RF-PED-007); no se pierden marcas ya selladas porque están persistidas en el pedido.
- **Corrección manual de etapa:** reescribe sólo la marca afectada (RN-6); no debe corromper las
  marcas de etapas no involucradas.
- **Cierre de jornada (RF-CFG-004):** al reiniciarse la numeración, los pedidos cerrados conservan sus
  marcas para los reportes; el estado vivo (`kitchen_data`) se limpia.

## 9. Criterios de aceptación
- [ ] DADO un pedido recién creado, CUANDO se registra, ENTONCES su hora de ingreso queda sellada y es
      el ancla de la primera etapa.
- [ ] DADO un pedido que avanza de una etapa a la siguiente, CUANDO el servidor confirma la
      transición, ENTONCES se sella una marca `HH:MM:SS` para esa etapa con la hora del servidor.
- [ ] DADO un pedido con dos marcas consecutivas, ENTONCES la duración de la etapa cerrada = marca
      posterior − marca anterior.
- [ ] DADO un pedido en su etapa actual, ENTONCES el tablero muestra ahora − última marca, y lo
      actualiza en vivo.
- [ ] DADO una etapa que empezó a las 23:50 y terminó a las 00:10, ENTONCES la duración calculada es
      20 minutos (no negativa), por la regla de medianoche (RN-4).
- [ ] DADO un pedido que superó el umbral configurado de su etapa, ENTONCES el tablero lo resalta como
      demorado (RN-7).
- [ ] DADO un pedido al que se le saltó una etapa, ENTONCES las duraciones se calculan contra la
      última marca no vacía y ninguna marca intermedia inventada.
- [ ] DADO un pipeline configurado con N etapas, ENTONCES existen N marcas posibles por pedido (no un
      conjunto fijo).
- [ ] DADO que ningún actor edita los tiempos manualmente, ENTONCES sólo cambian por transiciones de
      etapa o corrección de etapa (RN-8).

## 10. Fuera de alcance
- El avance entre etapas en sí → RF-COC-002.
- La definición del pipeline y de las estaciones → RF-COC-002/003 y RF-CFG.
- La estimación predictiva de demora/ETA (modelo ML) → RF-DEL-007.
- La presentación y resaltado en el tablero → RF-COC-001 (esta spec sólo provee el dato de tiempo y
  el umbral configurable).
- La agregación y visualización de reportes (promedios, percentiles por etapa/estación/persona) →
  módulo Reportes (RF-REP-*). Esta spec garantiza la **captura** del dato crudo.
- El reinicio de jornada → RF-CFG-004.

## 11. Notas de migración / diferencias con el origen
- **Sólo hora, sin fecha:** el origen guarda las marcas como `HH:MM:SS` sin fecha, lo que obliga al
  parche de medianoche (`calcularTiempoDeEstadoPedido` sumando 24 h, RN-4) y rompe ante pedidos que
  duran más de 24 h. rafi debería **persistir fecha+hora completas (timestamp absoluto / UTC)** y
  derivar las duraciones por resta directa, eliminando el caso borde de medianoche por diseño.
- **Marcas cableadas por rubro:** los campos `repositorioTime`, `hornoTime`, `sobreHorno`,
  `salidaTime`, `entregaTime` están atados a las etapas fijas de un rubro y son inconsistentes en
  nomenclatura (`sobreHorno` no lleva sufijo `Time`). rafi debe modelar **una colección de marcas
  indexada por etapa del pipeline configurable** (RN-2, RN-CAT-2), no una lista fija de columnas.
- **Doble fuente de verdad:** los tiempos vivían a la vez en el estado en memoria (`kitchen_data`,
  Redis) y en columnas del pedido, con riesgo de divergencia. rafi debería tener una única fuente
  persistente y derivar la vista viva de ella.
- **Hora del cliente vs servidor:** parte del cálculo se hacía en el cliente (app móvil), lo que
  introduce derivas de reloj entre terminales. Centralizar el sellado en el servidor (RN-5).
- **Umbral de "demorado" implícito:** el resaltado de pedidos lentos dependía de constantes en el
  cliente de cocina. Convertirlo en **configuración por etapa** (RN-7), idealmente alimentada por la
  estimación por categoría (RF-DEL-007).
- **Oportunidad de producto:** con marcas absolutas y por etapa configurable, rafi puede ofrecer
  reportes ricos (tiempo medio por etapa, por estación, por persona, por categoría de producto) que
  el origen no calculaba de forma estructurada (RF-REP-*).
