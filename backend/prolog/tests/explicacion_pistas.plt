:- use_module(library(plunit)).
:- use_module('../explicacion_pistas').

:- begin_tests(explicacion_pistas).

test(explica_regla_activada_y_soporte_revelado) :-
    explicar_conclusion(
        caso_fiebre_01,
        ses_explica_dengue,
        dengue,
        [
            ev(ev_fiebre_alta, positivo),
            ev(ev_dolor_retroocular, positivo),
            ev(ev_mialgias_artralgias, positivo)
        ],
        [ant(ant_viaje_zona_endemica, positivo)],
        Resumen,
        Reglas,
        EvidenciasClave
    ),
    assertion(sub_atom(Resumen, _, _, _, 'Compatible')),
    assertion(Reglas == [r_comp_dengue_clinica]),
    assertion(memberchk(ev_fiebre_alta, EvidenciasClave)),
    assertion(memberchk(ev_dolor_retroocular, EvidenciasClave)),
    assertion(memberchk(ev_mialgias_artralgias, EvidenciasClave)),
    assertion(\+ memberchk(ev_ns1_dengue, EvidenciasClave)).

test(explica_evidencia_insuficiente_sin_adelantar_hallazgos) :-
    explicar_conclusion(
        caso_fiebre_01,
        ses_sin_hallazgos,
        dengue,
        [],
        [],
        Resumen,
        Reglas,
        EvidenciasClave
    ),
    assertion(sub_atom(Resumen, _, _, _, 'Evidencia insuficiente')),
    assertion(Reglas == []),
    assertion(EvidenciasClave == []).

test(no_incluye_evidencia_oculta_en_exclusion_o_soporte) :-
    explicar_conclusion(
        caso_fiebre_01,
        ses_sin_ns1_revelado,
        dengue,
        [ev(ev_fiebre_alta, positivo)],
        [],
        _Resumen,
        Reglas,
        EvidenciasClave
    ),
    assertion(Reglas == []),
    assertion(\+ memberchk(ev_ns1_dengue, EvidenciasClave)).

test(explica_exclusion_por_prueba_rapida_de_influenza_revelada) :-
    explicar_conclusion(
        caso_fiebre_01,
        ses_influenza_negativa_revelada,
        influenza,
        [ev(ev_prueba_rapida_influenza, negativo)],
        [],
        Resumen,
        Reglas,
        EvidenciasClave
    ),
    assertion(sub_atom(Resumen, _, _, _, r_excl_influenza_prueba_neg)),
    assertion(Reglas == [r_excl_influenza_prueba_neg]),
    assertion(EvidenciasClave == [ev_prueba_rapida_influenza]).

test(prueba_rapida_de_influenza_oculta_no_aparece_en_la_explicacion) :-
    explicar_conclusion(
        caso_fiebre_01,
        ses_influenza_negativa_oculta,
        influenza,
        [],
        [],
        Resumen,
        Reglas,
        EvidenciasClave
    ),
    assertion(\+ sub_atom(Resumen, _, _, _, r_excl_influenza_prueba_neg)),
    assertion(Reglas == []),
    assertion(\+ memberchk(ev_prueba_rapida_influenza, EvidenciasClave)).

test(contexto_de_sesiones_intercaladas_permanece_aislado) :-
    explicar_conclusion(
        caso_fiebre_01,
        ses_con_evidencia,
        dengue,
        [
            ev(ev_fiebre_alta, positivo),
            ev(ev_dolor_retroocular, positivo),
            ev(ev_mialgias_artralgias, positivo)
        ],
        [ant(ant_viaje_zona_endemica, positivo)],
        ResumenA,
        ReglasA,
        SoporteA
    ),
    explicar_conclusion(
        caso_fiebre_01,
        ses_sin_evidencia,
        dengue,
        [],
        [],
        ResumenB,
        ReglasB,
        SoporteB
    ),
    explicar_conclusion(
        caso_fiebre_01,
        ses_con_evidencia,
        dengue,
        [
            ev(ev_fiebre_alta, positivo),
            ev(ev_dolor_retroocular, positivo),
            ev(ev_mialgias_artralgias, positivo)
        ],
        [ant(ant_viaje_zona_endemica, positivo)],
        ResumenA2,
        ReglasA2,
        SoporteA2
    ),
    assertion(ReglasA == [r_comp_dengue_clinica]),
    assertion(ReglasB == []),
    assertion(SoporteB == []),
    assertion(ResumenA == ResumenA2),
    assertion(ReglasA == ReglasA2),
    assertion(SoporteA == SoporteA2),
    assertion(sub_atom(ResumenB, _, _, _, 'Evidencia insuficiente')).

test(sugiere_accion_pendiente_sin_revelar_su_resultado) :-
    sugerir_pista(
        caso_fiebre_01,
        ses_pista,
        facil,
        [],
        [],
        [],
        Tipo,
        Objetivo,
        Regla,
        Mensaje
    ),
    assertion(Tipo == accion_sugerida),
    assertion(atom(Objetivo)),
    assertion(Regla == r_pista_accion_pendiente),
    assertion(\+ sub_atom(Mensaje, _, _, _, positivo)),
    assertion(\+ sub_atom(Mensaje, _, _, _, negativo)).

test(primera_pista_orienta_sin_sugerir_ni_filtrar_un_hallazgo) :-
    sugerir_pista(
        caso_fiebre_01, ses_primera_pista, normal, 1,
        [], [], [], Tipo, Objetivo, Regla, Mensaje
    ),
    assertion(Tipo == orientacion),
    assertion(Objetivo == sin_objetivo),
    assertion(Regla == r_pista_orientacion),
    assertion(atom(Mensaje)),
    assertion(\+ sub_atom(Mensaje, _, _, _, dengue)),
    assertion(\+ sub_atom(Mensaje, _, _, _, positivo)),
    assertion(\+ sub_atom(Mensaje, _, _, _, negativo)).

test(al_revelar_objetivo_la_pista_pasa_a_otra_accion_pendiente) :-
    sugerir_pista(
        caso_fiebre_01, ses_cambia_pista, facil, 2, [], [], [],
        accion_sugerida, Objetivo1, _, _
    ),
    sugerir_pista(
        caso_fiebre_01, ses_cambia_pista, facil, 2,
        [ev(Objetivo1, positivo)], [], [],
        accion_sugerida, Objetivo2, _, _
    ),
    assertion(Objetivo1 \== Objetivo2).

test(sin_pistas_cuando_todos_los_elementos_estan_revelados) :-
    findall(ev(Id, Valor),
            caso_fiebre:evidencia_caso_f(caso_fiebre_01, Id, _, Valor, _, _, _, _),
            Evs),
    findall(ant(Id, Valor),
            caso_fiebre:antecedente_caso_f(caso_fiebre_01, Id, _, Valor),
            Ants),
    findall(dec(Id, Fuente, Momento, Concepto, Valor),
            caso_fiebre:declaracion_caso_f(
                caso_fiebre_01, Id, Fuente, Momento, Concepto, Valor
            ),
            Decs),
    sugerir_pista(
        caso_fiebre_01, ses_sin_pistas, facil, 1, Evs, Ants, Decs,
        Tipo, Objetivo, Regla, _Mensaje
    ),
    assertion(Tipo == sin_pista_disponible),
    assertion(Objetivo == sin_objetivo),
    assertion(Regla == r_pista_sin_disponible).

:- end_tests(explicacion_pistas).
