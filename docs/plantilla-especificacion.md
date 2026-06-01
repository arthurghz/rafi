# Plantilla de especificación funcional

> Copiar este archivo para crear una nueva especificación. Mantener todas las secciones; si una no
> aplica, escribir explícitamente "No aplica" y por qué. Las especificaciones son **agnósticas de
> tecnología**: describen comportamiento y reglas, no implementación.

---

# RF-XXX-NNN: <Nombre de la funcionalidad>

| Campo | Valor |
|-------|-------|
| **Módulo** | <Pedidos / Preparación / …> |
| **Estado en origen** | ✅ Real / 🟡 Parcial / 💡 Aspiracional |
| **Origen legado** | <SRV / SYS / KIT / APP + archivos:línea de referencia> |
| **Prioridad** | Alta / Media / Baja |
| **Depende de** | <otros RF-…> |

## 1. Propósito
Una a tres frases: qué problema de negocio resuelve y para quién.

## 2. Actores
Quiénes la usan o disparan (ver roles en `referencia/reglas-de-negocio-transversales.md`).

## 3. Historias de usuario
- **Como** <actor> **quiero** <acción> **para** <beneficio>.

## 4. Comportamiento funcional
Descripción del flujo principal paso a paso. Incluir variantes relevantes. Es el núcleo de la
especificación: debe poder leerse sin mirar el código legado.

## 5. Reglas de negocio
Reglas, fórmulas, constantes y validaciones concretas (con sus valores reales del SGLG). Numeradas
para poder referenciarlas: RN-1, RN-2, …

## 6. Datos y entidades
Entidades y campos que esta funcionalidad lee o escribe (referenciar
`referencia/modelo-de-dominio.md`). Indicar campos obligatorios, formatos y valores por defecto.

## 7. Estados y transiciones
Si la funcionalidad cambia estados, detallar el antes/después y las transiciones permitidas
(referenciar la máquina de estados transversal cuando aplique).

## 8. Casos borde y manejo de errores
Qué pasa ante datos inválidos, conflictos, desconexión, valores ausentes, concurrencia, etc.

## 9. Criterios de aceptación
Lista verificable (Gherkin DADO/CUANDO/ENTONCES o checklist). Cada criterio debe ser testeable.

## 10. Fuera de alcance
Lo que esta funcionalidad **no** cubre (y, si corresponde, a qué otra RF pertenece).

## 11. Notas de migración / diferencias con SGLG
Comportamientos del legado que conviene **corregir, simplificar o descartar** en rafi (deuda técnica
conocida, stubs, código muerto). Aquí se documenta la decisión de "copiar tal cual" vs "mejorar".
