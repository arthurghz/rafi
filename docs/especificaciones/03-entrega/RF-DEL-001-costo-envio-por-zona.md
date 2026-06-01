# RF-DEL-001: Cálculo de costo de envío por zona (punto-en-polígono)

| Campo | Valor |
|-------|-------|
| **Módulo** | Entrega y Logística |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SRV `libs/functions.py` función `delivery_cost(ubi)` (parsea `lat,lon` con regex y recorre las zonas); SRV `libs/polygonin/pointInside.py` función `is_inside_postgis(polygon, point)` (prueba punto-en-polígono por número de cruces); datos de zonas en `src/files/delivery_cost.json` (por zona: `costo`, `color`, `coordenadas`). Copia paralela en SYS `libs/functions.py` + `libs/polygonin/` + `src/files/delivery_cost.json`, usada por la vista de mapa de SYS `main.py`. Consumo de la ubicación del pedido en SRV `Server.py` (acción `new_p`, campo `ubicacion_maps`) |
| **Prioridad** | Alta |
| **Depende de** | RF-DEL-002 (gestión de zonas de cobertura), RF-DEL-008 (captura de ubicación), RF-PED-001 (creación de pedido que consume el costo) |

## 1. Propósito
Determinar automáticamente cuánto cobrar por el envío a domicilio de un pedido a partir de las
coordenadas del cliente: el sistema ubica en qué **zona de cobertura** cae el punto y devuelve la
**tarifa** de esa zona. Evita que el cajero memorice o calcule a mano el precio del reparto y mantiene
tarifas consistentes por geografía.

## 2. Actores
- **Sistema**: actor principal. Recibe unas coordenadas y devuelve una tarifa; no requiere
  interacción humana.
- **Cajero/Vendedor**: dispara el cálculo de forma indirecta al cargar una entrega a domicilio con
  ubicación (RF-PED-001).
- **Administrador**: define y mantiene las zonas y sus tarifas (RF-DEL-002), insumo de este cálculo.
- **Servicio / Bot**: cuando un pedido entra por mensajería con ubicación, el costo puede resolverse
  con la misma función (RF-WA-002).

(Ver roles en `referencia/reglas-de-negocio-transversales.md`.)

## 3. Historias de usuario
- **Como** cajero **quiero** que el costo de envío se calcule solo a partir de la ubicación del
  cliente **para** cobrar la tarifa correcta sin consultar un listado de zonas.
- **Como** administrador **quiero** que las tarifas dependan de zonas geográficas configurables
  **para** ajustar precios por distancia sin tocar código.
- **Como** dueño del negocio **quiero** una respuesta clara cuando la ubicación no cae en ninguna zona
  **para** no perder la venta por falta de cobertura tabulada.

## 4. Comportamiento funcional
Flujo principal (resolución de la tarifa de envío de un punto):

1. La función recibe la ubicación del cliente como un texto que contiene `lat,lon` (el campo
   `ubicacion_maps` del pedido; ver `referencia/modelo-de-dominio.md`).
2. **Extracción de coordenadas:** se extraen dos números decimales (latitud y longitud) del texto
   recibido (en el origen, con una expresión regular que ignora cualquier texto sobrante).
3. **Carga de zonas:** se lee el conjunto de **zonas de cobertura** configuradas. En el origen viven
   en un archivo de datos (`delivery_cost.json`); cada zona tiene un **polígono** (lista de vértices
   `coordenadas`), una **tarifa** (`costo`) y una etiqueta de **color** (sólo para visualización en
   mapa). En rafi son datos de configuración administrables (RF-DEL-002, RN-DEL-3).
4. **Recorrido de zonas:** se itera el conjunto completo de zonas.
5. **Prueba punto-en-polígono:** para cada zona se evalúa si el punto del cliente está **dentro** del
   polígono, contando los cruces del contorno (RN-2).
6. **Resultado:** se obtiene la **tarifa de cada zona** que contiene el punto. El consumidor resuelve
   una única tarifa a partir de las coincidencias (RN-3): tarifa de la zona que contiene el punto
   (RN-DEL-1); ante varias zonas, se elige por orden/prioridad (RN-5); si no hay coincidencias, se
   aplica la política de "sin cobertura" (RN-4, RN-DEL-2).
7. El costo resuelto se suma al total del pedido cuando la modalidad es entrega a domicilio
   (RF-PED-001, RN-3 de esa spec). Esta función **sólo calcula**: no persiste ni cobra.

Variantes:
- **Uso en back-office:** la misma definición de zonas se usa para colorear y previsualizar el costo
  sobre el mapa al editar zonas (SYS `main.py`); el alta/edición de polígonos y tarifas no es parte de
  este cálculo → RF-DEL-002.

