:- use_module(library(plunit)).
:- use_module('../contrato').
:- use_module('../compatibilidad').
:- use_module('../diagnostico').
:- use_module('../contradicciones').
:- use_module('../explicacion_pistas').
:- use_module('../casos/caso_digestivo').

:- begin_tests(caso_digestivo_01).

candidatas_d([intoxicacion_alimentaria, gastroenteritis_viral, amebiasis, gastritis]).

% Revelado de los pasos 2 y 3 de la ficha.
evs_paso_2([
    ev(ev_vomitos_repetidos, positivo),
    ev(ev_nauseas_intensas, positivo),
    ev(ev_colico_abdominal, positivo),
    ev(ev_diarrea_acuosa, positivo)
]).
evs_paso_3(Evs) :-
    evs_paso_2(Base),
    append(Base, [
        ev(ev_panel_viral_gastrointestinal, negativo),
        ev(ev_antigeno_entamoeba_heces, negativo)
    ], Evs).

estado_d(Sesion, Cand, Evs, Ants, Estado) :-
    evaluar_progresivo_digestivo(Sesion, Cand, Evs, Ants, Estado, _, _).

test(minimos_estructurales_del_caso) :-
    findall(C, candidata_caso_d(caso_digestivo_01, C, _), Candidatas),
    candidatas_d(Esperadas),
    assertion(msort(Candidatas) == msort(Esperadas)),
    findall(E, evidencia_caso_d(caso_digestivo_01, E, _, _, _, _, _, _), Evidencias),
    length(Evidencias, NumEv),
    assertion(NumEv >= 10),
    forall(member(Tipo, [sintoma, signo, prueba]),
           assertion(evidencia_caso_d(caso_digestivo_01, _, Tipo, _, _, _, _, _))),
    forall(member(Res, [positivo, negativo, inconcluso]),
           assertion(evidencia_caso_d(caso_digestivo_01, _, _, Res, _, _, _, _))),
    assertion(evidencia_caso_d(caso_digestivo_01, ev_deshidratacion_alarma, _, _, _, _, _, true)),
    findall(A, antecedente_caso_d(caso_digestivo_01, A, _, _), Antecedentes),
    length(Antecedentes, NumAnt),
    assertion(NumAnt >= 5),
    findall(D, declaracion_caso_d(caso_digestivo_01, D, _, _, _, _), Declaraciones),
    length(Declaraciones, NumDec),
    assertion(NumDec >= 5),
    findall(R, regla_caso_d(caso_digestivo_01, R, _, _, _), Reglas),
    length(Reglas, NumReg),
    assertion(NumReg >= 10).

test(reglas_ejecutables_tienen_fuente_y_criterio) :-
    forall(
        regla_caso_d(caso_digestivo_01, R, Cand, Cat, Fuente),
        (   assertion(atom(Fuente)),
            (   Cat == exclusion
            ->  assertion(criterio_exclusion_d(caso_digestivo_01, Cand, R, _, _, _))
            ;   Cat == alarma
            ->  true
            ;   assertion(criterio_compatibilidad_d(caso_digestivo_01, Cand, R, _, _, _))
            )
        )
    ).

test(paciente_ficticio) :-
    paciente_caso_d(caso_digestivo_01, pac_digestivo_01, 23, 56.0, femenino, negativo,
                    datos_paciente(Alergias, Cronicas, Meds)),
    assertion(memberchk(alergia(salicilatos, positivo), Alergias)),
    assertion(memberchk(alergia(metronidazol, desconocido), Alergias)),
    assertion(memberchk(cronica(enfermedad_renal_cronica, negativo), Cronicas)),
    assertion(memberchk(medicamento(levotiroxina, positivo), Meds)).

test(paso_0_sin_revelar_todo_insuficiente) :-
    candidatas_d(Cands),
    forall(member(C, Cands),
           (   evaluar_progresivo_digestivo(s_d0, C, [], [], Est, Reglas, Mot),
               assertion(Est == evidencia_insuficiente),
               assertion(Reglas == []),
               assertion(Mot == faltan_evidencias_reveladas)
           )).

