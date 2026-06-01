# RF-MEN-004: Modificadores y adicionales (precio entero / por fracción)

| Campo | Valor |
|-------|-------|
| **Módulo** | Catálogo / Menú |
| **Origen legado** | APP `lib/providers/pedido_provider.dart:createTopping` (concatena `##<nombre>` al nombre del ítem y suma el precio entero) y `createHalfTopping` (suma `precio_mitad` e inserta `##<nombre>` en la fracción a la que aplica, antes/después del separador `/`); APP `lib/Models/topping.dart` (modelo con `precio` y `precio_mitad`); SRV `models.py:Toppings` (campos `precio` y `precio_mitad`) y `Server.py` (persistencia del `contenido`/`precio` del ítem); SYS `libs/Carga_items.py`, `main.py` (carga y selección de modificadores) |
| **Estado en origen** | ✅ Real |
| **Prioridad** | Media |
| **Depende de** | RF-MEN-001 (catálogo/categorías), RF-MEN-002 (productos divisibles / fracciones), RF-MEN-003 (precio de combinaciones), RF-PED-001 (creación de pedido que aplica los modificadores) |

## 1. Propósito
Permitir agregar a un producto **modificadores / adicionales** (opciones extra como ingredientes,
acompañamientos, agregados o ajustes) que pueden tener un precio que se suma al ítem. El modificador
puede aplicarse al **producto entero** (precio entero) o, si el producto es **divisible**, a una sola
**fracción** (precio por fracción). Así el cobro del ítem refleja exactamente lo que el cliente pidió.

## 2. Actores
- **Cajero/Vendedor**: agrega modificadores al cargar un ítem del pedido. Actor principal.
- **Administrador**: define qué modificadores existen, sus precios (entero y por fracción) y a qué
  productos/categorías aplican (ABM, ver RF-MEN-005).
- **Sistema**: resuelve el precio del modificador (entero vs. por fracción) y lo integra al precio del
  ítem y al `contenido` del ítem.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-1..4.)

## 3. Historias de usuario
- **Como** cajero **quiero** agregar un adicional a un producto **para** cobrar el extra pedido por el
  cliente sin hacer cuentas a mano.
- **Como** cajero **quiero** aplicar un adicional a **una sola fracción** de un producto divisible
  **para** cobrar sólo la parte que lo lleva, al precio por fracción.
- **Como** administrador **quiero** definir el precio entero y el precio por fracción de cada
  modificador **para** que el sistema cobre lo correcto según se aplique al producto completo o a una
  parte.

## 4. Comportamiento funcional

Contexto: un modificador es una opción del catálogo (RF-MEN-001) con **dos precios** posibles: el
precio **entero** (cuando aplica al producto completo) y el precio **por fracción** (cuando aplica a
una porción de un producto divisible, RF-MEN-002).

Flujo principal (aplicar un modificador a un ítem en curso):

1. El cajero selecciona un producto para el ítem (simple, con variante o divisible) — ver RF-PED-001 y
   RF-MEN-001/002.
2. El sistema ofrece los modificadores disponibles para ese producto/categoría.
3. El cajero elige uno o más modificadores. Para cada uno:
   - Si el producto **no es divisible** (o el modificador aplica al producto completo): se usa el
     **precio entero** del modificador (RN-1, RN-3).
   - Si el producto **es divisible** y el modificador se asigna a **una fracción** concreta: se usa el
     **precio por fracción** del modificador (RN-2, RN-3, alineado con RN-COMB-3 transversal).
4. El sistema **codifica el modificador dentro del contenido del ítem**. Convención del origen
   (a normalizar en rafi): el nombre del modificador se concatena al nombre de la opción con el
   separador `##`, p. ej. `OPCION##NOMBRE_MODIFICADOR`; en un producto divisible, el
   `##NOMBRE_MODIFICADOR` se inserta **antes** del separador `/` si aplica a la fracción izquierda, o
   se **agrega al final** si aplica a la derecha (codificación `OPCION_A/OPCION_B`, ver RF-MEN-002).
