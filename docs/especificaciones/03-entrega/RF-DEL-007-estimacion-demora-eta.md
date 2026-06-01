# RF-DEL-007: Estimación de demora / ETA

| Campo | Valor |
|-------|-------|
| **Módulo** | Entrega y Logística |
| **Estado en origen** | 🟡 Parcial |
| **Origen legado** | SRV `TAI/tai_use.py` (clase `TAI`, carga modelo Keras de `TAI/TAI2/saved_model.pb` + `get_prediction_tai2`), `Server.py:TAI_start/TAI_async` (hilo daemon que cada `time.sleep(30)` cuenta pedidos por etapa y rellena `DEMORA_PEDIDO[1..5]` por categoría), `Server.py:276,1123` (`metadata.demora`); APP `lib/providers/socket_provider.dart` (`response_dict['metadata']['demora']['1']` → `demoraTime`), `lib/screens/home_screen.dart` (presentación). El **artefacto de inferencia** está en el repo, pero el **código y dataset de entrenamiento no**. |
| **Prioridad** | Media |
| **Depende de** | RF-PED-003 (estados y etapas), RF-COC-002 (avance por etapas), RF-COC-005 (medición de tiempos por etapa), RF-PED-007 (sincronización en tiempo real), RF-MEN-001 (categorías de producto) |

## 1. Propósito
Estimar y publicar de forma continua el **tiempo de espera (demora / ETA)** que un nuevo pedido puede
esperar antes de estar listo, en función de la carga actual del negocio (cuántos pedidos hay en cada
etapa de preparación) y de la **categoría** del producto. Sirve para informar al personal de toma de
pedidos y al cliente final un tiempo realista, sin que nadie lo calcule a mano.

## 2. Actores
- **Sistema (estimador):** proceso de fondo que periódicamente recalcula la demora y la difunde.
- **Cajero/Vendedor:** ve la demora estimada al tomar un pedido y la comunica al cliente.
- **Cliente final (indirecto):** recibe la demora informada como expectativa de espera.
- **Administrador:** configura el estimador (intervalo, categorías estimadas, modo/parametrización).

(Ver roles en `referencia/reglas-de-negocio-transversales.md` §2.)

## 3. Historias de usuario
- **Como** cajero **quiero** ver una demora estimada actualizada **para** decirle al cliente cuánto
  esperará sin adivinar.
- **Como** cliente **quiero** conocer una espera realista **para** decidir si confirmo el pedido.
- **Como** administrador **quiero** que la estimación se ajuste a la carga real del momento **para**
  no prometer tiempos que no se cumplen en horas pico.

## 4. Comportamiento funcional
Flujo principal (estimación continua, no a pedido):

1. **Disparo periódico.** Un proceso de fondo se ejecuta en un intervalo fijo (en el origen, cada
   ~30 s, RN-2) mientras el servidor está activo.
2. **Lectura de carga actual.** En cada ciclo el estimador mide el **estado vivo de la jornada**:
   cuántos pedidos hay en cada **etapa del pipeline de preparación** (RN-EST-1..3) y, según la
   parametrización, cuántos por **categoría de producto** (RN-CAT-1).
3. **Inferencia.** Con esos conteos como **entrada (features)**, más un índice de **categoría** de
   producto, el estimador produce una **demora en minutos** (RN-1). En el origen la inferencia la
   realiza un **modelo de aprendizaje automático** (red Keras/TensorFlow) previamente entrenado
   (RN-5); el artefacto se carga al iniciar el proceso, pero el entrenamiento que lo generó no está en
   el repositorio (ver §11).
4. **Resultado por categoría.** El estimador invoca la inferencia una vez por cada categoría
   estimada (en el origen, índices 1..5 fijos por rubro) y arma un mapa
   `{categoría: demora}`. La salida es una demora **por categoría de producto** (no un único número
   global ni un valor atado a un rubro): cada categoría puede tener su propia espera según su carga
   (RN-3). El número y la identidad de las categorías estimadas deben ser configurables (no índices
   cableados, RN-CAT-2).
5. **Publicación / difusión.** La demora calculada se publica en el **sobre de tiempo real** bajo
   `metadata.demora` y se difunde a las terminales conectadas junto con las actualizaciones de
   pedidos (RF-PED-007). No se persiste como dato histórico (RN-6).
6. **Consumo en cliente.** La app móvil lee la demora de la categoría que le interesa
   (`metadata.demora[<categoría>]`) y la muestra redondeada a minutos en su pantalla principal (campo
   `demoraTime`); la pantalla de toma de pedido puede mostrar la demora vigente para informar al
   cliente.
