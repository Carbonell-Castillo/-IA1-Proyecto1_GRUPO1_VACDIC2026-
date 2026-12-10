:- use_module(library(plunit)).
:- use_module(library(lists)).
:- use_module('../alarmas').
:- use_module('../farmacia').
:- use_module('../casos/caso_fiebre').
:- use_module('../casos/caso_respiratorio').
:- use_module('../casos/caso_digestivo').

:- begin_tests(alarmas).

casos_alarma([caso_fiebre_01, caso_digestivo_01, caso_respiratorio_01]).

regla_del_caso(caso_fiebre_01, R, C, Cat, F)       :- regla_caso_f(caso_fiebre_01, R, C, Cat, F).
regla_del_caso(caso_digestivo_01, R, C, Cat, F)    :- regla_caso_d(caso_digestivo_01, R, C, Cat, F).
regla_del_caso(caso_respiratorio_01, R, C, Cat, F) :- regla_caso_r(caso_respiratorio_01, R, C, Cat, F).

complicaciones_candidata(caso_fiebre_01, C, L)       :- candidata_caso_f(caso_fiebre_01, C, L).
complicaciones_candidata(caso_digestivo_01, C, L)    :- candidata_caso_d(caso_digestivo_01, C, L).
complicaciones_candidata(caso_respiratorio_01, C, L) :- candidata_caso_r(caso_respiratorio_01, C, L).

evidencias_del_caso(caso_fiebre_01, Evs) :-
    findall(ev(E, R), evidencia_caso_f(caso_fiebre_01, E, _, R, _, _, _, _), Evs).
evidencias_del_caso(caso_digestivo_01, Evs) :-
    findall(ev(E, R), evidencia_caso_d(caso_digestivo_01, E, _, R, _, _, _, _), Evs).
evidencias_del_caso(caso_respiratorio_01, Evs) :-
    findall(ev(E, R), evidencia_caso_r(caso_respiratorio_01, E, _, R, _, _, _, _), Evs).

% U10: alarma revelada en positivo.
test(u10_deshidratacion_revelada_pide_referencia) :-
    Evs = [ev(ev_vomitos_repetidos, positivo), ev(ev_deshidratacion_alarma, positivo)],
    evaluar_alarmas(caso_digestivo_01, s_u10, Evs, Ref, Alarmas, Comps),
    assertion(Ref == si),
    assertion(Alarmas == [alarma(ev_deshidratacion_alarma, r_alarm_intox_deshidratacion)]),
    assertion(Comps == [
        complicacion(desequilibrio_electrolitico, intoxicacion_alimentaria, r_alarm_intox_deshidratacion),
        complicacion(deshidratacion_moderada_grave, intoxicacion_alimentaria, r_alarm_intox_deshidratacion)
    ]).

% U10: el mismo caso sin la evidencia de alarma.
test(u10_sin_alarma_revelada_no_hay_referencia) :-
    Evs = [ev(ev_vomitos_repetidos, positivo), ev(ev_diarrea_acuosa, positivo)],
    evaluar_alarmas(caso_digestivo_01, s_u10b, Evs, Ref, Alarmas, Comps),
    assertion(Ref == no),
    assertion(Alarmas == []),
    assertion(Comps == []).

test(sin_evidencias_reveladas) :-
    evaluar_alarmas(caso_digestivo_01, s_vacia, [], Ref, Alarmas, Comps),
    assertion(Ref-Alarmas-Comps == no-[]-[]).

% Sin informacion suficiente: un resultado no positivo no activa la alarma.
test(resultado_no_positivo_no_activa_alarma, [forall(member(V, [negativo, inconcluso, desconocido, no_aplica]))]) :-
    evaluar_alarmas(caso_digestivo_01, s_valor, [ev(ev_deshidratacion_alarma, V)], Ref, Alarmas, _),
    assertion(Ref == no),
    assertion(Alarmas == []).

test(acepta_evidencias_con_dia) :-
    evaluar_alarmas(caso_digestivo_01, s_dia, [ev(ev_deshidratacion_alarma, positivo, 1)], Ref, Alarmas, _),
    assertion(Ref == si),
    assertion(Alarmas == [alarma(ev_deshidratacion_alarma, r_alarm_intox_deshidratacion)]).

test(dengue_dolor_abdominal_anuncia_dengue_grave) :-
    evaluar_alarmas(caso_fiebre_01, s_dengue, [ev(ev_dolor_abdominal_intenso, positivo)], Ref, Alarmas, Comps),
    assertion(Ref == si),
    assertion(Alarmas == [alarma(ev_dolor_abdominal_intenso, r_alarm_dengue_dolor_abdominal)]),
    assertion(Comps == [complicacion(dengue_grave_fuga_plasmatica, dengue, r_alarm_dengue_dolor_abdominal)]).

