# Fuentes Clínicas y Trazabilidad del Conocimiento — Logic Detective

Este registro consolida las referencias médicas oficiales que respaldan las reglas, criterios diagnósticos, signos de alarma y fichas farmacéuticas del motor en Prolog. Cada entrada vincula la candidata o medicamento con la sección consultada, la fecha de consulta, el identificador de hecho/regla y la prueba que lo verifica.

---

## 1. Casos Clínicos — Caso 1: Fiebre y Dolor de Cuerpo (`#9`)

| Candidata | Fuente oficial | Sección consultada | Fecha de consulta | Reglas / hechos asociados | Prueba que lo verifica |
|---|---|---|---|---|---|
| **`dengue`** | [CDC — Clinical Features of Dengue](https://www.cdc.gov/dengue/hcp/clinical-signs/index.html) | *The Febrile Phase* (fiebre + ≥2 hallazgos: cefalea, dolor retroocular, mialgias/artralgias, exantema, leucopenia/trombocitopenia, exposición endémica); *The Critical Phase* (dolor abdominal intenso como signo de alarma y fuga plasmática) | `2026-12-08` | `r_comp_dengue_clinica`, `r_comp_dengue_ns1`, `r_excl_dengue_ns1_neg`, `r_alarm_dengue_dolor_abdominal`, `r_farm_desc_aine_dengue`, `ev_fiebre_alta`, `ev_dolor_retroocular`, `ev_mialgias_artralgias`, `ev_exantema_maculopapular`, `ev_hemograma_plaquetas`, `ev_ns1_dengue`, `ev_dolor_abdominal_intenso`, `ant_viaje_zona_endemica` | [caso_fiebre.plt](../../backend/prolog/tests/caso_fiebre.plt) (`U01`–`U03`, `Q01`–`Q03`) |
| **`influenza`** | [CDC — Signs and Symptoms of Flu](https://www.cdc.gov/flu/signs-symptoms/index.html) | *Flu Signs and Symptoms* (inicio súbito de fiebre, tos, dolor de garganta, mialgias/dolor corporal, cefalea y fatiga) | `2026-12-08` | `r_comp_influenza_clinica`, `r_excl_influenza_prueba_neg`, `ev_prueba_rapida_influenza`, `ev_tos_seca`, `ev_mialgias_artralgias` | [caso_fiebre.plt](../../backend/prolog/tests/caso_fiebre.plt) (`Q02`) |
| **`covid_19`** | [CDC — Symptoms of COVID-19](https://www.cdc.gov/covid/signs-symptoms/index.html) | *Possible Symptoms of COVID-19* (ventana de 2–14 días postexposición, fiebre, tos, pérdida reciente del gusto o del olfato) | `2026-12-08` | `r_comp_covid19_clinica`, `r_excl_covid19_prueba_neg`, `ev_prueba_rapida_covid`, `ev_anosmia`, `ev_tos_seca` | [caso_fiebre.plt](../../backend/prolog/tests/caso_fiebre.plt) (`Q02`) |
| **`faringitis_bacteriana`** | [CDC — Clinical Guidance for Group A Streptococcal Pharyngitis](https://www.cdc.gov/group-a-strep/hcp/clinical-guidance/strep-throat.html) | *Key Principles & Evaluation* (síntomas virales como tos/rinorrea reducen probabilidad; presentación con odinofagia súbita, fiebre, eritema/exudado amigdalino y adenopatía cervical); *Diagnostic Testing* (RADT negativa en adultos no requiere cultivo de respaldo rutinario) | `2026-12-08` | `r_comp_faringitis_clinica`, `r_excl_faringitis_radt_neg`, `ev_odinofagia_sin_tos`, `ev_exudado_amigdalino`, `ev_radt_estreptococo` | [caso_fiebre.plt](../../backend/prolog/tests/caso_fiebre.plt) (`Q02`) |

---

## 1.2 Casos Clínicos — Caso 3: Problema Respiratorio (`#16`)

| Candidata | Fuente oficial | Sección consultada | Fecha de consulta | Reglas / hechos asociados | Prueba que lo verifica |
|---|---|---|---|---|---|
| **`sinusitis`** | [MedlinePlus — Sinusitis](https://medlineplus.gov/spanish/sinusitis.html) | *Síntomas y evolución* (congestión nasal, secreción espesa, dolor facial maxilar, fiebre y empeoramiento tras mejoría previa); *Signos de alarma* (hinchazón alrededor de los ojos) | `2026-12-09` | `r_comp_sinusitis_clinica`, `r_comp_sinusitis_confirmatoria`, `r_comp_sinusitis_febril`, `r_comp_sinusitis_persistente`, `ev_congestion_nasal`, `ev_rinorrea_purulenta`, `ev_dolor_facial_maxilar`, `ev_fiebre_moderada`, `ev_empeoramiento_tras_mejoria`, `ev_endoscopia_transiluminacion_sinusal`, `ant_infeccion_viral_previa` | [caso_respiratorio.plt](../backend/prolog/tests/caso_respiratorio.plt) y [test_caso_respiratorio.py](../backend/tests/test_caso_respiratorio.py) |
| **`resfriado_comun`** | [MedlinePlus — Resfriado común](https://medlineplus.gov/spanish/commoncold.html) | *Síntomas y duración* (congestión nasal y rinorrea leve autolimitada tras contacto respiratorio en los primeros días) | `2026-12-09` | `r_comp_resfriado_clinica`, `r_comp_resfriado_rinorrea`, `ev_congestion_nasal`, `ev_rinorrea_purulenta`, `ant_contacto_respiratorio_reciente` | [caso_respiratorio.plt](../backend/prolog/tests/caso_respiratorio.plt) |
| **`rinitis_alergica`** | [MedlinePlus — Rinitis alérgica](https://medlineplus.gov/spanish/hayfever.html) | *Síntomas y diagnóstico* (estornudos en salvas, prurito ocular/nasal, lagrimeo y pruebas de alergia IgE como evidencia complementaria sin descarte automático aislado) | `2026-12-09` | `r_comp_rinitis_clinica`, `r_comp_rinitis_sintomatica`, `ev_estornudos_salvas`, `ev_prurito_ocular_nasal`, `ev_prueba_ige_especifica`, `ant_exposicion_alergenos_estacionales` | [caso_respiratorio.plt](../backend/prolog/tests/caso_respiratorio.plt) |
| **`bronquitis`** | [MedlinePlus — Bronquitis aguda](https://www.medlineplus.gov/spanish/ency/article/001087.htm) | *Síntomas y pruebas* (tos productiva persistente, fiebre, sibilancias a la auscultación, antecedente de tabaquismo y radiografía de tórax para descartar neumonía sin excluir bronquitis) | `2026-12-09` | `r_comp_bronquitis_clinica`, `r_comp_bronquitis_tos_fiebre`, `r_comp_bronquitis_tabaquismo`, `ev_tos_productiva_prolongada`, `ev_sibilancias_auscultacion`, `ev_fiebre_moderada`, `ant_tabaquismo_activo` | [caso_respiratorio.plt](../backend/prolog/tests/caso_respiratorio.plt) |

---

## 2. Catálogo Farmacéutico (`#21`, `#22`, `#45`)

> *Nota de planificación:* Las fichas específicas de DailyMed ([DailyMed — NLM](https://dailymed.nlm.nih.gov/dailymed/)) por cada presentación comercial/genérica (mínimo 15 medicamentos) se consolidan en esta sección dentro de la entrega **M3 (`#21`)**, enlazando cada ficha, sección (`Indications and Usage`, `Contraindications`, `Drug Interactions`, `Dosage and Administration`), fecha de consulta y prueba de verificación en `farmacia.plt`.
