:- use_module(library(plunit)).
:- use_module('../contrato').
:- use_module('../casos/caso_fiebre').

:- begin_tests(caso_fiebre_01).

test(minimos_estructurales_del_caso) :-
    findall(C, candidata_caso_f(caso_fiebre_01, C, _), Candidatas),
    length(Candidatas, NumCand),
    assertion(NumCand == 4),
    assertion(memberchk(dengue, Candidatas)),
    assertion(memberchk(influenza, Candidatas)),
    assertion(memberchk(covid_19, Candidatas)),
    assertion(memberchk(faringitis_bacteriana, Candidatas)),

    findall(E, evidencia_caso_f(caso_fiebre_01, E, _, _, _, _, _, _), Evidencias),
    length(Evidencias, NumEv),
    assertion(NumEv >= 10),
    findall(S, evidencia_caso_f(caso_fiebre_01, S, sintoma, _, _, _, _, _), Sintomas),
    findall(G, evidencia_caso_f(caso_fiebre_01, G, signo, _, _, _, _, _), Signos),
    findall(P, evidencia_caso_f(caso_fiebre_01, P, prueba, _, _, _, _, _), Pruebas),
    assertion(Sintomas \= []),
    assertion(Signos \= []),
    assertion(Pruebas \= []),

    findall(Al, evidencia_caso_f(caso_fiebre_01, Al, _, _, _, _, _, true), Alarmas),
    assertion(memberchk(ev_dolor_abdominal_intenso, Alarmas)),

    findall(A, antecedente_caso_f(caso_fiebre_01, A, _, _), Antecedentes),
    length(Antecedentes, NumAnt),
    assertion(NumAnt >= 5),

    findall(D, declaracion_caso_f(caso_fiebre_01, D, _, _, _, _), Declaraciones),
    length(Declaraciones, NumDec),
    assertion(NumDec >= 5),

    findall(R, regla_caso_f(caso_fiebre_01, R, _, _, _), Reglas),
    length(Reglas, NumReg),
    assertion(NumReg >= 10).

test(paciente_distingue_no_aplica_negativo_y_desconocido) :-
    paciente_caso(caso_fiebre_01, pac_fiebre_01, 28, 72.0, masculino, Embarazo,
                  datos_paciente(Alergias, Cronicas, Meds)),
    assertion(Embarazo == no_aplica),
    assertion(memberchk(alergia(penicilina, positivo), Alergias)),
    assertion(memberchk(alergia(acetaminofen, negativo), Alergias)),
    assertion(memberchk(alergia(sulfonamidas, desconocido), Alergias)),
    assertion(memberchk(cronica(hipertension_arterial, negativo), Cronicas)),
    assertion(memberchk(cronica(gastritis_cronica, desconocido), Cronicas)),
    assertion(memberchk(medicamento(loratadina, positivo), Meds)),
    assertion(memberchk(medicamento(warfarina, negativo), Meds)).

test(inicio_sin_evidencia_revelada_no_filtra_datos_ocultos) :-
    forall(
        member(Cand, [dengue, influenza, covid_19, faringitis_bacteriana]),
        (
            evaluar_progresivo_fiebre(ses_inicio, Cand, [], [], Est, Reglas, Mot),
            assertion(Est == evidencia_insuficiente),
            assertion(Reglas == []),
            assertion(Mot == faltan_evidencias_reveladas)
        )
    ).

test(un_solo_sintoma_no_confirma_dengue) :-
    evaluar_progresivo_fiebre(
        ses_paso_1,
        dengue,
        [ev(ev_fiebre_alta, positivo)],
        [],
        Est,
        Reglas,
        Mot
    ),
    assertion(Est == evidencia_insuficiente),
    assertion(Reglas == []),
    assertion(Mot == criterios_minimos_incompletos).

