# RF-CLI-004: Normalización de teléfono (+595) y datos

| Campo | Valor |
|-------|-------|
| **Módulo** | Clientes |
| **Estado en origen** | ✅ Real |
| **Origen legado** | SYS `libs/pedidoTemplate.py` clase `Clientes.__init__` (líneas ~93-120: teléfono `0`→`+595`, formato por bloques, nombre/dirección a mayúsculas, RUC sin espacios iniciales); KIT `libs/pedidoTemplate.py` clase `Clientes` (misma lógica duplicada, ~77-104); SYS `libs/pestañas.py` (~356-358) y `dev_tools/data-fix.py` (~22-24): misma normalización de teléfono **re-implementada** fuera de la clase. |
| **Prioridad** | Media |
| **Depende de** | RF-CLI-001 (ficha de cliente), RF-CLI-003 (consulta de RUC) |

## 1. Propósito
Garantizar que los datos de contacto de un cliente (teléfono, nombre, dirección, RUC) se almacenen
siempre en un **formato canónico y consistente**, sin importar cómo los haya tipeado el operador, para
que la búsqueda, el cobro, la mensajería y la comparación de clientes funcionen de forma fiable. Es
una **regla de dominio transversal**: cualquier alta o edición de cliente la aplica.

## 2. Actores
- **Cajero/Vendedor**: ingresa o corrige datos de cliente al tomar un pedido.
- **Administrador**: edita la ficha de cliente.
- **Sistema**: aplica la normalización automáticamente al construir/guardar un cliente, sin
  intervención del usuario.

(Ver roles en `referencia/reglas-de-negocio-transversales.md`, RN-ROL-*.)

## 3. Historias de usuario
- **Como** cajero **quiero** que el teléfono quede en formato internacional (+595) aunque yo escriba
  el número local con 0 inicial **para** poder contactar al cliente y enviarle avisos por mensajería
  sin reescribirlo.
- **Como** sistema de mensajería **quiero** recibir el teléfono ya normalizado **para** abrir el chat
  correcto sin lógica de saneo propia.
- **Como** administrador **quiero** que nombres y direcciones queden uniformes (mayúsculas, sin
  espacios sobrantes) **para** evitar clientes duplicados por diferencias de tipeo.

## 4. Comportamiento funcional
La normalización se ejecuta **al construir o guardar la entidad Cliente** (y al usar sus datos en un
pedido). Es idempotente: aplicarla sobre un valor ya normalizado no lo altera. Pasos por campo:

1. **Nombre:**
   - Si el valor es nulo/centinela (`NULL`, vacío) → se trata como cadena vacía.
   - Se convierte a **MAYÚSCULAS**.

2. **Teléfono** (regla central, RN-1..RN-4):
   - Si el valor es nulo/centinela (`NULL`, `None`) → se deja **vacío**.
   - Si **empieza con `0`** (número local): se quitan los espacios y se reemplaza el **primer** `0`
     por el prefijo internacional **`+595`** (Paraguay).
   - Si **empieza con `+`** (ya internacional): se quitan los espacios y se reformatea por bloques
     legibles `+NNN NNN resto` (prefijo de 4 + 3 + el resto).
   - Cualquier otra forma (sin `0` ni `+` inicial) se deja **tal cual** (no se infiere prefijo).
   - El resultado se pasa a mayúsculas (inocuo para dígitos).

3. **Dirección:**
   - Si es nulo/centinela → cadena vacía.
   - Se convierte a **MAYÚSCULAS** y se **recorta el espacio inicial** (trim a la izquierda).

4. **RUC:**
   - Si es nulo/centinela → cadena vacía.
   - Se **recorta el espacio inicial**. (La validación/consulta del RUC vive en RF-CLI-003.)

> Conversión a entidad de dominio: rafi expone esta normalización como un **servicio/función de
> dominio reutilizable**, invocado en un único punto, no replicado por cada pantalla (ver sección 11).

