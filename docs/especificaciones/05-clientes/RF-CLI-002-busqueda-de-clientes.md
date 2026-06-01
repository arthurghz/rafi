# RF-CLI-002: Búsqueda de clientes

| Campo | Valor |
|-------|-------|
| **Módulo** | Clientes |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SYS `main.py`: `get_clients`/`cargador_clientes` (carga de la base de clientes), `pestaña_clientes` + `nombre_entry`/`nameentry` + `putter_client` + `insertar_tabla_clientes` (filtro en la lista de clientes), `cargar_datos` y `cargar_cliente` (selección que vuelca los datos del cliente a la ventana de pedido), `retorno_cliente` (refresco tras alta/edición). Trazabilidad: el cliente se modela con `pedidoTemplate.Clientes(id_clientes, nombre, telefono, direccion, ruc)`. |
| **Prioridad** | Alta |
| **Depende de** | RF-CLI-001 (ficha de cliente), RF-CLI-004 (normalización), RF-USR-001 (sesión), RF-PED-007 (sincronización en tiempo real) |

## 1. Propósito
Permitir localizar un cliente ya registrado por nombre, teléfono o RUC para reusar sus datos
(dirección, teléfono, RUC) al cargar un pedido —en mostrador, por teléfono o por mensajería— sin
volver a tipearlos, y derivar al alta si no existe. Reduce el tiempo de identificación del cliente.

## 2. Actores
- **Cajero/Vendedor**: busca y selecciona el cliente al tomar el pedido (actor principal).
- **Administrador / Atención al cliente**: buscan clientes desde la lista para consulta o edición.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-*.)

## 3. Historias de usuario
- **Como** cajero **quiero** escribir parte del nombre, teléfono o RUC y ver las coincidencias
  **para** seleccionar al cliente sin reescribir sus datos.
- **Como** cajero **quiero** que al elegir un cliente sus datos se carguen en el pedido
  **para** no volver a ingresar dirección, teléfono y RUC.
- **Como** cajero **quiero** que, si el cliente no existe, pueda darlo de alta sin salir del flujo
  **para** no interrumpir la carga del pedido.

## 4. Comportamiento funcional
**Base de datos en memoria.** Al iniciar sesión, el sistema solicita la lista completa de clientes
(acción `get_clients`); el servidor responde y `cargador_clientes` arma la colección local
`self.Clientes` (cada uno con `id_clientes`, `nombre`, `telefono`, `direccion`, `ruc`). La búsqueda
opera sobre esa colección en memoria. Tras un alta/edición, `retorno_cliente` mantiene la colección
actualizada (RF-PED-007).

