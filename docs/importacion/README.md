# Importación de casos desde JSON y CSV (O10, `#48`)

Un caso completo (paciente, candidatas, evidencias, antecedentes, declaraciones y reglas) se importa con un solo archivo. Los dos formatos se convierten a la misma estructura, se validan y se registran en **una sola transacción** de PostgreSQL. Si algo falla, no queda ningún dato guardado y el caso no aparece en el selector.

## Endpoint

`POST /admin/cases/import`, protegido con la credencial de Administración (`Authorization: Bearer <ADMIN_API_TOKEN>`).

```json
{ "formato": "json", "contenido": "<texto del archivo>", "nombre_archivo": "caso.json" }
```

- `formato` es `json` o `csv`. `contenido` es el texto del archivo, hasta 1 000 000 caracteres; la web lo lee en el navegador y lo envía tal cual.
- **Éxito:** `201` con el expediente creado (`case.id` incluido), igual que `POST /admin/cases`. El caso queda disponible en el selector y en Prolog sin reiniciar.
- **Errores:**
  - `422` con `errors: [{field, message}]`. En CSV, cada mensaje empieza con `Fila N:`.
  - `409` si el `case.id` ya existe.
  - `401` sin credencial.

## Estructura

Es la misma de `POST /admin/cases` (`case`, `patient`, `candidates`, `evidences`, `risk_factors`, `statements`), más `reglas`, que hace el caso resoluble con el motor Prolog común.

| Campo de cada regla | Uso |
|---|---|
| `regla_id`, `candidata_id` | ID de la regla y candidata a la que aplica (debe existir en el caso) |
| `tipo` | `compatibilidad` o `exclusion` |
| `evidencias`, `antecedentes` | Compatibilidad: lista de `{id, valor}` que deben estar revelados con ese valor (al menos una evidencia). `valor` es `positivo` o `negativo` |
| `dia_min`, `dia_max` | Compatibilidad: ventana de días de inicio de las evidencias (por defecto 0–365) |
| `evidencia_id`, `valor` | Exclusión: la candidata queda `descartada` si esa evidencia se revela con ese valor (`positivo` o `negativo`) |
| `fuente_id`, `criterio` | Trazabilidad (opcionales) |

Las reglas solo aceptan valores concluyentes. Un resultado `desconocido`, `inconcluso` o `no_aplica` nunca cumple ni excluye una candidata, igual que en los casos base (U02/U03).

Las referencias se validan: la regla falla si apunta a una candidata, evidencia o antecedente que no existe en el archivo, o si su `regla_id` está repetido. Las reglas se guardan en `cases.reglas` (migración `0005_case_rules`) y FastAPI las carga en Prolog como `db_regla_compatibilidad/6` y `db_regla_exclusion/6`. `compatibilidad.pl` las usa para los casos que no son los tres base.

## Formato CSV

Dos columnas con encabezado `ruta,valor`. Cada fila asigna un valor dentro de la estructura:

```csv
ruta,valor
case.id,caso_conjuntivitis_02
patient.edad_anios,19
patient.alergias,"[{""id"": ""penicilina"", ""tipo"": ""principio_activo"", ""estado"": ""negativo""}]"
candidates[0].id,conjuntivitis_viral
candidates[0].complicaciones_asociadas,"[""queratitis""]"
evidences[0].resultado,positivo
reglas[0].evidencias[1].valor,positivo
```

- Las listas se numeran desde 0 y sin saltos (`[0]`, `[1]`, …).
- Los valores `true`, `false`, `null`, `[…]` y `{…}` se leen como JSON; el resto, como texto.
- Una ruta repetida, un índice fuera de orden o una fila con más de dos columnas se informan con su número de fila, que corresponde a la línea del archivo aunque un valor entre comillas tenga saltos de línea (en ese caso se indica la última línea del valor).
- Para guardar literalmente el texto `true`, `null` o algo que parezca JSON, escríbelo como cadena JSON entre comillas: `"""true"""`.

## Límites conocidos

- **Edición posterior:** las reglas de un caso importado no se editan desde Administración, y `PUT /admin/cases/{id}` no las modifica. Si una edición quita una evidencia o candidata que usa una regla, esa regla deja de activarse; para cambiarlas hay que volver a importar el caso con otro `case.id`.
- **Rollback:** la importación valida todo el archivo antes de escribir. Los fallos que ocurren ya dentro de la base o de la recarga de Prolog los revierte `create_admin_case`, el mismo servicio del alta manual (pruebas de `test_admin_cases_api.py`).

## Ejemplos

- [ejemplo-caso.json](../../backend/data/importacion/ejemplo-caso.json): `caso_conjuntivitis_01`.
- [ejemplo-caso.csv](../../backend/data/importacion/ejemplo-caso.csv): el mismo caso como `caso_conjuntivitis_02`.

Son casos académicos ficticios: conjuntivitis viral frente a alérgica y bacteriana, con 4 reglas de compatibilidad y 1 de exclusión. Al revelar el expediente completo, Prolog da `conjuntivitis_viral` como `confirmado_probable`. Si la prueba de adenovirus sale negativa, la descarta (`r_excl_conj_viral_prueba_neg`).

## Pruebas

| Prueba | Qué cubre |
|---|---|
| [tests/unit/test_importacion.py](../../backend/tests/unit/test_importacion.py) (`U13`) | JSON y CSV producen la misma estructura validada; reglas solo con valores concluyentes; ID inválido, valor fuera de dominio e ID duplicado con su fila; JSON muy anidado sin error 500; errores de CSV con fila (encabezado, ruta repetida o inválida, índice fuera de orden, columnas de más); JSON inválido con línea y columna; referencias inválidas, reglas duplicadas y exclusiones incompletas; dato incompleto con su fila |
| [tests/integration/test_importacion_api.py](../../backend/tests/integration/test_importacion_api.py) (`I04`) | Importar cada ejemplo, encontrarlo en `/cases` y resolverlo con Prolog (`acierto`); exclusión del caso importado; error en la última fila con rollback total; duplicado (`409`), referencia inválida (`422`) y falta de credencial (`401`) |