## 5. Reglas de negocio
- **RN-1:** Un teléfono que **empieza con `0`** se canonicaliza reemplazando ese primer `0` por
  `+595` (prefijo país Paraguay), tras eliminar espacios. Ejemplo: `0981 123 456` → `+595981123456`.
- **RN-2:** Un teléfono que **empieza con `+`** se reformatea por bloques: primeros 4 caracteres,
  siguientes 3, y el resto, separados por espacio. Ejemplo: `+595981123456` → `+595 981 123456`.
- **RN-3:** El prefijo `+595` es el **valor por defecto del mercado (Paraguay)**; en rafi debe ser
  **configurable por negocio/localidad** (código de país parametrizable), no cableado.
- **RN-4:** Valores centinela de teléfono (`NULL`, `None`, vacío) se normalizan a **cadena vacía**;
  un teléfono no es obligatorio para crear un cliente.
- **RN-5:** **Nombre** y **dirección** se almacenan en **MAYÚSCULAS**.
- **RN-6:** **Dirección** y **RUC** se almacenan sin **espacio inicial** (trim izquierdo). El origen
  sólo recortaba a la izquierda; rafi debería hacer **trim completo** (ver sección 11).
- **RN-7:** La normalización es **idempotente**: re-aplicarla no cambia un valor ya canónico.
- **RN-8:** La normalización es **independiente del rubro**: no depende de categorías de producto,
  etapas de preparación ni de ningún concepto del catálogo.
- **RN-9 (deuda del origen):** Si el teléfono empieza con `+` pero es más corto que el formato
  esperado, el reformateo por bloques produce un valor mal segmentado; el origen lo silencia con un
  `try/except`. rafi debe validar longitud antes de segmentar (ver sección 11).

## 6. Datos y entidades
Escribe/normaliza la entidad **Cliente** (`Clientes`): `nombre`, `telefono`, `direccion`, `ruc`
(ver `referencia/modelo-de-dominio.md`). Los mismos campos normalizados se copian al **Pedido**
cuando se toma uno (`telefono`, `ruc`, `ubicacion`/dirección, `cliente`/nombre).

| Campo | Formato canónico | Obligatorio | Default |
|-------|------------------|-------------|---------|
| `nombre` | MAYÚSCULAS | No (puede quedar vacío) | `""` |
| `telefono` | `+595…` o `+NNN NNN resto`; vacío si ausente | No | `""` |
| `direccion` | MAYÚSCULAS, sin espacio inicial | No | `""` |
| `ruc` | sin espacio inicial | No | `""` |

## 7. Estados y transiciones
No aplica: la normalización no cambia el estado del pedido ni de ninguna máquina de estados. Es una
transformación de datos previa a la persistencia.

## 8. Casos borde y manejo de errores
- **Teléfono vacío / `NULL` / `None`:** queda `""`; no se aplica prefijo. No bloquea el alta.
- **Teléfono con varios `0` (p. ej. `0001…`):** sólo se reemplaza el **primer** `0` (RN-1); el resto
  se conserva. rafi debería normalizar también ceros redundantes iniciales (ver sección 11).
- **Teléfono ya en `+595` con espacios:** se quitan espacios y se vuelve a segmentar (idempotente,
  RN-7).
- **Teléfono `+` demasiado corto:** el reformateo por bloques puede partir mal el número; el origen
  lo ignora con `try/except` silencioso (RN-9). rafi debe validar y, si no es válido, conservar el
  original o señalar el error.
- **Número local sin `0` (p. ej. `981123456`):** el origen **no** le agrega prefijo (se guarda tal
  cual). rafi debería decidir una política explícita (asumir local y prefijar, o pedir confirmación).
- **Nombre/dirección con `NULL` literal (centinela de DB):** se trata como vacío, no se guarda el
  texto `"NULL"`.
- **Espacios internos en RUC:** el origen sólo recorta el inicio; pueden quedar espacios internos.
  rafi debería quitar todos los espacios del RUC (ver sección 11).

