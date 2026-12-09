:- use_module(library(plunit)).
:- use_module('../contrato').
:- use_module('../compatibilidad').
:- use_module('../casos/caso_respiratorio').

:- begin_tests(caso_respiratorio_01).

test(minimos_estructurales_del_caso) :-
    findall(C, candidata_caso_r(caso_respiratorio_01, C, _), Candidatas),
    length(Candidatas, NumCand),
    assertion(NumCand == 4),
    assertion(memberchk(sinusitis, Candidatas)),
    assertion(memberchk(resfriado_comun, Candidatas)),
    assertion(memberchk(rinitis_alergica, Candidatas)),
    assertion(memberchk(bronquitis, Candidatas)),

    findall(E, evidencia_caso_r(caso_respiratorio_01, E, _, _, _, _, _, _), Evidencias),
    length(Evidencias, NumEv),
    assertion(NumEv >= 10),
    findall(S, evidencia_caso_r(caso_respiratorio_01, S, sintoma, _, _, _, _, _), Sintomas),
    findall(G, evidencia_caso_r(caso_respiratorio_01, G, signo, _, _, _, _, _), Signos),
    findall(P, evidencia_caso_r(caso_respiratorio_01, P, prueba, _, _, _, _, _), Pruebas),
    assertion(Sintomas \= []),
    assertion(Signos \= []),
    assertion(Pruebas \= []),

    findall(Al, evidencia_caso_r(caso_respiratorio_01, Al, _, _, _, _, _, true), Alarmas),
    assertion(memberchk(ev_edema_periorbitario_alarma, Alarmas)),

    findall(A, antecedente_caso_r(caso_respiratorio_01, A, _, _), Antecedentes),
    length(Antecedentes, NumAnt),
    assertion(NumAnt >= 5),

    findall(D, declaracion_caso_r(caso_respiratorio_01, D, _, _, _, _), Declaraciones),
    length(Declaraciones, NumDec),
    assertion(NumDec >= 5),

    findall(R, regla_caso_r(caso_respiratorio_01, R, _, _, _), Reglas),
    length(Reglas, NumReg),
    assertion(NumReg >= 10).

test(paciente_con_alergia_y_tratamiento_previo) :-
    paciente_caso_r(caso_respiratorio_01, pac_respiratorio_01, 34, 64.0, femenino, Embarazo,
                    datos_paciente(Alergias, Cronicas, Meds)),
    assertion(Embarazo == negativo),
    assertion(memberchk(alergia(penicilina, positivo), Alergias)),
    assertion(memberchk(alergia(amoxicilina, positivo), Alergias)),
    assertion(memberchk(alergia(acetaminofen, negativo), Alergias)),
    assertion(memberchk(alergia(macrolidos, desconocido), Alergias)),
    assertion(memberchk(cronica(hipertension_arterial, positivo), Cronicas)),
    assertion(memberchk(cronica(asma_bronquial, negativo), Cronicas)),
    assertion(memberchk(medicamento(losartan, positivo), Meds)),
    assertion(memberchk(medicamento(pseudoefedrina, negativo), Meds)).

test(inicio_sin_evidencia_revelada_no_filtra_datos_ocultos) :-
    forall(
        member(Cand, [sinusitis, resfriado_comun, rinitis_alergica, bronquitis]),
        (
            evaluar_progresivo_respiratorio(ses_resp_inicio, Cand, [], [], Est, Reglas, Mot),
            assertion(Est == evidencia_insuficiente),
            assertion(Reglas == []),
            assertion(Mot == faltan_evidencias_reveladas)
        )
    ).

test(un_solo_sintoma_no_confirma_sinusitis_ni_resfriado) :-
    evaluar_progresivo_respiratorio(
        ses_resp_paso_1,
        sinusitis,
        [ev(ev_congestion_nasal, positivo)],
        [],
        EstS,
        ReglasS,
        MotS
    ),
    evaluar_progresivo_respiratorio(
        ses_resp_paso_1,
        resfriado_comun,
        [ev(ev_congestion_nasal, positivo)],
        [],
        EstR,
        ReglasR,
        MotR
    ),
    assertion(EstS == evidencia_insuficiente),
    assertion(ReglasS == []),
    assertion(MotS == criterios_minimos_incompletos),
    assertion(EstR == evidencia_insuficiente),
    assertion(ReglasR == []),
    assertion(MotR == criterios_minimos_incompletos).