test(sinusitis_edema_periorbitario_anuncia_celulitis_orbitaria) :-
    evaluar_alarmas(caso_respiratorio_01, s_sinus, [ev(ev_edema_periorbitario_alarma, positivo)], Ref, Alarmas, Comps),
    assertion(Ref == si),
    assertion(Alarmas == [alarma(ev_edema_periorbitario_alarma, r_alarm_sinusitis_celulitis_orbitaria)]),
    assertion(Comps == [
        complicacion(absceso_orbitario, sinusitis, r_alarm_sinusitis_celulitis_orbitaria),
        complicacion(celulitis_periorbitaria, sinusitis, r_alarm_sinusitis_celulitis_orbitaria)
    ]).

% Con todo el expediente revelado cada caso activa una sola alarma.
test(expediente_completo_activa_una_alarma_por_caso,
     [forall(member(Caso, [caso_fiebre_01, caso_digestivo_01, caso_respiratorio_01]))]) :-
    evidencias_del_caso(Caso, Evs),
    evaluar_alarmas(Caso, s_full, Evs, Ref, Alarmas, Comps),
    assertion(Ref == si),
    assertion(length(Alarmas, 1)),
    assertion(Comps \== []).

% Trazabilidad: regla catalogada como alarma, con fuente, evidencia marcada y
% complicaciones de la candidata.
test(reglas_de_alarma_trazables) :-
    forall(
        regla_alarma_registrada(Caso, ReglaId, EvId, Cand, Comps),
        (   assertion(sub_atom(ReglaId, 0, _, _, r_alarm_)),
            assertion(regla_del_caso(Caso, ReglaId, Cand, alarma, _Fuente)),
            assertion(evidencia_alarma_registrada(Caso, EvId)),
            complicaciones_candidata(Caso, Cand, CompsCand),
            assertion(Comps \== []),
            assertion(subset(Comps, CompsCand))
        )
    ),
    casos_alarma(Cs),
    forall(member(Caso, Cs), assertion(regla_alarma_registrada(Caso, _, _, _, _))).

test(toda_evidencia_de_alarma_tiene_regla_especifica) :-
    casos_alarma(Cs),
    forall(
        (member(Caso, Cs), evidencia_alarma_registrada(Caso, EvId)),
        assertion(regla_alarma_registrada(Caso, _, EvId, _, _))
    ).

% Caso creado desde administracion: alarma sin regla especifica.
test(caso_de_administracion_usa_referencia_generica,
     [ setup(assertz(user:db_evidencia(caso_admin_t, ev_alarma_admin, signo, positivo, na, no_aplica, 1, 1, true))),
       cleanup(retractall(user:db_evidencia(caso_admin_t, _, _, _, _, _, _, _, _)))
     ]) :-
    evaluar_alarmas(caso_admin_t, s_admin, [ev(ev_alarma_admin, positivo)], Ref, Alarmas, Comps),
    assertion(Ref == si),
    assertion(Alarmas == [alarma(ev_alarma_admin, r_alarm_ref_prioritaria)]),
    assertion(Comps == []).

test(caso_no_registrado_sin_alarmas) :-
    evaluar_alarmas(caso_inexistente, s_x, [ev(ev_deshidratacion_alarma, positivo)], Ref, Alarmas, Comps),
    assertion(Ref-Alarmas-Comps == no-[]-[]).

test(entrada_invalida_falla, [fail]) :-
    evaluar_alarmas(caso_digestivo_01, s_x, no_es_lista, _, _, _).


% Q07: la alarma revelada llega a farmacia y exige referencia prioritaria.
test(q07_alarma_digestiva_lleva_a_referencia_prioritaria) :-
    Paciente = paciente(23, 56.0, negativo, [salicilatos], [], [levotiroxina]),
    ConAlarma = [ev(ev_vomitos_repetidos, positivo), ev(ev_deshidratacion_alarma, positivo)],
    evaluar_alarmas(caso_digestivo_01, s_q07, ConAlarma, Ref, Alarmas, _),
    recomendar_tratamiento(caso_digestivo_01, s_q07, intoxicacion_alimentaria, Paciente, Alarmas,
                           Estado, Rec, Desc, Alt),
    assertion(Ref == si),
    assertion(Estado == referencia_prioritaria),
    assertion(Rec == []),
    assertion(Alt == []),
    assertion(memberchk(descartado(med_ondansetron_4_tab, alarma, ev_deshidratacion_alarma, r_farm_ref_alarma), Desc)),
    resumen_recomendacion_informe(Estado, Rec, Desc, Alt, Resumen),
    assertion(Resumen == referir_a_medico_de_inmediato_por_alarma),

    evaluar_alarmas(caso_digestivo_01, s_q07b, [ev(ev_vomitos_repetidos, positivo)], RefB, AlarmasB, _),
    recomendar_tratamiento(caso_digestivo_01, s_q07b, intoxicacion_alimentaria, Paciente, AlarmasB,
                           EstadoB, RecB, DescB, _),
    assertion(RefB == no),
    assertion(EstadoB == alternativa_recomendada),
    assertion(RecB = [recomendado(med_ondansetron_4_tab, _, _, _)]),
    assertion(memberchk(descartado(med_subsalicilato_bismuto_262_tab, alergia, salicilatos, r_farm_desc_alergia), DescB)).

:- end_tests(alarmas).
