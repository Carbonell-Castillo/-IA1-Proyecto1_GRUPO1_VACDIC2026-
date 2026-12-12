# Registro de regresión — #22 alternativa farmacéutica de clase incorrecta

- **Estado:** reproducido antes del arreglo; corregido y probado localmente en la rama B33, aún sin commit.
- **Etiqueta del issue existente:** `bug` ([#22](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/22))
- **Responsable:** Diego (`@DiegoUConstanza`)
- **Issue relacionada:** [#22 — Recomendación de tratamiento seguro](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/22)
- **Evidencia:** [resultados-pruebas.md](../resultados-pruebas.md) (Q09) y [prueba `q09_alergia_descarta_y_propone_otro_principio_activo`](../../../backend/prolog/tests/consultas_catalogo.plt).

## Reproducción

1. Ejecutar en SWI-Prolog el escenario Q09 con `caso_respiratorio_01`, diagnóstico `sinusitis` y alergia del paciente a penicilina/amoxicilina, como prepara `paciente_respiratorio/1` en `consultas_catalogo.plt`.
2. Invocar `recomendar_tratamiento/9` para esa sesión.
3. Revisar la lista `alternativas` para `med_amoxicilina_500_cap`.

## Resultado esperado

La alternativa de un antibiótico descartado por alergia debe ser un medicamento alternativo de clase terapéutica apropiada, además de tener principio activo distinto y estar indicado para el diagnóstico.

## Resultado observado antes del arreglo

Q09 informa alternativas con azitromicina, doxiciclina y acetaminofén. `med_acetaminofen_500_tab` es un analgésico/antipirético y no es una alternativa terapéutica al antibiótico amoxicilina. La consulta pasa porque la aserción actual solo exige que el principio activo no sea amoxicilina.

La prueba de regresión se ejecutó antes del cambio y falló al encontrar `med_acetaminofen_500_tab` (y su presentación pediátrica) entre las alternativas a amoxicilina. Tras filtrar por clase terapéutica compatible cuando se sustituye un antibiótico, la prueba pasa, conserva azitromicina y doxiciclina y excluye ambas presentaciones de acetaminofén. La suite plunit completa pasó 139/139.

## Nota de alcance

Se conserva este registro porque #22 ya existe y está cerrada; no se creó otra issue. La regresión y arreglo local están en revisión junto con B33, sin actualizar el estado remoto ni integrar cambios.
