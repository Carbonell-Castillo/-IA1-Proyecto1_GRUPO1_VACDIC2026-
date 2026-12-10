# Ficha Clínica del Caso 2: Malestar Digestivo (`caso_digestivo_01`)

- **Archivo JSON oficial:** [caso_digestivo_01.json](../../backend/data/casos/caso_digestivo_01.json)
- **Módulo Prolog del caso:** [caso_digestivo.pl](../../backend/prolog/casos/caso_digestivo.pl)
- **Suite de pruebas Prolog:** [caso_digestivo.plt](../../backend/prolog/tests/caso_digestivo.plt)
- **Suite de pruebas Python:** [test_caso_digestivo.py](../../backend/tests/test_caso_digestivo.py)
- **Fuentes clínicas verificables:** [fuentes-clinicas.md](../fuentes-clinicas.md)
- **Contrato base:** [contrato-python-prolog.md](../contrato-python-prolog.md)

> **Nota académica:** los datos del paciente `pac_digestivo_01`, la cronología y los resultados son **100 % ficticios**. Los criterios de compatibilidad y los signos de alarma se apoyan en las fuentes del CDC y MedlinePlus citadas en [fuentes-clinicas.md](../fuentes-clinicas.md). Las reglas de exclusión por una sola prueba negativa son una simplificación académica, igual que en el caso de fiebre.

El caso distingue cuatro cuadros digestivos con las tres pistas del enunciado: **tiempo de evolución**, **alimentos consumidos** y **resultados de laboratorio**. El diagnóstico que se alcanza con todo revelado es `intoxicacion_alimentaria` (toxina estafilocócica).

---

## 1. Datos Ficticios del Paciente (`pac_digestivo_01`)

| Campo | Valor | Tipo / Estado explícito |
|---|---|---|
| **ID del caso / paciente** | `caso_digestivo_01` / `pac_digestivo_01` | Átomos estables (`#3`) |
| **Título** | Vómitos, cólico y diarrea de inicio súbito | Visible en el selector |
| **Motivo de consulta** | Náuseas, vómitos repetidos, cólico abdominal y diarrea acuosa de inicio súbito hace unas horas. | Visible al iniciar |
| **Dificultad sugerida** | `dificil` | Una pista en el modo Difícil |
| **Edad / Peso / Sexo** | `23` `anios` · `56.0` `kg` · `femenino` | Datos medidos |
| **Embarazo** | `negativo` | Explícito |
| **Alergias** | `salicilatos` (`positivo`), `acetaminofen` (`negativo`), `metronidazol` (`desconocido`) | Usan los IDs de `catalogo_farmacia.pl`: `salicilatos` descarta el subsalicilato de bismuto en `#22` |
| **Enfermedades crónicas** | `enfermedad_renal_cronica` (`negativo`), `diabetes_mellitus` (`negativo`) | Explícitas |
| **Medicamentos actuales** | `levotiroxina` (`positivo`, `50` `mcg` cada `24` h), `omeprazol` (`negativo`) | Tratamiento previo |

---

## 2. Las 4 Enfermedades Candidatas (`candidates`)

| ID (`id`) | Nombre | Complicaciones asociadas (`#24`) |
|---|---|---|
| `intoxicacion_alimentaria` | Intoxicación alimentaria (toxina estafilocócica) *(diagnóstico objetivo)* | `deshidratacion_moderada_grave`, `desequilibrio_electrolitico` |
| `gastroenteritis_viral` | Gastroenteritis viral | `deshidratacion`, `transmision_intrafamiliar` |
| `amebiasis` | Amebiasis intestinal | `disenteria_amebiana`, `absceso_hepatico_amebiano` |
| `gastritis` | Gastritis aguda | `ulcera_peptica`, `hemorragia_digestiva_alta` |

---

## 3. Evidencias con Cronología (`16` elementos; todas ocultas al inicio)

**7 síntomas**, **4 signos** y **5 pruebas**, con valores `positivo`, `negativo` e `inconcluso` y un signo de alarma. El día 1 es el día de la comida y del inicio de los síntomas.

