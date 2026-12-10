# Ficha Clínica del Caso 1: Fiebre y Dolor de Cuerpo (`caso_fiebre_01`)

- **Archivo JSON oficial:** [caso_fiebre_01.json](../../backend/data/casos/caso_fiebre_01.json)
- **Módulo Prolog del caso:** [caso_fiebre.pl](../../backend/prolog/casos/caso_fiebre.pl)
- **Suite de pruebas:** [caso_fiebre.plt](../../backend/prolog/tests/caso_fiebre.plt)
- **Fuentes clínicas verificables:** [fuentes-clinicas.md](../fuentes-clinicas.md)
- **Contrato base:** [contrato-python-prolog.md](../contrato-python-prolog.md)

> **Nota académica:** Todos los datos demográficos, cronología y resultados asignados a `pac_fiebre_01` son **100 % ficticios** con fines académicos. Únicamente los criterios clínicos de compatibilidad, exclusión, signos de alarma y conducta farmacológica se respaldan en las guías del CDC citadas en [fuentes-clinicas.md](../fuentes-clinicas.md).

---

## 1. Datos Ficticios del Paciente (`pac_fiebre_01`)

| Campo | Valor | Tipo / Estado explícito |
|---|---|---|
| **ID del caso / paciente** | `caso_fiebre_01` / `pac_fiebre_01` | Átomos estables (`#3`) |
| **Motivo de consulta** | Fiebre alta de inicio súbito (3 días de evolución), cefalea retroocular intensa y dolor generalizado de cuerpo. | Visible al iniciar |
| **Edad / Peso / Sexo** | `28` `anios` · `72.0` `kg` · `masculino` | Datos medidos numéricos |
| **Embarazo** | `no_aplica` | Explícito (`no_aplica` por sexo masculino) |
| **Alergias** | `penicilina` (`positivo`), `acetaminofen` (`negativo`), `sulfonamidas` (`desconocido`) | Distingue `positivo`, `negativo` y `desconocido` |
| **Enfermedades crónicas** | `hipertension_arterial` (`negativo`), `gastritis_cronica` (`desconocido`) | Distingue `negativo` y `desconocido` |
| **Medicamentos actuales** | `loratadina` (`positivo`, `10` `mg` cada `24` h), `warfarina` (`negativo`) | Distingue `positivo` y `negativo` |

---

## 2. Las 4 Enfermedades Candidatas (`candidates`)

| ID (`id`) | Nombre | Complicaciones asociadas (`#24`) |
|---|---|---|
| `dengue` | Dengue *(diagnóstico objetivo del caso)* | `dengue_grave_fuga_plasmatica`, `trombocitopenia_severa`, `hemorragia_mucosas` |
| `influenza` | Influenza estacional | `neumonia_viral_secundaria`, `exacerbacion_respiratoria` |
| `covid_19` | COVID-19 | `insuficiencia_respiratoria_aguda`, `hipoxemia` |
| `faringitis_bacteriana` | Faringitis bacteriana (Estreptococo del grupo A) | `fiebre_reumatica_aguda`, `absceso_periamigdalino` |

---

## 3. Evidencias con Cronología (`15` elementos; todas ocultas al inicio)

Repartidas en **5 síntomas**, **4 signos** y **6 pruebas** (`visible_inicio = false`). Incluyen explícitamente valores `positivo`, `negativo` e `inconcluso`, y un signo de alarma (`es_alarma = true`).

