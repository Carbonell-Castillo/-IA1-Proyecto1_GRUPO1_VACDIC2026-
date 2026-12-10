# Ficha Clínica del Caso 3: Problema Respiratorio (`caso_respiratorio_01`)

- **Archivo JSON oficial:** [caso_respiratorio_01.json](../../backend/data/casos/caso_respiratorio_01.json)
- **Módulo Prolog del caso:** [caso_respiratorio.pl](../../backend/prolog/casos/caso_respiratorio.pl)
- **Suite de pruebas Prolog:** [caso_respiratorio.plt](../../backend/prolog/tests/caso_respiratorio.plt)
- **Suite de pruebas Python:** [test_caso_respiratorio.py](../../backend/tests/test_caso_respiratorio.py)
- **Fuentes clínicas verificables:** [fuentes-clinicas.md](../fuentes-clinicas.md)
- **Contrato base:** [contrato-python-prolog.md](../contrato-python-prolog.md)

> **Nota académica:** Todos los datos demográficos, cronología y resultados asignados a `pac_respiratorio_01` son **100 % ficticios** con fines académicos. Los criterios clínicos de compatibilidad, exclusión, signos de alarma y restricciones farmacológicas se respaldan en las fichas de MedlinePlus citadas en [fuentes-clinicas.md](../fuentes-clinicas.md).

---

## 1. Datos Ficticios del Paciente (`pac_respiratorio_01`)

| Campo | Valor | Tipo / Estado explícito |
|---|---|---|
| **ID del caso / paciente** | `caso_respiratorio_01` / `pac_respiratorio_01` | Átomos estables (`#3`) |
| **Motivo de consulta** | Congestión nasal de 9 días de evolución, secreción nasal espesa, dolor facial maxilar y empeoramiento tras mejoría inicial. | Visible al iniciar |
| **Edad / Peso / Sexo** | `34` `anios` · `64.0` `kg` · `femenino` | Datos medidos numéricos |
| **Embarazo** | `negativo` | Explícito |
| **Alergias** | `penicilina` (`positivo`), `amoxicilina` (`positivo`), `acetaminofen` (`negativo`), `macrolidos` (`desconocido`) | Limita antibióticos betalactámicos |
| **Enfermedades crónicas** | `hipertension_arterial` (`positivo`), `asma_bronquial` (`negativo`) | Limita descongestionantes sistémicos |
| **Medicamentos actuales** | `losartan` (`positivo`, `50` `mg` cada `24` h), `pseudoefedrina` (`negativo`) | Tratamiento previo antihipertensivo |

---

## 2. Las 4 Enfermedades Candidatas (`candidates`)

| ID (`id`) | Nombre | Complicaciones asociadas (`#24`) |
|---|---|---|
| `sinusitis` | Sinusitis aguda *(diagnóstico objetivo del caso)* | `celulitis_periorbitaria`, `absceso_orbitario`, `meningitis_bacteriana_secundaria` |
| `resfriado_comun` | Resfriado común | `sinusitis_aguda_secundaria`, `otitis_media_aguda` |
| `rinitis_alergica` | Rinitis alérgica | `rinosinusitis_cronica`, `exacerbacion_hiperreactividad_bronquial` |
| `bronquitis` | Bronquitis aguda | `neumonia_secundaria`, `broncoespasmo_prolongado` |

---

## 3. Evidencias con Cronología (`15` elementos; todas ocultas al inicio)

Repartidas en **6 síntomas**, **4 signos** y **5 pruebas** (`visible_inicio = false`). Incluyen valores `positivo`, `negativo` e `inconcluso`, y un signo de alarma (`es_alarma = true`).

