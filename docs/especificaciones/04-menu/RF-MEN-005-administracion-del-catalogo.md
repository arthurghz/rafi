# RF-MEN-005: Administración del catálogo (ABM de productos)

| Campo | Valor |
|-------|-------|
| **Módulo** | Catálogo / Menú (`MEN`) |
| **Estado en origen** | 🟡 Parcial |
| **Origen legado** | SYS `libs/pestaña_configuraciones.py:{Pestaña_config,Apartado_pizzas,Apartado_bebidas,Apartado_toppings}` (prototipo de UI de ~845 líneas **desconectado de la base**: `self.lista_general = None #Carga_items.Pizzas()`, marcas "ESTA LINEA SERA REMPLAZADA EN EL FUTURO", botones "aspectos/usuarios/red" sin `command`, entrypoint comentado al final; **no persiste ni se invoca**); SRV `models.py:{Pizzas,Bebidas,Toppings,Observaciones,Detallespedido.tipo}` (tablas separadas por rubro; `tipo` entero; `Toppings.precio`/`precio_mitad`) y `src/files/combinaciones.json`; zonas en `src/files/delivery_cost.json` |
| **Prioridad** | Alta |
| **Depende de** | RF-MEN-001 (catálogo), RF-MEN-002 (divisibles), RF-MEN-003 (combinaciones), RF-MEN-004 (modificadores), RF-DEL-002 (zonas), RF-USR-001/002 (sesión y roles) |

## 1. Propósito
Permitir que el administrador de un negocio gastronómico gestione (alta, baja, modificación) todo el
catálogo y su parametrización: productos, categorías, modificadores/adicionales, notas predefinidas,
combinaciones/combos y zonas de cobertura. Es la base de configuración que alimenta la toma de
pedidos (RF-PED-001), el cálculo de precios (RF-MEN-002/003/004) y el ruteo a estaciones de
preparación (RF-COC-003). En el sistema de origen esta administración está incompleta (la sección de
configuración es un esqueleto sin ABM funcional).

## 2. Actores
- **Administrador** (`ADMIN`): único actor que crea, edita y da de baja entidades del catálogo
  (acceso total a configuración, ver roles transversales).
- **Cajero/Vendedor** y **estación de preparación**: consumen el catálogo en **modo lectura** (no lo
  administran).
- **Sistema**: valida integridad referencial y aplica baja lógica para preservar el histórico.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-1..4.)

## 3. Historias de usuario
- **Como** administrador **quiero** crear y editar productos con su categoría, precio e imagen
  **para** mantener el menú actualizado sin tocar la base de datos.
- **Como** administrador **quiero** definir categorías configurables (en vez de tipos fijos) **para**
  adaptar la plataforma a mi rubro gastronómico.
- **Como** administrador **quiero** administrar modificadores, notas, combinaciones y zonas desde una
  misma sección **para** parametrizar todo el catálogo en un solo lugar.
- **Como** administrador **quiero** dar de baja un producto sin romper los pedidos históricos
  **para** conservar reportes y precios ya cobrados.

## 4. Comportamiento funcional
La sección "Catálogo" se organiza en sub-pestañas: **Productos**, **Categorías**, **Modificadores**,
**Notas**, **Combinaciones**, **Zonas**. Cada pestaña ofrece el mismo patrón ABM: listar, crear,
editar, dar de baja.

Flujo de **alta de producto**:

1. El administrador abre la pestaña Productos (requiere sesión válida y rol administrador, RF-USR-001/002).
2. Elige "Nuevo producto" y carga: nombre, descripción, **categoría** (RN-CAT-1), **precio base** (Gs),
   imagen, disponibilidad y orden de visualización.
3. Si la categoría es **divisible**, puede marcar el producto como divisible y definir su **precio por
   fracción** y la **regla/matriz de combinación** aplicable (RF-MEN-002/003).
4. Asocia **modificadores/adicionales** (con precio entero o por fracción) y **notas predefinidas**
   aplicables (RF-MEN-004).
5. El sistema valida campos obligatorios y persiste el producto, devolviéndolo con su identificador.

Flujo de **alta de categoría**: nombre, orden, marca **divisible/no divisible** y **estación de
preparación por defecto** opcional (define a qué vista de preparación rutea, RF-COC-003).

Flujo de **alta de modificador**: nombre, precio (Gs), grupo, obligatorio/opcional y si su precio se
aplica entero o **por fracción** (RF-MEN-004).

Flujo de **alta de combinación/combo**: conjunto de productos/categorías combinables, precio especial
y regla de resolución de precio (mayor / promedio / suma) (RF-MEN-003, RN-COMB-4).

Flujo de **alta de nota**: texto reutilizable y, opcionalmente, categoría a la que aplica.

Flujo de **alta de zona**: etiqueta, polígono de cobertura y tarifa (delega la gestión geográfica a
RF-DEL-002).