| Orden | Día | ID (`ev_*`) | Tipo | Resultado | Medición / Unidad | Alarma | Descripción clínica ficticia |
|---:|---:|---|---|---|---|---|---|
| 1 | 1 | `ev_fiebre_alta` | `signo` | `positivo` | `39.2` `C` | `false` | Temperatura corporal elevada cuantificada al examen físico. |
| 2 | 1 | `ev_dolor_retroocular` | `sintoma` | `positivo` | `no_aplica` | `false` | Dolor retroocular bilateral intenso que empeora con el movimiento ocular. |
| 3 | 1 | `ev_mialgias_artralgias` | `sintoma` | `positivo` | `no_aplica` | `false` | Mialgias generalizadas y artralgias intensas desde el primer día. |
| 4 | 2 | `ev_exantema_maculopapular` | `signo` | `positivo` | `no_aplica` | `false` | Exantema macular y maculopapular difuso en tronco y extremidades. |
| 5 | 2 | `ev_prueba_rapida_influenza` | `prueba` | `negativo` | `no_aplica` | `false` | Prueba rápida de antígeno/PCR para Influenza A y B. |
| 6 | 2 | `ev_anosmia` | `sintoma` | `negativo` | `no_aplica` | `false` | Pérdida reciente del olfato o del gusto. |
| 7 | 2 | `ev_odinofagia_sin_tos` | `sintoma` | `negativo` | `no_aplica` | `false` | Dolor de garganta agudo al tragar sin tos ni congestión nasal. |
| 8 | 2 | `ev_tos_seca` | `sintoma` | `negativo` | `no_aplica` | `false` | Tos seca persistente asociada al cuadro febril. |
| 9 | 2 | `ev_exudado_amigdalino` | `signo` | `negativo` | `no_aplica` | `false` | Eritema faríngeo severo, exudado amigdalino o adenopatía cervical dolorosa. |
| 10 | 3 | `ev_hemograma_plaquetas` | `prueba` | `positivo` | `92000` `celulas/uL` | `false` | Hematología completa con leucopenia y trombocitopenia leve. |
| 11 | 3 | `ev_ns1_dengue` | `prueba` | `positivo` | `no_aplica` | `false` | Prueba rápida de antígeno NS1 para virus dengue en suero. |
| 12 | 3 | `ev_dolor_abdominal_intenso` | `signo` | `positivo` | `no_aplica` | **`true`** | Dolor abdominal intenso y continuo al descender la fiebre (alarma fase crítica, para `#24`). |
| 13 | 2 | `ev_prueba_rapida_covid` | `prueba` | `negativo` | `no_aplica` | `false` | Prueba rápida de antígeno para SARS-CoV-2 (COVID-19). |
| 14 | 2 | `ev_radt_estreptococo` | `prueba` | `negativo` | `no_aplica` | `false` | Prueba rápida RADT para Estreptococo del grupo A. |
| 15 | 2 | `ev_prueba_torniquete` | `prueba` | `inconcluso` | `15` `petequias` | `false` | Prueba del torniquete con conteo limítrofe (no concluyente por sí sola). |

---

## 4. Antecedentes (`6` elementos) y Declaraciones (`6` elementos)

### 4.1 Antecedentes / Factores de riesgo (`risk_factors`)

| ID (`ant_*`) | Categoría | Valor | Descripción ficticia |
|---|---|---|---|
| `ant_viaje_zona_endemica` | `epidemiologico` | `positivo` | Estancia reciente hace 6 días en zona costera con transmisión endémica de dengue. |
| `ant_picadura_mosquito` | `ambiental` | `positivo` | Exposición reiterada a picaduras de mosquitos sin repelente ni mosquitero. |
| `ant_contacto_respiratorio` | `epidemiologico` | `negativo` | Contacto estrecho con personas con infección respiratoria aguda confirmada. |
| `ant_vacunacion_influenza` | `patologico` | `desconocido` | Antecedente de vacunación estacional vigente contra influenza. |
| `ant_contacto_faringitis` | `epidemiologico` | `negativo` | Convivencia reciente con caso confirmado de faringitis estreptocócica. |
| `ant_episodio_dengue_previo` | `patologico` | `desconocido` | Infección previa documentada por virus dengue en años anteriores. |

### 4.2 Declaraciones (`statements`, con pares de contradicción para `#17`)

| ID (`dec_*`) | Fuente | Momento | `ref_concepto` | Valor declarado | Contraste esperado (`#17`) |
|---|---|---|---|---|---|
| `dec_niega_viaje` | `paciente` | `dia_1` | `viaje_zona_endemica` | `negativo` | Contradice a `dec_familiar_viaje` (`declaracion_vs_declaracion`). |
| `dec_familiar_viaje` | `familiar` | `dia_1` | `viaje_zona_endemica` | `positivo` | Confirma viaje a la costa sur hace 6 días. |
| `dec_niega_fiebre_actual` | `paciente` | `dia_1` | `fiebre_alta` | `negativo` | Contradice a `ev_fiebre_alta` revelada (`39.2 C`, `declaracion_vs_evidencia`). |
| `dec_prueba_previa_negativa` | `paciente` | `dia_2` | `ns1_dengue` | `negativo` | Contradice a `ev_ns1_dengue` revelada (`positivo`, `declaracion_vs_evidencia` en `Q04`). |
| `dec_solicita_ibuprofeno` | `paciente` | `dia_2` | `solicitud_aine` | `positivo` | Motivación clínica para evaluar descarte de AINEs en `#22`. |
| `dec_niega_odinofagia` | `paciente` | `dia_2` | `odinofagia` | `negativo` | Coincide con `ev_odinofagia_sin_tos = negativo`. |