| Orden | Día | ID (`ev_*`) | Tipo | Resultado | Medición / Unidad | Alarma | Descripción clínica ficticia |
|---:|---:|---|---|---|---|---|---|
| 1 | 1 | `ev_congestion_nasal` | `sintoma` | `positivo` | `no_aplica` | `false` | Congestión y obstrucción nasal bilateral persistente desde el día 1. |
| 2 | 3 | `ev_rinorrea_purulenta` | `signo` | `positivo` | `no_aplica` | `false` | Secreción nasal espesa amarillo-verdosa observada en rinoscopia. |
| 3 | 4 | `ev_dolor_facial_maxilar` | `sintoma` | `positivo` | `no_aplica` | `false` | Dolor y presión facial sobre senos maxilares al inclinar la cabeza. |
| 4 | 5 | `ev_fiebre_moderada` | `signo` | `positivo` | `38.3` `C` | `false` | Temperatura corporal elevada cuantificada durante el empeoramiento. |
| 5 | 7 | `ev_empeoramiento_tras_mejoria` | `sintoma` | `positivo` | `no_aplica` | `false` | Empeoramiento clínico bifásico tras aparente mejoría gripal inicial. |
| 6 | 1 | `ev_estornudos_salvas` | `sintoma` | `negativo` | `no_aplica` | `false` | Estornudos frecuentes en salvas ante exposición ambiental. |
| 7 | 1 | `ev_prurito_ocular_nasal` | `sintoma` | `negativo` | `no_aplica` | `false` | Prurito ocular y nasal intenso con lagrimeo claro. |
| 8 | 6 | `ev_prueba_ige_especifica` | `prueba` | `negativo` | `no_aplica` | `false` | Panel serológico de IgE específica para aeroalérgenos comunes. |
| 9 | 5 | `ev_tos_productiva_prolongada` | `sintoma` | `negativo` | `no_aplica` | `false` | Tos profunda predominante con expectoración bronquial persistente. |
| 10 | 6 | `ev_sibilancias_auscultacion` | `signo` | `negativo` | `no_aplica` | `false` | Sibilancias o roncus difusos a la auscultación pulmonar. |
| 11 | 7 | `ev_radiografia_torax` | `prueba` | `negativo` | `no_aplica` | `false` | Radiografía de tórax sin consolidaciones ni compromiso bronquial. |
| 12 | 7 | `ev_prueba_rapida_viral_respiratoria` | `prueba` | `negativo` | `no_aplica` | `false` | Panel rápido viral respiratorio (rinovirus/influenza/VSR). |
| 13 | 8 | `ev_endoscopia_transiluminacion_sinusal` | `prueba` | `positivo` | `no_aplica` | `false` | Evaluación sinusal con ocupación mucopurulenta de seno maxilar. |
| 14 | 8 | `ev_edema_periorbitario_alarma` | `signo` | `positivo` | `no_aplica` | **`true`** | Edema y eritema periorbitario unilateral (alarma para referencia médica). |
| 15 | 6 | `ev_cultivo_exudado_nasal` | `prueba` | `inconcluso` | `no_aplica` | `false` | Hisopado nasal superficial con flora mixta no concluyente. |

---

## 4. Antecedentes (`6` elementos) y Declaraciones (`6` elementos)

### 4.1 Antecedentes / Factores de riesgo (`risk_factors`)

| ID (`ant_*`) | Categoría | Valor | Descripción ficticia |
|---|---|---|---|
| `ant_infeccion_viral_previa` | `patologico` | `positivo` | Infección viral respiratoria leve hace 10 días con mejoría parcial previa. |
| `ant_exposicion_alergenos_estacionales` | `ambiental` | `negativo` | Exposición reciente a polen, polvo doméstico o cambios estacionales. |
| `ant_tabaquismo_activo` | `ambiental` | `negativo` | Tabaquismo activo o exposición crónica a humo irritante. |
| `ant_contacto_respiratorio_reciente` | `epidemiologico` | `positivo` | Convivencia con familiares con resfriado común en las últimas 2 semanas. |
| `ant_desviacion_tabique_nasal` | `patologico` | `desconocido` | Antecedente anatómico documentado de desviación septal o pólipos. |
| `ant_asma_bronquial` | `patologico` | `negativo` | Antecedente personal de asma bronquial o hiperreactividad aérea. |

### 4.2 Declaraciones (`statements`, preparadas para `#17`)