## 9. Criterios de aceptación
- [ ] DADO un teléfono `0981 123 456`, CUANDO se normaliza, ENTONCES queda `+595981123456`
      (sin espacios y con el primer `0` reemplazado por `+595`).
- [ ] DADO un teléfono `+595981123456`, CUANDO se normaliza, ENTONCES queda segmentado por bloques
      `+595 981 123456`.
- [ ] DADO un teléfono vacío, `NULL` o `None`, CUANDO se normaliza, ENTONCES queda `""` y el alta no
      se bloquea.
- [ ] DADO un nombre `juan perez`, CUANDO se normaliza, ENTONCES queda `JUAN PEREZ`.
- [ ] DADO una dirección ` av. principal 123`, CUANDO se normaliza, ENTONCES queda en MAYÚSCULAS y
      sin el espacio inicial.
- [ ] DADO un RUC ` 80012345-6`, CUANDO se normaliza, ENTONCES se elimina el espacio inicial.
- [ ] DADO un valor ya normalizado, CUANDO se normaliza otra vez, ENTONCES no cambia (idempotencia).
- [ ] DADO un prefijo de país configurado distinto de `+595`, CUANDO se normaliza un número local,
      ENTONCES se usa el prefijo configurado (no `+595` cableado).

## 10. Fuera de alcance
- Alta/edición de la ficha de cliente y persistencia → RF-CLI-001.
- Búsqueda y deduplicación de clientes → RF-CLI-002.
- Validación y consulta de razón social por RUC (turuc) → RF-CLI-003.
- Captura de coordenadas de ubicación (`ubicacion_maps`) → RF-DEL-008.
- Envío de mensajes al cliente/repartidor usando el teléfono normalizado → RF-WA-003 / RF-WA-004.

## 11. Notas de migración / diferencias con el origen
- **Lógica duplicada y dispersa:** la misma normalización de teléfono está re-implementada en al
  menos cuatro lugares con variantes sutiles: `pedidoTemplate.py` (SYS y KIT), `libs/pestañas.py`
  (~356-358, con un fallback `"+595" + telefono`) y `dev_tools/data-fix.py` (~22-24, mismo fallback).
  rafi debe **centralizarla en un único servicio de dominio** invocado desde todos los puntos de
  entrada (alta, edición, toma de pedido, importación, bot).
- **Inconsistencia entre copias:** algunas copias agregan `+595` por concatenación cuando el número
  **no** empieza con `0` (caso que la clase `Clientes` deja sin prefijo). Unificar la política.
- **Prefijo cableado:** `+595` está hardcodeado; en rafi (gastronomía general, posible multi-país)
  debe ser **configuración** (RN-3).
- **Segmentación frágil:** el formato por bloques `[0:4],[4:7],[7:]` asume una longitud fija y se
  protege con `try/except: pass`, que esconde errores (RN-9). Reemplazar por validación explícita de
  longitud/formato; idealmente usar una librería de teléfonos (E.164) en vez de slicing manual.
- **Trim incompleto:** sólo se hace `lstrip()` en dirección y RUC; quedan espacios a la derecha e
  internos. rafi debería hacer **trim completo** y, para el RUC, eliminar todos los espacios (RN-6).
- **Mayúsculas forzadas:** convertir nombre/dirección a MAYÚSCULAS es heredado de la comanda impresa;
  rafi puede conservar el casing original y normalizar sólo para **comparación/búsqueda** (clave de
  deduplicación), mostrando el texto tal como se ingresó.
- **Centinela `"NULL"` como string:** el origen compara contra el literal `"NULL"` por acoplamiento a
  cómo la DB devolvía nulos; rafi debe trabajar con nulos reales y no con cadenas centinela.
- **Acoplamiento a tabla con nombre de negocio:** las copias de edición/borrado referencian una tabla
  con sufijo de marca (`Clientes_Tasty`); en rafi el nombre de tabla es agnóstico y multi-negocio.
