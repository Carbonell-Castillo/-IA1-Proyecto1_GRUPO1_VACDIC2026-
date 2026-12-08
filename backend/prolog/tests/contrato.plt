:- use_module(library(plunit)).
:- use_module('../contrato').

:- begin_tests(contrato_python_prolog).

test(ping_motor_responde_ok) :-
    ping_motor(Estado),
    assertion(Estado == ok_logic_detective).

test(sin_evidencia_revelada_no_filtra_evidencia_oculta) :-
    evaluar_candidata(caso_demo, sesion_1, enf_demo_a, [], Estado, ReglaId, Motivo),
    assertion(Estado == evidencia_insuficiente),
    assertion(ReglaId == r_demo_insuf),
    assertion(Motivo == faltan_evidencias_reveladas).

test(con_evidencia_revelada_es_compatible) :-
    evaluar_candidata(
        caso_demo,
        sesion_2,
        enf_demo_a,
        [ev(ev_fiebre, positivo), ev(ev_dolor_retroocular, positivo)],
        Estado,
        ReglaId,
        Motivo
    ),
    assertion(Estado == compatible),
    assertion(ReglaId == r_demo_comp_a),
    assertion(Motivo == cumple_criterios_minimos).

test(con_criterio_de_exclusion_queda_descartada) :-
    evaluar_candidata(
        caso_demo,
        sesion_3,
        enf_demo_a,
        [ev(ev_prueba_descarte, negativo)],
        Estado,
        ReglaId,
        Motivo
    ),
    assertion(Estado == descartada),
    assertion(ReglaId == r_demo_excl_a),
    assertion(Motivo == criterio_exclusion_ev_prueba_descarte).

test(exclusion_prevalece_sobre_criterios_compatibles) :-
    evaluar_candidata(
        caso_demo,
        sesion_4,
        enf_demo_a,
        [
            ev(ev_fiebre, positivo),
            ev(ev_dolor_retroocular, positivo),
            ev(ev_prueba_descarte, negativo)
        ],
        Estado,
        ReglaId,
        Motivo
    ),
    assertion(Estado == descartada),
    assertion(ReglaId == r_demo_excl_a),
    assertion(Motivo == criterio_exclusion_ev_prueba_descarte).

test(aislamiento_entre_sesiones_simultaneas) :-
    evaluar_candidata(
        caso_demo,
        sesion_con_evidencia,
        enf_demo_a,
        [ev(ev_fiebre, positivo), ev(ev_dolor_retroocular, positivo)],
        E1, R1, _M1
    ),
    evaluar_candidata(
        caso_demo,
        sesion_sin_evidencia,
        enf_demo_a,
        [],
        E2, R2, M2
    ),
    evaluar_candidata(
        caso_demo,
        sesion_descartada,
        enf_demo_a,
        [ev(ev_prueba_descarte, negativo)],
        E3, R3, _M3
    ),
    assertion(E1 == compatible),
    assertion(R1 == r_demo_comp_a),
    assertion(E2 == evidencia_insuficiente),
    assertion(R2 == r_demo_insuf),
    assertion(M2 == faltan_evidencias_reveladas),
    assertion(E3 == descartada),
    assertion(R3 == r_demo_excl_a).

test(evidencia_parcial_retorna_insuficiente) :-
    evaluar_candidata(
        caso_demo,
        sesion_parcial,
        enf_demo_a,
        [ev(ev_fiebre, positivo)],
        Estado,
        ReglaId,
        Motivo
    ),
    assertion(Estado == evidencia_insuficiente),
    assertion(ReglaId == r_demo_insuf),
    assertion(Motivo == criterios_minimos_incompletos).

test(distingue_negativo_inconcluso_desconocido_y_no_aplica) :-
    evaluar_candidata(
        caso_demo,
        sesion_negativo,
        enf_demo_a,
        [ev(ev_fiebre, negativo), ev(ev_dolor_retroocular, positivo)],
        E_neg, _, _
    ),
    evaluar_candidata(
        caso_demo,
        sesion_inconcluso,
        enf_demo_a,
        [ev(ev_fiebre, inconcluso), ev(ev_dolor_retroocular, positivo)],
        E_inc, _, _
    ),
    evaluar_candidata(
        caso_demo,
        sesion_desconocido,
        enf_demo_a,
        [ev(ev_fiebre, desconocido), ev(ev_dolor_retroocular, no_aplica)],
        E_desc, _, _
    ),
    evaluar_candidata(
        caso_demo,
        sesion_prueba_inconclusa,
        enf_demo_a,
        [ev(ev_prueba_descarte, inconcluso)],
        E_p_inc, _, _
    ),
    assertion(E_neg == evidencia_insuficiente),
    assertion(E_inc == evidencia_insuficiente),
    assertion(E_desc == evidencia_insuficiente),
    assertion(E_p_inc == evidencia_insuficiente).

test(candidata_o_caso_no_definido_responde_controlado) :-
    evaluar_candidata(caso_inexistente, sesion_x, enf_demo_a, [], E1, R1, M1),
    evaluar_candidata(caso_demo, sesion_x, enf_inexistente, [], E2, R2, M2),
    assertion(E1 == evidencia_insuficiente),
    assertion(R1 == r_demo_no_definida),
    assertion(M1 == candidata_o_caso_no_registrado),
    assertion(E2 == evidencia_insuficiente),
    assertion(R2 == r_demo_no_definida),
    assertion(M2 == candidata_o_caso_no_registrado).

:- end_tests(contrato_python_prolog).