test(paso_1_un_solo_sintoma_no_basta) :-
    candidatas_d(Cands),
    forall(member(C, Cands),
           (   evaluar_progresivo_digestivo(s_d1, C, [ev(ev_vomitos_repetidos, positivo)], [], Est, _, Mot),
               assertion(Est == evidencia_insuficiente),
               assertion(Mot == criterios_minimos_incompletos)
           )).

test(paso_2_intoxicacion_y_gastroenteritis_se_solapan) :-
    evs_paso_2(Evs),
    Ants = [ant(ant_ingesta_alimento_riesgo, positivo)],
    evaluar_progresivo_digestivo(s_d2, intoxicacion_alimentaria, Evs, Ants, EstI, ReglasI, _),
    assertion(EstI == compatible),
    assertion(ReglasI == [r_comp_intox_clinica]),
    estado_d(s_d2, gastroenteritis_viral, Evs, Ants, EstG),
    assertion(EstG == compatible),
    estado_d(s_d2, amebiasis, Evs, Ants, EstA),
    assertion(EstA == evidencia_insuficiente),
    estado_d(s_d2, gastritis, Evs, Ants, EstGa),
    assertion(EstGa == evidencia_insuficiente).

test(sin_alimento_de_riesgo_la_intoxicacion_no_se_confirma) :-
    evs_paso_2(Evs),
    estado_d(s_d2b, intoxicacion_alimentaria, Evs, [], Est),
    assertion(Est == evidencia_insuficiente).

test(paso_3_laboratorio_descarta_viral_y_amebiasis) :-
    evs_paso_3(Evs),
    Ants = [ant(ant_ingesta_alimento_riesgo, positivo)],
    evaluar_progresivo_digestivo(s_d3, gastroenteritis_viral, Evs, Ants, EstG, ReglasG, MotG),
    assertion(EstG == descartada),
    assertion(ReglasG == [r_excl_gastro_viral_panel_neg]),
    assertion(MotG == criterio_exclusion_panel_viral_negativo),
    evaluar_progresivo_digestivo(s_d3, amebiasis, Evs, Ants, EstA, ReglasA, _),
    assertion(EstA == descartada),
    assertion(ReglasA == [r_excl_amebiasis_antigeno_neg]),
    estado_d(s_d3, intoxicacion_alimentaria, Evs, Ants, EstI),
    assertion(EstI == compatible),
    estado_d(s_d3, gastritis, Evs, Ants, EstGa),
    assertion(EstGa == evidencia_insuficiente).

test(paso_4_intoxicacion_activa_tres_reglas) :-
    evs_paso_3(Base),
    append(Base, [ev(ev_inicio_subito_postprandial, positivo)], Evs),
    Ants = [ant(ant_ingesta_alimento_riesgo, positivo), ant(ant_comensales_afectados, positivo)],
    evaluar_progresivo_digestivo(s_d4, intoxicacion_alimentaria, Evs, Ants, Est, Reglas, _),
    assertion(Est == compatible),
    assertion(Reglas == [r_comp_intox_brote, r_comp_intox_clinica, r_comp_intox_inicio_rapido]).

test(caso_completo_solo_intoxicacion_queda_compatible) :-
    findall(ev(E, R), evidencia_caso_d(caso_digestivo_01, E, _, R, _, _, _, _), Evs),
    findall(ant(A, V), antecedente_caso_d(caso_digestivo_01, A, _, V), Ants),
    estado_d(s_full, intoxicacion_alimentaria, Evs, Ants, EstI),
    estado_d(s_full, gastroenteritis_viral, Evs, Ants, EstG),
    estado_d(s_full, amebiasis, Evs, Ants, EstA),
    estado_d(s_full, gastritis, Evs, Ants, EstGa),
    assertion(EstI == compatible),
    assertion(EstG == descartada),
    assertion(EstA == descartada),
    assertion(EstGa == evidencia_insuficiente).

