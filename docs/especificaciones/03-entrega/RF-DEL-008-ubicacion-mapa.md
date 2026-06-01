# RF-DEL-008: Captura y enlace de ubicación (mapa)

| Campo | Valor |
|-------|-------|
| **Módulo** | Entrega y Logística |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SRV `libs/functions.py` `getGoogleMaps(ubi)` (arma enlace de mapa a partir de `lat,lon`); SRV `Server.py` acción `set_location` (~876-891, persiste `ubicacion_maps`) y acción `get_location`; SYS `libs/functions.py` `getMapCoordinates` (extrae/normaliza coordenadas) y `editar_ubicacion_calle`; APP `lib/screens/nuevoPedido.dart` + `lib/Models/Pedido.dart` (campo `ubicacion`) |
| **Prioridad** | Alta |
| **Depende de** | RF-DEL-001 (costo de envío por zona), RF-PED-001 (creación de pedido), RF-PED-004 (edición de datos del pedido), RF-CLI-001 (ficha de cliente), RF-WA-002 (parsing de ubicación recibida por mensajería), RF-DEL-005 (solicitud de ubicación al repartidor) |

## 1. Propósito
Capturar la **ubicación geográfica** (coordenadas `lat,lon`) del punto de entrega de un pedido a
domicilio y conservarla de forma estructurada para (a) calcular el costo de envío por zona
(RF-DEL-001) y (b) generar un **enlace de mapa** que cualquier operador o repartidor pueda abrir para
ver el punto exacto. Resuelve el problema de "¿dónde queda exactamente la entrega?" sin depender sólo
de la dirección en texto.

## 2. Actores
- **Cajero/Vendedor**: ingresa o pega la ubicación al tomar el pedido a domicilio.
- **Atención al cliente**: corrige o completa la ubicación de un pedido existente.
- **Administrador**: sin restricciones.
- **Repartidor**: consume el enlace de mapa para ubicar el destino; puede aportar su propia ubicación
  (ver RF-DEL-005).
- **Sistema / Bot de mensajería**: cuando el cliente comparte su ubicación por WhatsApp, el sistema la
  extrae y la asocia al pedido (RF-WA-002).

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-*.)

## 3. Historias de usuario
- **Como** cajero **quiero** registrar la ubicación exacta del cliente en el mapa **para** que el
  costo de envío se calcule por la zona correcta y el repartidor no se pierda.
- **Como** repartidor **quiero** abrir un enlace de mapa con el punto de entrega **para** llegar sin
  interpretar una dirección ambigua escrita a mano.
- **Como** atención al cliente **quiero** corregir la ubicación de un pedido ya cargado **para**
  arreglar un punto mal tomado antes de que salga el reparto.

## 4. Comportamiento funcional

### 4.1 Captura de la ubicación
1. Al tomar un pedido con modalidad **entrega a domicilio** (RF-PED-001), el operador registra la
   ubicación del destino. La ubicación se almacena como un par de coordenadas `lat,lon`
   (`ubicacion_maps`).
2. Orígenes posibles de las coordenadas (todos terminan en el mismo formato `lat,lon`):
   - **Manual/seleccionada:** el operador elige el punto (o pega coordenadas) desde la pantalla de
     toma de pedido.
   - **Compartida por el cliente vía mensajería:** el bot recibe la ubicación y el sistema la
     **normaliza a `lat,lon`** (en el origen, `getMapCoordinates` extrae las coordenadas del dato
     entrante; ver RF-WA-002).
3. El sistema valida y normaliza el valor a un par numérico `lat,lon` antes de persistir (RN-3).

### 4.2 Persistencia y enlace
4. La ubicación se guarda en el pedido como `ubicacion_maps` (coordenadas). La **dirección en texto**
   (`ubicacion` / `ubicacion_calle`) es un campo distinto y complementario, no sustituye a las
   coordenadas.
5. A partir de `lat,lon`, el sistema **genera un enlace de mapa** navegable (en el origen,
   `getGoogleMaps(ubi)` construye una URL hacia el proveedor de mapas con esas coordenadas). El enlace
   es **derivado**: se construye on-the-fly desde las coordenadas, no se persiste por separado.
6. La acción de guardar coordenadas se propaga a las terminales (en el origen, acción `set_location`),
   de modo que la ubicación queda disponible para quien consulte el pedido.