5. El sistema **suma** el precio resuelto del modificador al **precio del ítem**, encima del precio
   base del producto / variante y de la combinación de fracciones ya calculada (RF-MEN-003, RN-3).
6. El ítem queda con su `contenido` (incluyendo modificadores) y su `precio` final resuelto, listo
   para integrarse al total del pedido (RF-PED-001).

Variante — varios modificadores en un mismo ítem: se aplican de forma acumulativa; cada uno aporta su
precio (entero o por fracción según dónde se aplique) (RN-4).

Variante — modificador de precio cero: existe como opción descriptiva (deja una marca en el
`contenido`) sin alterar el precio (RN-5).

## 5. Reglas de negocio
- **RN-1:** Si el modificador aplica al **producto entero**, se usa su **precio entero** (`precio`).
- **RN-2:** Si el modificador aplica a **una fracción** de un producto divisible, se usa su **precio
  por fracción** (`precio_mitad`). Es la materialización de la regla transversal **RN-COMB-3**.
- **RN-3:** El precio del ítem = precio del producto/variante (RF-MEN-001) resuelto por la matriz de
  combinación si es divisible (RF-MEN-003, RN-COMB-1/2) **+** la suma de los precios resueltos de
  todos sus modificadores (RN-1/RN-2).
- **RN-4:** Un ítem puede llevar **varios** modificadores; sus precios se acumulan. Cada modificador
  resuelve su precio independientemente según se aplique al entero o a una fracción.
- **RN-5:** Un modificador puede tener **precio 0**: se registra en el `contenido` como anotación sin
  modificar el precio del ítem.
- **RN-6:** El modificador se incorpora al **`contenido`** del ítem con el separador `##`
  (`OPCION##NOMBRE_MODIFICADOR`); en divisibles se inserta junto a la fracción a la que aplica
  (antes/después del separador `/`). Esta codificación por string es deuda del origen: en rafi debe
  modelarse como estructura (ver sección 11).
- **RN-7:** Los modificadores, sus dos precios y su aplicabilidad por producto/categoría son **datos
  de configuración** editables (RN-CAT-1/2); no se cablean por rubro.
- **RN-8:** La aplicación a una fracción sólo es válida si el producto es **divisible** (RF-MEN-002);
  para un producto no divisible todo modificador usa el precio entero (RN-1).

