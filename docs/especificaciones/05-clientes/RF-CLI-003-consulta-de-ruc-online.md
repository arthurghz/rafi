# RF-CLI-003: Consulta de RUC online (turuc.com.py)

| Campo | Valor |
|---|---|
| **Código** | RF-CLI-003 |
| **Módulo** | 05-clientes |
| **Estado en origen** | ✅ Real |
| **Origen legado** | `sglg-app/lib/providers/ruc_provider.dart`, `sglg-system/selenium1.py:BusquedaOnline` |
| **Prioridad** | Media |
| **Depende de** | RF-CLI-001 |

---

## 1. Objetivo

Asistir la carga de datos fiscales del cliente consultando en línea el padrón público de contribuyentes de Paraguay (turuc.com.py): a partir de un RUC ingresado, el sistema autocompleta la razón social, reduciendo errores de tipeo y facturas rechazadas.

---

## 2. Alcance

- **Incluye:** búsqueda de contribuyentes por RUC contra el servicio externo, autocompletado de la razón social en el formulario de cliente, manejo de resultados múltiples, cacheo de respuestas y degradación silenciosa ante fallo del servicio.
- **No incluye:** la creación o edición del cliente en sí (ver RF-CLI-001), la validación oficial del timbrado, ni la emisión de la factura electrónica (ver RF-FAC-001). La consulta es **asistencia, nunca un bloqueo** para guardar el cliente o el pedido.

---

## 3. Actores y roles

- **Cajero / Vendedor:** dispara la consulta al cargar el RUC de un cliente nuevo o al editar uno existente.
- **Cliente final (canal de autoservicio):** al registrar sus datos puede beneficiarse del autocompletado de razón social.
- Referencia: ver `RN-ROL-*` en `referencia/reglas-de-negocio-transversales.md`.

---

## 4. Precondiciones

- El usuario está en el formulario de alta/edición de cliente (ver RF-CLI-001) o en la selección de cliente de un pedido (ver RF-PED-001).
- Existe un valor de RUC ingresado (o un fragmento numérico suficiente para buscar).
- Hay conectividad de red disponible; si no la hay, la funcionalidad se omite sin interrumpir el flujo (ver RN-7).
- El usuario tiene sesión activa con rol habilitado (ver `RN-SES-*`).

---

## 5. Flujo principal

1. El usuario ingresa el RUC en el campo correspondiente del formulario de cliente.
2. Al confirmar el campo (o tras una pausa de tecleo), el sistema lanza la consulta al servicio externo de padrón de contribuyentes con el RUC como criterio de búsqueda.
3. El servicio responde con una lista de contribuyentes coincidentes, cada uno con su RUC y su razón social.
4. **Si hay exactamente una coincidencia:** el sistema autocompleta el campo de razón social con el valor devuelto.
5. **Si hay varias coincidencias:** el sistema ofrece una lista para que el usuario seleccione el contribuyente correcto; al seleccionar, se autocompleta la razón social y, opcionalmente, se normaliza el RUC.
6. El usuario puede aceptar el valor sugerido o editarlo manualmente (el dato nunca queda bloqueado).
7. El usuario continúa con el guardado del cliente (ver RF-CLI-001), que no depende del resultado de esta consulta.

---

## 6. Flujos alternativos y errores

- **Sin coincidencias:** el sistema no autocompleta nada, no muestra error bloqueante y permite cargar la razón social a mano.
- **Servicio externo caído, timeout o error de red:** la consulta se aborta silenciosamente; el formulario sigue operativo con carga manual (ver RN-7). Se registra el fallo para diagnóstico, sin alertar de forma intrusiva al usuario.
- **Respuesta cacheada disponible:** si el RUC ya fue consultado dentro de la ventana de cache vigente, se devuelve el resultado almacenado sin llamar al servicio (ver `RN-INT-1` y RN-5).
- **RUC parcial o inválido:** si el criterio es demasiado corto, no se dispara la consulta; no se generan errores.
- **Datos devueltos incompletos** (razón social vacía): se autocompleta sólo lo disponible y se deja el resto para edición manual.

---

## 7. Reglas de negocio