% Escenarios hipotéticos: cada regla ejecutable se activa con su evidencia.
test(cada_una_de_las_once_reglas_ejecutables_se_activa) :-
    Escenarios = [
        intoxicacion_alimentaria-[ev(ev_nauseas_intensas, positivo), ev(ev_vomitos_repetidos, positivo), ev(ev_colico_abdominal, positivo), ev(ev_inicio_subito_postprandial, positivo)]-[ant(ant_ingesta_alimento_riesgo, positivo), ant(ant_comensales_afectados, positivo)],
        gastroenteritis_viral-[ev(ev_diarrea_acuosa, positivo), ev(ev_vomitos_repetidos, positivo), ev(ev_colico_abdominal, positivo)]-[ant(ant_contacto_gastroenteritis, positivo)],
        gastroenteritis_viral-[ev(ev_panel_viral_gastrointestinal, negativo)]-[],
        amebiasis-[ev(ev_diarrea_sanguinolenta, positivo), ev(ev_colico_abdominal, positivo), ev(ev_antigeno_entamoeba_heces, positivo)]-[ant(ant_viaje_saneamiento_deficiente, positivo)],
        amebiasis-[ev(ev_antigeno_entamoeba_heces, negativo)]-[],
        gastritis-[ev(ev_dolor_epigastrico, positivo), ev(ev_nauseas_intensas, positivo), ev(ev_antigeno_h_pylori_heces, positivo)]-[ant(ant_uso_aines_alcohol, positivo)]
    ],
    findall(R,
            (   member(Cand-Evs-Ants, Escenarios),
                evaluar_progresivo_digestivo(s_reglas, Cand, Evs, Ants, _, Reglas, _),
                member(R, Reglas)
            ),
            Activadas),
    sort(Activadas, Unicas),
    findall(R, (regla_caso_d(caso_digestivo_01, R, _, Cat, _), Cat \== alarma), Ejecutables),
    sort(Ejecutables, EjecutablesOrd),
    length(EjecutablesOrd, NumEjecutables),
    assertion(NumEjecutables == 11),
    assertion(Unicas == EjecutablesOrd).

test(motor_comun_evalua_el_caso_con_evolucion_temporal) :-
    compatibilidad:evaluar_compatibilidad_detalle(
        caso_digestivo_01, s_tmp, intoxicacion_alimentaria,
        [ev(ev_vomitos_repetidos, positivo), ev(ev_nauseas_intensas, positivo), ev(ev_colico_abdominal, positivo)],
        [ant(ant_ingesta_alimento_riesgo, positivo)],
        Est, Cumplidos, Faltantes, _, Reglas),
    assertion(Est == compatible),
    assertion(Faltantes == []),
    assertion(memberchk(evolucion_temporal, Cumplidos)),
    assertion(Reglas == [r_comp_intox_clinica]).

% Q05: alimento de riesgo y aparición rápida dejan solo a la intoxicación compatible.
test(q05_alimento_y_aparicion_rapida) :-
    Evs = [ev(ev_inicio_subito_postprandial, positivo), ev(ev_nauseas_intensas, positivo),
           ev(ev_vomitos_repetidos, positivo), ev(ev_colico_abdominal, positivo)],
    Ants = [ant(ant_ingesta_alimento_riesgo, positivo), ant(ant_comensales_afectados, positivo)],
    evaluar_diagnostico(caso_digestivo_01, s_q05, Evs, Ants, Dx, EstDx, Nivel, [Primera|Resto], _),
    assertion(Dx == intoxicacion_alimentaria),
    assertion(EstDx == confirmado_probable),
    assertion(Nivel == alto),
    assertion(Primera = candidata_ranking(intoxicacion_alimentaria, compatible, _, _, _, _, _)),
    forall(member(candidata_ranking(_, Est, _, _, _, _, _), Resto),
           assertion(Est == evidencia_insuficiente)).

% Q06 (hipotético): laboratorio de heces positivo para amebas.
test(q06_laboratorio_positivo_para_amebas) :-
    Evs = [ev(ev_antigeno_entamoeba_heces, positivo), ev(ev_colico_abdominal, positivo),
           ev(ev_diarrea_sanguinolenta, positivo), ev(ev_diarrea_acuosa, positivo)],
    Ants = [ant(ant_viaje_saneamiento_deficiente, positivo)],
    evaluar_diagnostico(caso_digestivo_01, s_q06, Evs, Ants, Dx, EstDx, Nivel, Ranking, _),
    assertion(Dx == amebiasis),
    assertion(EstDx == confirmado_probable),
    assertion(Nivel == alto),
    memberchk(candidata_ranking(gastroenteritis_viral, EstG, NivelG, _, _, _, _), Ranking),
    assertion(EstG == evidencia_insuficiente),
    assertion(NivelG == bajo).