test(sinusitis_compatible_sin_forzar_descarte_de_otras_candidatas) :-
    Evs = [
        ev(ev_congestion_nasal, positivo),
        ev(ev_rinorrea_purulenta, positivo),
        ev(ev_dolor_facial_maxilar, positivo),
        ev(ev_fiebre_moderada, positivo),
        ev(ev_empeoramiento_tras_mejoria, positivo),
        ev(ev_prueba_rapida_viral_respiratoria, negativo),
        ev(ev_prueba_ige_especifica, negativo),
        ev(ev_radiografia_torax, negativo),
        ev(ev_endoscopia_transiluminacion_sinusal, positivo)
    ],
    Ants = [ant(ant_infeccion_viral_previa, positivo)],
    evaluar_progresivo_respiratorio(ses_resp_full, sinusitis, Evs, Ants, EstS, ReglasS, _),
    evaluar_progresivo_respiratorio(ses_resp_full, resfriado_comun, Evs, Ants, EstR, _, _),
    evaluar_progresivo_respiratorio(ses_resp_full, rinitis_alergica, Evs, Ants, EstRi, ReglasRi, _),
    evaluar_progresivo_respiratorio(ses_resp_full, bronquitis, Evs, Ants, EstB, ReglasB, _),
    assertion(EstS == compatible),
    assertion(ReglasS == [
        r_comp_sinusitis_clinica,
        r_comp_sinusitis_confirmatoria,
        r_comp_sinusitis_febril,
        r_comp_sinusitis_persistente
    ]),
    assertion(EstR == compatible),
    assertion(EstRi == evidencia_insuficiente),
    assertion(ReglasRi == []),
    assertion(EstB == evidencia_insuficiente),
    assertion(ReglasB == []).

test(activacion_comprobada_de_al_menos_diez_reglas_con_evidencia_revelada) :-
    % 1-4: Reglas de sinusitis (4 reglas)
    evaluar_progresivo_respiratorio(
        ses_r_sinus, sinusitis,
        [
            ev(ev_congestion_nasal, positivo),
            ev(ev_rinorrea_purulenta, positivo),
            ev(ev_dolor_facial_maxilar, positivo),
            ev(ev_fiebre_moderada, positivo),
            ev(ev_empeoramiento_tras_mejoria, positivo),
            ev(ev_endoscopia_transiluminacion_sinusal, positivo)
        ],
        [ant(ant_infeccion_viral_previa, positivo)],
        EstS, ReglasS, _
    ),
    assertion(EstS == compatible),

    % 5-6: Reglas de resfriado_comun (2 reglas)
    evaluar_progresivo_respiratorio(
        ses_r_resf, resfriado_comun,
        [ev(ev_congestion_nasal, positivo), ev(ev_rinorrea_purulenta, positivo)],
        [ant(ant_contacto_respiratorio_reciente, positivo)],
        EstR, ReglasR, _
    ),
    assertion(EstR == compatible),

    % 7-8: Reglas de compatibilidad de rinitis_alergica (2 reglas)
    evaluar_progresivo_respiratorio(
        ses_r_rin_comp, rinitis_alergica,
        [
            ev(ev_congestion_nasal, positivo),
            ev(ev_estornudos_salvas, positivo),
            ev(ev_prurito_ocular_nasal, positivo)
        ],
        [ant(ant_exposicion_alergenos_estacionales, positivo)],
        EstRiComp, ReglasRiComp, _
    ),
    assertion(EstRiComp == compatible),

    % 9-11: Reglas de bronquitis (3 reglas)
    evaluar_progresivo_respiratorio(
        ses_r_bronq, bronquitis,
        [
            ev(ev_tos_productiva_prolongada, positivo),
            ev(ev_sibilancias_auscultacion, positivo),
            ev(ev_fiebre_moderada, positivo)
        ],
        [ant(ant_tabaquismo_activo, positivo)],
        EstB, ReglasB, _
    ),
    assertion(EstB == compatible),

    append([ReglasS, ReglasR, ReglasRiComp, ReglasB], TodasActivadas),
    sort(TodasActivadas, UnicasActivadas),
    length(UnicasActivadas, TotalActivadas),
    assertion(TotalActivadas >= 10).

test(compatibilidad_general_e_aislamiento_entre_sesiones) :-
    compatibilidad:evaluar_compatibilidad_detalle(
        caso_respiratorio_01,
        ses_comp_a,
        sinusitis,
        [ev(ev_dolor_facial_maxilar, positivo), ev(ev_endoscopia_transiluminacion_sinusal, positivo)],
        [],
        EstA, CumplidosA, FaltantesA, SoporteA, ReglasA
    ),
    compatibilidad:evaluar_compatibilidad_detalle(
        caso_respiratorio_01,
        ses_comp_b,
        sinusitis,
        [ev(ev_cultivo_exudado_nasal, inconcluso)],
        [],
        EstB, _CumplidosB, FaltantesB, _SoporteB, ReglasB
    ),
    assertion(EstA == compatible),
    assertion(memberchk(ev_dolor_facial_maxilar, CumplidosA)),
    assertion(memberchk(ev_endoscopia_transiluminacion_sinusal, SoporteA)),
    assertion(FaltantesA == []),
    assertion(ReglasA == [r_comp_sinusitis_confirmatoria]),
    assertion(EstB == evidencia_insuficiente),
    assertion(FaltantesB \= []),
    assertion(ReglasB == []).

:- end_tests(caso_respiratorio_01).