| ID (`dec_*`) | Fuente | Momento | `ref_concepto` | Valor declarado | Contraste esperado (`#17`) |
|---|---|---|---|---|---|
| `dec_niega_fiebre_reciente` | `paciente` | `dia_5` | `fiebre_moderada` | `negativo` | Contradice a `ev_fiebre_moderada` revelada (`38.3 C`) y a `dec_familiar_confirma_fiebre`. |
| `dec_familiar_confirma_fiebre` | `familiar` | `dia_5` | `fiebre_moderada` | `positivo` | Confirma fiebre medida con termómetro. |
| `dec_niega_alergia_penicilina` | `paciente` | `dia_6` | `alergia_penicilina` | `negativo` | Contradice a `dec_familiar_reaccion_amoxicilina` (`declaracion_vs_declaracion`). |
| `dec_familiar_reaccion_amoxicilina` | `familiar` | `dia_6` | `alergia_penicilina` | `positivo` | Reporta episodio previo de urticaria tras tomar amoxicilina. |
| `dec_niega_empeoramiento` | `paciente` | `dia_7` | `empeoramiento_tras_mejoria` | `negativo` | Contradice a `ev_empeoramiento_tras_mejoria` revelada. |
| `dec_acepta_congestion_nasal` | `paciente` | `dia_1` | `congestion_nasal` | `positivo` | Coincide con `ev_congestion_nasal = positivo`. |

---

## 5. Catálogo de `12` Reglas de Inferencia (`ReglaId`: 11 de compatibilidad de B16 y 1 de alarma de `#24`)

> Las reglas específicas de contradicciones (`#17`) y descarte farmacéutico (`#22`) se implementan y prueban en sus propias issues; aquí se modelan y verifican 11 reglas ejecutables de compatibilidad sin forzar descartes automáticos por pruebas negativas aisladas. La regla de alarma `r_alarm_sinusitis_celulitis_orbitaria` se agregó en `#24` y se evalúa en `alarmas.pl`.

| `ReglaId` | Candidata | Tipo | Criterio lógico | Elementos que la disparan | Fuente MedlinePlus |
|---|---|---|---|---|---|
| `r_comp_sinusitis_clinica` | `sinusitis` | Compatibilidad | Congestión nasal + rinorrea purulenta + dolor facial maxilar + empeoramiento bifásico + infección viral previa (días 1–14). | `ev_congestion_nasal`, `ev_rinorrea_purulenta`, `ev_dolor_facial_maxilar`, `ev_empeoramiento_tras_mejoria`, `ant_infeccion_viral_previa` | [MedlinePlus Sinusitis][mp_sinus] |
| `r_comp_sinusitis_confirmatoria` | `sinusitis` | Compatibilidad confirmatoria | Dolor facial maxilar + evaluación sinusal positiva en ventana días 1–14. | `ev_dolor_facial_maxilar`, `ev_endoscopia_transiluminacion_sinusal` | [MedlinePlus Sinusitis][mp_sinus] |
| `r_comp_sinusitis_febril` | `sinusitis` | Compatibilidad | Rinorrea purulenta + fiebre moderada + dolor facial maxilar en ventana días 1–14. | `ev_rinorrea_purulenta`, `ev_fiebre_moderada`, `ev_dolor_facial_maxilar` | [MedlinePlus Sinusitis][mp_sinus] |
| `r_comp_sinusitis_persistente` | `sinusitis` | Compatibilidad | Congestión nasal + empeoramiento bifásico + fiebre moderada en ventana días 1–14. | `ev_congestion_nasal`, `ev_empeoramiento_tras_mejoria`, `ev_fiebre_moderada` | [MedlinePlus Sinusitis][mp_sinus] |
| `r_comp_resfriado_clinica` | `resfriado_comun` | Compatibilidad | Congestión nasal + contacto respiratorio reciente en cuadro autolimitado (días 1–5). | `ev_congestion_nasal`, `ant_contacto_respiratorio_reciente` | [MedlinePlus Resfrío][mp_cold] |
| `r_comp_resfriado_rinorrea` | `resfriado_comun` | Compatibilidad | Congestión nasal + rinorrea durante los primeros 5 días de evolución. | `ev_congestion_nasal`, `ev_rinorrea_purulenta` | [MedlinePlus Resfrío][mp_cold] |
| `r_comp_rinitis_clinica` | `rinitis_alergica` | Compatibilidad | Congestión nasal + estornudos en salvas + prurito ocular/nasal + exposición a alérgenos (días 1–14). | `ev_congestion_nasal`, `ev_estornudos_salvas`, `ev_prurito_ocular_nasal`, `ant_exposicion_alergenos_estacionales` | [MedlinePlus Rinitis][mp_hayfever] |
| `r_comp_rinitis_sintomatica` | `rinitis_alergica` | Compatibilidad | Estornudos en salvas + prurito ocular/nasal en ventana días 1–14. | `ev_estornudos_salvas`, `ev_prurito_ocular_nasal` | [MedlinePlus Rinitis][mp_hayfever] |
| `r_comp_bronquitis_clinica` | `bronquitis` | Compatibilidad | Tos productiva prolongada + sibilancias a la auscultación (días 1–14). | `ev_tos_productiva_prolongada`, `ev_sibilancias_auscultacion` | [MedlinePlus Bronquitis][mp_bronch] |
| `r_comp_bronquitis_tos_fiebre` | `bronquitis` | Compatibilidad | Tos productiva prolongada + fiebre moderada (días 1–14). | `ev_tos_productiva_prolongada`, `ev_fiebre_moderada` | [MedlinePlus Bronquitis][mp_bronch] |
| `r_comp_bronquitis_tabaquismo` | `bronquitis` | Compatibilidad | Tos productiva prolongada + antecedente de tabaquismo activo (días 1–14). | `ev_tos_productiva_prolongada`, `ant_tabaquismo_activo` | [MedlinePlus Bronquitis][mp_bronch] |
| `r_alarm_sinusitis_celulitis_orbitaria` | `sinusitis` | Alarma (`#24`) | Edema y eritema periorbitario unilateral (`es_alarma = true`): posible celulitis orbitaria; referencia prioritaria. Complicaciones: `celulitis_periorbitaria`, `absceso_orbitario`. | `ev_edema_periorbitario_alarma` | [MedlinePlus Sinusitis en adultos][mp_sinus_adultos] |