### 4.3 Consumo
7. Cualquier terminal puede **consultar la ubicación** de un pedido (en el origen, acción
   `get_location`) y abrir el enlace de mapa generado.
8. Las coordenadas alimentan **RF-DEL-001** (punto-en-polígono para determinar zona y tarifa).
9. **Edición:** la ubicación puede corregirse después de creado el pedido (en el origen,
   `editar_ubicacion_calle`); al actualizarse, el costo de envío debe recalcularse (RF-DEL-001) y el
   enlace de mapa reflejar el nuevo punto. Ver RF-PED-004.

> Nota: el sistema **no** calcula rutas, distancias por calle ni tiempos de trayecto. Sólo captura el
> punto, lo enlaza en un mapa y lo usa para la clasificación por zona (ver
> `referencia/reglas-de-negocio-transversales.md` §7, RN-INT-*: "Mapas: enlaces desde `lat,lon`; sin
> ruteo").

## 5. Reglas de negocio
- **RN-1:** La ubicación de entrega se almacena como coordenadas `lat,lon` en `ubicacion_maps`; es el
  dato canónico de la posición (la dirección en texto es complementaria, no equivalente).
- **RN-2:** Para modalidad **entrega a domicilio**, las coordenadas son necesarias para calcular el
  costo de envío (RN-DEL-1). Sin coordenadas válidas no hay clasificación de zona automática
  (RN-DEL-2).
- **RN-3:** Toda coordenada se **normaliza** a un par numérico `lat,lon` antes de persistir, sea que
  provenga de carga manual o de un mensaje del cliente (origen: `getMapCoordinates`). Valores no
  parseables se rechazan.
- **RN-4:** El **enlace de mapa** se **deriva** de las coordenadas en el momento de mostrarlo (origen:
  `getGoogleMaps`); no se guarda como dato independiente, de modo que siempre concuerda con
  `ubicacion_maps`.
- **RN-5:** El proveedor de mapas y el formato del enlace son **configuración** (RF-CFG-001), no un
  valor cableado: rafi debe poder apuntar a distintos proveedores sin tocar el comportamiento.
- **RN-6:** Al cambiar la ubicación de un pedido existente, se **recalcula** el costo de envío
  (RF-DEL-001) y se regenera el enlace.
- **RN-7:** La captura por mensajería no es bloqueante: si el cliente no comparte ubicación, el
  operador puede cargarla manualmente; si nadie la carga, el pedido a domicilio queda marcado como
  "sin ubicación" para resolución manual (RN-DEL-2).

## 6. Datos y entidades
Escribe/lee sobre **Pedido** (`referencia/modelo-de-dominio.md`):
- `ubicacion_maps` — coordenadas `lat,lon` (dato canónico de posición). **Obligatorio de hecho** para
  entrega a domicilio (RN-2); opcional para retiro/consumo en el local.
- `ubicacion` / `ubicacion_calle` — dirección en texto, complementaria (opcional).
- `observacion_calle` — referencias de entrega (opcional).

No define entidades nuevas. El **enlace de mapa** es un valor **derivado** (no se persiste). El
**proveedor de mapas** es parámetro de configuración (RF-CFG-001).

## 7. Estados y transiciones
No cambia el estado del pedido (`estado`) ni su etapa de preparación (`estado_cocina`). Sólo
crea/actualiza un atributo del pedido (la ubicación). Las transiciones de estado las gobiernan
RF-PED-003 / RF-COC-002. Sí puede **disparar** el recálculo de costo de envío (RF-DEL-001) cuando la
ubicación se crea o cambia.

## 8. Casos borde y manejo de errores
- **Coordenadas ausentes en pedido a domicilio:** no se puede clasificar zona; marcar "sin ubicación"
  para resolución manual y/o advertir al operador (RN-2, RN-7; ver RN-DEL-2).
- **Coordenadas mal formadas o fuera de rango** (no parseables, lat/lon inválidos): rechazar y pedir
  recarga (RN-3); no generar enlace con datos inválidos.
- **Punto fuera de toda zona de cobertura:** la captura es válida, pero la clasificación de zona la
  resuelve RF-DEL-001 (RN-DEL-2); este caso no es un error de captura.
- **Dirección de texto sin coordenadas:** se conserva el texto, pero no habilita cálculo automático de
  envío (RN-1).
- **Ubicación corregida tras crear el pedido:** debe recalcularse el envío y regenerarse el enlace
  (RN-6); evitar que quede el costo viejo.
- **Mensaje de cliente con formato de ubicación inesperado:** la normalización (RN-3) debe fallar de
  forma controlada y dejar el pedido "sin ubicación" en vez de persistir basura.
- **Proveedor de mapas no disponible al abrir el enlace:** no afecta la persistencia ni el cálculo de
  zona (que usa coordenadas locales), sólo la visualización externa.

## 9. Criterios de aceptación
- [ ] DADO un pedido a domicilio, CUANDO el operador registra una ubicación, ENTONCES se persiste como
      `ubicacion_maps` en formato `lat,lon`.
- [ ] DADO un pedido con `ubicacion_maps` válida, CUANDO un operador pide ver la ubicación, ENTONCES
      el sistema genera un enlace de mapa que abre ese punto exacto.
- [ ] DADO un cliente que comparte su ubicación por mensajería, ENTONCES el sistema la normaliza a
      `lat,lon` y la asocia al pedido sin intervención manual.
- [ ] DADO un valor de coordenadas no parseable, ENTONCES el sistema lo rechaza y no genera enlace.
- [ ] DADO un pedido a domicilio con coordenadas dentro de una zona, ENTONCES esas coordenadas
      alimentan el cálculo de costo de envío (RF-DEL-001).
- [ ] DADO un pedido cuya ubicación se corrige, ENTONCES se recalcula el costo de envío y el enlace
      apunta al nuevo punto.
- [ ] DADO un pedido a domicilio sin coordenadas, ENTONCES queda marcado como "sin ubicación" y no se
      clasifica zona automáticamente.
- [ ] DADO un proveedor de mapas configurado, CUANDO se cambia en configuración, ENTONCES los enlaces
      se generan contra el nuevo proveedor sin cambios de código.

## 10. Fuera de alcance
- Cálculo de costo de envío y clasificación por zona → RF-DEL-001.
- Gestión (alta/edición) de las zonas de cobertura/polígonos → RF-DEL-002.
- Solicitud de la ubicación **del repartidor** vía mensajería → RF-DEL-005.
- Parsing del mensaje entrante (extracción de nombre/RUC/teléfono/ubicación) → RF-WA-002.
- Edición general de los datos del pedido → RF-PED-004.
- **Ruteo, navegación turn-by-turn, optimización de recorrido y ETA por trayecto** → no existe en el
  origen; ETA por estimación es otro tema (RF-DEL-007, 🟡).

## 11. Notas de migración / diferencias con el origen
- **Sin ruteo (decisión a mantener o ampliar):** el origen sólo arma un enlace de mapa desde `lat,lon`
  (`getGoogleMaps`) y no calcula rutas ni distancias. rafi puede conservar esto, pero queda como punto
  de extensión claro (ruteo/optimización de lotes, ver RF-DEL-003) si se decide como producto.
- **Proveedor de mapas cableado:** en el origen la URL del enlace apuntaba a un proveedor fijo. En
  rafi debe ser **configurable** (RN-5) para no atar el producto a un proveedor.
- **Enlace derivado, no almacenado:** mantener el enlace como valor calculado desde las coordenadas
  (RN-4) evita inconsistencias; el origen ya lo hacía así (lo genera al vuelo), conviene conservarlo.
- **Normalización dispersa:** la extracción de coordenadas vivía en dos lugares distintos
  (`getMapCoordinates` en SYS para mensajería, manejo separado en SRV/APP). En rafi conviene
  **centralizar** la normalización `lat,lon` como una sola regla de dominio (RN-3), reutilizada por
  toma manual y por mensajería.
- **Acoplamiento captura↔envío:** en el origen la ubicación y el costo de envío estaban entrelazados
  en el flujo de toma de pedido. En rafi conviene que la captura de ubicación dispare el recálculo de
  envío (RN-6) de forma explícita y observable, en vez de depender del orden de la UI.
- **Validación débil:** el origen aceptaba la ubicación con poca validación de formato. rafi debe
  validar rango y parseabilidad de `lat,lon` (RN-3) antes de persistir.
- **Nada de rubro:** la captura de ubicación es transversal a cualquier negocio gastronómico; no hay
  acoplamiento a un rubro que limpiar aquí, sólo el proveedor de mapas a parametrizar.
