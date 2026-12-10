:- use_module(library(plunit)).
:- use_module('../compatibilidad').

% Caso sintetico adicional para demostrar reutilizacion del motor comun en
% cualquier caso futuro (equivalente a #16/#23) sin modificar compatibilidad.pl.
:- multifile
    compatibilidad:candidata_registrada/2,
    compatibilidad:evidencia_cronologia_registrada/3,
    compatibilidad:regla_compatibilidad_registrada/6.

compatibilidad:candidata_registrada(caso_generico_prueba, enf_ventana_corta).
compatibilidad:evidencia_cronologia_registrada(caso_generico_prueba, ev_sintoma_agudo, 2).
compatibilidad:evidencia_cronologia_registrada(caso_generico_prueba, ev_sintoma_tardio, 12).
compatibilidad:regla_compatibilidad_registrada(
    caso_generico_prueba,
    enf_ventana_corta,
    r_comp_generica_aguda,
    [ev(ev_sintoma_agudo, positivo)],
    [ant(ant_riesgo_base, positivo)],
    rango_dias(1, 5)
).
compatibilidad:candidata_registrada(caso_generico_prueba, enf_fuera_ventana).
compatibilidad:regla_compatibilidad_registrada(
    caso_generico_prueba,
    enf_fuera_ventana,
    r_comp_fuera_ventana,
    [ev(ev_sintoma_tardio, positivo)],
    [],
    rango_dias(1, 5)
).

:- begin_tests(compatibilidad_y_criterios_minimos).

% U01 (plan-de-pruebas.md): dengue compatible con sintomas + antecedente + evolucion
test(u01_dengue_compatible_con_sintomas_antecedente_y_evolucion) :-
    Evs = [
        ev(ev_fiebre_alta, positivo),
        ev(ev_dolor_retroocular, positivo),
        ev(ev_mialgias_artralgias, positivo)
    ],
    Ants = [ant(ant_viaje_zona_endemica, positivo)],
    evaluar_compatibilidad_detalle(
        caso_fiebre_01,
        ses_u01,
        dengue,
        Evs,
        Ants,
        Estado,
        Cumplidos,
        Faltantes,
        Soporte,
        Reglas
    ),
    assertion(Estado == compatible),
    assertion(Faltantes == []),
    assertion(Reglas == [r_comp_dengue_clinica]),
    assertion(memberchk(ev_fiebre_alta, Soporte)),
    assertion(memberchk(ev_dolor_retroocular, Soporte)),
    assertion(memberchk(ev_mialgias_artralgias, Soporte)),
    assertion(memberchk(ant_viaje_zona_endemica, Soporte)),
    assertion(memberchk(evolucion_temporal, Cumplidos)),
    % Ninguna evidencia oculta de caso_fiebre_01 debe aparecer en Soporte
    assertion(\+ memberchk(ev_ns1_dengue, Soporte)),
    assertion(\+ memberchk(ev_hemograma_plaquetas, Soporte)),
    % Con las mismas listas, otra candidata sin sus criterios no es compatible
    evaluar_compatibilidad_detalle(
        caso_fiebre_01,
        ses_u01,
        influenza,
        Evs,
        Ants,
        EstadoInf,
        _CumInf,
        FaltInf,
        _SopInf,
        RegInf
    ),
    assertion(EstadoInf == evidencia_insuficiente),
    assertion(memberchk(ev_tos_seca, FaltInf)),
    assertion(RegInf == []).

% U02 (plan-de-pruebas.md): faltante ausente, inconcluso, desconocido y no_aplica
test(u02_criterios_incompletos_y_valores_no_positivos) :-
    Ants = [ant(ant_viaje_zona_endemica, positivo)],
    % 1. Criterio faltante (sin ev_dolor_retroocular)
    evaluar_compatibilidad_detalle(
        caso_fiebre_01,
        ses_u02_ausente,
        dengue,
        [ev(ev_fiebre_alta, positivo), ev(ev_mialgias_artralgias, positivo)],
        Ants,
        E1, _C1, F1, _S1, R1
    ),
    assertion(E1 == evidencia_insuficiente),
    assertion(memberchk(ev_dolor_retroocular, F1)),
    assertion(R1 == []),

    % 2. Criterio en inconcluso
    evaluar_compatibilidad_detalle(
        caso_fiebre_01,
        ses_u02_inconcluso,
        dengue,
        [
            ev(ev_fiebre_alta, positivo),
            ev(ev_dolor_retroocular, inconcluso),
            ev(ev_mialgias_artralgias, positivo)
        ],
        Ants,
        E2, _C2, F2, _S2, R2
    ),
    assertion(E2 == evidencia_insuficiente),
    assertion(memberchk(ev_dolor_retroocular, F2)),
    assertion(R2 == []),

    % 3. Criterio en desconocido
    evaluar_compatibilidad_detalle(
        caso_fiebre_01,
        ses_u02_desconocido,
        dengue,
        [
            ev(ev_fiebre_alta, positivo),
            ev(ev_dolor_retroocular, desconocido),
            ev(ev_mialgias_artralgias, positivo)
        ],
        Ants,
        E3, _C3, F3, _S3, R3
    ),
    assertion(E3 == evidencia_insuficiente),
    assertion(memberchk(ev_dolor_retroocular, F3)),
    assertion(R3 == []),

    % 4. Criterio en no_aplica
    evaluar_compatibilidad_detalle(
        caso_fiebre_01,
        ses_u02_no_aplica,
        dengue,
        [
            ev(ev_fiebre_alta, positivo),
            ev(ev_dolor_retroocular, no_aplica),
            ev(ev_mialgias_artralgias, positivo)
        ],
        Ants,
        E4, _C4, F4, _S4, R4
    ),
    assertion(E4 == evidencia_insuficiente),
    assertion(memberchk(ev_dolor_retroocular, F4)),
    assertion(R4 == []).

test(antecedente_faltante_impide_compatibilidad_clinica) :-
    evaluar_compatibilidad_detalle(
        caso_fiebre_01,
        ses_sin_ant,
        dengue,
        [
            ev(ev_fiebre_alta, positivo),
            ev(ev_dolor_retroocular, positivo),
            ev(ev_mialgias_artralgias, positivo)
        ],
        [],
        Estado,
        _Cumplidos,
        Faltantes,
        Soporte,
        Reglas
    ),
    assertion(Estado == evidencia_insuficiente),
    assertion(Faltantes == [ant_viaje_zona_endemica]),
    assertion(\+ memberchk(ant_viaje_zona_endemica, Soporte)),
    assertion(Reglas == []).

test(evidencia_oculta_no_altera_respuesta_y_aislamiento_entre_sesiones) :-
    % Sesion A revela criterios completos; Sesion B llega vacia intercalada.
    evaluar_compatibilidad_detalle(
        caso_fiebre_01,
        ses_a_completa,
        dengue,
        [
            ev(ev_fiebre_alta, positivo),
            ev(ev_dolor_retroocular, positivo),
            ev(ev_mialgias_artralgias, positivo)
        ],
        [ant(ant_viaje_zona_endemica, positivo)],
        EstA, _CumA, FaltA, _SopA, RegA
    ),
    evaluar_compatibilidad_detalle(
        caso_fiebre_01,
        ses_b_vacia,
        dengue,
        [],
        [],
        EstB, CumB, FaltB, SopB, RegB
    ),
    assertion(EstA == compatible),
    assertion(FaltA == []),
    assertion(RegA == [r_comp_dengue_clinica]),
    assertion(EstB == evidencia_insuficiente),
    assertion(CumB == []),
    assertion(SopB == []),
    assertion(RegB == []),
    assertion(memberchk(ev_fiebre_alta, FaltB)),
    assertion(memberchk(ant_viaje_zona_endemica, FaltB)).

test(evolucion_temporal_fuera_de_ventana_no_es_compatible) :-
    evaluar_compatibilidad_detalle(
        caso_generico_prueba,
        ses_fuera_rango,
        enf_fuera_ventana,
        [ev(ev_sintoma_tardio, positivo)],
        [],
        Estado,
        Cumplidos,
        Faltantes,
        _Soporte,
        Reglas
    ),
    assertion(Estado == evidencia_insuficiente),
    assertion(memberchk(evolucion_temporal, Faltantes)),
    assertion(\+ memberchk(evolucion_temporal, Cumplidos)),
    assertion(Reglas == []).

test(reutilizacion_entre_casos_caso_demo_y_caso_generico) :-
    % Reutilizacion en caso_demo (contrato M1)
    evaluar_compatibilidad_detalle(
        caso_demo,
        ses_demo_comp,
        enf_demo_a,
        [ev(ev_fiebre, positivo), ev(ev_dolor_retroocular, positivo)],
        [],
        EstDemo, CumDemo, FaltDemo, SopDemo, RegDemo
    ),
    assertion(EstDemo == compatible),
    assertion(FaltDemo == []),
    assertion(RegDemo == [r_demo_comp_a]),
    assertion(memberchk(ev_fiebre, SopDemo)),
    assertion(memberchk(evolucion_temporal, CumDemo)),

    % Reutilizacion en caso_generico_prueba (tercer caso declarativo)
    evaluar_compatibilidad_detalle(
        caso_generico_prueba,
        ses_gen_comp,
        enf_ventana_corta,
        [ev(ev_sintoma_agudo, positivo)],
        [ant(ant_riesgo_base, positivo)],
        EstGen, CumGen, FaltGen, SopGen, RegGen
    ),
    assertion(EstGen == compatible),
    assertion(FaltGen == []),
    assertion(RegGen == [r_comp_generica_aguda]),
    assertion(memberchk(ev_sintoma_agudo, SopGen)),
    assertion(memberchk(ant_riesgo_base, SopGen)),
    assertion(memberchk(evolucion_temporal, CumGen)).

test(caso_o_candidata_inexistente_responde_controlado) :-
    evaluar_compatibilidad_detalle(
        caso_no_existe,
        ses_x,
        dengue,
        [],
        [],
        Est, Cum, Falt, Sop, Reg
    ),
    assertion(Est == evidencia_insuficiente),
    assertion(Cum == []),
    assertion(Falt == []),
    assertion(Sop == []),
    assertion(Reg == []).

% U03 (plan-de-pruebas.md): exclusion prevalece sobre compatibilidad;
% desconocido/inconcluso mantienen abierta la candidata; las demas no cambian.
test(u03_exclusion_prevalece_y_desconocido_mantiene_abierta) :-
    EvsBase = [
        ev(ev_fiebre_alta, positivo),
        ev(ev_dolor_retroocular, positivo),
        ev(ev_mialgias_artralgias, positivo)
    ],
    Ants = [ant(ant_viaje_zona_endemica, positivo)],
    % 1. NS1 negativo activa r_excl_dengue_ns1_neg aun cumpliendo criterios minimos
    evaluar_compatibilidad_detalle(
        caso_fiebre_01,
        ses_u03_excl,
        dengue,
        [ev(ev_ns1_dengue, negativo)|EvsBase],
        Ants,
        EstD, _CumD, FaltD, SopD, RegD
    ),
    assertion(EstD == descartada),
    assertion(FaltD == []),
    assertion(RegD == [r_excl_dengue_ns1_neg]),
    assertion(memberchk(ev_ns1_dengue, SopD)),

    % Las demas candidatas no cambian por la exclusion de dengue
    evaluar_compatibilidad_detalle(
        caso_fiebre_01,
        ses_u03_excl,
        influenza,
        [ev(ev_ns1_dengue, negativo)|EvsBase],
        Ants,
        EstInf, _CumInf, _FaltInf, _SopInf, RegInf
    ),
    assertion(EstInf == evidencia_insuficiente),
    assertion(RegInf == []),

    % 2. Evidencia de exclusion en desconocido o inconcluso NO descarta
    evaluar_compatibilidad_detalle(
        caso_fiebre_01,
        ses_u03_desc,
        dengue,
        [ev(ev_ns1_dengue, desconocido)|EvsBase],
        Ants,
        EstDesc, _CumDesc, _FaltDesc, _SopDesc, RegDesc
    ),
    assertion(EstDesc == compatible),
    assertion(RegDesc == [r_comp_dengue_clinica]),

    evaluar_compatibilidad_detalle(
        caso_fiebre_01,
        ses_u03_inc,
        dengue,
        [ev(ev_ns1_dengue, inconcluso)|EvsBase],
        Ants,
        EstInc, _CumInc, _FaltInc, _SopInc, RegInc
    ),
    assertion(EstInc == compatible),
    assertion(RegInc == [r_comp_dengue_clinica]).

:- end_tests(compatibilidad_y_criterios_minimos).
