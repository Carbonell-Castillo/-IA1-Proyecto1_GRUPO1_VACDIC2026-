# Especificación de Vistas y Wireframes (Mockups — Issue #4)

Plano funcional de pantallas, modales y estados de **Logic Detective: Diagnóstico y Farmacia**, alineado con el modelo ER ([06-modelo-er.png](../diagramas/06-modelo-er.png)), las rutas de la API ([arquitectura-tecnica.md](../arquitectura-tecnica.md)) y los casos de uso (`CDU001`–`CDU006`).

### Índice de Mockups en Excalidraw (`docs/mockups/`)

| Sección / Vista | Archivo(s) `.png` en `docs/mockups/` | Cobertura |
|---|---|---|
| **0. Layout Global** | [00-layout-global.png](00-layout-global.png) | Shell de navegación, modo investigador vs. administrador |
| **V-01 Inicio y Selector** | [01-inicio-selector.png](01-inicio-selector.png) | Selector de casos, caso aleatorio, multicaso y modal de inicio |
| **V-02 Consulta Progresiva** | [02-consulta-caso.png](02-consulta-caso.png), [02a-consulta-principal.png](02a-consulta-principal.png) | Investigación progresiva, inferencias Prolog, bitácora y modales |
| **V-03 Informe, Historial y Multicaso** | [03-informe-final.png](03-informe-final.png), [03a-informe-final.png](03a-informe-final.png) | Informe final, PDF, sesión abierta, historial y ronda multicaso |
| **V-04 Admin Casos y Pacientes** | [04-admin-casos.png](04-admin-casos.png), [04a-admin-casos.png](04a-admin-casos.png) | CRUD transaccional de casos/pacientes, importación y errores |
| **V-05 Admin Farmacia y KB** | [05-admin-farmacia.png](05-admin-farmacia.png), [05a-admin-farmacia.png](05a-admin-farmacia.png), [05b-admin-farmacia.png](05b-admin-farmacia.png) | CRUD catálogo farmacéutico y vista de hechos Prolog solo lectura |

---

## 0. Layout Global (Shell de Navegación)

```text
┌──────────────────────────┬──────────────────────────────────────────────────────────────────────┐
│ LOGIC DETECTIVE          │ Modo activo: [ Médico Investigador ▼ ]  |  Sesión: #S-104 (08:42) *  │
│ Diagnóstico y Farmacia   │ Aviso: Sistema experto académico. No sustituye criterio médico real.  │
├──────────────────────────┼──────────────────────────────────────────────────────────────────────┤
│ MENÚ LATERAL (por modo)  │                                                                      │
│                          │  [Banner global opcional: error de API / alerta de sincronización]   │
│ [Investigación]          │                                                                      │
│   > Inicio / Casos       │  ┌────────────────────────────────────────────────────────────────┐  │
│   > Consulta Activa *    │  │                                                                │  │
│   > Historial Resuelto   │  │                 CONTENIDO DE LA VISTA ACTIVA                   │  │
│   > Modo Multicaso       │  │                        (V-01 a V-05)                           │  │
│                          │  │                                                                │  │
│ [Administración] **      │  └────────────────────────────────────────────────────────────────┘  │
│   > Casos y Pacientes    │                                                                      │
│   > Catálogo Farmacia    │                                                                      │
│   > Base Conocimiento ** │                                                                      │
│                          │                                                                      │
│ ──────────────────────── │                                                                      │
│ Modo: Académico (v1)     │                                                                      │
└──────────────────────────┴──────────────────────────────────────────────────────────────────────┘
```

- `*` **Consulta Activa** solo se habilita cuando existe una sesión abierta (`/consulta/[sessionId]`).
- `**` El bloque **Administración** (y **Base de Conocimiento Prolog**) es exclusivo del modo/rol **Administrador**. Nunca debe mostrarse ni ser accesible desde el flujo normal de investigación (`#19`), ni exponer hechos ocultos del caso en curso.

---

## V-01 — Inicio y Selector de Casos