**Modificación**: el administrador edita cualquier entidad; el sistema persiste la versión nueva sin
alterar pedidos ya cerrados (precios congelados).

**Baja**: el administrador elimina una entidad; el sistema valida que no rompa referencias (ver §8) y,
ante histórico, aplica **baja lógica** (desactivación) en lugar de borrado físico.

## 5. Reglas de negocio
- **RN-1:** Un producto pertenece a exactamente una **categoría configurable**; las categorías no son
  tipos cableados (RN-CAT-1/2).
- **RN-2:** Sólo los productos cuya categoría es **divisible** pueden marcarse como divisibles y
  admitir fracciones (RF-MEN-002).
- **RN-3:** El precio por fracción y la **regla/matriz de combinación** son configurables por
  producto/combinación (RN-COMB-1..4).
- **RN-4:** Un modificador define su precio como **entero** o **por fracción**; su grupo determina si
  es obligatorio u opcional (RN-COMB-3, RF-MEN-004).
- **RN-5:** Las notas predefinidas son reutilizables y pueden restringirse por categoría aplicable.
- **RN-6:** Una categoría puede declarar una **estación de preparación por defecto** que define el
  ruteo a la vista de preparación correspondiente (RF-COC-003).
- **RN-7:** Las **zonas de cobertura** (polígono + tarifa) son datos de configuración editables; los
  valores del origen son sólo ejemplo (RN-DEL-3, RF-DEL-002).
- **RN-8:** Toda operación de escritura del catálogo requiere **rol administrador** autenticado
  (RN-ROL-4, RN-SES-4).
- **RN-9:** La baja de entidades referenciadas por pedidos históricos es **lógica** (desactivación),
  nunca física, para preservar precios congelados y trazabilidad (RN-FAC-2 sobre histórico).
- **RN-10:** Los precios se almacenan en **Guaraníes (Gs)** como enteros sin decimales.

## 6. Datos y entidades
Escribe/lee el **catálogo** completo. Ver `referencia/modelo-de-dominio.md` (entidad **Producto** y
glosario).

- **Producto**: nombre, descripción, categoría, precio base (Gs, obligatorio), divisible, disponible,
  imagen, orden, estación por defecto, modificadores[], notas[], combinaciones[]. Obligatorios:
  nombre, categoría, precio base.
- **Categoría**: nombre, orden, divisible (def. `false`), estación por defecto (opcional). Sustituye
  al `tipo` entero del origen (RN-CAT-1).
- **Modificador**: nombre, precio (Gs), precio por fracción, grupo, obligatorio. Unifica los
  `Toppings` del origen.
- **Combinación/Combo**: productos/categorías, precio, regla de precio. Unifica la matriz
  `combinaciones` del origen (RF-MEN-003).
- **Nota**: texto, categoría aplicable (opcional). Unifica `Observaciones` del origen.
- **Zona**: etiqueta, polígono, tarifa (Gs). Gestión detallada en RF-DEL-002.

## 7. Estados y transiciones
El catálogo no participa en la máquina de estados del pedido. La única transición de estado propia es
la de **disponibilidad** de cada entidad: `disponible/activo` ⇄ `no disponible/inactivo`. La
desactivación (baja lógica, RN-9) es la transición que reemplaza al borrado físico cuando existe
histórico. Los cambios de catálogo **no** alteran retroactivamente pedidos ya cerrados (precios
congelados).

## 8. Casos borde y manejo de errores
- **Campos obligatorios faltantes** (nombre, categoría o precio) → se rechaza el alta con error de
  validación.
- **Producto marcado divisible en categoría no divisible** → bloqueado (RN-2).
- **Baja de categoría con productos asociados** → no se permite borrado físico; se exige reasignar los
  productos o desactivar la categoría.
- **Baja de modificador/nota referenciado** → advertencia; se desvincula de productos activos pero se
  conserva para no alterar precios congelados de pedidos pasados (RN-9).
- **Baja de producto con pedidos históricos** → baja lógica (no disponible), no borrado físico.
- **Combinación que referencia un producto inexistente o eliminado** → rechazo de validación.
- **Usuario sin rol administrador** → operación denegada (RN-8).
- **Entidad inexistente al editar/borrar** → error "no encontrado".
- **Edición concurrente** → debe resolverse de forma determinista (última escritura gana o bloqueo);
  el origen no lo contempla.

## 9. Criterios de aceptación
- [ ] DADO un administrador autenticado, CUANDO crea un producto con nombre, categoría y precio
      válidos, ENTONCES el sistema lo persiste y lo devuelve con identificador.
- [ ] DADO un producto en categoría no divisible, CUANDO se intenta marcarlo como divisible,
      ENTONCES el sistema lo rechaza (RN-2).