7. **Ausencia de modelo o de datos.** Si el modelo no está disponible o no hay datos suficientes, el
   sistema no debe romper el flujo de tiempo real: la demora se omite o cae a un valor por defecto
   (RN-7, ver §8).

Variante — **estimación al confirmar un pedido nuevo:** el valor difundido es el último calculado por
el ciclo periódico; el flujo no recalcula sincrónicamente por cada pedido (la estimación es
ambiental, no transaccional).

## 5. Reglas de negocio
- **RN-1:** La demora se expresa en **minutos** (entero), como tiempo estimado de espera.
- **RN-2:** El estimador corre de forma **periódica** en segundo plano; el intervalo es
  **configurable** (valor de ejemplo del origen: ~30 segundos).
- **RN-3:** La estimación se produce **por categoría de producto** (RN-CAT-1), no como un único valor
  global ni atado a ningún rubro. Las categorías estimadas son configurables (RN-CAT-2).
- **RN-4:** Las **entradas** del estimador son los **conteos de ítems agrupados por tramo del
  pipeline de preparación** (en el origen: una primera etapa vs. las etapas intermedias siguientes,
  RN-EST-1..3) más un índice de **categoría** — es decir, una foto de la **carga actual** del negocio,
  no datos del cliente ni del pedido individual. (En el origen el conteo sólo sumaba ítems de **una**
  categoría; ver §11.)
- **RN-5:** En el origen la función de estimación es un **modelo de ML entrenado** que se carga al
  iniciar el proceso; rafi puede reemplazarlo por una heurística (ver §11) manteniendo el mismo
  contrato de entradas/salidas.
- **RN-6:** La demora es un valor **efímero de tiempo real**: se difunde bajo `metadata.demora`
  (RF-PED-007) y **no** se almacena como histórico. (Los tiempos reales por etapa, que sí se
  persisten, son RF-COC-005, no esta funcionalidad.)
- **RN-7:** Si no hay modelo, datos o el cálculo falla, la difusión de pedidos **no** debe
  bloquearse: la demora se omite o usa un valor por defecto/última estimación válida.
- **RN-8:** El estimador es **solo lectura** sobre el estado de pedidos: no cambia estados ni etapas
  (RF-PED-003 / RF-COC-002).

## 6. Datos y entidades
**Lee (entrada):** el estado vivo de la jornada — conteo de **Pedidos** agrupados por
**etapa de preparación** (`estado_cocina`) y por **categoría** del ítem (`tipo` → categoría
configurable). Ver `referencia/modelo-de-dominio.md` (Pedido, Ítem de pedido, estructuras operativas).

**Escribe (salida):** un valor de **demora** (minutos por categoría) en el campo de metadatos de
tiempo real `metadata.demora`. No crea ni modifica entidades persistentes.

**Artefacto externo no versionado:** el **modelo entrenado** (pesos/serialización) que `tai_use.py`
carga. Formato y origen del entrenamiento no documentados en el repositorio (ver §11).

Campos consumidos por el cliente: APP `home_screen.demoraTime` (presentación de la demora).

## 7. Estados y transiciones
No aplica como máquina de estados propia: esta funcionalidad **no** cambia el `estado` ni la etapa de
preparación de ningún pedido. **Observa** las etapas del pipeline (RN-EST-1..3) como entrada. La
única "transición" es la actualización del valor difundido `metadata.demora` en cada ciclo periódico.

## 8. Casos borde y manejo de errores
- **Modelo ausente** (caso real del origen: el modelo entrenado no está en el repo): el estimador no
  puede inferir → debe degradar con gracia (omitir `metadata.demora` o usar valor por defecto, RN-7),
  nunca tumbar la difusión de pedidos (RF-PED-007).
- **Sin pedidos en curso:** carga cero → demora mínima/por defecto, no error ni negativo.
- **Categoría sin datos:** si una categoría no tiene pedidos o no fue entrenada, su demora se omite o
  cae al valor por defecto en lugar de devolver basura.
- **Hora pico / carga atípica:** la estimación debe seguir acotada a un rango razonable; valores
  absurdos (negativos o desmedidos) se deben recortar/validar antes de difundir.
- **Falla del hilo periódico:** si el ciclo se detiene, el último valor difundido queda obsoleto; el
  sistema debería marcar antigüedad o reintentar (en el origen no hay tal salvaguarda).
- **Cliente sin el campo:** si una terminal no entiende `metadata.demora`, debe ignorarlo sin error.
- **Desfase de reloj/intervalo:** el intervalo es orientativo; no se garantiza exactitud de 30 s.

## 9. Criterios de aceptación
- [ ] DADO el servidor activo, CUANDO transcurre el intervalo configurado, ENTONCES el estimador
      recalcula y difunde una demora actualizada en `metadata.demora` (RN-2, RN-6).