test(paso_2_compatibilidad_progresiva_de_dengue) :-
    Evs = [
        ev(ev_fiebre_alta, positivo),
        ev(ev_dolor_retroocular, positivo),
        ev(ev_mialgias_artralgias, positivo),
        ev(ev_exantema_maculopapular, positivo)
    ],
    Ants = [ant(ant_viaje_zona_endemica, positivo)],
    evaluar_progresivo_fiebre(ses_paso_2, dengue, Evs, Ants, EstD, ReglasD, _),
    evaluar_progresivo_fiebre(ses_paso_2, influenza, Evs, Ants, EstI, _, _),
    evaluar_progresivo_fiebre(ses_paso_2, covid_19, Evs, Ants, EstC, _, _),
    evaluar_progresivo_fiebre(ses_paso_2, faringitis_bacteriana, Evs, Ants, EstF, _, _),
    assertion(EstD == compatible),
    assertion(ReglasD == [r_comp_dengue_clinica]),
    assertion(EstI == evidencia_insuficiente),
    assertion(EstC == evidencia_insuficiente),
    assertion(EstF == evidencia_insuficiente).

test(paso_3_y_4_descarte_diferenciales_y_confirmacion_ns1) :-
    Evs = [
        ev(ev_fiebre_alta, positivo),
        ev(ev_dolor_retroocular, positivo),
        ev(ev_mialgias_artralgias, positivo),
        ev(ev_exantema_maculopapular, positivo),
        ev(ev_prueba_rapida_influenza, negativo),
        ev(ev_prueba_rapida_covid, negativo),
        ev(ev_radt_estreptococo, negativo),
        ev(ev_ns1_dengue, positivo)
    ],
    Ants = [ant(ant_viaje_zona_endemica, positivo)],
    evaluar_progresivo_fiebre(ses_paso_4, dengue, Evs, Ants, EstD, ReglasD, _),
    evaluar_progresivo_fiebre(ses_paso_4, influenza, Evs, Ants, EstI, ReglasI, _),
    evaluar_progresivo_fiebre(ses_paso_4, covid_19, Evs, Ants, EstC, ReglasC, _),
    evaluar_progresivo_fiebre(ses_paso_4, faringitis_bacteriana, Evs, Ants, EstF, ReglasF, _),
    assertion(EstD == compatible),
    assertion(ReglasD == [r_comp_dengue_clinica, r_comp_dengue_ns1]),
    assertion(EstI == descartada),
    assertion(ReglasI == [r_excl_influenza_prueba_neg]),
    assertion(EstC == descartada),
    assertion(ReglasC == [r_excl_covid19_prueba_neg]),
    assertion(EstF == descartada),
    assertion(ReglasF == [r_excl_faringitis_radt_neg]).

test(exclusion_de_dengue_con_ns1_negativo_prevalece) :-
    Evs = [
        ev(ev_fiebre_alta, positivo),
        ev(ev_dolor_retroocular, positivo),
        ev(ev_mialgias_artralgias, positivo),
        ev(ev_ns1_dengue, negativo)
    ],
    Ants = [ant(ant_viaje_zona_endemica, positivo)],
    evaluar_progresivo_fiebre(ses_excl, dengue, Evs, Ants, Est, Reglas, Mot),
    assertion(Est == descartada),
    assertion(Reglas == [r_excl_dengue_ns1_neg]),
    assertion(Mot == criterio_exclusion_ev_ns1_dengue_negativo).

test(aislamiento_entre_sesiones_y_manejo_de_inconcluso) :-
    evaluar_progresivo_fiebre(
        ses_a,
        dengue,
        [ev(ev_fiebre_alta, positivo), ev(ev_ns1_dengue, positivo)],
        [],
        EstA, RegA, _
    ),
    evaluar_progresivo_fiebre(
        ses_b,
        dengue,
        [],
        [],
        EstB, RegB, _
    ),
    evaluar_progresivo_fiebre(
        ses_c,
        dengue,
        [ev(ev_fiebre_alta, positivo), ev(ev_ns1_dengue, inconcluso)],
        [],
        EstC, RegC, _
    ),
    assertion(EstA == compatible),
    assertion(RegA == [r_comp_dengue_ns1]),
    assertion(EstB == evidencia_insuficiente),
    assertion(RegB == []),
    assertion(EstC == evidencia_insuficiente),
    assertion(RegC == []).

test(coexistencia_con_contrato_m1) :-
    ping_motor(Ping),
    assertion(Ping == ok_logic_detective).

:- end_tests(caso_fiebre_01).