- [ ] DADO un producto divisible, CUANDO se le define precio por fracción y regla de combinación,
      ENTONCES quedan persistidos y disponibles para el cálculo de pedidos (RF-MEN-003).
- [ ] DADO un modificador con precio por fracción, CUANDO se asocia a un producto divisible,
      ENTONCES el cálculo de línea lo aplica por fracción (RN-COMB-3).
- [ ] DADO una categoría con productos asociados, CUANDO el administrador la elimina, ENTONCES el
      sistema impide el borrado físico y exige reasignar o desactivar.
- [ ] DADO un producto con pedidos históricos, CUANDO se da de baja, ENTONCES la baja es lógica y no
      altera precios congelados (RN-9).
- [ ] DADO un usuario sin rol administrador, CUANDO intenta crear/editar/borrar una entidad del
      catálogo, ENTONCES la operación es denegada (RN-8).
- [ ] DADO cada sub-pestaña (Productos, Categorías, Modificadores, Notas, Combinaciones, Zonas),
      CUANDO el administrador realiza un ABM, ENTONCES la operación persiste y se refleja en la toma
      de pedidos.

## 10. Fuera de alcance
- Definición y orden del pipeline de etapas de preparación → RF-CFG / RF-COC-002.
- Geometría y cálculo de costo de envío por zona → RF-DEL-001/002 (esta RF sólo lanza su ABM).
- Lógica de cálculo de precio en el pedido → RF-MEN-002/003/004.
- Control de stock/cantidades → RF-MEN-006.
- Gestión de usuarios y definición de roles → RF-USR-002.
- Facturación electrónica fiscal → no existe en el origen (Aspiracional).

## 11. Notas de migración / diferencias con el origen
- **ABM no funcional (prototipo desconectado):** en el back-office del origen la ventana de
  configuración existe como **prototipo de UI de ~845 líneas** (apartados Pizzas/Bebidas/Toppings con
  alta, edición, borrado y paginación dibujados), pero **no está cableada a la base de datos** ni se
  invoca: las cargas se inicializan en `None` (líneas con `#Carga_items.Pizzas()` comentadas y la
  marca "ESTA LINEA SERA REMPLAZADA EN EL FUTURO"), no hay endpoint de persistencia de catálogo en el
  servidor, varios botones del menú lateral ("aspectos", "usuarios", "red") no tienen acción, y el
  `entrypoint` está comentado al final del archivo. Por eso el estado es 🟡 Parcial. rafi debe
  construir el ABM **funcional y persistente** con las sub-pestañas Productos, Categorías,
  Modificadores, Notas, Combinaciones y Zonas, generalizando los apartados atados a rubro. Es el
  principal hueco a cerrar.
- **Tipos fijos por rubro → categorías configurables:** el origen modelaba el catálogo en **tablas
  separadas por rubro** y un campo `tipo` entero (1/2/3) por ítem. rafi debe reemplazarlo por una sola
  entidad **Producto + Categoría configurable** (RN-CAT-1/2); el `tipo` legado se conserva sólo como
  campo de migración, nunca como número mágico de lógica.
- **Entidades dispersas → modelo unificado:** `Toppings`, `Observaciones` y la matriz `combinaciones`
  del origen deben promoverse a entidades de primera clase (Modificador, Nota, Combinación/Combo) con
  su propio ABM, para permitir reutilización y referencia (RF-MEN-003/004).
- **Codificación por strings → estructura:** el origen codifica fracciones y modificadores del ítem
  como strings delimitados (`OPCION_A/OPCION_B`, `OPCION##MODIFICADOR`). El ABM de rafi debe producir
  catálogo **estructurado** (producto + fracciones + modificadores) para que el pedido no dependa de
  parseo de texto.
- **Catálogo de sólo lectura en el servidor:** el servidor expone el catálogo únicamente para lectura
  (acción `get_elements` en `Server.py:323`, que arma `pizzas/bebidas/toppings/observaciones` desde la
  base y `combinaciones` desde `combinaciones.json`); **no existe ningún endpoint de escritura** de
  catálogo (las únicas escrituras son de pedido y cliente). rafi debe añadir la API de persistencia del
  ABM (crear/editar/baja) que hoy falta por completo.
- **Zonas fijas → administrables:** las zonas estaban en un **archivo fijo atado a una ciudad**
  (`delivery_cost.json`); en rafi son configurables y multi-localidad (RN-DEL-3, RF-DEL-002).
- **Integridad referencial y baja lógica:** el origen no contempla validación de bajas ni preservación
  de precios congelados; rafi debe añadir integridad referencial (categorías con productos,
  modificadores/notas referenciados) y **baja lógica** para no romper el histórico (RN-9).
- **Permisos:** el ABM debe restringirse a rol administrador de forma explícita (RN-ROL-4), no
  cableado en la UI como en el origen.