- [ ] DADO un aumento de pedidos en las etapas de preparación, ENTONCES la demora estimada para las
      categorías afectadas **aumenta** respecto del ciclo anterior (RN-3, RN-4).
- [ ] DADO que existen varias categorías de producto con distinta carga, ENTONCES la salida contiene
      una demora **por categoría** y no un único valor global (RN-3).
- [ ] DADO un cliente móvil conectado, CUANDO llega `metadata.demora`, ENTONCES la pantalla principal
      muestra el tiempo de espera (`demoraTime`) sin recargar.
- [ ] DADO que el modelo de estimación no está disponible, ENTONCES la difusión de pedidos
      (RF-PED-007) sigue funcionando y la demora se omite o usa el valor por defecto (RN-7).
- [ ] DADO un escenario sin pedidos en curso, ENTONCES la demora difundida es no negativa y acotada
      (RN-7, casos borde).
- [ ] DADO que el estimador corre, ENTONCES **no** modifica el `estado` ni la etapa de ningún pedido
      (RN-8).

## 10. Fuera de alcance
- **Persistencia y reporte de tiempos reales por etapa** → RF-COC-005 (esto es estimación, no
  medición histórica).
- **Avance de etapas / cambio de estado** → RF-PED-003, RF-COC-002.
- **Transporte y formato del canal de tiempo real** → RF-PED-007.
- **Cálculo de costo o zona de envío** → RF-DEL-001 / RF-DEL-002 (la demora es de preparación, no de
  ruteo de reparto; no hay estimación de tiempo de viaje).
- **Entrenamiento del modelo de ML** (recolección de dataset, features, validación): no existe en el
  origen; es decisión de producto/datos para rafi (ver §11).
- **Aviso de demora al cliente por mensajería** → relacionado con RF-WA-004.

## 11. Notas de migración / diferencias con el origen
- **Hueco principal — modelo no versionado:** en el origen `TAI/tai_use.py` carga e infiere con un
  modelo de ML **entrenado fuera del repositorio**; sin ese artefacto la estimación no es
  reproducible. rafi debe decidir entre: (a) un **modelo reentrenado** con dataset propio y artefacto
  versionado/documentado, o (b) una **heurística determinística** (p. ej. demora base por categoría +
  incremento por cantidad de pedidos por etapa). La opción (b) es más simple, auditable y suficiente
  para la mayoría de los negocios; el contrato de entradas (conteos por etapa/categoría) y salida
  (minutos por categoría) se mantiene igual (RN-4, RN-1).
- **Conteo sesgado a una sola categoría (bug real):** aunque el origen publica una demora por cada
  categoría 1..5, las **entradas** de carga sólo cuentan los ítems de **una** categoría fija (los de
  `tipo == 1`); los demás índices reciben los mismos conteos cambiando sólo el primer feature. rafi
  debe contar la carga por la categoría correspondiente (o por una carga global coherente), no
  reutilizar el conteo de una única categoría.
- **Bucketing de etapas cableado:** el origen mapea a mano la etapa 1 a un "tramo" y las etapas 2/3 a
  otro, ignorando el resto del pipeline; rafi debe derivar los tramos del **pipeline configurable**
  (RN-EST) en lugar de comparar contra números de etapa fijos.
- **Generalización de rubro:** el origen estimaba la demora atada a tipos de producto de un rubro
  puntual; rafi la modela **por categoría de producto configurable** (RN-CAT-1/2) y sobre un
  **pipeline de etapas configurable** (RN-EST), sin números mágicos de tipo ni etapas cableadas.
- **Acoplamiento al transporte:** la demora viaja "colgada" del sobre de tiempo real
  (`metadata.demora`). En rafi conviene tratarla como un **dato de dominio** con su propio contrato y
  no como un anexo del protocolo de pedidos, para poder versionarla y testearla aislada de
  RF-PED-007.
- **Resiliencia:** el origen no degrada con gracia si el modelo o los datos faltan; rafi debe
  garantizar que la ausencia de estimación **nunca** rompa la difusión de pedidos (RN-7) y considerar
  marcar la **antigüedad** del último valor cuando el hilo periódico se detiene.
- **Sin estimación de tiempo de viaje:** pese a estar en el módulo de Entrega, el origen sólo estima
  demora de **preparación**; no hay ETA de reparto (ruteo/tráfico). Una ETA de entrega completa sería
  funcionalidad nueva.
- **Eficiencia:** recomputar cada ~30 s con consultas de conteo puede ser barato o caro según el
  volumen; conviene basar el cálculo en el **estado vivo** ya disponible en memoria (estructuras
  operativas de la jornada) en lugar de reconsultar la base en cada ciclo.