La comparación temporal normal requiere que la declaración y la evidencia correspondan al mismo día. Se conserva como excepción explícita de Q04 únicamente `dec_prueba_previa_negativa` del día 2 frente a `ev_ns1_dengue` positiva del día 3, porque el escenario describe una prueba previa negativa y una prueba posterior positiva. Otros resultados opuestos en días distintos, así como momentos nulos o sin un día interpretable, no se clasifican como contradicción.

---

## 5. Catálogo de `14` Reglas de Inferencia Aplicables (`ReglaId`)

| `ReglaId` | Candidata | Tipo | Criterio lógico | Elementos que la disparan | Fuente CDC |
|---|---|---|---|---|---|
| `r_comp_dengue_clinica` | `dengue` | Compatibilidad | Fiebre alta + dolor retroocular + mialgias/artralgias + viaje a zona endémica en ventana febril (días 1–7). | `ev_fiebre_alta`, `ev_dolor_retroocular`, `ev_mialgias_artralgias`, `ant_viaje_zona_endemica` | [CDC Dengue][cdc_dengue] |
| `r_comp_dengue_ns1` | `dengue` | Compatibilidad confirmatoria | Fiebre aguda + antígeno NS1 positivo en ventana días 1–7. | `ev_fiebre_alta`, `ev_ns1_dengue` | [CDC Dengue][cdc_dengue] |
| `r_excl_dengue_ns1_neg` | `dengue` | Exclusión | Antígeno NS1 negativo en escenario de descarte explícito (`U03` / `Q03`). | `ev_ns1_dengue = negativo` | [CDC Dengue][cdc_dengue] |
| `r_comp_influenza_clinica` | `influenza` | Compatibilidad | Fiebre de inicio súbito + mialgias/artralgias + tos seca (días 1–7). | `ev_fiebre_alta`, `ev_mialgias_artralgias`, `ev_tos_seca` | [CDC Flu][cdc_flu] |
| `r_excl_influenza_prueba_neg` | `influenza` | Exclusión | Prueba rápida/molecular de Influenza A/B negativa. | `ev_prueba_rapida_influenza = negativo` | [CDC Flu][cdc_flu] |
| `r_comp_covid19_clinica` | `covid_19` | Compatibilidad | Fiebre + tos seca + pérdida reciente del gusto u olfato (días 1–14). | `ev_fiebre_alta`, `ev_tos_seca`, `ev_anosmia` | [CDC COVID-19][cdc_covid] |
| `r_excl_covid19_prueba_neg` | `covid_19` | Exclusión | Prueba rápida de antígeno SARS-CoV-2 negativa. | `ev_prueba_rapida_covid = negativo` | [CDC COVID-19][cdc_covid] |
| `r_comp_faringitis_clinica` | `faringitis_bacteriana` | Compatibilidad | Fiebre + odinofagia sin tos + exudado amigdalino/adenopatía cervical (días 1–5). | `ev_fiebre_alta`, `ev_odinofagia_sin_tos`, `ev_exudado_amigdalino` | [CDC Strep][cdc_strep] |
| `r_excl_faringitis_radt_neg` | `faringitis_bacteriana` | Exclusión | Prueba RADT negativa para estreptococo grupo A en paciente adulto. | `ev_radt_estreptococo = negativo` | [CDC Strep][cdc_strep] |
| `r_alarm_dengue_dolor_abdominal` | `dengue` | Alarma (`#24`) | Dolor abdominal intenso y continuo al bajar la fiebre (`es_alarma = true`) activa referencia prioritaria. | `ev_dolor_abdominal_intenso = positivo` | [CDC Dengue][cdc_dengue] |
| `r_contr_viaje_dec_vs_dec` | `dengue` | Contradicción (`#17`) | Negación de viaje del paciente vs. confirmación del familiar sobre el mismo concepto. | `dec_niega_viaje` vs. `dec_familiar_viaje` | [CDC Dengue][cdc_dengue] |
| `r_contr_fiebre_dec_vs_ev` | `dengue` | Contradicción (`#17`) | Negación de fiebre alta vs. temperatura cuantificada en `39.2 C`. | `dec_niega_fiebre_actual` vs. `ev_fiebre_alta` | [CDC Dengue][cdc_dengue] |
| `r_contr_ns1_dec_vs_ev` | `dengue` | Contradicción (`#17`) | Declaración de prueba previa negativa vs. prueba NS1 positiva revelada. | `dec_prueba_previa_negativa` vs. `ev_ns1_dengue` | [CDC Dengue][cdc_dengue] |
| `r_farm_desc_aine_dengue` | `dengue` | Farmacia (`#22`) | Descartar AINEs (`med_ibuprofeno_400_tab`) cuando `dengue` es compatible o no ha sido descartado; preferir acetaminofén. | `dengue` no descartado + `pac_fiebre_01` (`acetaminofen: negativo`) | [CDC Dengue][cdc_dengue] |

