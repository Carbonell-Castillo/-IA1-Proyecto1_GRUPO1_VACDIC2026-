# Validación final de extras y despliegue (`#35`)

Evidencia de los 11 extras y del flujo completo en la VM de GCP: importación, consulta, informe, PDF, historial y estadísticas.

| Dato | Valor |
|---|---|
| URL | https://logic-detective.34-132-73-175.sslip.io |
| VM | `logic-detective-vm`, proyecto `logic-detective-grupo1`, zona `us-central1-a` |
| Versiones probadas en la VM | [`f4f83bd`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/f4f83bd) (con la dosis del PR #106), [`6dd207b`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/6dd207b) (con la pantalla multicaso) y [`f177100`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/f177100) (`main` con el grafo del PR #102 y el despliegue automático del PR #103) |
| CI de `main` sobre ese SHA | [Ejecución 48935358033](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48935358033), en `success` |
| Despliegue | [Ejecución 48935623389](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48935623389), el primero automático; detalle en [operacion-vm.md](../deploy/operacion-vm.md#registro-de-despliegues) |
| Fecha | 2026-12-12, 00:27–00:29 (hora de Guatemala) |

## 1. Corridas

| Entorno | Qué se corrió | Resultado |
|---|---|---|
| **VM** (`f177100`) | Playwright con `E2E_BASE_URL` de la VM: `humo`, `caso-fiebre`, `random-case`, `difficulty`, `progressive-hints`, `timer`, `clinical-graph`, `report-pdf`, `history` y el recorrido de importación de [b35-validacion-final.spec.ts](../../frontend/e2e/b35-validacion-final.spec.ts) | **28 de 28** en 2,1 min |
| **VM** ([`f4f83bd`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/f4f83bd), con la dosis por peso y edad del PR #106; [despliegue 48986998833](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48986998833)) | `dosis-informe.spec.ts` y `b35-validacion-final.spec.ts` | **3 de 3** en 17,4 s, a las 08:48. Después, 0 sesiones abiertas y ningún caso `caso_b35_*` activo |
| **VM** ([`6dd207b`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/6dd207b), con la pantalla multicaso del PR #104; [despliegue 48946422611](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48946422611)) | `b35-validacion-final.spec.ts` completo: importación y ronda multicaso con informe, PDF, historial y estadísticas | **2 de 2** en 14,6 s, a las 01:23. Después, 0 sesiones abiertas y ningún caso `caso_b35_*` activo |
| Local, stack de Compose con datos de prueba (`main` + PR #104) | `multicaso`, `b35-validacion-final` (los dos recorridos), `b33-m3-validation` y `admin-knowledge-base` | **10 de 10** |
| CI de cada PR | Suite completa de Playwright, pytest y plunit | En verde en los PR de cada extra (columna PR) |

Contra la VM no se corrieron `b33-m3-validation`, `admin-knowledge-base` ni `multicaso`: crean casos y medicamentos o cierran rondas abiertas, y eso alteraría datos reales. El spec del B35 sí se puede correr en la VM, porque limpia lo que crea aunque falle: cierra sus sesiones, cierra su ronda y desactiva el caso importado.

El recorrido de la ronda multicaso se corrió en la VM cuando el PR #104 se integró y se desplegó solo (fila `6dd207b` de arriba).

## 2. Evidencia por extra

| Extra | Issue y PR | Pruebas automáticas | Escenario en la VM | Resultado |
|---|---|---|---|---|
| O01 · Selección aleatoria | [#39](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/39) · PR #81 | `e2e/random-case.spec.ts` | Sorteo desde Inicio y desde el catálogo filtrado; reanuda la sesión activa del caso sorteado | pasa |
| O02 · Puntuación | [#40](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/40) · PR #82 | `tests/unit/test_puntuacion.py`, `tests/test_puntuacion_api.py` | Después de la corrida, `GET /api/sessions?status=closed` en la VM devuelve sesiones cerradas con puntaje real, por ejemplo `d8c6f067` (digestivo, acierto, 92) y `41a3b5f4` (digestivo, parcial, 50) | pasa |
| O03 · Temporizador | [#41](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/41) · PR #88 | `e2e/timer.spec.ts`, `tests/test_session_timer_api.py` | El tiempo avanza en la consulta y queda congelado al cerrar | pasa |
| O04 · Niveles de dificultad | [#42](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/42) · PR #84 | `e2e/difficulty.spec.ts` | El nivel elegido sobrevive consulta y recarga, y cambia el cupo de pistas | pasa |
| O05 · Pistas progresivas | [#43](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/43) · PR #85 | `e2e/progressive-hints.spec.ts`, `tests/test_session_hints.py` | Pistas por orden hasta agotar el cupo | pasa |
| O06 · Gráfica enfermedad–síntoma–medicamento | [#44](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/44) · PR #102 | `e2e/clinical-graph.spec.ts`, `tests/test_session_graph_api.py`, `prolog/tests/grafo.plt` | Grafo vacío, revelado progresivo y tres capas en el informe con regla Prolog por enlace | pasa |
| O07 · Dosis por peso y edad | [#45](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/45) · PR #100 (Prolog) y PR #106 (aplicación) | `prolog/tests/dosis.plt`, `tests/test_dosis_informe.py`, `e2e/dosis-informe.spec.ts` | El informe de una sesión de fiebre cerrada en la VM muestra "Dosis por peso y edad: 1000 mg cada 6 h (máx. 3000 mg en 24 h)" con la regla `r_dosis_estandar_adulto`, calculada por `dosis.pl` para la paciente de 28 años y 72 kg | pasa |
| O08 · Exportación a PDF | [#46](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/46) · PR #89 | `e2e/report-pdf.spec.ts`, `tests/test_report_pdf_api.py` | Descarga del PDF del informe (`%PDF-`) y 404 para una sesión inexistente | pasa |
| O09 · Historial | [#47](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/47) · PR #92 | `e2e/history.spec.ts` | El primer recorrido comprueba la API real (filtra las cerradas, lee el informe guardado y lo reabre), aunque la tabla de la pantalla usa respuestas simuladas. Los demás simulan estados de la API (vacío, carga, error y reintento). `GET /api/sessions?status=closed` devuelve 16 sesiones cerradas | pasa |
| O10 · Importación JSON y CSV | [#48](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/48) · PR #95, pantalla en PR #98 | `e2e/b35-validacion-final.spec.ts`, `tests/unit/test_importacion.py`, `tests/integration/test_importacion_api.py` | Importar un JSON desde Administración, editar el título, reconsultar (la sesión usa el título editado y Prolog evalúa las candidatas importadas) y desactivar el caso | pasa |
| O11 · Multicaso con estadísticas | [#49](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/49) · PR #96, pantalla en PR #104 | `e2e/multicaso.spec.ts`, `e2e/b35-validacion-final.spec.ts`, `tests/unit/test_multicaso.py`, `tests/integration/test_multicaso_api.py` | Ronda con un caso cerrado desde la consulta, estadísticas en pantalla, informe con grafo, PDF, historial y cierre de la ronda | pasa en local y en la VM (`6dd207b`) |

## 3. Hallazgos

| Hallazgo | Detalle | Responsable |
|---|---|---|
| Sesiones abiertas tras los E2E en una base con datos | Varios specs anteriores al B35 (`caso-fiebre`, `difficulty`, `random-case`, `timer`) no cierran todas las sesiones que crean. En el CI no importa, porque parte de una base limpia; en la VM quedaron 7 abiertas, ya cerradas (sección 5). | QA |

## 4. Flujo completo del `#35`

`b35-validacion-final.spec.ts` encadena los pasos que pide el issue:

1. **Importar:** JSON desde `/admin/casos/importar` (201).
2. **Editar:** cambia el título y se guarda en PostgreSQL.
3. **Investigar:** la siguiente sesión del caso importado usa el título editado y trae la evaluación de Prolog.
4. **Finalizar:** en la ronda multicaso, el caso digestivo se cierra desde la consulta con intoxicación alimentaria.
5. **Exportar:** el informe muestra el grafo clínico y descarga el PDF.
6. **Consultar estadísticas:** la sesión aparece en el historial y la ronda muestra "1 de 1" casos resueltos; después se cierra.

## 5. Datos que deja cada corrida en la VM

- Un caso `caso_b35_<id>` **inactivo**, que no aparece en el selector público.
- Una ronda **cerrada** y sus sesiones **cerradas** en el historial.

La corrida dejó **7 sesiones abiertas**, iniciadas entre las 00:27 y las 00:28 (antes de la corrida no había ninguna). Con autorización de Bruce se cerraron a las 00:37 por la API (`POST /sessions/{id}/finish`, con la primera candidata de Prolog). Después, `GET /api/sessions?status=open` en la VM devuelve `total: 0`. Si vuelve a pasar, cada sesión también se puede cerrar desde su consulta con **Finalizar y emitir diagnóstico**.

| Sesión | Caso | Nivel |
|---|---|---|
| `22950392` | Fiebre | Difícil |
| `64fc349d` | Fiebre | Normal |
| `58eaf8cc` | Respiratorio | Normal |
| `67789a45` | Fiebre | Fácil |
| `188201ec` | Respiratorio | Normal |
| `aae13372` | Fiebre | Fácil |
| `a797951e` | Digestivo | Difícil |

## Reproducir

**En la VM**, con la credencial administrativa del entorno `production`:

```bash
cd frontend
E2E_BASE_URL=https://logic-detective.34-132-73-175.sslip.io E2E_ADMIN_TOKEN=<credencial> \
  npx playwright test e2e/b35-validacion-final.spec.ts
```

**A mano**, siguiendo los mismos pasos de la sección 4 desde la URL. Para revisar el estado de la VM, ver [Verificar a mano](../deploy/operacion-vm.md#verificar-a-mano).
