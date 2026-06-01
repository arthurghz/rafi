# RF-DEL-002: Gestión de zonas de cobertura (polígonos y tarifas)

| Campo | Valor |
|-------|-------|
| **Módulo** | Entrega y Logística |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SRV `libs/functions.py` función `delivery_cost(ubi)`; archivo de datos `src/files/delivery_cost.json` (mapa `zona → {costo, color, coordenadas[]}`); `libs/polygonin/pointInside.py` función `is_inside_postgis(polygon, point)` (winding/crossing number). (SYS `sglg-system/libs/functions.py` duplica `delivery_cost`.) |
| **Prioridad** | Alta |
| **Depende de** | RF-DEL-001 (cálculo de costo de envío), RF-CFG-001 (parámetros/entorno) |

## 1. Propósito
Definir y mantener las **zonas de cobertura** de entrega a domicilio del negocio: áreas geográficas
(polígonos) con su **tarifa de envío** y un **color** de identificación visual. Estas zonas son el
insumo maestro que consume el cálculo de costo de envío (RF-DEL-001) para resolver, dada la ubicación
del cliente, si está dentro de cobertura y cuánto cuesta el envío.

## 2. Actores
- **Administrador del negocio**: crea, edita, activa/desactiva y elimina zonas; dibuja/ajusta
  polígonos y fija tarifas (rol con permiso de configuración, ver RN-ROL en
  `referencia/reglas-de-negocio-transversales.md`).
- **Sistema**: evalúa la pertenencia de un punto `(lat, lng)` a las zonas y devuelve tarifa, color y
  nombre de zona.
- **Cajero/Vendedor** y **Cliente** (vía canales de pedido): consumidores **indirectos** — reciben la
  tarifa resuelta a partir de estas zonas, no las editan (ver RF-DEL-001, RF-PED-001).

## 3. Historias de usuario
- **Como** administrador **quiero** dibujar el área de reparto sobre un mapa y asignarle una tarifa
  **para** cobrar el envío correcto según la distancia, sin tocar archivos ni código.
- **Como** administrador **quiero** definir varias zonas con distinto precio y color **para**
  diferenciar cercanas de lejanas y verlas en el mapa.
- **Como** administrador con varias localidades **quiero** mantener zonas por localidad **para**
  operar en más de una ciudad desde la misma instalación.
- **Como** cajero **quiero** que el sistema resuelva la zona automáticamente **para** no estimar el
  costo de envío a mano.

## 4. Comportamiento funcional

**Administración de zonas (lo que rafi debe ofrecer; en el origen se hacía editando el archivo a mano):**

1. El administrador abre la gestión de zonas de cobertura y selecciona la **localidad** de trabajo.
2. El sistema lista las zonas existentes con **nombre**, **tarifa** (Gs), **color** y estado
   (activa/inactiva), y las superpone sobre un mapa.
3. Crea una zona nueva: ingresa **nombre**, dibuja el **polígono** marcando vértices `(lat, lng)`
   sobre el mapa, asigna un **color** y define la **tarifa** en Guaraníes (Gs).
4. El sistema valida el polígono (mínimo 3 vértices, sin auto-intersección) y la tarifa (entero ≥ 0).
5. Al guardar, persiste la zona y la deja **activa**.
6. Puede editar vértices, tarifa, color y nombre; activar/desactivar; o eliminar una zona.

**Resolución de cobertura (comportamiento real del origen, consumido por RF-DEL-001):**

1. El sistema recibe la ubicación del cliente como cadena `"lat,lng"` (de `ubicacion_maps`).
2. Recorre **todas** las zonas y, para cada una, aplica **punto-en-polígono**
   (`is_inside_postgis`, winding/crossing number) sobre sus `coordenadas`.
3. Acumula el `costo` de **cada** zona que contiene el punto en una **lista de costos** (RN-2, RN-3).
4. Si la lista queda vacía (ninguna zona contiene el punto), es **fuera de cobertura** (RN-5).

> En el origen, esto es la función `delivery_cost(ubi)`: **relee el archivo `delivery_cost.json` en
> cada llamada**, hace `ubi.split(",")` para obtener `x,y`, itera **todo** el diccionario de zonas y
> devuelve la **lista de `costo`** de todas las zonas cuyo polígono contiene el punto. La función **no**
> devuelve color ni nombre de zona ni reduce la lista a un único valor; eso queda a cargo del
> consumidor (RF-DEL-001). El `color` existe en el dato pero la función de cálculo lo ignora.

## 5. Reglas de negocio