- **Ruta Next.js:** `/` (consume `GET /cases`, `POST /sessions`)
- **Actor:** Médico Investigador
- **Cobertura:** `CDU001` · Issues `#12`, `#39`, `#41`, `#42`, `#49`

### 1. Wireframe Principal

```text
┌─ INICIO Y SELECTOR DE CASOS ────────────────────────────────────────────────────────────────────┐
│ Logic Detective: Diagnóstico y Farmacia                                                         │
│ Resuelve casos clínicos ficticios descubriendo evidencias paso a paso mediante inferencia Prolog. │
│                                                                                                 │
│ ┌─ ACCIONES RÁPIDAS ──────────────────────────────────────────────────────────────────────────┐ │
│ │ [ Caso Aleatorio ]   [ Iniciar Ronda Multicaso ]   Filtrar: [ Dificultad ▼ ] [ Estado ▼ ]   │ │
│ └─────────────────────────────────────────────────────────────────────────────────────────────┘ │
│                                                                                                 │
│ ┌─ CASOS DISPONIBLES (3) ─────────────────────────────────────────────────────────────────────┐ │
│ │ ┌────────────────────────────┐ ┌────────────────────────────┐ ┌────────────────────────────┐│ │
│ │ │ Fiebre y dolor de cuerpo   │ │ Malestar digestivo         │ │ Problema respiratorio      ││ │
│ │ │ ID: caso_fiebre_dengue     │ │ ID: caso_digestivo         │ │ ID: caso_respiratorio      ││ │
│ │ │ Dificultad sug.: Normal    │ │ Dificultad sug.: Normal    │ │ Dificultad sug.: Difícil   ││ │
│ │ │ Estado: [ Sin iniciar ]    │ │ Estado: [ En progreso ]    │ │ Estado: [ Resuelto ]       ││ │
│ │ │ Motivo: Fiebre alta 3 días │ │ Motivo: Náusea y dolor abd │ │ Motivo: Tos y congestión   ││ │
│ │ │                            │ │                            │ │                            ││ │
│ │ │ [ Configurar e Iniciar ]   │ │ [ Reanudar Sesión ]        │ │ [ Ver Informe ]  [ Nuevo ] ││ │
│ │ └────────────────────────────┘ └────────────────────────────┘ └────────────────────────────┘│ │
│ └─────────────────────────────────────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### 2. Modales y Estados Derivados

```text
┌─ MODAL: CONFIGURAR E INICIAR SESIÓN ──────────────┐  ┌─ ESTADO: ERROR DE API / VACÍO ─────────────┐
│ Caso: Fiebre y dolor de cuerpo (caso_fiebre_dengue│  │ (!) No se pudo conectar con la API FastAPI │
│                                                   │  │     Detalle: Timeout o servicio caído.     │
│ Nivel de dificultad (#42):                        │  │     [ Reintentar carga ]                   │
│   ( ) Fácil   — Pistas máx: 5 · Apoyo básico      │  ├────────────────────────────────────────────┤
│   (o) Normal  — Pistas máx: 3 · Estándar          │  │ [ ] Lista vacía (sin casos activos):       │
│   ( ) Difícil — Pistas máx: 1 · Sin ayudas extra  │  │     "No hay casos clínicos activos.        │
│                                                   │  │      Contacta al Administrador."           │
│ [!] Aviso de temporizador (#41):                  │  └────────────────────────────────────────────┘
│     El reloj inicia al crear la sesión, sobrevive │
│     recargas de página y se congela al cerrarla.  │
│                                                   │
│              [ Cancelar ]   [ Iniciar Sesión ]    │
└───────────────────────────────────────────────────┘
```

### 3. Reglas Funcionales Breves
- **Cero fuga de información:** `GET /cases` solo devuelve `id`, `titulo`, `dificultad_sugerida`, `motivo_consulta` y estado; nunca devuelve candidatas, evidencias ocultas ni diagnóstico esperado.
- **`[ Caso Aleatorio ]` (`#39`):** selecciona un caso activo al azar vía API, abre el modal de configuración y maneja el estado vacío si no hay casos disponibles.
- **`[ Iniciar Sesión ]`:** llama a `POST /sessions`, crea una sesión aislada en PostgreSQL (`sessions`), fija `started_at` y redirige a `/consulta/[sessionId]`.
- **`[ Iniciar Ronda Multicaso ]` (`#49`):** crea una secuencia en `multicase_rounds` y abre la primera sesión dentro del flujo de ronda.

---

## V-02 — Consulta e Investigación Progresiva

- **Ruta Next.js:** `/consulta/[sessionId]` (consume `GET /sessions/{id}`, `POST /sessions/{id}/actions`, `GET /sessions/{id}/graph`, `POST /sessions/{id}/finish`)
- **Actor:** Médico Investigador
- **Cobertura:** `CDU002`, `CDU003` · Issues `#13`, `#14`, `#17`, `#18`, `#20`, `#24`, `#25`, `#29`, `#40`, `#41`, `#43`, `#44`

### 1. Wireframe Principal

```text
┌─ CONSULTA CLÍNICA: Fiebre y dolor de cuerpo (Sesión #S-104) ────────────────────────────────────┐
│ Reloj: 04:18 (En curso) | Dificultad: Normal | Puntaje: 85 pts | Pistas: 2/3 disp.              │
│ [ Pedir Pista ]   [ Gráfica Relaciones ]   [ Emitir Diagnóstico Final ]                         │
├─ PACIENTE (DATOS BASE) ─────────────────────────────────────────────────────────────────────────┤
│ Edad: 28 años | Peso: 68 kg | Sexo: F | Embarazo: negativo | Alergias: Ninguna                  │
│ Crónicas: Ninguna | Med. actuales: Ninguno | Motivo: "Fiebre alta y dolor retroocular (3 días)" │
├───────────────────────────────────────────────┬─────────────────────────────────────────────────┤
│ INVESTIGACIÓN PROGRESIVA (ACCIONES)           │ INFERENCIAS SWI-PROLOG (SOLO EVIDENCIA VISIBLE) │
│                                               │                                                 │
│ [Síntomas/Signos][Interrogatorio][Antec.][Prb]│ ┌─ ALERTA / ALARMA (#24) ─────────────────────┐ │
│  [Línea Temporal]                             │ │ [!] Signo de alarma detectado: sangrado leve│ │
│                                               │ │     Sugerencia Prolog: Referir si progresa. │ │
│ Evidencias del tipo seleccionado:             │ └─────────────────────────────────────────────┘ │
│ ┌───────────────────────────────────────────┐ │                                                 │
│ │ [Revelado] Fiebre cuantificada (signo)    │ │ ┌─ ENFERMEDADES CANDIDATAS (4) ───────────────┐ │
│ │   Res: positivo | 39.2 °C | Día 1         │ │ │ 1. Dengue         [Compatible]  Prob: Alta  │ │
│ │   [v] Alarma: No                          │ │ │    Criterios: 3/4 | Compl.: Dengue grave    │ │
│ ├───────────────────────────────────────────┤ │ │ 2. Influenza      [En eval.  ]  Prob: Media │ │
│ │ [Oculto] Prueba NS1 / Hemograma (prueba)  │ │ │ 3. COVID-19       [En eval.  ]  Prob: Baja  │ │
│ │   Detalle oculto hasta investigar.        │ │ │ 4. Faringitis b.  [Descartada]  Excl.: Sin..│ │
│ │                   [ Solicitar / Revelar ] │ │ └─────────────────────────────────────────────┘ │
│ ├───────────────────────────────────────────┤ │                                                 │
│ │ [Oculto] Exantema maculopapular (sintoma) │ │ ┌─ CONTRADICCIONES DETECTADAS (#17) ──────────┐ │
│ │                   [ Solicitar / Revelar ] │ │ │ [!] D-02 vs E-04 (declaracion vs evidencia) │ │
│ └───────────────────────────────────────────┘ │ │     Motivo: Niega fiebre vs 39.2 °C (regla X) │ │
│                                               │ └─────────────────────────────────────────────┘ │
│ ┌─ LÍNEA TEMPORAL (al abrir pestaña) ───────┐ │                                                 │
│ │ Día 1 (ord 1): Fiebre 39.2 °C (signo)     │ │ ┌─ BITÁCORA (session_actions · solo lectura) ─┐ │
│ │ Día 2 (ord 2): Decl. paciente "sin toma"  │ │ │ 18:10 Inicio sesión (Normal)                  │ │
│ └───────────────────────────────────────────┘ │ │ 18:11 Reveló signo E-01 (Fiebre)              │ │
│                                               │ │ 18:12 Consultó declaración D-02               │ │
└───────────────────────────────────────────────┴─┴───────────────────────────────────────────────┴─┘
```

### 2. Modales y Estados Derivados

```text
┌─ MODAL: PISTA PROGRESIVA (#43) ───────────┐ ┌─ MODAL: GRÁFICA DE RELACIONES (Cytoscape.js · #44) ┐
│ Pista #1 de 3 (Nivel Normal)              │ │ Capas: [x] Enfermedades [x] Evid. visibles [x] Med │
│                                           │ │ ┌────────────────────────────────────────────────┐ │
│ Sugerencia Prolog (sin revelar solución): │ │ │  (Fiebre 39.2) ──▶ [Dengue] ◀── (Dolor ocular) │ │
│ "Contrasta la declaración D-02 con los    │ │ │                        │                       │ │
│  signos vitales o solicita pruebas lab."  │ │ │                (contraindica: Ibuprofeno)      │ │
│                                           │ │ └────────────────────────────────────────────────┘ │
│ [x] Pista sin evidencias ocultas          │ │ * Solo nodos de evidencias reveladas en sesión.    │
│                                [ Cerrar ] │ │             [ Reajustar Vista ]       [ Cerrar ]   │
└───────────────────────────────────────────┘ └────────────────────────────────────────────────────┘

┌─ MODAL: EMITIR DIAGNÓSTICO FINAL Y CERRAR ─┐ ┌─ ESTADO: SESIÓN CERRADA (SOLO LECTURA) ──────────┐
│ Selecciona diagnóstico final *:            │ │ [i] Esta sesión ya fue cerrada (finished_at).    │
│   [ Dengue                           ▼ ]   │ │     Reloj congelado: 12:04 | Bitácora bloqueada. │
│ Justificación / notas del investigador:    │ │                                                  │
│   [____________________________________]   │ │ [ Ver Informe Final (/informes/[sessionId]) ]    │
│                                            │ └──────────────────────────────────────────────────┘
│ [!] Acción irreversible: detiene el reloj, │
│     bloquea bitácora y genera informe.     │
│ [ Cancelar ] [ Confirmar y Cerrar Sesión ] │
└────────────────────────────────────────────┘
```

### 3. Reglas Funcionales Breves
- **Aislamiento y cero fuga de información:** `GET /sessions/{id}` y `GET /sessions/{id}/graph` **jamás devuelven** `resultado`, `valor_medido`, `es_alarma`, `texto` ni nodos correspondientes a evidencias, antecedentes o declaraciones aún ocultas.
- **Toda inferencia vive en SWI-Prolog:** compatibilidad, exclusiones, nivel de probabilidad, contradicciones (`#17`), alarmas (`#24`) y pistas (`#43`) se calculan en Prolog enviando únicamente las evidencias reveladas de esa sesión.
- **Bitácora idempotente y bloqueo post-cierre (`#14`):** cada acción vía `POST /sessions/{id}/actions` queda registrada en `session_actions` con constraint único `(session_id, action_type, target_id)` para evitar duplicados; tras `POST /sessions/{id}/finish` (fijando `finished_at`), cualquier mutación adicional se rechaza (`409 Conflict`).
- **Temporizador persistente (`#41`):** el tiempo transcurrido se calcula contra `started_at` y se congela en `finished_at` / `duration_seconds` dentro de `sessions`, sobreviviendo recargas del navegador.

---

## V-03 — Informe Final, Historial y Multicaso

- **Rutas Next.js:** `/informes/[sessionId]`, `/historial`, `/multicaso` (consume `GET /sessions/{id}/report`, `GET /sessions/{id}/report/pdf`, listados de sesiones cerradas y rondas)
- **Actor:** Médico Investigador
- **Cobertura:** `CDU003`, `CDU004` · Issues `#22`, `#29`, `#41`, `#45`, `#46`, `#47`, `#49`

### 1. Wireframe Principal (`/informes/[sessionId]`)

```text
┌─ INFORME FINAL DEL CASO (Sesión #S-104) ────────────────────────────────────────────────────────┐
│ Caso: Fiebre y dolor de cuerpo | Duración: 12:04 (congelado) | Dificultad: Normal | Pts: 85/100 │
│                                                [ Descargar PDF (#46) ]   [ Volver a Historial ] │
├─────────────────────────────────────────────────┬───────────────────────────────────────────────┤
│ RESULTADO DIAGNÓSTICO                           │ EXPLICACIÓN LÓGICA (REGLAS PROLOG)            │
│ Diagnóstico investigador: Dengue                │ - regla_compat_dengue: fiebre + dolor ocular  │
│ Diagnóstico Prolog:       Dengue  [ Coincide ]  │ - regla_alarma_hem: sangrado leve detectado   │
│                                                 │ - regla_descarte_faringitis: sin exudado    │
├─────────────────────────────────────────────────┴───────────────────────────────────────────────┤
│ TRATAMIENTO FARMACOLÓGICO SEGURO (#22, #45)                                                     │
│ ┌─ RECOMENDADO (ajuste por peso 68 kg / edad 28 años) ────────────────────────────────────────┐ │
│ │ Medicamento: Paracetamol 500 mg (principio activo: paracetamol) · Vía: oral · Tableta       │ │
│ │ Dosis académica: 500 mg / 15 mg/kg c/6h (máx. diario: 4000 mg) · Embarazo: si               │ │
│ │ Fuente DailyMed: https://dailymed.nlm.nih.gov/... (Sección: Dosage · Consulta: 2026-12-06)  │ │
│ └─────────────────────────────────────────────────────────────────────────────────────────────┘ │
│ ┌─ MEDICAMENTOS DESCARTADOS Y ALTERNATIVAS ───────────────────────────────────────────────────┐ │
│ │ Medicamento  | Principio activo | Motivo de descarte (Prolog)       | Alternativa segura    │ │
│ │ Ibuprofeno   | ibuprofeno       | Contraindicado en sospecha dengue | Paracetamol (oral)    │ │
│ │ Ác. acetils. | aspirina         | Riesgo hemorrágico en dengue      | Paracetamol (oral)    │ │
│ └─────────────────────────────────────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### 2. Estados y Subvistas (`/historial` y `/multicaso`)

```text
┌─ ESTADO: SESIÓN AÚN ABIERTA ────────────────────┐ ┌─ HISTORIAL DE CASOS RESUELTOS (/historial) ─┐
│ [!] La sesión #S-104 sigue en progreso.         │ │ Filtros: [ Caso ▼ ] [ Dificultad ▼ ]        │
│     El informe final y el PDF solo se generan   │ │ Caso        | Dific. | Tiempo | Pts | Acc.  │
│     al emitir diagnóstico y cerrar la sesión.   │ │ Fiebre/Deng | Normal | 12:04  | 85  | [Ver] │
│     [ Volver a Investigación ]                  │ │ Respirat.   | Difíc. | 15:30  | 92  | [Ver] │
└─────────────────────────────────────────────────┘ │ * Solo lista sesiones cerradas (excl. abiert)│
                                                    └─────────────────────────────────────────────┘

┌─ RONDA MULTICASO Y ESTADÍSTICAS (/multicaso · #49) ─────────────────────────────────────────────┐
│ Ronda #M-09: Progreso [ 2 / 3 casos resueltos ]  |  Precisión: 100 %  |  Tiempo prom.: 13:47    │
│ Puntaje acumulado: 177 pts   |   Caso actual pendiente: Malestar digestivo                       │
│                                     [ Continuar Siguiente Caso ]   [ Ver Resumen de Ronda ]     │
└─────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### 3. Reglas Funcionales Breves
- **Bloqueo de informe prematuro:** mientras `finished_at` sea nulo (`status != closed`), `GET /sessions/{id}/report` y `GET /sessions/{id}/report/pdf` no devuelven informe ni PDF y muestran el estado para volver a investigación.
- **`[ Descargar PDF ]` (`#46`):** llama a `GET /sessions/{id}/report/pdf` para generar y descargar el PDF con ReportLab desde el registro persistido en `session_reports`.
- **Historial exclusivo de cerradas (`#47`):** `/historial` lista únicamente sesiones cerradas y permite reabrir su informe guardado o descargar su PDF.
- **Dosis académica (`#45`):** las dosis mostradas provienen de reglas en Prolog calculadas con `peso_kg`, `edad_anios` y `dosis_referencia` del medicamento.

---

## V-04 — Administración de Casos y Pacientes

- **Ruta Next.js:** `/admin/casos` (consume `GET/POST/PUT /admin/cases`)
- **Actor:** Administrador
- **Cobertura:** `CDU005` · Issues `#26`, `#28`, `#48`

### 1. Wireframe Principal

```text
┌─ ADMINISTRACIÓN DE CASOS Y PACIENTES ───────────────────────────────────────────────────────────┐
│ Buscar: [ ______________________ ]  Estado: [ Todos ▼ ]  [ + Nuevo Caso ]  [ Importar JSON/CSV ]│
├─────────────────────────────────────────────────────────────────────────────────────────────────┤
│ ID (slug)          | Título                    | Dificultad | Candidatas | Evid. | Activo | Acc │
│ caso_fiebre_dengue | Fiebre y dolor de cuerpo  | normal     | 4          | 10    | [x]    | [Ed]│
│ caso_digestivo     | Malestar digestivo        | normal     | 4          | 10    | [x]    | [Ed]│
│ caso_respiratorio  | Problema respiratorio     | dificil    | 4          | 11    | [x]    | [Ed]│
└─────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### 2. Modales y Estados Derivados

```text
┌─ MODAL: CREAR / EDITAR CASO Y PACIENTE (Transaccional · Preserva IDs) ──────────────────────────┐
│ ID (slug)*: [ caso_fiebre_dengue ] (solo lectura al editar)   [x] Activo                        │
│ Título*:    [ Fiebre y dolor de cuerpo          ]   Dificultad sug.*: [ normal              ▼ ] │
│ Motivo*:    [ Fiebre alta y dolor retroocular de 3 días                                       ] │
│                                                                                                 │
│ Pestañas: [ (Paciente) ] [ Candidatas ] [ Evidencias ] [ Antecedentes ] [ Declaraciones ]       │
│ ┌─ PESTAÑA ACTIVA: PACIENTE ──────────────────────────────────────────────────────────────────┐ │
│ │ edad_anios*: [ 28 ]  peso_kg*: [ 68.0 ]  sexo*: [ F ▼ ]  embarazo*: [ negativo ▼ ]          │ │
│ │ alergias: [ Ninguna                        ]  enf. crónicas: [ Ninguna                    ] │ │
│ │ medicamentos_actuales: [ Ninguno                                                          ] │ │
│ └─────────────────────────────────────────────────────────────────────────────────────────────┘ │
│ ┌─ REFERENCIA DE CAMPOS EN OTRAS PESTAÑAS ────────────────────────────────────────────────────┐ │
│ │ Candidatas:    id | nombre | complicaciones_asociadas                      [ + Agregar ]    │ │
│ │ Evidencias:    id | tipo(sintoma|signo|prueba) | descripcion | resultado(pos|neg|inc) |     │ │
│ │                valor_medido | unidad | dia_inicio | orden_temporal | [ ]visible_inicio |    │ │
│ │                [ ]es_alarma                                                [ + Agregar ]    │ │
│ │ Antecedentes:  id | categoria | descripcion | valor(pos|neg|desc) | [ ]visible_inicio       │ │
│ │ Declaraciones: id | fuente(paciente|familiar) | texto | momento_temporal | ref_concepto |   │ │
│ │                valor_declarado | [ ]visible_inicio                         [ + Agregar ]    │ │
│ └─────────────────────────────────────────────────────────────────────────────────────────────┘ │
│                                     [ Cancelar ]   [ Guardar y Sincronizar con Prolog ]         │
└─────────────────────────────────────────────────────────────────────────────────────────────────┘

┌─ MODAL: IMPORTAR CASOS (JSON / CSV · #48) ──────┐ ┌─ BANNER: ERRORES DE VALIDACIÓN (SIN PERDER) ┐
│ Formato: (o) JSON   ( ) CSV                     │ │ [!] Error al guardar — datos preservados:   │
│ Archivo: [ Seleccionar archivo... ]             │ │  - paciente.peso_kg: debe ser > 0           │
│ [ Validar Esquema ]  ->  Vista previa: 1 válido │ │  - evidences[2].id: ID duplicado            │
│                 [ Cancelar ] [ Confirmar Carga ]│ │ Corrige los campos marcados y reintenta.    │
└─────────────────────────────────────────────────┘ └─────────────────────────────────────────────┘
```

### 3. Reglas Funcionales Breves
- **Edición transaccional preservando IDs (`#26`):** en edición, `cases.id` y las claves compuestas `(case_id, id)` existentes se preservan para no romper sesiones históricas ni reglas Prolog; si falla cualquier validación, la transacción hace rollback sin perder los datos capturados en pantalla.
- **Sincronización inmediata y aislada con Prolog (`#28`):** al guardar o importar vía `/admin/cases`, FastAPI persiste en PostgreSQL y recarga los hechos vigentes en Prolog para las consultas posteriores.
- **Valores enumerados explícitos:** `embarazo` (`positivo | negativo | desconocido | no_aplica`), `tipo` (`sintoma | signo | prueba`), `resultado` (`positivo | negativo | inconcluso`), `valor` en antecedentes (`positivo | negativo | desconocido`) y `fuente` en declaraciones (`paciente | familiar`).

---

## V-05 — Administración de Catálogo Farmacéutico y Base de Conocimiento

- **Rutas Next.js:** `/admin/farmacia` y `/admin/conocimiento` (consume `GET/POST/PUT /admin/medications` y `GET /admin/knowledge-base`)
- **Actor:** Administrador
- **Cobertura:** `CDU006` · Issues `#19`, `#21`, `#27`, `#28`

### 1. Wireframe Principal (`/admin/farmacia`)

```text
┌─ ADMINISTRACIÓN DEL CATÁLOGO FARMACÉUTICO ──────────────────────────────────────────────────────┐
│ Buscar: [ ______________________ ]  Embarazo: [ Todos ▼ ]   Total: 15 medicamentos (mín. 15)    │
│                                                                        [ + Nuevo Medicamento ]  │
├─────────────────────────────────────────────────────────────────────────────────────────────────┤
│ ID          | Nombre              | Principio activo | Present./Vía | Edad    | Embarazo | Acc. │
│ paracetamol | Paracetamol 500 mg  | paracetamol      | Tableta/oral | 0–120   | si       | [Ed] │
│ ibuprofeno  | Ibuprofeno 400 mg   | ibuprofeno       | Tableta/oral | 12–120  | no       | [Ed] │
│ amoxicilina | Amoxicilina 500 mg  | amoxicilina      | Cápsula/oral | 2–120   | si       | [Ed] │
└─────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### 2. Modales y Subvista de Base de Conocimiento (`/admin/conocimiento`)

```text
┌─ MODAL: CREAR / EDITAR MEDICAMENTO (#27) ───────────────────────────────────────────────────────┐
│ id (slug)*: [ paracetamol ] (fijo al editar)   nombre_comercial_o_generico*: [ Paracetamol 500 ]│
│ principio_activo*: [ paracetamol ]             presentacion*: [ Tableta ]   via*: [ oral     ]  │
│ indicaciones (lista IDs)*:   [ fiebre, dolor_leve, dolor_moderado                  ] [ + ID ]   │
│ contraindicaciones (IDs):   [ insuficiencia_hepatica_grave                        ] [ + ID ]   │
│ interacciones (lista IDs):   [ warfarina, alcohol                                  ] [ + ID ]   │
│ edad_min_anios*:   [ 0 ]   edad_max_anios*: [ 120 ]   seguro_embarazo*: [ si                ▼ ] │
│                                                                                                 │
│ ┌─ DOSIS DE REFERENCIA (dosis_referencia) ────────────────────────────────────────────────────┐ │
│ │ valor*: [ 15 ]   unidad*: [ mg/kg ]   poblacion*: [ adulto/pediátrico ]                     │ │
│ │ frecuencia*: [ cada 6 horas ]         max_diario*: [ 4000 mg ]                              │ │
│ └─────────────────────────────────────────────────────────────────────────────────────────────┘ │
│ ┌─ FUENTE DAILYMED (fuente_dailymed) ─────────────────────────────────────────────────────────┐ │
│ │ url*: [ https://dailymed.nlm.nih.gov/... ]  seccion*: [ Dosage ]  fecha_consulta*: [2026-12-06]│
│ └─────────────────────────────────────────────────────────────────────────────────────────────┘ │
│                                       [ Cancelar ]   [ Guardar y Recargar Hechos Prolog ]       │
└─────────────────────────────────────────────────────────────────────────────────────────────────┘

┌─ VISTA / PESTAÑA: BASE DE CONOCIMIENTO PROLOG (/admin/conocimiento · #19 · SOLO LECTURA) ───────┐
│ Filtro: [ Todos los hechos ▼ ]   Última sincronización: 2026-12-07 18:15:02   [ Actualizar ]    │
│ ┌─────────────────────────────────────────────────────────────────────────────────────────────┐ │
│ │ % Hechos activos cargados en SWI-Prolog (solo lectura — generados desde PostgreSQL)         │ │
│ │ caso(caso_fiebre_dengue, 'Fiebre y dolor de cuerpo', normal).                               │ │
│ │ medicamento(paracetamol, paracetamol, oral, si, 0, 120).                                    │ │
│ │ ...                                                                                         │ │
│ └─────────────────────────────────────────────────────────────────────────────────────────────┘ │
│ * Vista restringida al modo Administrador; bloqueada (403) en sesión normal de investigación.   │
└─────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### 3. Reglas Funcionales Breves
- **Catálogo completo con listas de IDs (`#21`, `#27`):** `indicaciones` (enfermedades/síntomas), `contraindicaciones` (enfermedades/condiciones/alergias) e `interacciones` (principios activos) se capturan y validan como **listas de IDs normalizados** (almacenados en `JSONB`), nunca como texto libre ambiguo; además se valida `edad_min_anios <= edad_max_anios`, `seguro_embarazo`, `dosis_referencia` y `fuente_dailymed`.
- **Recarga inmediata en Prolog (`#28`):** cada creación o edición vía `/admin/medications` se persiste en PostgreSQL y recarga los hechos activos del motor Prolog bajo `threading.Lock`, reflejándose en la siguiente consulta clínica y tras reiniciar Compose.
- **Solo lectura en `/admin/conocimiento` (`#19`):** consulta `GET /admin/knowledge-base` con botón `[ Actualizar ]`, sin permitir edición directa de texto Prolog ni acceso desde el flujo de investigación (`403`).
