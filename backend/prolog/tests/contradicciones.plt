:- use_module(library(plunit)).
:- use_module('../contradicciones').

:- begin_tests(contradicciones).

test(declaracion_vs_declaracion_devuelve_tipo_ids_motivo_y_regla) :-
    detectar_contradicciones(
        caso_fiebre_01,
        sesion_u06,
        [
            dec(dec_niega_viaje, paciente, 1, viaje_zona_endemica, negativo),
            dec(dec_familiar_viaje, familiar, 2, viaje_zona_endemica, positivo)
        ],
        [],
        Contradicciones
    ),
    assertion(
        Contradicciones == [
            contradiccion(
                declaracion_vs_declaracion,
                dec_familiar_viaje,
                dec_niega_viaje,
                afirmaciones_opuestas_sobre_concepto_estable,
                r_contr_dec_vs_dec
            )
        ]
    ).

test(una_sola_declaracion_no_es_contradictoria) :-
    detectar_contradicciones(
        caso_fiebre_01,
        sesion_u06,
        [dec(dec_niega_viaje, paciente, 1, viaje_zona_endemica, negativo)],
        [],
        Contradicciones
    ),
    assertion(Contradicciones == []).

test(par_inverso_y_duplicado_se_devuelve_una_sola_vez) :-
    DeclaracionA = dec(dec_niega_viaje, paciente, 1, viaje_zona_endemica, negativo),
    DeclaracionB = dec(dec_familiar_viaje, familiar, 2, viaje_zona_endemica, positivo),
    detectar_contradicciones(
        caso_fiebre_01,
        sesion_u06,
        [DeclaracionA, DeclaracionB, DeclaracionB, DeclaracionA],
        [],
        Contradicciones
    ),
    assertion(Contradicciones = [_]),
    assertion(length(Contradicciones, 1)).

test(declaracion_vs_evidencia_devuelve_tipo_ids_motivo_y_regla) :-
    detectar_contradicciones(
        caso_fiebre_01,
        sesion_u07,
        [dec(dec_niega_fiebre_actual, paciente, 1, fiebre_alta, negativo)],
        [ev(ev_fiebre_alta, positivo, 1)],
        Contradicciones
    ),
    assertion(
        Contradicciones == [
            contradiccion(
                declaracion_vs_evidencia,
                dec_niega_fiebre_actual,
                ev_fiebre_alta,
                declaracion_opuesta_a_evidencia_revelada,
                r_contr_dec_vs_ev
            )
        ]
    ).

test(fiebre_dia_uno_vs_evidencia_dia_cinco_no_contradice) :-
    detectar_contradicciones(
        caso_fiebre_01,
        sesion_fiebre_dias_distintos,
        [dec(dec_niega_fiebre_actual, paciente, 1, fiebre_alta, negativo)],
        [ev(ev_fiebre_alta, positivo, 5)],
        Contradicciones
    ),
    assertion(Contradicciones == []).

test(q04_preserva_contraste_ns1_previo_dia_dos_vs_positivo_dia_tres) :-
    detectar_contradicciones(
        caso_fiebre_01,
        sesion_q04,
        [
            dec(dec_prueba_previa_negativa, paciente, 2, ns1_dengue, negativo)
        ],
        [ev(ev_ns1_dengue, positivo, 3)],
        Contradicciones
    ),
    assertion(
        Contradicciones == [
            contradiccion(
                declaracion_vs_evidencia,
                dec_prueba_previa_negativa,
                ev_ns1_dengue,
                contraste_diferido_documentado_q04,
                r_contr_dec_vs_ev
            )
        ]
    ).

test(otros_resultados_opuestos_en_dias_distintos_no_contradicen) :-
    detectar_contradicciones(
        caso_fiebre_01,
        sesion_sin_excepcion_q04,
        [dec(dec_otra_prueba_ns1, paciente, 2, ns1_dengue, negativo)],
        [ev(ev_ns1_dengue, positivo, 3)],
        Contradicciones
    ),
    assertion(Contradicciones == []).

test(q04_no_aplica_a_la_polaridad_inversa) :-
    detectar_contradicciones(
        caso_fiebre_01,
        sesion_q04_polaridad_inversa,
        [
            dec(dec_prueba_previa_negativa, paciente, 2, ns1_dengue, positivo)
        ],
        [ev(ev_ns1_dengue, negativo, 3)],
        Contradicciones
    ),
    assertion(Contradicciones == []).

test(momento_desconocido_no_inventa_comparacion) :-
    detectar_contradicciones(
        caso_fiebre_01,
        sesion_sin_momento,
        [
            dec(
                dec_niega_fiebre_sin_fecha,
                paciente,
                momento_desconocido,
                fiebre_alta,
                negativo
            )
        ],
        [ev(ev_fiebre_alta, positivo, 1)],
        Contradicciones
    ),
    assertion(Contradicciones == []).

test(ev_dos_legacy_sin_dia_no_contradice) :-
    detectar_contradicciones(
        caso_fiebre_01,
        sesion_legacy_ev_dos,
        [dec(dec_niega_fiebre_actual, paciente, 1, fiebre_alta, negativo)],
        [ev(ev_fiebre_alta, positivo)],
        Contradicciones
    ),
    assertion(Contradicciones == []).

test(evidencia_oculta_no_enviada_no_produce_contradiccion) :-
    detectar_contradicciones(
        caso_fiebre_01,
        sesion_oculta,
        [dec(dec_niega_fiebre_actual, paciente, 1, fiebre_alta, negativo)],
        [],
        Contradicciones
    ),
    assertion(Contradicciones == []).

test(evidencia_inconclusa_desconocida_o_no_aplica_no_contradice) :-
    forall(
        member(Valor, [inconcluso, desconocido, no_aplica]),
        (
            detectar_contradicciones(
                caso_fiebre_01,
                sesion_no_concluyente,
                [dec(dec_niega_fiebre_actual, paciente, 1, fiebre_alta, negativo)],
                [ev(ev_fiebre_alta, Valor)],
                Contradicciones
            ),
            assertion(Contradicciones == [])
        )
    ).

test(valor_declarado_desconocido_no_es_opuesto) :-
    detectar_contradicciones(
        caso_fiebre_01,
        sesion_desconocida,
        [dec(dec_fiebre_desconocida, paciente, 1, fiebre_alta, desconocido)],
        [ev(ev_fiebre_alta, positivo)],
        Contradicciones
    ),
    assertion(Contradicciones == []).

test(declaraciones_de_sintoma_en_momentos_distintos_pueden_reflejar_evolucion) :-
    detectar_contradicciones(
        caso_respiratorio_01,
        sesion_cronologia,
        [
            dec(dec_sin_fiebre, paciente, 1, fiebre_moderada, negativo),
            dec(dec_con_fiebre, familiar, 2, fiebre_moderada, positivo)
        ],
        [],
        Contradicciones
    ),
    assertion(Contradicciones == []).

test(concepto_estable_opuesto_en_el_mismo_momento_si_contradice) :-
    detectar_contradicciones(
        caso_fiebre_01,
        sesion_mismo_momento,
        [
            dec(dec_niega_viaje, paciente, 1, viaje_zona_endemica, negativo),
            dec(dec_familiar_viaje, familiar, 1, viaje_zona_endemica, positivo)
        ],
        [],
        Contradicciones
    ),
    assertion(Contradicciones = [_]).

:- end_tests(contradicciones).