> Las reglas transversales de zonas y envío están en
> `referencia/reglas-de-negocio-transversales.md` (RN-DEL-1/2/3). Aquí se citan por código y se agregan
> las reglas propias de la administración de zonas.

- **RN-1 — Modelo de zona.** Una zona se compone de: `nombre` de zona (clave del mapa en origen),
  `tarifa` (entero en Gs; campo origen `costo`), `color` (etiqueta visual; nombre CSS o hex, p. ej.
  `"yellow"`, `"red"`, `"#000000"`, `"#ff0094"`), y `coordenadas` (lista ordenada de vértices
  `[lat, lng]` que define el polígono). rafi agrega `localidad` y `activa` (ver RN-9, RN-10).
- **RN-2 — Pertenencia por punto-en-polígono.** La pertenencia de una ubicación a una zona se
  determina con un test de **winding/crossing number** sobre los vértices del polígono
  (`is_inside_postgis`). El algoritmo contempla el caso "punto sobre el borde" (retorno `2`), pero el
  consumidor del origen lo trata como dentro (cualquier retorno truthy). Ref. RN-DEL-1.
- **RN-3 — Se evalúan TODAS las zonas (sin desempate).** El origen **no** se detiene en la primera
  coincidencia: recorre todas las zonas y acumula el `costo` de **cada** zona que contiene el punto en
  una **lista**. Si dos zonas se solapan, devuelve **varios** costos y deja la elección al consumidor
  (RF-DEL-001). Es un hueco de diseño: no hay regla de desempate. **rafi debe** definir una resolución
  determinista (p. ej. zona de mayor prioridad, o menor tarifa) — ver sección 11.
- **RN-4 — Respuesta de cobertura.** El origen sólo devuelve la **lista de tarifas** de las zonas que
  contienen el punto; **no** devuelve color ni nombre de zona, aunque el dato sí los tiene. rafi debe
  devolver la zona resuelta completa (nombre, tarifa, color) además de un indicador de cobertura.
  Ref. RN-DEL-1.
- **RN-5 — Fuera de cobertura.** Si ninguna zona contiene el punto, la lista de costos queda **vacía**;
  eso es "fuera de cobertura". rafi debe exponer un indicador `dentroDeCobertura` explícito, separado de
  la tarifa, para no confundir "sin cobertura" con "tarifa 0". Ref. RN-DEL-2.
- **RN-6 — Tarifa válida.** La tarifa es un entero en Guaraníes (Gs) ≥ 0, sin decimales (RN moneda del
  dominio). El origen **no** valida esto; rafi sí debe hacerlo.
- **RN-7 — Polígono válido.** Un polígono requiere ≥ 3 vértices y no debe auto-intersectarse; el primer
  y último vértice pueden coincidir o no (el algoritmo cierra el anillo automáticamente). El origen
  **no** valida esto; rafi sí debe hacerlo.
- **RN-8 — Degradación segura.** Si no hay zonas o falla la carga del repositorio de zonas, el sistema
  trata toda ubicación como fuera de cobertura sin romper el flujo de pedido. (En el origen, `delivery_cost`
  abre el archivo en cada llamada sin manejo de error: un archivo ausente o JSON inválido propaga la
  excepción al consumidor; rafi debe degradar de forma segura y observable.)
- **RN-9 — Solo zonas activas calculan.** Únicamente las zonas marcadas como activas participan de la
  resolución de cobertura. (Generalización de rafi: el dato del origen no tiene bandera de activación.)
- **RN-10 — Multi-localidad.** Cada zona pertenece a una **localidad**; la resolución de cobertura se
  acota a las zonas de la localidad operativa del pedido/sucursal. (Generalización de rafi: el origen
  era monolocalidad, con vértices alrededor de una sola ciudad.)
- **RN-11 — Tarifa como insumo de envío y facturación.** La tarifa de la zona resuelta se incorpora
  como costo de envío del pedido (RN-3 de RF-PED-001) y, cuando corresponde, como línea de la factura.
  Ref. RN-FAC.

> **Datos de ejemplo del origen (no son regla):** ~16 zonas alrededor de una sola ciudad, con tarifas
> de **5.000 a 15.000 Gs** y colores variados (nombres CSS como `yellow`/`red`/`green` y hex como
> `#000000`/`#ff0094`). Son sólo carga inicial de ejemplo; rafi parte sin zonas precargadas.

## 6. Datos y entidades

