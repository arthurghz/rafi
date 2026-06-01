# RF-MEN-003: Precio de combinaciones (divisibles y combos)

| Campo | Valor |
|-------|-------|
| **Módulo** | Catálogo / Menú |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SRV `Server.py:322` `get_elements` (carga `src/files/combinaciones.json` y la difunde en el payload de elementos); `src/files/combinaciones.json` (matriz `"a/b=output"`); APP `lib/Models/combinacion.dart` clase `Combinacion(String)`; APP `lib/providers/pedido_provider.dart:58` `priceCalculate(combinaciones, a, b)` y `createHalfItem(...)`; APP `lib/screens/nuevoPedido.dart:561` (invocación); APP `lib/Models/topping.dart` (`precio` / `precio_mitad`) y `pedido_provider.dart:86` `createHalfTopping`. |
| **Prioridad** | Alta |
| **Depende de** | RF-MEN-001 (catálogo y categorías), RF-MEN-002 (productos divisibles / fracciones), RF-MEN-004 (modificadores y adicionales) |

## 1. Propósito
Definir cómo se calcula el **precio resuelto** de un producto **divisible** compuesto por dos
fracciones de **distinto precio base**, y de los **combos** (conjuntos de productos con precio
especial). El total de una combinación **no** es la suma de sus partes: se resuelve con una **matriz
de combinación configurable**. Es la regla de cobro que usa la carga de pedidos (RF-PED-001/002).

## 2. Actores
- **Cajero/Vendedor**: arma el ítem divisible o el combo; ve y cobra el precio resuelto. Actor principal.
- **Administrador**: define y edita la matriz de combinación y las reglas de combos (configuración).
- **Sistema**: resuelve el precio del ítem aplicando la matriz al momento de agregarlo al pedido.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-x.)

## 3. Historias de usuario
- **Como** cajero **quiero** que al combinar dos fracciones de distinto precio el sistema me dé el
  precio correcto **para** cobrar lo justo sin calcularlo a mano.
- **Como** cajero **quiero** que una combinación no listada igual tenga un precio razonable **para**
  poder vender sin que el sistema se trabe.
- **Como** administrador **quiero** definir la matriz de combinación y los combos **para** adaptar el
  precio a las promociones de mi negocio sin tocar código.

## 4. Comportamiento funcional
Cuando el cajero compone un **producto divisible** (RF-MEN-002) eligiendo dos fracciones
(`mitad1` / `mitad2` en el origen), el sistema necesita un único **precio del ítem**:

1. Toma el **precio base** de cada fracción del catálogo (RF-MEN-001): `precioA` y `precioB`.
2. **Ordena** ambos valores en `(mayor, menor)`: la matriz es simétrica, el orden de elección del
   cliente no debe alterar el precio.
3. **Construye la clave** `"mayor/menor"` y la busca en la **matriz de combinación** (RN-COMB-1).
4. **Si la clave existe:** el precio del ítem es el `output` tabulado en la matriz.
5. **Si la clave NO existe:** el sistema usa como precio el **mayor** de las dos fracciones (fallback,
   RN-COMB-2). Nunca falla ni suma directamente.
6. El precio resuelto se asigna al ítem y se suma al total del pedido (RF-PED-001).

**Modificadores sobre fracciones (RF-MEN-004):** un modificador agregado a **una sola** fracción se
cobra a su **precio por fracción** (`precio_mitad`); un modificador sobre el **producto entero** se
cobra al `precio` entero (RN-COMB-3). El monto de los modificadores se **suma** al precio de
combinación resuelto en los pasos anteriores.

**Combos:** un combo es un conjunto de productos con un **precio especial** definido en
configuración. Conceptualmente sigue la misma idea (un precio resuelto distinto de la suma de
partes), gobernado por la matriz/reglas de combinación configurables (RN-COMB-4).

**De dónde sale la matriz:** el servidor carga la matriz desde archivo y la **difunde** junto al
resto del catálogo cuando el cliente solicita los elementos; el cliente la guarda en memoria
(`combinaciones`) y resuelve los precios localmente al armar cada ítem.

## 5. Reglas de negocio
- **RN-1:** El precio de un divisible de dos fracciones se resuelve por la **matriz de combinación**
  `(mayor, menor) → output`, no por suma directa (referencia transversal RN-COMB-1).
