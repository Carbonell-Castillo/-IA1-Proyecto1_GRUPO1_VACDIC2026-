# Alarmas, referencia y complicaciones (`#24`)

`evaluar_alarmas/6` ([alarmas.pl](../../backend/prolog/alarmas.pl)) decide si una sesión requiere referencia médica prioritaria, con qué regla y qué complicaciones vigila. Solo usa la evidencia ya revelada en la sesión.

```prolog
evaluar_alarmas(+CasoId, +SesionId, +EvidenciasReveladas,
                -RequiereReferencia, -AlarmasActivas, -Complicaciones)
```

- **Cuándo hay alarma:** una evidencia que el caso marca con `es_alarma = true` está revelada en `positivo`. Con otro resultado (`negativo`, `inconcluso`, `desconocido`, `no_aplica`) o sin revelar, no hay alarma.
- **`RequiereReferencia`:** `si` si hay al menos una alarma; `no` en otro caso.
- **`AlarmasActivas`:** lista ordenada de `alarma(EvidenciaId, ReglaId)`. Es la entrada que espera `recomendar_tratamiento/9` (`#22`).
- **`Complicaciones`:** lista ordenada de `complicacion(ComplicacionId, CandidataId, ReglaId)`. Cada complicación sale de la lista de la candidata en su caso.
- **Regla genérica:** una evidencia de alarma sin regla propia, por ejemplo en un caso creado desde administración, usa `r_alarm_ref_prioritaria` y no agrega complicaciones.

## Alarmas por caso

| Caso | Evidencia | Regla | Candidata | Complicaciones | Fuente |
|---|---|---|---|---|---|
| `caso_fiebre_01` | `ev_dolor_abdominal_intenso` | `r_alarm_dengue_dolor_abdominal` | `dengue` | `dengue_grave_fuga_plasmatica` | CDC Dengue |
| `caso_digestivo_01` | `ev_deshidratacion_alarma` | `r_alarm_intox_deshidratacion` | `intoxicacion_alimentaria` | `deshidratacion_moderada_grave`, `desequilibrio_electrolitico` | CDC Food Poisoning |
| `caso_respiratorio_01` | `ev_edema_periorbitario_alarma` | `r_alarm_sinusitis_celulitis_orbitaria` | `sinusitis` | `celulitis_periorbitaria`, `absceso_orbitario` | MedlinePlus Sinusitis en adultos |

Cada caso declara su alarma con `criterio_alarma_f/5`, `criterio_alarma_d/5` o `criterio_alarma_r/5`, junto a sus reglas de exclusión. Las secciones consultadas de cada fuente están en [fuentes-clinicas.md](../fuentes-clinicas.md#13-alarmas-y-complicaciones-24).

## Desde FastAPI

`prolog_engine.evaluar_alarmas(case_id, session_id, evidencias_reveladas)` devuelve:

```json
{
  "requiere_referencia": true,
  "alarmas": [
    {"evidencia_id": "ev_deshidratacion_alarma", "regla_id": "r_alarm_intox_deshidratacion"}
  ],
  "complicaciones": [
    {"complicacion_id": "desequilibrio_electrolitico", "candidata_id": "intoxicacion_alimentaria", "regla_id": "r_alarm_intox_deshidratacion"},
    {"complicacion_id": "deshidratacion_moderada_grave", "candidata_id": "intoxicacion_alimentaria", "regla_id": "r_alarm_intox_deshidratacion"}
  ]
}
```

La API lo usa así (acordado con Gahel, dueño de `#29`):
- **Estado de la sesión** (`GET /sessions/{id}` y la respuesta de cada acción): agrega `requiere_referencia`, `alarmas` y `complicaciones`, calculados solo con la evidencia revelada. La consulta muestra el aviso *Referencia médica prioritaria* en cuanto se revela la alarma.
- **Cierre** (`POST /sessions/{id}/finish`): `referral_required` sale de `evaluar_alarmas/6`; las reglas de alarma se suman a `activated_rules`, y `alarmas` y `complicaciones` se guardan en `closure_snapshot`.
- **Informe** (`GET /sessions/{id}/report`): devuelve `alarmas` y `complicaciones` del snapshot y muestra la regla y las complicaciones junto al aviso de alarma. Los informes cerrados antes de este cambio devuelven listas vacías.

## Pruebas

| Suite | Qué cubre |
|---|---|
| [alarmas.plt](../../backend/prolog/tests/alarmas.plt) | `U10` y `Q07` con y sin la alarma del caso digestivo; resultados no positivos y expediente vacío; evidencias con día; la alarma de cada caso con su regla y complicaciones; una alarma por caso con todo revelado; trazabilidad de reglas, evidencias y complicaciones; regla genérica para un caso de administración; caso no registrado y entrada inválida. |
| [test_alarmas.py](../../backend/tests/test_alarmas.py) | Salida de `prolog_engine.evaluar_alarmas`; ausencia de referencia sin alarma positiva; reglas de alarma del JSON de cada caso iguales a las de Prolog; valor de evidencia inválido rechazado; recorrido por la API (la sesión muestra la alarma al revelarla y el informe la conserva con su regla). |

**Q07 (alarma → farmacia):** `q07_alarma_digestiva_lleva_a_referencia_prioritaria` encadena `evaluar_alarmas/6` con `recomendar_tratamiento/9` (`#22`) para la paciente digestiva.
- Con `ev_deshidratacion_alarma` revelada, `recomendar_tratamiento/9` responde `referencia_prioritaria` y descarta el ondansetrón por la alarma (`r_farm_ref_alarma`).
- Sin la alarma, responde `alternativa_recomendada` con ondansetrón; la alergia a salicilatos descarta el subsalicilato de bismuto.

## Reproducción local

```bash
docker build --target prolog-test -t logic-detective/backend:prolog-test ./backend
docker run --rm logic-detective/backend:prolog-test
```