test(diagnostico_del_caso_completo_con_exclusiones) :-
    findall(ev(E, R), evidencia_caso_d(caso_digestivo_01, E, _, R, _, _, _, _), Evs),
    findall(ant(A, V), antecedente_caso_d(caso_digestivo_01, A, _, V), Ants),
    evaluar_diagnostico(caso_digestivo_01, s_dx, Evs, Ants, Dx, EstDx, Nivel, Ranking, _),
    assertion(Dx == intoxicacion_alimentaria),
    assertion(EstDx == confirmado_probable),
    assertion(Nivel == alto),
    memberchk(candidata_ranking(gastroenteritis_viral, descartada, _, _, _, _, ReglasG), Ranking),
    assertion(memberchk(r_excl_gastro_viral_panel_neg, ReglasG)),
    memberchk(candidata_ranking(amebiasis, descartada, _, _, _, _, ReglasA), Ranking),
    assertion(memberchk(r_excl_amebiasis_antigeno_neg, ReglasA)).

% Q08: con el laboratorio oculto, ninguna explicación menciona IDs no revelados.
test(evidencia_oculta_no_aparece_en_la_explicacion) :-
    Evs = [ev(ev_vomitos_repetidos, positivo), ev(ev_nauseas_intensas, positivo)],
    candidatas_d(Cands),
    forall(member(C, Cands),
           (   explicar_conclusion(caso_digestivo_01, s_exp, C, Evs, [], Resumen, _, Clave),
               forall(member(K, Clave), assertion(memberchk(ev(K, _), Evs))),
               forall(
                   (   evidencia_caso_d(caso_digestivo_01, Oculta, _, _, _, _, _, _),
                       \+ memberchk(ev(Oculta, _), Evs)
                   ;   antecedente_caso_d(caso_digestivo_01, Oculta, _, _)
                   ),
                   assertion(\+ sub_atom(Resumen, _, _, _, Oculta))
               )
           )).

test(contradicciones_entre_declaraciones_y_con_evidencia) :-
    Decs = [
        dec(dec_niega_vomitos, paciente, dia_1, vomitos_repetidos, negativo),
        dec(dec_familiar_confirma_vomitos, familiar, dia_1, vomitos_repetidos, positivo),
        dec(dec_refiere_sangre_heces, paciente, dia_2, diarrea_sanguinolenta, positivo),
        dec(dec_niega_fiebre, paciente, dia_1, fiebre, negativo)
    ],
    Evs = [ev(ev_diarrea_sanguinolenta, negativo, 2), ev(ev_fiebre, negativo, 1)],
    detectar_contradicciones(caso_digestivo_01, s_contr, Decs, Evs, Contr),
    assertion(memberchk(contradiccion(declaracion_vs_declaracion, dec_familiar_confirma_vomitos, dec_niega_vomitos, _, r_contr_dec_vs_dec), Contr)),
    assertion(memberchk(contradiccion(declaracion_vs_evidencia, dec_refiere_sangre_heces, ev_diarrea_sanguinolenta, _, r_contr_dec_vs_ev), Contr)),
    assertion(\+ memberchk(contradiccion(_, dec_niega_fiebre, _, _, _), Contr)).

test(pista_apunta_a_un_objetivo_del_caso) :-
    sugerir_pista(caso_digestivo_01, s_pista, normal, [], [], [], Tipo, Objetivo, _, _),
    assertion(Tipo == accion_sugerida),
    assertion(( evidencia_caso_d(caso_digestivo_01, Objetivo, _, _, _, _, _, _)
              ; antecedente_caso_d(caso_digestivo_01, Objetivo, _, _) )).

:- end_tests(caso_digestivo_01).