- **RN-2:** La clave de matriz es **canónica**: siempre `"mayor/menor"`. La rutina ordena las dos
  fracciones antes de buscar, de modo que `A+B` y `B+A` dan el mismo resultado (simetría).
- **RN-3:** **Fallback** — si la combinación no está tabulada, el precio del ítem es el **mayor** de
  las dos fracciones (RN-COMB-2). Es la regla real del origen y debe conservarse para no bloquear la
  venta.
- **RN-4:** Los **modificadores** sobre una fracción usan el **precio por fracción** (`precio_mitad`);
  los modificadores sobre el producto entero usan `precio` (RN-COMB-3).
- **RN-5:** El importe de los modificadores se **suma** al precio de combinación; la matriz resuelve
  sólo el componente "producto", no los adicionales.
- **RN-6:** La **matriz de combinación** y las **reglas de combos** son **datos de configuración
  editables** por el negocio (RN-COMB-4). Los valores del origen son sólo ejemplo (ver Datos).
- **RN-7:** Los importes son enteros en **Guaraníes (Gs)**, sin decimales.
- **RN-8:** La resolución es **determinística** y no depende del orden de selección ni del idioma; dos
  ítems con las mismas fracciones y modificadores siempre rinden el mismo precio.

**Datos de ejemplo del origen (NO canónicos):** la matriz tenía **15 pares**, codificados como
cadenas `"a/b=output"` donde la clave es el **monto** de cada fracción. Ejemplos reales:
`"60000/65000=63000"`, `"65000/70000=68000"`, `"70000/75000=73000"`, `"75000/78000=77000"`. Notar
que **no** incluye pares de fracciones del mismo precio (esos caen al fallback). Sirven sólo como
carga inicial de referencia; cada negocio define la suya.

## 6. Datos y entidades
- **Lee:** matriz de combinación (origen: `combinaciones.json`, lista de cadenas `"a/b=output"`,
  parseadas a `{a, b, output}` por la clase `Combinacion`); catálogo de productos/fracciones y sus
  **precios base** (RF-MEN-001); modificadores con `precio` y `precio_mitad` (RF-MEN-004, clase
  `Topping`).
- **Escribe:** el **precio resuelto** del ítem de pedido (`Detallespedido.precio`) y su `contenido`
  codificado (fracciones `OPCION_A/OPCION_B`; modificadores `OPCION##MODIFICADOR`).
- Ver `referencia/modelo-de-dominio.md` (Producto, Ítem de pedido, Modificador). En rafi conviene
  modelar la combinación con **estructura** (producto + fracciones + modificadores), no con strings
  delimitados ni con importes como clave.

## 7. Estados y transiciones
No aplica. Es un cálculo puro sobre el catálogo; no cambia estados de pedido. El precio resuelto se
usa al crear/editar el ítem (RF-PED-001/004), pero esta RF no gobierna transiciones.

## 8. Casos borde y manejo de errores
- **Combinación no tabulada:** aplicar fallback al precio mayor (RN-3); nunca error ni suma.
- **Fracciones del mismo precio:** la matriz del origen **no** tabula pares iguales, por lo que `X+X`
  cae al fallback y devuelve `X` (resultado correcto: media + media del mismo precio = ese precio).
- **Modificador sin `precio_mitad`:** debe definirse para divisibles; el origen lo suma directo sin
  validar, con riesgo de cobrar un valor nulo/erróneo. rafi debería **requerir** `precio_mitad` para
  modificadores de productos divisibles.
- **Matriz vacía / no disponible:** todo recae en el fallback (precio mayor); el armado de ítems no
  debe romperse por falta de la matriz.
- **Valores no numéricos en precios o matriz:** el parseo del origen (`int.parse`) **falla con
  excepción** ante una entrada mal formada; rafi debe validar al cargar la configuración.
- **Más de dos fracciones / combos de N productos:** el origen sólo resuelve **pares**; combos de más
  de dos componentes requieren reglas adicionales (ver Fuera de alcance y Notas de migración).