## 5. Reglas de negocio
- **RN-1:** La entrada es una ubicación que contiene `lat,lon`; se extraen dos decimales (lat, lon)
  ignorando texto adicional. Si no hay dos números parseables, el cálculo no puede ejecutarse (sección 8).
- **RN-2:** La pertenencia punto-en-polígono se resuelve por **conteo de cruces del contorno**
  (variante de número de cruces / ray-casting). Es el comportamiento de `is_inside_postgis` del
  origen, que además puede señalar el caso "sobre el borde".
- **RN-3:** El origen **recolecta la tarifa de TODAS las zonas que contienen el punto** (devuelve una
  lista). La resolución a una única tarifa NO está en esta función; debe definirse explícitamente en
  rafi: por orden/prioridad de zona (RN-5). En el origen las zonas se solapan deliberadamente (zonas
  "más" más grandes que contienen a las pequeñas), por lo que un punto suele caer en varias.
- **RN-4:** Si el punto **no cae en ninguna zona**, el origen devuelve una **lista vacía** (no hay
  tarifa por defecto). rafi debe definir la política de "sin cobertura": bloquear, pedir tarifa manual
  o aplicar una tarifa por defecto configurable (RN-DEL-2).
- **RN-5:** Cuando el punto cae en varias zonas solapadas, debe elegirse una de forma **determinista**
  (orden o prioridad de zona). El origen no resuelve el empate dentro de esta función (ver sección 11).
- **RN-6:** Cada zona aporta su **tarifa** (`costo`) al cálculo; la etiqueta de **color** es
  presentación (mapa/edición) y no influye en el costo.
- **RN-7:** La tarifa está en **Guaraníes (Gs)**, entero sin decimales.
- **RN-8:** El cálculo es **determinista y puro**: con las mismas zonas y el mismo punto siempre
  produce el mismo resultado; no escribe estado.

> Las zonas, sus polígonos, tarifas y la política de "sin cobertura" son **datos de configuración**:
> ver RN-DEL-1..3 en `referencia/reglas-de-negocio-transversales.md` y la administración en RF-DEL-002.
> **Datos de ejemplo del origen:** 15 zonas en `delivery_cost.json` con tarifas de **5.000, 7.000,
> 10.000, 12.000, 14.000 y 15.000 Gs**. Son sólo una carga inicial de muestra, no una regla del rubro.

## 6. Datos y entidades
- **Lee (entrada):** la ubicación del pedido `ubicacion_maps` (`lat,lon`) — ver **Pedido** en
  `referencia/modelo-de-dominio.md`.
- **Lee (configuración):** el conjunto de **Zonas de cobertura** (polígono `coordenadas` + tarifa
  `costo` + `color`) — gestionadas por RF-DEL-002; en el origen, `delivery_cost.json`.
- **Devuelve:** la(s) tarifa(s) en Gs de la(s) zona(s) que contienen el punto. No escribe entidades; el
  consumidor (RF-PED-001) resuelve la tarifa final y decide si la persiste como parte del total.

Estructura de una zona (genérica, derivada del origen): `{ costo (tarifa Gs), color, coordenadas:
[[lat,lon], …] (polígono) }`.

## 7. Estados y transiciones
No aplica: el cálculo no cambia estados del pedido. El costo resultante alimenta el total al crear o
editar el pedido (RF-PED-001 / RF-PED-004); las transiciones de estado del pedido las gobierna
RF-PED-003.

## 8. Casos borde y manejo de errores
- **Ubicación ausente o mal formada:** sin dos coordenadas parseables no hay cálculo (en el origen,
  un texto sin `lat,lon` rompe el desempaquetado del regex). rafi debe validar la entrada y exigir
  ubicación para entrega a domicilio (RF-PED-001, RN-5 de esa spec) o permitir tarifa manual.
- **Punto fuera de toda zona:** el origen devuelve lista vacía (RN-4); rafi debe aplicar una política
  explícita de "sin cobertura" (RN-DEL-2).
- **Punto en varias zonas solapadas:** el origen devuelve varias tarifas; rafi debe elegir una de
  forma determinista (RN-5).
- **Coordenadas invertidas (lon,lat):** el resultado sería incorrecto; validar el orden de los ejes
  en la captura (RF-DEL-008).
- **Polígono mal definido (pocos vértices / no cerrado):** la prueba geométrica puede dar falsos
  negativos; la validación de polígonos pertenece a RF-DEL-002.
- **Punto exactamente sobre un borde:** `is_inside_postgis` puede señalar el caso borde; rafi debería
  definir el criterio (incluir/excluir borde) para tarifas.