## 6. Datos y entidades
- **Modificador (catálogo):** generaliza la tabla legada `Toppings`. Campos: nombre, **`precio`**
  (entero, Gs), **`precio_mitad`** (por fracción, Gs), aplicabilidad (producto/categoría), disponible.
  Ver `referencia/modelo-de-dominio.md` (Producto → "Modificadores: Adicionales con `precio` y
  `precio_mitad`").
- **Ítem de pedido (`Detallespedido`):** esta funcionalidad **escribe** su `contenido` (con la
  codificación `##`) y su `precio` resuelto. Lee la **categoría** (`tipo`) del producto.
- Lee el **catálogo** (producto, variantes, divisibilidad, matriz de combinación, modificadores).

Campos mínimos de un modificador: nombre, `precio`. Opcionales: `precio_mitad` (necesario sólo si se
permite aplicarlo a fracciones), disponibilidad, aplicabilidad. Por defecto `precio_mitad` puede
derivarse o exigirse según configuración (ver sección 11).

## 7. Estados y transiciones
No aplica: los modificadores no tienen máquina de estados propia. Sólo afectan el `contenido` y el
`precio` del ítem en el momento de cargarlo. El estado del **pedido** que contiene el ítem se gobierna
en RF-PED-003 / RF-COC-002 (referencia RN-EST-1..6).

## 8. Casos borde y manejo de errores
- **Modificador por fracción sin `precio_mitad` definido:** no debería poder aplicarse a una fracción;
  o se exige `precio_mitad`, o se bloquea la aplicación por fracción para ese modificador (RN-8).
- **Aplicar modificador a fracción en producto no divisible:** inválido; se trata como modificador
  entero (RN-1) o se impide.
- **Modificador con precio 0:** válido; sólo anota en `contenido` sin afectar el precio (RN-5).
- **Caracteres reservados en el nombre del modificador (`##`, `/`):** colisionan con la codificación
  del `contenido`; deben sanitizarse/escaparse (deuda del origen, ver sección 11).
- **Modificador duplicado en el mismo ítem:** decisión de configuración (permitir acumular vs.
  impedir repetición); por defecto se acumula (RN-4).
- **Modificador deshabilitado:** no debe ofrecerse para nuevos ítems; los ítems históricos conservan
  su `contenido` ya guardado.

## 9. Criterios de aceptación
- [ ] DADO un producto no divisible y un modificador con precio entero X, CUANDO se aplica al ítem,
      ENTONCES el precio del ítem aumenta exactamente en X y el `contenido` incluye `##<nombre>`.
- [ ] DADO un producto divisible y un modificador aplicado a **una sola fracción**, ENTONCES el precio
      del ítem aumenta en el **precio por fracción** (`precio_mitad`), no en el precio entero
      (RN-2 / RN-COMB-3).
- [ ] DADO un ítem con **dos** modificadores, ENTONCES su precio incluye la suma de ambos precios
      resueltos de forma acumulativa (RN-4).
- [ ] DADO un modificador con precio 0, ENTONCES el `contenido` lo refleja pero el precio del ítem no
      cambia (RN-5).
- [ ] DADO un producto divisible con fracciones de distinto precio + un modificador en una fracción,
      ENTONCES el precio del ítem = combinación de fracciones (RN-COMB-1) + `precio_mitad` del
      modificador (RN-2/RN-3).
- [ ] DADO un modificador deshabilitado, ENTONCES no aparece como opción al cargar un ítem nuevo.

## 10. Fuera de alcance
- Codificación del producto divisible en fracciones y matriz de combinación → RF-MEN-002 / RF-MEN-003.
- Catálogo de productos y categorías, notas predefinidas → RF-MEN-001.
- ABM de modificadores (alta/edición/borrado y sus precios) → RF-MEN-005.
- Integración del ítem y su precio al total del pedido → RF-PED-001.
- Reportes de adicionales más vendidos → RF-REP-002.

## 11. Notas de migración / diferencias con el origen
- El origen codifica el modificador **dentro de un string** del `contenido` (`OPCION##MODIFICADOR`,
  con `/` para fracciones). Esto es frágil: colisiona con nombres que contengan `##` o `/`, dificulta
  el reporte por modificador y mezcla presentación con dato. En rafi modelar el ítem como
  **estructura**: producto + variante + fracciones + lista de modificadores (cada uno con su precio
  resuelto y la fracción a la que aplica), no como texto delimitado.
- El doble precio `precio` / `precio_mitad` proviene de un rubro con producto partido en dos mitades.
  rafi lo generaliza a **producto divisible en N fracciones**: el "precio por fracción" debe poder
  expresarse de forma consistente para más de dos fracciones (p. ej. precio por porción), no atado al
  concepto de "mitad".
- El nombre legado `createTopping` y la marca `##MODIFICADOR` son del rubro original; en rafi el
  concepto es **modificador / adicional** genérico, aplicable a cualquier producto gastronómico.
- La aplicabilidad de cada modificador a productos/categorías estaba poco formalizada (toppings
  globales); rafi debería permitir **restringir** qué modificadores aplican a qué categorías/productos
  (RN-CAT-1/2, RN-7).
- Validar/normalizar el `precio_mitad`: en el origen podía quedar vacío o inconsistente respecto a
  `precio`; rafi debe definir una regla clara (exigirlo para modificadores aplicables a fracción, o
  derivarlo).
