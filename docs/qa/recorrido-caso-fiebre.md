# Evidencia del primer recorrido web: caso de fiebre (E01)

Verificación automática del recorrido completo de `caso_fiebre_01` en la aplicación real (Next.js, FastAPI, PostgreSQL y SWI-Prolog), sin arreglos manuales entre pasos.

| Referencia | Enlace |
|---|---|
| Issue | [#15][i15] |
| PR | [#67][pr67] |
| Prueba | [`frontend/e2e/caso-fiebre.spec.ts`](../../frontend/e2e/caso-fiebre.spec.ts) |
| Fila de la matriz | E01 en [plan-de-pruebas.md](plan-de-pruebas.md#43-e2e-2) |
| Escenario | [Ficha del caso de fiebre, sección 6](../casos/caso-fiebre.md) |
| Dependencias | [#9][i9] caso, [#11][i11] carga, [#12][i12] selector, [#13][i13] revelado, [#14][i14] bitácora y cierre |
| CI | Job `e2e (playwright)` ([ejecución 48239903722][run]); el reporte queda como artefacto `playwright-report` |

## Cómo ejecutarlo

```bash
docker compose down -v            # base limpia: el caso debe empezar sin sesiones
docker compose up -d --build --wait
cd frontend && npm ci && npx playwright install chromium
npm run test:e2e
```

## Resultado esperado y obtenido

Todos los pasos corren en una sola sesión creada desde la interfaz.

| Paso | Acción en la interfaz | Resultado esperado (ficha) | Obtenido |
|---|---|---|---|
| Abrir | Inicio → tarjeta `caso_fiebre_01` → **Configurar e Iniciar** → Fácil → **Iniciar Sesión** | Se crea la sesión y se abre `/consulta/<id>` en estado *Abierta*. | ✅ |
| 0 | Sin revelar nada | Ninguna descripción oculta en la página. Las 4 candidatas en *Evidencia insuficiente* y la bitácora vacía. | ✅ |
| 1 | Signos → `ev_fiebre_alta` | Se muestra la evidencia. Dengue sigue en *Evidencia insuficiente* y la prueba NS1 no aparece. | ✅ |
| 2 | `ev_dolor_retroocular`, `ev_mialgias_artralgias`, `ev_exantema_maculopapular`, `ant_viaje_zona_endemica` | Dengue *Compatible* con `r_comp_dengue_clinica`; influenza sigue en *Evidencia insuficiente*. | ✅ |
| 3 | Pruebas → influenza, COVID-19 y RADT negativas | Influenza, COVID-19 y faringitis *Descartada*; dengue sigue *Compatible*. | ✅ |
| Bitácora | Panel *Bitácora de hallazgos revelados* | 8 registros en el orden revelado (`#01 ev_fiebre_alta` … `#08 ev_radt_estreptococo`). | ✅ |
| Cierre | **Finalizar y emitir diagnóstico** → Dengue → **Confirmar cierre** | Sesión *Cerrada*, resultado *Acierto*, motor Dengue, consultas bloqueadas y temporizador detenido. | ✅ |
| Persistencia | **Ver resolución completa** y `/historial` | El informe muestra la bitácora congelada con 8 registros; el historial enlaza el informe de la sesión. | ✅ |

## Ejecuciones registradas

| Fecha (GT) | Código probado | Entorno | Resultado |
|---|---|---|---|
| 2026-12-08 23:51 | `main` en `fb437cf` (incluye #9–#14) | Docker Compose local, base limpia, Playwright 1.65.2 (Chromium) | 4/4 pasan (recorrido 6.8 s, suite 9.5 s) |
| 2026-12-08 23:59 | PR #67 en `ee05fd4` | GitHub Actions, job `e2e (playwright)` ([ejecución 48239903722][run]) | 4/4 pasan (recorrido 4.6 s, suite 6.4 s); `verify` en verde |

El recorrido también se ejecutó otra vez sobre la misma base, con el caso ya resuelto, y pasó. Una copia con la regla esperada alterada falló en el paso 2, lo que confirma que la prueba detecta un resultado incorrecto.

## Pendiente para completar E01

La fila E01 también pide tratamiento seguro, descartes de fármacos y explicación final en el cierre. Se agregan a esta prueba cuando lleguen [#22][i22] (farmacia) y [#18][i18] (explicación).

## Pasos para el manual de usuario

1. En la página de inicio, ubicar la tarjeta del caso *Fiebre aguda y dolor corporal tras viaje reciente* y pulsar **Configurar e Iniciar**.
2. Elegir la dificultad (Fácil, Normal o Difícil) y pulsar **Iniciar Sesión**.
3. En la sala de consulta, leer la ficha inicial y el motivo de consulta.
4. Abrir una categoría (Síntomas, Signos, Pruebas, Antecedentes o Declaraciones) y pulsar **Consultar** en el hallazgo que se quiera revelar.
5. Revisar en *Hipótesis y Explicación (SWI-Prolog)* cómo cambia el estado de cada enfermedad y qué regla lo justifica.
6. Revisar en *Bitácora de hallazgos revelados* el orden y la hora de cada consulta.
7. Pulsar **Finalizar y emitir diagnóstico**, elegir el diagnóstico, agregar una nota opcional y pulsar **Confirmar cierre**.
8. Abrir **Ver resolución completa** para ver el informe, o volver a él desde **Historial**.

## Capturas para el hito

El reporte de Playwright guarda trazas y capturas de los fallos. Para el hito conviene capturar manualmente:
- la sala de consulta al abrirla;
- el estado después del paso 2, con dengue compatible;
- la bitácora con los 8 registros;
- el resumen de cierre;
- el informe.

[i9]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/9
[i11]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/11
[i12]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/12
[i13]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/13
[i14]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/14
[i15]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/15
[i18]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/18
[i22]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/22
[pr67]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/67
[run]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48239903722