| Orden | Día | ID (`ev_*`) | Tipo | Resultado | Medición | Alarma | Descripción ficticia |
|---:|---:|---|---|---|---|---|---|
| 1 | 1 | `ev_nauseas_intensas` | `sintoma` | `positivo` | — | `false` | Náuseas intensas y persistentes que impiden comer. |
| 2 | 1 | `ev_vomitos_repetidos` | `sintoma` | `positivo` | — | `false` | Más de cinco episodios de vómito en las primeras horas. |
| 3 | 1 | `ev_inicio_subito_postprandial` | `sintoma` | `positivo` | — | `false` | Los síntomas comenzaron unas 3 horas después de una comida. |
| 4 | 1 | `ev_colico_abdominal` | `sintoma` | `positivo` | — | `false` | Dolor abdominal tipo cólico difuso que alivia tras evacuar. |
| 5 | 1 | `ev_diarrea_acuosa` | `sintoma` | `positivo` | — | `false` | Evacuaciones líquidas abundantes sin moco ni sangre visible. |
| 6 | 1 | `ev_dolor_epigastrico` | `sintoma` | `negativo` | — | `false` | Dolor en la parte superior del abdomen. |
| 7 | 1 | `ev_fiebre` | `signo` | `negativo` | `37.2` `C` | `false` | Temperatura corporal medida al examen físico. |
| 8 | 1 | `ev_ruidos_hidroaereos_aumentados` | `signo` | `positivo` | — | `false` | Ruidos intestinales aumentados a la auscultación. |
| 9 | 1 | `ev_deshidratacion_alarma` | `signo` | `positivo` | — | **`true`** | Boca seca, orina escasa y mareo al ponerse de pie. |
| 10 | 2 | `ev_diarrea_sanguinolenta` | `sintoma` | `negativo` | — | `false` | Sangre en las evacuaciones (disentería). |
| 11 | 2 | `ev_hepatomegalia_dolorosa` | `signo` | `negativo` | — | `false` | Hígado aumentado de tamaño y doloroso. |
| 12 | 2 | `ev_panel_viral_gastrointestinal` | `prueba` | `negativo` | — | `false` | Panel molecular de virus gastrointestinales en heces. |
| 13 | 2 | `ev_antigeno_entamoeba_heces` | `prueba` | `negativo` | — | `false` | Antígeno de *Entamoeba histolytica* en heces. |
| 14 | 2 | `ev_antigeno_h_pylori_heces` | `prueba` | `negativo` | — | `false` | Antígeno de *Helicobacter pylori* en heces. |
| 15 | 2 | `ev_leucocitos_fecales` | `prueba` | `negativo` | — | `false` | Leucocitos en heces (diarrea inflamatoria). |
| 16 | 3 | `ev_coprocultivo` | `prueba` | `inconcluso` | — | `false` | Flora mixta sin patógeno aislado a las 48 horas. |

---

## 4. Antecedentes (`6`) y Declaraciones (`6`)

### 4.1 Antecedentes (`risk_factors`)

| ID (`ant_*`) | Categoría | Valor | Descripción ficticia |
|---|---|---|---|
| `ant_ingesta_alimento_riesgo` | `alimentario` | `positivo` | Sándwiches de jamón y pastelillos con crema preparados a mano y dejados varias horas sin refrigerar, unas 3 horas antes del inicio. |
| `ant_comensales_afectados` | `epidemiologico` | `positivo` | Al menos tres asistentes que comieron lo mismo vomitaron el mismo día. |
| `ant_contacto_gastroenteritis` | `epidemiologico` | `negativo` | Contacto cercano con alguien con diarrea o vómitos en la última semana. |
| `ant_viaje_saneamiento_deficiente` | `epidemiologico` | `negativo` | Viaje reciente a zona tropical con saneamiento deficiente o agua no tratada. |
| `ant_uso_aines_alcohol` | `habitos` | `negativo` | Uso frecuente de AINE o consumo excesivo de alcohol. |
| `ant_gastritis_previa` | `patologico` | `desconocido` | Diagnóstico previo de gastritis o úlcera. |

### 4.2 Declaraciones (`statements`) y contradicciones (`#17`)

Una declaración sobre el concepto `X` se compara con la evidencia `ev_X` y con otras declaraciones sobre `X`.

| ID (`dec_*`) | Fuente | Momento | `ref_concepto` | Valor | Contraste esperado |
|---|---|---|---|---|---|
| `dec_niega_vomitos` | `paciente` | `dia_1` | `vomitos_repetidos` | `negativo` | Contradice a `dec_familiar_confirma_vomitos` y a `ev_vomitos_repetidos` revelada. |
| `dec_familiar_confirma_vomitos` | `familiar` | `dia_1` | `vomitos_repetidos` | `positivo` | Coincide con la evidencia. |
| `dec_niega_comida_reunion` | `paciente` | `dia_1` | `ingesta_alimento_riesgo` | `negativo` | Contradice a `dec_familiar_confirma_comida_reunion`. |
| `dec_familiar_confirma_comida_reunion` | `familiar` | `dia_1` | `ingesta_alimento_riesgo` | `positivo` | Coincide con el antecedente. |
| `dec_refiere_sangre_heces` | `paciente` | `dia_2` | `diarrea_sanguinolenta` | `positivo` | Contradice a `ev_diarrea_sanguinolenta = negativo` del mismo día. |
| `dec_niega_fiebre` | `paciente` | `dia_1` | `fiebre` | `negativo` | Coincide con `ev_fiebre = negativo`. |