**Filtro en la lista de clientes** (`pestaña_clientes` → `putter_client`):
1. El usuario abre la pestaña de clientes; se muestra la tabla completa ordenada.
2. Escribe un término en el campo de búsqueda (Entry `nombre_entry`, ligado a `nameentry`).
3. A cada cambio del término, `putter_client` recorre `self.Clientes` y arma la lista de los que
   **coinciden** con el término en `nombre`, `ruc`, `telefono` **o** `direccion` (el término "está
   contenido en" alguno de esos campos); `insertar_tabla_clientes` repinta la tabla con esa lista.
4. Si el término queda **vacío**, la tabla queda **vacía** (no se repinta el universo completo; el
   universo sólo se muestra al abrir la pestaña).

**Selección hacia el pedido** (`cargar_datos` / `cargar_cliente`):
1. Desde la pestaña de clientes (abierta en modo pedido) el usuario elige una fila.
2. `cargar_cliente` toma el cliente seleccionado, vuelca sus datos a la ventana de pedido —nombre,
   `telefono`, `direccion` y `ruc`— y cierra la pestaña de clientes.
3. `cargar_datos` cumple el mismo rol cuando la identificación viene de otra fuente (p. ej. un RUC o
   un teléfono ya conocido): recorre `self.Clientes` y, si encuentra al cliente, precarga sus campos.

**Identificación por teléfono.** Cuando la identificación llega desde mensajería (bot de WhatsApp,
RF-WA-002, `bot/wp.js`), el flujo busca al cliente por su número para precargarlo si ya existe.

**Alta si no existe.** Si la búsqueda no arroja al cliente buscado, se crea desde la ficha de cliente
(RF-CLI-001) con los datos ya tipeados; al guardar, `retorno_cliente` lo incorpora a `self.Clientes`
y queda disponible para selección inmediata.

## 5. Reglas de negocio
- **RN-1:** El criterio de búsqueda contempla `nombre`, `ruc`, `telefono` y `direccion` del cliente
  (coincide si el término está contenido en cualquiera de esos cuatro campos).
- **RN-2:** La coincidencia es **parcial** (contiene). En el origen la insensibilidad a mayúsculas se
  aplica al término y a `nombre`/`ruc`, pero **no** a `telefono`/`direccion` (ver notas de migración);
  rafi debe normalizar todos los campos para una coincidencia consistente sin distinguir mayúsculas.
- **RN-3:** La búsqueda opera sobre la colección local `self.Clientes`, que se obtiene del servidor
  con `get_clients` al iniciar sesión y se refresca tras altas/ediciones (RF-PED-007).
- **RN-4:** Al seleccionar un cliente para el pedido, se vuelcan sus datos: `nombre`, `telefono`,
  `direccion` y `ruc`.
- **RN-5:** La comparación por teléfono debe ignorar el formato (comparar sólo dígitos), conforme a la
  normalización de teléfonos (RF-CLI-004).
- **RN-6:** Si la búsqueda no encuentra al cliente, se procede al alta con los datos ya ingresados
  (RF-CLI-001).
- **RN-7:** La búsqueda es de **sólo lectura**: no modifica clientes.
- La operación requiere sesión válida (RN-SES-1, RN-SES-4).

## 6. Datos y entidades
Lee la entidad **Cliente** (`Clientes`: `id_clientes`, `nombre`, `telefono`, `direccion`, `ruc`). La
selección vuelca esos campos a la ventana de pedido (RF-PED-001). El alta (RF-CLI-001) escribe un
Cliente nuevo. Ver `referencia/modelo-de-dominio.md`.

Entrada: término de búsqueda (texto libre). Salida: lista de clientes coincidentes; cliente
seleccionado con sus campos cargados en el pedido.

## 7. Estados y transiciones
No cambia el estado de ningún pedido ni del cliente. Sólo afecta el **contexto de selección**: fija
el cliente y sus datos en la ventana de pedido, insumo de RF-PED-001. No aplica la máquina de estados
del pedido.

## 8. Casos borde y manejo de errores
- **Término vacío en el filtro:** la tabla queda vacía (el origen no repinta el universo al borrar el
  término; el universo se ve sólo al abrir la pestaña). rafi debería volver a mostrar todo al limpiar.
- **Sin coincidencias:** no hay fila para seleccionar; el usuario procede al alta (RN-6).
- **Teléfono con separadores:** debe coincidir comparando sólo dígitos (RN-5); en el origen el filtro
  en memoria compara texto crudo (ver notas de migración).
- **Cliente sin dirección:** al seleccionarlo, el campo de dirección del pedido queda vacío; debe
  cargarse antes de un pedido a domicilio (RF-CLI-001, RN-DEL-1).
- **Muchos clientes:** la colección se carga completa en memoria y se filtra en cliente; con
  catálogos grandes esto degrada memoria/render (ver notas de migración).
- **Sin lista cargada:** si `get_clients` aún no respondió, la búsqueda no devuelve resultados aunque
  el cliente exista; debe reintentarse tras la carga.
- **Sesión expirada:** la operación debe rechazarse y pedir reautenticación (RN-SES-2).

## 9. Criterios de aceptación
- [ ] DADO un término, CUANDO se busca, ENTONCES se muestran los clientes cuyo `nombre`, `ruc`,
      `telefono` o `direccion` lo **contienen**, sin distinguir mayúsculas.
- [ ] DADO un término vacío en el campo de filtro, ENTONCES la tabla de resultados queda vacía (el
      universo completo sólo se ve al abrir la pestaña de clientes).
- [ ] DADO un cliente seleccionado para el pedido, ENTONCES sus `nombre`, `telefono`, `direccion` y
      `ruc` quedan cargados en la ventana de pedido.
- [ ] DADO un teléfono guardado con separadores, CUANDO se busca por teléfono, ENTONCES coincide
      comparando sólo dígitos.
- [ ] DADO un término sin coincidencias, ENTONCES el sistema permite dar de alta al cliente con los
      datos ya ingresados (RF-CLI-001) y, tras guardar, queda disponible para selección inmediata.

## 10. Fuera de alcance
- Alta/edición completa de la ficha del cliente → RF-CLI-001.
- Consulta de RUC online (turuc) para razón social → RF-CLI-003.
- Normalización de teléfono y datos → RF-CLI-004.
- Parsing del mensaje de mensajería que aporta el teléfono/nombre → RF-WA-002.
- Búsqueda y filtrado de **pedidos** (no de clientes) → RF-PED-006.
- Uso del cliente seleccionado dentro del armado del pedido → RF-PED-001.

## 11. Notas de migración / diferencias con SGLG
- **Toda la base de clientes vive en memoria:** el origen descarga `self.Clientes` completa con
  `get_clients` y filtra en el cliente (`putter_client` sobre la colección). No hay búsqueda en
  servidor ni paginación; con muchos clientes esto no escala. rafi debería exponer la búsqueda como
  servicio en servidor, con paginación y orden por relevancia/recencia.
- **Búsqueda por teléfono sensible al formato:** el filtro en memoria compara el teléfono como texto
  crudo; un número guardado con separadores puede no coincidir. Además, en `cargar_datos` la
  identificación por teléfono y por RUC es por **igualdad exacta** (`x.telefono == numero`,
  `x.ruc == ruc`), por lo que cualquier diferencia de formato impide reconocer al cliente. rafi debe
  normalizar a dígitos en todas las rutas de búsqueda (RN-5, RF-CLI-004).
- **Insensibilidad a mayúsculas incompleta:** `putter_client` hace `reco.upper() in x.nombre.upper()`
  y `... in x.ruc.upper()`, pero para `telefono` y `direccion` compara contra el campo **sin**
  `.upper()`; el filtro por dirección distingue mayúsculas. rafi debe unificar la normalización
  (RN-2).
- **Modelo de dirección único:** el origen guarda una sola `direccion` (texto) por cliente, no una
  lista de direcciones; no existe "selección rápida entre varias direcciones". rafi debería modelar
  Cliente 1—N Direcciones y permitir elegir una al cargar el pedido.
- **Sin antirrebote (debounce):** el filtro se dispara en cada cambio del término (vía la variable
  `nameentry`); aceptable en memoria, pero al migrar la búsqueda a servidor debe incorporarse
  antirrebote para no golpear el backend por cada tecla.
- **Lógica acoplada a la UI Tkinter:** la búsqueda, el filtro y el volcado de datos (`cargar_datos`,
  `cargar_cliente`) están embebidos en métodos de la ventana de `main.py`. rafi debería extraer la
  búsqueda a un servicio de dominio reutilizable por mostrador, móvil y mensajería (RF-WA-002).
- **Doble vía de carga (`cargar_datos` vs `cargar_cliente`):** dos caminos hacen esencialmente lo
  mismo (volcar un cliente al pedido) según el disparador; rafi debería unificarlos en una sola
  operación "seleccionar cliente".