- **RN-1:** La consulta de RUC es **asistencia, no validación obligatoria**: ningún resultado (ni la ausencia de resultados ni un fallo del servicio) puede impedir guardar el cliente o confirmar el pedido.
- **RN-2:** El criterio de búsqueda es el RUC ingresado; el servicio puede devolver **cero, una o varias** coincidencias, cada una con `ruc` y `razonSocial`.
- **RN-3:** Con una sola coincidencia, la razón social se autocompleta automáticamente; con varias, se requiere selección explícita del usuario.
- **RN-4:** El valor autocompletado es siempre **editable** por el usuario; el sistema nunca sobrescribe un valor sin posibilidad de corrección.
- **RN-5:** Las respuestas se **cachean** por RUC para reducir latencia y llamadas repetidas al servicio externo (ver `RN-INT-1`).
- **RN-6:** El RUC y la razón social resultantes alimentan los campos fiscales del cliente usados en facturación electrónica (ver `RN-FAC-2`).
- **RN-7:** Ante indisponibilidad del servicio externo, la operación **degrada con elegancia** (carga manual) sin bloquear el flujo (ver `RN-INT-1`).
- **RN-8:** Los montos y demás datos del cliente no se ven afectados por esta consulta; sólo se completan campos fiscales textuales.

---

## 8. Datos y entidades

- **Cliente:** se completan/actualizan los campos `ruc` y `razonSocial` (ver `referencia/modelo-de-dominio.md`, entidad Cliente — campos fiscales).
- **ResultadoConsultaRUC (transitorio):** lista de `{ ruc, razonSocial }` devuelta por el servicio externo; no se persiste como entidad propia, sólo alimenta el formulario de Cliente y la cache de integraciones.
- Referencia: ver `referencia/modelo-de-dominio.md` (Cliente, campos fiscales) y `RN-FAC-*`.

---

## 9. Integraciones y dependencias

- **Servicio externo de padrón de contribuyentes (turuc.com.py):** consulta HTTP de búsqueda por RUC que devuelve una colección de contribuyentes con `ruc` y `razonSocial`. Gobernado por `RN-INT-1` (cache + tolerancia a fallos).
  - En el origen, la app móvil consume directamente la API HTTP del servicio (`ruc_provider.dart`), mientras que el sistema legado de escritorio resolvía la misma necesidad mediante automatización de navegador con Selenium (`selenium1.py:BusquedaOnline`). rafi debe unificar ambos en un único cliente HTTP de backend.
- **Facturación electrónica:** los datos obtenidos se usan al facturar (ver RF-FAC-001).
- Otras specs: RF-CLI-001 (alta/edición de cliente), RF-PED-001 (creación de pedido con selección de cliente).

---

## 10. Criterios de aceptación

- **DADO** un RUC válido con una única coincidencia en el padrón, **CUANDO** el usuario lo ingresa, **ENTONCES** el sistema autocompleta la razón social con el valor devuelto.
- **DADO** un RUC con varias coincidencias, **CUANDO** el usuario lo consulta, **ENTONCES** el sistema presenta la lista y autocompleta sólo tras la selección del usuario.
- **DADO** un RUC sin coincidencias, **CUANDO** se consulta, **ENTONCES** no se autocompleta nada y el usuario puede cargar la razón social manualmente sin errores bloqueantes.
- **DADO** que el servicio externo está caído o hay timeout, **CUANDO** el usuario ingresa un RUC, **ENTONCES** el formulario permanece operativo y permite guardar el cliente con carga manual.
- **DADO** un RUC ya consultado dentro de la ventana de cache, **CUANDO** se vuelve a consultar, **ENTONCES** el resultado se sirve desde cache sin nueva llamada al servicio externo.
- **DADO** un valor de razón social autocompletado, **CUANDO** el usuario lo edita, **ENTONCES** el sistema conserva el valor editado por el usuario.

---

## 11. Notas de migración

- **Doble implementación a unificar:** el origen resolvía la misma consulta de dos formas distintas y frágiles — scraping con Selenium en el sistema de escritorio (`selenium1.py:BusquedaOnline`, dependiente de un navegador y del HTML del sitio) y llamada HTTP directa desde la app (`ruc_provider.dart`). rafi debe consolidar en **un único servicio de backend** que exponga la consulta a todos los canales y centralice la cache.
- **URL y contrato cableados:** el endpoint y la forma de respuesta (`data.contribuyentes[].{ruc, razonSocial}`) estaban embebidos en el cliente. rafi debe externalizar la URL base y el mapeo como configuración de integración, para tolerar cambios del proveedor sin recompilar.
- **Cache inexistente o por cliente:** en el origen no había una cache compartida; cada canal repetía las consultas. rafi debe implementar la cache transversal definida en `RN-INT-1`.
- **Acoplamiento de UI a la red:** el autocompletado en la app asumía conectividad. rafi debe garantizar degradación elegante y no bloqueante (RN-1, RN-7) como comportamiento de primera clase.
- **Dependencia de un proveedor externo no oficial:** turuc.com.py es un servicio de terceros sobre el padrón; conviene aislar la integración tras una interfaz para poder sustituir la fuente (p. ej. un servicio oficial) sin afectar al resto del sistema.