- **ZonaDeCobertura** (entidad central; ver `referencia/modelo-de-dominio.md`):
  - `nombre` — nombre de la zona (clave del mapa en origen).
  - `tarifa` — entero Gs (origen `costo`). **Obligatorio**, ≥ 0.
  - `color` — etiqueta visual: nombre CSS o hex (origen `color`). **Obligatorio**.
  - `coordenadas` — lista ordenada de vértices `[lat, lng]` que define el polígono (origen
    `coordenadas`). **Obligatorio**, ≥ 3 vértices.
  - `localidad` — referencia a la localidad (nuevo en rafi; default: localidad única del negocio).
  - `activa` — booleano (nuevo en rafi; default `true`).
  - `orden`/`prioridad` — para desempatar solapamientos de forma explícita (nuevo en rafi; ver 11).
- **Localidad** — agrupador geográfico de zonas (nuevo en rafi; habilita multi-localidad).
- **Pedido** (RF-PED-001) — consume la zona/tarifa resuelta como costo de envío.

Repositorio en origen: archivo plano `src/files/delivery_cost.json` (mapa `zona → {costo, color,
coordenadas}`), **releído en cada cálculo** y editado a mano. rafi debe persistir las zonas como
entidad administrable y cacheable.

## 7. Estados y transiciones
La zona en sí tiene un estado simple **activa ↔ inactiva** (generalización de rafi; en el origen no
existe). Sólo las zonas activas participan del cálculo (RN-9). Esta funcionalidad no altera la máquina
de estados del **pedido** (eso es RF-PED-003); sólo provee el dato que el pedido usa para su costo de
envío.

## 8. Casos borde y manejo de errores
- **Punto fuera de toda zona:** resultado "fuera de cobertura" (RN-5); el flujo de pedido decide si
  bloquea, ofrece retiro en local o permite tarifa manual (RF-DEL-001, RN-DEL-2).
- **Solapamiento de polígonos:** si el punto cae en dos zonas, el origen devuelve **ambos** costos en
  la lista, **sin** regla de desempate (RN-3). rafi debe resolver de forma determinista (prioridad o
  menor tarifa) y permitir ordenar/priorizar zonas.
- **Punto sobre el borde de un polígono:** el algoritmo lo detecta (retorno `2`) y el consumidor lo
  cuenta como **dentro** (RN-2).
- **Polígono inválido al guardar:** < 3 vértices o auto-intersección → rechazo (RN-7). El origen no
  valida.
- **Tarifa inválida:** negativa o no numérica → rechazo (RN-6). El origen no valida.
- **Lista vacía ⇒ fuera de cobertura:** sin coincidencias la lista de costos queda vacía; rafi debe
  modelar `dentroDeCobertura` aparte de la tarifa para no confundirlo con "tarifa 0" (RN-5, sección 11).
- **Ubicación mal formada:** `ubi.split(",")` asume exactamente `"lat,lng"`; un valor vacío o sin coma
  rompe el cálculo en el origen. rafi debe validar/normalizar la coordenada antes de resolver.
- **Sin zonas / archivo ilegible:** el repositorio vacío deja toda ubicación en "fuera" (RN-8); el
  origen no maneja el error de apertura del archivo.
- **Edición concurrente:** dos administradores editando a la vez → última escritura prevalece. En el
  origen, al ser archivo plano sin bloqueo, podía corromper el JSON.
- **Relectura por request:** el origen relee el archivo en cada llamada; bajo carga esto es ineficiente
  (sección 11).

## 9. Criterios de aceptación
- [ ] DADO una localidad con zonas activas, CUANDO se listan las zonas, ENTONCES se devuelve cada una
      con nombre, tarifa, color, polígono y estado.
- [ ] DADO un punto dentro de un polígono activo, CUANDO se resuelve la cobertura, ENTONCES se devuelve
      la tarifa, el color y el nombre de esa zona, con cobertura positiva (RN-2, RN-4).
- [ ] DADO un punto sobre el borde de un polígono, CUANDO se resuelve, ENTONCES cuenta como dentro
      (RN-2).
- [ ] DADO un punto fuera de todo polígono activo, CUANDO se resuelve, ENTONCES la lista de coincidencias
      es vacía y el resultado es "fuera de cobertura", distinguible de una tarifa 0 (RN-5).
- [ ] DADO un punto contenido en dos zonas activas solapadas, CUANDO se resuelve, ENTONCES rafi elige una
      única zona de forma determinista (prioridad / menor tarifa), en vez de devolver varias como el
      origen (RN-3).
- [ ] DADO un administrador con permiso, CUANDO crea una zona con polígono válido (≥3 vértices) y tarifa
      ≥ 0, ENTONCES la zona se persiste y queda activa (RN-6, RN-7).