- **Archivo/fuente de zonas ausente o vacío:** todo punto cae en "sin zona"; conviene alertar de
  configuración faltante.

## 9. Criterios de aceptación
- [ ] DADO un punto `lat,lon` dentro de una zona de cobertura, CUANDO se calcula el costo, ENTONCES la
      tarifa resuelta es la **tarifa de esa zona** (RN-DEL-1).
- [ ] DADO un punto que no cae en ninguna zona, ENTONCES se aplica la **política de "sin cobertura"**
      configurada (bloquear / manual / tarifa por defecto) y no se inventa un costo (RN-4).
- [ ] DADO un punto que cae en dos o más zonas solapadas, ENTONCES la tarifa resuelta es la de la zona
      elegida por **orden/prioridad determinista** (RN-5).
- [ ] DADO una ubicación con texto adicional o espacios (p. ej. `"casa azul -27.33, -55.86"`),
      ENTONCES se extraen las coordenadas y se calcula correctamente (RN-1).
- [ ] DADO un pedido de entrega a domicilio con ubicación válida, ENTONCES el total del pedido incluye
      la tarifa resuelta por este cálculo (integración con RF-PED-001).
- [ ] DADO el mismo punto y las mismas zonas, CUANDO se calcula dos veces, ENTONCES el resultado es el
      mismo (cálculo puro, RN-8).
- [ ] DADO un costo resuelto, ENTONCES es un entero en Guaraníes sin decimales (RN-7).

## 10. Fuera de alcance
- Alta/edición/borrado de zonas, polígonos y tarifas → RF-DEL-002.
- Captura y validación de la ubicación del cliente (mapa, enlace) → RF-DEL-008.
- Suma del costo al total y persistencia del pedido → RF-PED-001 / RF-PED-004.
- Ruteo, distancia real o tiempo de viaje (no hay ruteo en el origen) → fuera del producto actual.
- Estimación de demora / ETA → RF-DEL-007.

## 11. Notas de migración / diferencias con el origen
- **Devuelve una lista, no una tarifa:** `delivery_cost` recolecta el `costo` de **todas** las zonas
  que contienen el punto y devuelve la lista sin resolver. Como las zonas del origen se solapan a
  propósito, un punto suele caer en varias. rafi debe **resolver una única tarifa de forma
  determinista** (orden/prioridad de zona, RN-5), idealmente dentro de la misma función.
- **No hay tarifa por defecto:** si el punto no cae en ninguna zona, el origen devuelve **lista
  vacía** (no un `5000` de respaldo). rafi debe definir explícitamente la política de "sin cobertura"
  como configuración (RN-DEL-2): bloquear, tarifa manual o tarifa por defecto.
- **Entrada frágil:** la extracción por regex desempaqueta exactamente dos números; un texto sin
  `lat,lon` o con un solo número provoca un error en tiempo de ejecución. rafi debe validar la entrada
  y devolver un resultado controlado.
- **Ruta de archivo relativa y cableada:** `open("./src/files/delivery_cost.json")` depende del
  directorio de trabajo y de un archivo plano. rafi debe leer las zonas de una **fuente de datos
  administrable**, no de un JSON relativo.
- **Duplicación de geometría y datos:** el algoritmo punto-en-polígono (`libs/polygonin/`), la función
  `delivery_cost` y el archivo `delivery_cost.json` están **duplicados** entre el servidor (SRV) y el
  back-office (SYS). rafi debería tener **una sola fuente de verdad** de zonas y una única
  implementación del cálculo, consumida por ambos.
- **Sin proyección métrica:** la prueba se hace directamente sobre lat/lon en grados (no hay
  proyección UTM). Es aceptable a escala de una ciudad, pero rafi debería documentar la suposición y,
  para multi-localidad (RN-DEL-3), validar que la geometría sigue siendo correcta.
- **Código muerto en el módulo geométrico:** `pointInside.py` arrastra varias implementaciones
  alternativas (`wn_PnPoly`, `cn_PnPoly`, `isPointInPath`, `is_inside_sm`) que no se usan; sólo se
  invoca `is_inside_postgis`. Conviene quedarse con una única implementación probada.
- **Validación de polígonos:** la prueba asume polígonos bien formados; con polígonos vacíos o de un
  solo vértice puede dar resultados erróneos. Validar polígonos al configurarlos (RF-DEL-002).
- **Sin ruteo real:** el costo es puramente geográfico por zona, no por distancia/tiempo. Mantenerlo
  así para rafi salvo decisión de producto; un ETA/ruteo sería funcionalidad nueva (RF-DEL-007).