---

## 5. Catálogo de `12` Reglas

Las 12 reglas son ejecutables: 11 se evalúan en `caso_digestivo.pl` y la alarma `r_alarm_intox_deshidratacion` en `alarmas.pl` (`#24`, ver [alarmas-y-complicaciones.md](../qa/alarmas-y-complicaciones.md)).

| `ReglaId` | Candidata | Tipo | Criterio lógico (ventana) | Fuente |
|---|---|---|---|---|
| `r_comp_intox_clinica` | `intoxicacion_alimentaria` | Compatibilidad | Náuseas + vómitos + cólico + alimento de riesgo (día 1). | [CDC Staph][cdc_staph] |
| `r_comp_intox_inicio_rapido` | `intoxicacion_alimentaria` | Compatibilidad | Inicio súbito pocas horas después de comer + náuseas + vómitos (día 1). | [CDC Staph][cdc_staph] |
| `r_comp_intox_brote` | `intoxicacion_alimentaria` | Compatibilidad | Vómitos + alimento de riesgo + otros comensales afectados (día 1). | [CDC Staph][cdc_staph] |
| `r_comp_gastro_viral_clinica` | `gastroenteritis_viral` | Compatibilidad | Diarrea acuosa + vómitos + cólico (días 1–3). | [MedlinePlus Gastroenteritis viral][mp_gastro] |
| `r_comp_gastro_viral_contacto` | `gastroenteritis_viral` | Compatibilidad | Diarrea acuosa + contacto con gastroenteritis (días 1–3). | [MedlinePlus Gastroenteritis viral][mp_gastro] |
| `r_excl_gastro_viral_panel_neg` | `gastroenteritis_viral` | Exclusión | Panel viral gastrointestinal `negativo`. | [CDC Norovirus][cdc_noro] |
| `r_comp_amebiasis_disenteria` | `amebiasis` | Compatibilidad | Diarrea con sangre + cólico + viaje a zona con saneamiento deficiente (días 1–28). | [CDC Amebiasis][cdc_ameba] |
| `r_comp_amebiasis_antigeno` | `amebiasis` | Compatibilidad confirmatoria | Antígeno de *Entamoeba* `positivo` + cólico (días 1–28). | [CDC Amebiasis][cdc_ameba] |
| `r_excl_amebiasis_antigeno_neg` | `amebiasis` | Exclusión | Antígeno de *Entamoeba* `negativo`. | [CDC Amebiasis][cdc_ameba] |
| `r_comp_gastritis_clinica` | `gastritis` | Compatibilidad | Dolor epigástrico + náuseas + uso de AINE o alcohol (días 1–30). | [MedlinePlus Gastritis][mp_gastritis] |
| `r_comp_gastritis_h_pylori` | `gastritis` | Compatibilidad confirmatoria | Dolor epigástrico + antígeno de *H. pylori* `positivo` (días 1–30). | [MedlinePlus Gastritis][mp_gastritis] |
| `r_alarm_intox_deshidratacion` | `intoxicacion_alimentaria` | Alarma (`#24`) | Signos de deshidratación con vómitos repetidos: referencia prioritaria. | [CDC Food Poisoning][cdc_food] |

La gastritis no tiene regla de exclusión: un *H. pylori* negativo no descarta la gastritis por AINE o alcohol.

**Cómo pesa cada pista:**
- **Tiempo de evolución:** la toxina estafilocócica empieza entre 30 minutos y 8 horas después de comer, así que sus reglas solo aceptan evidencias del día 1. La gastroenteritis viral admite los días 1 a 3 y la amebiasis hasta 4 semanas.
- **Alimentos consumidos:** el alimento de riesgo y los comensales afectados solo sostienen la intoxicación.
- **Laboratorio:** el panel viral y el antígeno de *Entamoeba* negativos descartan las dos candidatas infecciosas restantes.

---

## 6. Secuencia de Revelado y Resultados Esperados

Está en `demo_sequence` del JSON y la verifican [caso_digestivo.plt](../../backend/prolog/tests/caso_digestivo.plt) y [test_caso_digestivo.py](../../backend/tests/test_caso_digestivo.py).