---

## 6. Secuencia de Revelado para la Demo y Recorrido `#15`

| Paso | Acción del investigador (elementos revelados) | Resultado esperado en Prolog |
|---:|---|---|
| **0** | Inicio de sesión: `EvidenciasReveladas = []`, `AntecedentesRevelados = []`. | Todas las 4 candidatas en `evidencia_insuficiente` (`faltan_evidencias_reveladas`). Ninguna evidencia oculta altera la salida. |
| **1** | Se examina temperatura (`ev_fiebre_alta = positivo`). | Todas siguen en `evidencia_insuficiente` (`criterios_minimos_incompletos`). No se concluye diagnóstico por un solo signo. |
| **2** | Se revelan `ev_dolor_retroocular`, `ev_mialgias_artralgias`, `ev_exantema_maculopapular` y el antecedente `ant_viaje_zona_endemica = positivo`. | `dengue` pasa a **`compatible`** (`r_comp_dengue_clinica`); `influenza`, `covid_19` y `faringitis_bacteriana` siguen en `evidencia_insuficiente`. |
| **3** | Se solicitan pruebas diferenciales negativas: `ev_prueba_rapida_influenza = negativo`, `ev_prueba_rapida_covid = negativo`, `ev_radt_estreptococo = negativo`. | `influenza` (`r_excl_influenza_prueba_neg`), `covid_19` (`r_excl_covid19_prueba_neg`) y `faringitis_bacteriana` (`r_excl_faringitis_radt_neg`) pasan a **`descartada`**; `dengue` queda como única **`compatible`**. |
| **4** | Se revelan `ev_hemograma_plaquetas = positivo`, `ev_ns1_dengue = positivo` y las declaraciones contradictorias; luego el signo de alarma `ev_dolor_abdominal_intenso = positivo`. | `dengue` suma `r_comp_dengue_ns1`; se disparan contradicciones (`#17`), descarte de AINE `med_ibuprofeno_400_tab` (`r_farm_desc_aine_dengue`, `#22`) con alternativa `acetaminofén`, y alarma de fase crítica (`r_alarm_dengue_dolor_abdominal`, `#24`). |
| **Alt.** | **Escenario negativo (`U03` / `Q03`):** en sesión paralela se revela `ev_ns1_dengue = negativo` (aun con síntomas). | `dengue` pasa a **`descartada`** (`r_excl_dengue_ns1_neg`) y la sesión principal previa no se altera. |

### Reproducción local con `swipl`

```bash
docker build --target prolog-test -t logic-detective/backend:prolog-test ./backend
docker run --rm logic-detective/backend:prolog-test
```

[cdc_dengue]: https://www.cdc.gov/dengue/hcp/clinical-signs/index.html
[cdc_flu]: https://www.cdc.gov/flu/signs-symptoms/index.html
[cdc_covid]: https://www.cdc.gov/covid/signs-symptoms/index.html
[cdc_strep]: https://www.cdc.gov/group-a-strep/hcp/clinical-guidance/strep-throat.html