- [ ] DADO un intento de guardar un polígono de < 3 vértices o una tarifa negativa, CUANDO se valida,
      ENTONCES el guardado se rechaza con mensaje (RN-6, RN-7).
- [ ] DADO una zona marcada inactiva, CUANDO se resuelve la cobertura, ENTONCES esa zona no se considera
      (RN-9).
- [ ] DADO que no existen zonas o falla la carga, CUANDO se resuelve cualquier ubicación, ENTONCES el
      resultado es "fuera de cobertura" sin error que rompa el pedido (RN-8).
- [ ] DADO un negocio multi-localidad, CUANDO se resuelve la cobertura de un pedido, ENTONCES sólo se
      evalúan las zonas de la localidad operativa (RN-10).

## 10. Fuera de alcance
- Cálculo del costo de envío y su aplicación al total del pedido → RF-DEL-001 (esta RF sólo provee y
  administra el dato de zonas).
- Captura/enlace de la ubicación del cliente sobre el mapa → RF-DEL-008.
- Ruteo, distancia real o ETA de reparto → RF-DEL-007 (estimación de demora).
- Asignación de repartidor y agrupación en lotes → RF-DEL-003/004.
- Facturación fiscal de la línea de envío → módulo Pagos/Facturación (RN-FAC, Aspiracionales).

## 11. Notas de migración / diferencias con el origen
- **Sin editor visual (limitación central).** Las zonas se editan **a mano** sobre
  `src/files/delivery_cost.json`. No hay UI ni endpoint de ABM: la única lógica es la **lectura** en
  `delivery_cost(ubi)`. **rafi debe** proveer un editor de polígonos sobre mapa con CRUD completo y
  validación (es justamente lo que falta en el origen).
- **Código duplicado entre servidor y back-office.** La función `delivery_cost` y el módulo
  `libs/polygonin` están **copiados** en `sglg-server` y en `sglg-system`, leyendo cada uno su propio
  `src/files/delivery_cost.json`. Son dos fuentes de verdad que pueden divergir. rafi debe centralizar
  zonas y cálculo en un único servicio.
- **Relectura del archivo en cada cálculo.** `delivery_cost` hace `open(...)/json.load` en **cada
  llamada**, sin caché. rafi debe persistir en base y cachear en memoria, invalidando al editar.
- **Sin manejo de error de carga.** `delivery_cost` no envuelve la apertura del archivo: un archivo
  ausente o JSON corrupto (riesgo real al editar a mano) propaga la excepción. rafi debe degradar de
  forma segura y observable (RN-8).
- **Devuelve sólo una lista de costos.** La función ignora `color` y nombre de zona y no reduce la
  lista; deja al consumidor decidir. rafi debe devolver la zona resuelta completa más un indicador
  explícito `dentroDeCobertura`, separado de la tarifa, para no confundir "sin cobertura" con "tarifa 0"
  (RN-4, RN-5).
- **Sin validación de entrada.** No valida vértices mínimos, auto-intersección, tarifas no negativas, ni
  el formato de la coordenada (`ubi.split(",")`). rafi debe validar (RN-6, RN-7).
- **Solapamiento sin desempate.** El origen acumula **todas** las zonas que contienen el punto sin regla
  de prioridad; con polígonos solapados devuelve varias tarifas y el resultado depende de qué haga el
  consumidor. rafi debe exponer `orden/prioridad` y una regla determinista (RN-3).
- **Sin estado activa/inactiva.** Para "apagar" una zona en el origen hay que borrarla del archivo.
  rafi debe incorporar la bandera `activa` (RN-9).
- **Monolocalidad cableada.** Los polígonos del origen rodean una sola ciudad. rafi debe modelar
  **localidad** como dimensión de primera clase para soportar multi-sucursal / multi-ciudad (RN-10).
- **Color como etiqueta libre.** El origen mezcla nombres CSS (`yellow`, `red`, `green`, `blue`,
  `white`) y hex (`#000000`, `#ff0094`); conviene normalizar a un único formato (p. ej. hex) en rafi.
- **Algoritmo aislable.** `is_inside_postgis` (winding/crossing number, en `libs/polygonin/`) está
  desacoplado y es reutilizable; el módulo incluye además variantes alternativas no usadas
  (`wn_PnPoly`, `cn_PnPoly`, `isPointInPath`, `is_inside_sm`) — código muerto a depurar. rafi puede
  conservar un único algoritmo, pero cubrirlo con tests de borde (punto sobre vértice/arista, polígono
  abierto vs cerrado).