## 9. Criterios de aceptación
- [ ] DADO un divisible con fracciones de precios `P1` y `P2` (P1≠P2) **tabulada** en la matriz,
      CUANDO se arma el ítem, ENTONCES su precio es el `output` de la matriz (no `P1+P2`).
- [ ] DADO el mismo par elegido en orden inverso (`P2` primero), ENTONCES el precio resuelto es
      idéntico (simetría, RN-2).
- [ ] DADO un par **no tabulado**, ENTONCES el precio del ítem es `max(P1, P2)` (fallback, RN-3).
- [ ] DADO un modificador aplicado a **una** fracción de un divisible, ENTONCES se cobra a
      `precio_mitad` y se **suma** al precio de combinación.
- [ ] DADO un modificador aplicado al **producto entero**, ENTONCES se cobra al `precio` entero.
- [ ] DADO que el administrador edita la matriz, ENTONCES los nuevos pedidos usan los valores nuevos
      sin recompilar la app (RN-6).
- [ ] DADO importes en Gs, ENTONCES el precio resuelto es entero sin decimales.

## 10. Fuera de alcance
- Definición y selección de fracciones de un producto divisible → RF-MEN-002.
- Catálogo, categorías y precios base de productos → RF-MEN-001.
- Precio y aplicación de modificadores/adicionales en sí → RF-MEN-004 (esta RF sólo define cómo se
  **combinan** con el precio resuelto).
- Carga del ítem al pedido y total del pedido → RF-PED-001/002/004.
- ABM de productos y de la matriz desde el back-office → RF-MEN-005.
- Combos de **más de dos** componentes con reglas propias (decisión de producto, no presente en el
  origen).

## 11. Notas de migración / diferencias con el origen
- **Clave de matriz usando el precio como identidad:** el origen tabula `"60000/65000=63000"`, es
  decir usa el **monto** de cada fracción como clave. Eso rompe si dos productos distintos comparten
  precio o si cambia un precio base (la matriz queda desincronizada y los pares caen al fallback).
  rafi debería usar claves por **producto/fracción**, no por importe, o derivar la combinación de
  reglas de precio.
- **Acoplamiento a un rubro:** el modelo de origen estaba atado a un rubro puntual (un único producto
  divisible con dos fracciones, y un catálogo cableado por tablas de tipo fijo). rafi lo generaliza a
  **producto divisible + fracciones + modificadores + categorías configurables** (RN-CAT-1/2); ningún
  tipo ni etapa debe quedar cableado.
- **Sólo resuelve pares:** `priceCalculate(a, b)` toma exactamente **dos** fracciones. Los combos de
  N productos no existen como tal; si rafi los necesita, es regla nueva sobre la misma idea (RN-COMB-4).
- **Fallback al mayor:** es intencional y debe conservarse, pero conviene **alertar** al administrador
  cuando una combinación cae en fallback (señal de matriz incompleta), cosa que el origen no hace.
- **Formato frágil `"a/b=output"`:** la matriz se transporta como **cadenas** dentro de un array
  anidado (`[["60000/65000=63000"], ...]`), que el cliente parsea con `int.parse` (excepción ante
  datos malos). rafi debe modelarla como datos tipados validados, no como strings.
- **Cálculo en la vista / lógica duplicada:** `priceCalculate` vive en el provider de la app y se
  invoca desde la pantalla de nuevo pedido (`nuevoPedido.dart:561`); la **misma lógica de ordenar y
  buscar** está duplicada en el constructor de `Combinacion` (que también ordena `a`/`b`) y en
  `priceCalculate`. rafi debe **centralizar el cálculo en un servicio de dominio** reutilizable por
  mostrador, móvil y combos, devolviendo el precio resuelto al ítem, y cubrirlo con pruebas
  (incluido el caso de fallback).
- **Resolución sólo en el cliente:** el servidor difunde la matriz cruda y **cada cliente** calcula
  el precio; no hay una fuente única de verdad de precios. rafi debería resolver (o al menos validar)
  el precio del ítem también del lado servidor para evitar divergencias y manipulación.
- **Modificadores sumados sin validar:** `createHalfTopping` suma `precio_mitad` directo y
  `createTopping` suma `precio`; no validan que el valor exista para productos divisibles. rafi debe
  exigir `precio_mitad` cuando el modificador aplica a una fracción.