| Paso | Elementos revelados | Resultado esperado en Prolog |
|---:|---|---|
| **0** | Nada. | Las 4 candidatas en `evidencia_insuficiente` (`faltan_evidencias_reveladas`). |
| **1** | `ev_vomitos_repetidos`. | Todas siguen en `evidencia_insuficiente` (`criterios_minimos_incompletos`). |
| **2** | `ev_nauseas_intensas`, `ev_colico_abdominal`, `ev_diarrea_acuosa` + `ant_ingesta_alimento_riesgo`. | `intoxicacion_alimentaria` **`compatible`** (`r_comp_intox_clinica`) y `gastroenteritis_viral` **`compatible`**: los cuadros se solapan. Amebiasis y gastritis en `evidencia_insuficiente`. |
| **3** | `ev_panel_viral_gastrointestinal = negativo`, `ev_antigeno_entamoeba_heces = negativo`. | `gastroenteritis_viral` y `amebiasis` **`descartada`**; la intoxicación sigue `compatible`; gastritis en `evidencia_insuficiente`. |
| **4** | `ev_inicio_subito_postprandial` + `ant_comensales_afectados`. | La intoxicación activa sus 3 reglas (`r_comp_intox_clinica`, `r_comp_intox_inicio_rapido`, `r_comp_intox_brote`). |

Con todo el expediente revelado, solo `intoxicacion_alimentaria` queda `compatible`. Por eso es el diagnóstico de referencia al cerrar la sesión. El motor de diagnóstico de `#20` (`evaluar_diagnostico/9`) da el mismo resultado: `intoxicacion_alimentaria`, `confirmado_probable`, nivel `alto`, con la gastroenteritis viral y la amebiasis `descartada` por sus reglas de exclusión.

### Consultas del catálogo (plan de pruebas)

| ID | Escenario | Prueba |
|---|---|---|
| `Q05` | Alimento de riesgo y aparición rápida → `evaluar_diagnostico/9` pone `intoxicacion_alimentaria` primera en el ranking (`confirmado_probable`, `alto`). | `q05_alimento_y_aparicion_rapida` |
| `Q06` | Laboratorio de heces positivo para amebas (hipotético) → `DiagnosticoProbable = amebiasis`, con `gastroenteritis_viral` en nivel `bajo`. | `q06_laboratorio_positivo_para_amebas` |
| `Q07` | Signo de alarma revelado → `evaluar_alarmas/6` devuelve `RequiereReferencia = si` y la farmacia de `#22` responde `referencia_prioritaria`. | `u10_deshidratacion_revelada_pide_referencia` y `q07_alarma_digestiva_lleva_a_referencia_prioritaria` en [alarmas.plt](../../backend/prolog/tests/alarmas.plt). |
| `Q08` | Evidencia parcial con el laboratorio oculto → ninguna explicación menciona IDs no revelados. | `evidencia_oculta_no_aparece_en_la_explicacion` y `test_evidencia_oculta_no_aparece_en_la_evaluacion` |

---

## 7. Resultados de las Pruebas

| Suite | Resultado | Qué cubre |
|---|---|---|
| [caso_digestivo.plt](../../backend/prolog/tests/caso_digestivo.plt) | 18/18 | Mínimos del caso, reglas con fuente, pasos 0–4, caso completo, activación de las 11 reglas, motor común, diagnóstico con exclusiones (`#20`), `Q05`, `Q06`, `Q08`, contradicciones y pistas. |
| [test_caso_digestivo.py](../../backend/tests/test_caso_digestivo.py) | 4/4 | Carga idempotente en PostgreSQL, IDs iguales en JSON y Prolog, `demo_sequence` por PySwip y ausencia de IDs ocultos en la respuesta del motor. |
| Resto de suites plunit y pytest | Sin cambios, en verde | El caso se agrega sin alterar fiebre, respiratorio, diagnóstico ni catálogo de farmacia. |

Además se recorrió el caso en la aplicación: los pasos 2 y 3 en el navegador, y el recorrido completo por la API de sesiones del frontend. El resultado:
- **Estados:** coincidieron con la tabla de la sección 6.
- **Contradicciones:** se detectaron las de vómitos y la de sangre en heces.
- **Cierre:** con `intoxicacion_alimentaria` dio `acierto` y `referral_required = true` por la alarma revelada.

### Reproducción local

```bash
docker build --target prolog-test -t logic-detective/backend:prolog-test ./backend
docker run --rm logic-detective/backend:prolog-test
```

[cdc_staph]: https://www.cdc.gov/staph-food-poisoning/about/
[cdc_noro]: https://www.cdc.gov/norovirus/about/index.html
[cdc_ameba]: https://www.cdc.gov/amebiasis/about/index.html
[cdc_food]: https://www.cdc.gov/food-safety/signs-symptoms/index.html
[mp_gastro]: https://medlineplus.gov/spanish/ency/article/000252.htm
[mp_gastritis]: https://medlineplus.gov/spanish/ency/article/001150.htm