---

## 6. Secuencia de Revelado y Resultados Esperados

| Paso | Evidencias y antecedentes revelados | Resultado esperado en Prolog |
|---:|---|---|
| **0** | `EvidenciasReveladas = []`, `AntecedentesRevelados = []`. | Todas las 4 candidatas en `evidencia_insuficiente` (`faltan_evidencias_reveladas`). |
| **1** | Solo `ev_congestion_nasal = positivo`. | Todas siguen en `evidencia_insuficiente` (`criterios_minimos_incompletos`). |
| **2** | `ev_congestion_nasal`, `ev_rinorrea_purulenta`, `ev_dolor_facial_maxilar`, `ev_empeoramiento_tras_mejoria` + `ant_infeccion_viral_previa = positivo`. | `sinusitis` pasa a **`compatible`** (`r_comp_sinusitis_clinica`); `resfriado_comun` pasa a `compatible` por solapamiento temprano (`r_comp_resfriado_rinorrea`); `rinitis_alergica` y `bronquitis` siguen en `evidencia_insuficiente`. |
| **3** | Se revelan `ev_prueba_rapida_viral_respiratoria = negativo`, `ev_prueba_ige_especifica = negativo`, `ev_radiografia_torax = negativo`. | `sinusitis` y `resfriado_comun` se mantienen **`compatible`**; `rinitis_alergica` y `bronquitis` permanecen en **`evidencia_insuficiente`** (ninguna prueba negativa aislada fuerza el descarte). |
| **4** | Se revelan `ev_endoscopia_transiluminacion_sinusal = positivo` y `ev_fiebre_moderada = positivo`. | `sinusitis` activa las 4 reglas (`r_comp_sinusitis_clinica`, `r_comp_sinusitis_confirmatoria`, `r_comp_sinusitis_febril`, `r_comp_sinusitis_persistente`), `resfriado_comun` sigue `compatible` y `rinitis_alergica`/`bronquitis` siguen en `evidencia_insuficiente`. |

### Reproducción local de pruebas

```bash
docker build --target prolog-test -t logic-detective/backend:prolog-test ./backend
docker run --rm logic-detective/backend:prolog-test
```

[mp_cold]: https://medlineplus.gov/spanish/commoncold.html
[mp_hayfever]: https://medlineplus.gov/spanish/hayfever.html
[mp_sinus]: https://medlineplus.gov/spanish/sinusitis.html
[mp_sinus_adultos]: https://medlineplus.gov/spanish/ency/article/000647.htm
[mp_bronch]: https://www.medlineplus.gov/spanish/ency/article/001087.htm
