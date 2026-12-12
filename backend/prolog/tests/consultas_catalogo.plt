:- use_module(library(plunit)).
:- use_module(library(lists)).
:- use_module('../compatibilidad').
:- use_module('../diagnostico').
:- use_module('../contradicciones').
:- use_module('../explicacion_pistas').
:- use_module('../alarmas').
:- use_module('../farmacia').
:- use_module('../casos/caso_digestivo').

/* Catálogo Q01–Q12 de docs/qa/plan-de-pruebas.md (sección 6), en un solo lugar
   para medir la tasa de aciertos (#31). Cada prueba qNN es una consulta. */

:- begin_tests(catalogo_consultas_q).

paciente_fiebre(paciente(28, 72.0, no_aplica, [penicilina], [], [loratadina])).
paciente_digestivo(paciente(23, 56.0, negativo, [salicilatos], [], [levotiroxina])).
paciente_respiratorio(paciente(34, 64.0, negativo, [penicilina, amoxicilina], [hipertension_arterial], [losartan])).

evs_dengue([
    ev(ev_fiebre_alta, positivo),
    ev(ev_dolor_retroocular, positivo),
    ev(ev_mialgias_artralgias, positivo),
    ev(ev_ns1_dengue, positivo)
]).

test(q01_fiebre_sin_evidencia) :-
    evaluar_diagnostico(caso_fiebre_01, s_q01, [], [], Dx, Estado, Nivel, Ranking, _),
    assertion(Estado == evidencia_insuficiente),
    assertion(Nivel == indeterminado),
    assertion(Dx == ninguno),
    assertion(\+ memberchk(candidata_ranking(_, descartada, _, _, _, _, _), Ranking)).

test(q02_dengue_y_descarte_de_aine) :-
    evs_dengue(Evs),
    evaluar_diagnostico(caso_fiebre_01, s_q02, Evs, [ant(ant_viaje_zona_endemica, positivo)], Dx, _, _, _, _),
    assertion(Dx == dengue),
    paciente_fiebre(P),
    recomendar_tratamiento(caso_fiebre_01, s_q02, Dx, P, [], _, Rec, Desc, _),
    assertion(memberchk(descartado(med_ibuprofeno_400_tab, contraindicacion, dengue, r_farm_desc_aine_dengue), Desc)),
    assertion(memberchk(recomendado(med_acetaminofen_500_tab, acetaminofen, oral, _), Rec)).

test(q03_ns1_negativo_excluye_dengue_y_el_aine_ya_no_se_descarta_por_dengue) :-
    Evs = [ev(ev_fiebre_alta, positivo), ev(ev_dolor_retroocular, positivo), ev(ev_ns1_dengue, negativo)],
    evaluar_compatibilidad_detalle(caso_fiebre_01, s_q03, dengue, Evs, [], Estado, _, _, _, Reglas),
    assertion(Estado == descartada),
    assertion(memberchk(r_excl_dengue_ns1_neg, Reglas)),
    paciente_fiebre(P),
    recomendar_tratamiento(caso_fiebre_01, s_q03, influenza, P, [], _, Rec, Desc, _),
    assertion(\+ memberchk(descartado(_, _, _, r_farm_desc_aine_dengue), Desc)),
    assertion(memberchk(recomendado(med_ibuprofeno_400_tab, ibuprofeno, oral, _), Rec)).

test(q04_declaracion_contradicha_por_prueba) :-
    detectar_contradicciones(
        caso_fiebre_01, s_q04,
        [dec(dec_prueba_previa_negativa, paciente, 2, ns1_dengue, negativo)],
        [ev(ev_ns1_dengue, positivo, 3)],
        Contradicciones),
    assertion(memberchk(
        contradiccion(declaracion_vs_evidencia, dec_prueba_previa_negativa, ev_ns1_dengue, _, _),
        Contradicciones)).

test(q05_alimento_y_aparicion_rapida) :-
    Evs = [ev(ev_inicio_subito_postprandial, positivo), ev(ev_nauseas_intensas, positivo),
           ev(ev_vomitos_repetidos, positivo), ev(ev_colico_abdominal, positivo)],
    Ants = [ant(ant_ingesta_alimento_riesgo, positivo), ant(ant_comensales_afectados, positivo)],
    evaluar_diagnostico(caso_digestivo_01, s_q05, Evs, Ants, _, _, _, [Primera|_], _),
    assertion(Primera = candidata_ranking(intoxicacion_alimentaria, compatible, _, _, _, _, _)).

test(q06_laboratorio_positivo_para_amebas) :-
    Evs = [ev(ev_antigeno_entamoeba_heces, positivo), ev(ev_colico_abdominal, positivo),
           ev(ev_diarrea_sanguinolenta, positivo), ev(ev_diarrea_acuosa, positivo)],
    evaluar_diagnostico(caso_digestivo_01, s_q06, Evs, [ant(ant_viaje_saneamiento_deficiente, positivo)],
                        Dx, _, NivelDx, Ranking, _),
    assertion(Dx == amebiasis),
    memberchk(candidata_ranking(gastroenteritis_viral, _, NivelGv, _, _, _, _), Ranking),
    nivel_orden(NivelDx, Ndx),
    nivel_orden(NivelGv, Ngv),
    assertion(Ngv < Ndx).

test(q07_alarma_revelada_lleva_a_referencia_prioritaria) :-
    evaluar_alarmas(caso_digestivo_01, s_q07, [ev(ev_deshidratacion_alarma, positivo)], Ref, Alarmas, _),
    assertion(Ref == si),
    paciente_digestivo(P),
    recomendar_tratamiento(caso_digestivo_01, s_q07, intoxicacion_alimentaria, P, Alarmas, Estado, _, _, _),
    assertion(Estado == referencia_prioritaria).

test(q08_laboratorio_oculto_no_aparece_en_la_explicacion) :-
    Evs = [ev(ev_vomitos_repetidos, positivo), ev(ev_nauseas_intensas, positivo)],
    forall(
        member(C, [intoxicacion_alimentaria, gastroenteritis_viral, amebiasis, gastritis]),
        (   explicar_conclusion(caso_digestivo_01, s_q08, C, Evs, [], Resumen, Reglas, Clave),
            forall(member(K, Clave), assertion(memberchk(ev(K, _), Evs))),
            forall(
                (   evidencia_caso_d(caso_digestivo_01, Oculta, prueba, _, _, _, _, _),
                    \+ memberchk(ev(Oculta, _), Evs)
                ),
                (   assertion(\+ sub_atom(Resumen, _, _, _, Oculta)),
                    forall(member(R, Reglas), assertion(\+ sub_atom(R, _, _, _, Oculta)))
                ))
        )).

test(q09_alergia_descarta_y_propone_otro_principio_activo) :-
    paciente_respiratorio(P),
    recomendar_tratamiento(caso_respiratorio_01, s_q09, sinusitis, P, [], _, _, Desc, Alt),
    assertion(memberchk(descartado(med_amoxicilina_500_cap, alergia, _, r_farm_desc_alergia), Desc)),
    % Fuera de assertion/1, que no conserva las variables que liga.
    findall(Pr, member(alternativa(_, Pr, med_amoxicilina_500_cap, _), Alt), Principios),
    assertion(Principios \== []),
    assertion(\+ memberchk(amoxicilina, Principios)),
    assertion(memberchk(
        alternativa(med_azitromicina_500_tab, azitromicina, med_amoxicilina_500_cap, r_farm_alt_azitromicina),
        Alt
    )),
    assertion(memberchk(
        alternativa(med_doxiciclina_100_cap, doxiciclina, med_amoxicilina_500_cap, r_farm_alt_doxiciclina),
        Alt
    )),
    assertion(\+ member(
        alternativa(med_acetaminofen_500_tab, _, med_amoxicilina_500_cap, _),
        Alt
    )),
    assertion(\+ member(
        alternativa(med_acetaminofen_160_susp, _, med_amoxicilina_500_cap, _),
        Alt
    )).

% El plan dice ev_fiebre; en el caso respiratorio la fiebre es ev_fiebre_moderada.
test(q10_rinitis_alergica_estacional) :-
    Evs = [ev(ev_congestion_nasal, positivo), ev(ev_estornudos_salvas, positivo),
           ev(ev_prurito_ocular_nasal, positivo), ev(ev_fiebre_moderada, negativo)],
    evaluar_diagnostico(caso_respiratorio_01, s_q10, Evs,
                        [ant(ant_exposicion_alergenos_estacionales, positivo)], Dx, _, _, _, _),
    assertion(Dx == rinitis_alergica).

test(q11_una_evidencia_no_discriminante) :-
    evaluar_diagnostico(caso_respiratorio_01, s_q11, [ev(ev_congestion_nasal, positivo)], [], Dx, Estado, _, _, _),
    assertion(memberchk(Estado, [evidencia_insuficiente, empate_clinico])),
    assertion(Dx == ninguno).

test(q12_sesiones_intercaladas_no_se_contaminan) :-
    evaluar_diagnostico(caso_respiratorio_01, s_q12_nueva, [], [], Dx0, E0, N0, R0, G0),
    evaluar_diagnostico(caso_respiratorio_01, s_q12_a,
                        [ev(ev_estornudos_salvas, positivo), ev(ev_prurito_ocular_nasal, positivo)],
                        [ant(ant_exposicion_alergenos_estacionales, positivo)], DxA, _, _, _, _),
    evaluar_diagnostico(caso_respiratorio_01, s_q12_b, [], [], DxB, EB, NB, RB, GB),
    assertion(DxA == rinitis_alergica),
    assertion(DxB-EB-NB-RB-GB == Dx0-E0-N0-R0-G0).

nivel_orden(alto, 4).
nivel_orden(medio, 3).
nivel_orden(bajo, 2).
nivel_orden(indeterminado, 1).
nivel_orden(descartada, 0).

:- end_tests(catalogo_consultas_q).

% Pruebas de borde de las reglas comunes en los tres casos.
:- begin_tests(reglas_comunes_bordes).

test(caso_no_registrado_no_inventa_diagnostico) :-
    evaluar_diagnostico(caso_inexistente, s_b1, [ev(ev_fiebre_alta, positivo)], [], Dx, _, _, _, Reglas),
    assertion(Dx == ninguno),
    assertion(memberchk(r_prob_caso_no_registrado, Reglas)).

test(evidencia_de_otro_caso_se_ignora, [forall(member(Caso, [caso_fiebre_01, caso_digestivo_01, caso_respiratorio_01]))]) :-
    evaluar_diagnostico(Caso, s_b2, [], [], Dx0, E0, N0, R0, _),
    evaluar_diagnostico(Caso, s_b2, [ev(ev_inexistente_en_el_caso, positivo)], [], Dx1, E1, N1, R1, _),
    assertion(Dx1-E1-N1-R1 == Dx0-E0-N0-R0).

test(resultado_desconocido_no_excluye, [forall(member(V, [desconocido, inconcluso, no_aplica]))]) :-
    Evs = [ev(ev_fiebre_alta, positivo), ev(ev_dolor_retroocular, positivo), ev(ev_ns1_dengue, V)],
    evaluar_compatibilidad_detalle(caso_fiebre_01, s_b3, dengue, Evs, [], Estado, _, _, _, _),
    assertion(Estado \== descartada).

test(el_orden_de_las_evidencias_no_cambia_el_resultado) :-
    Evs = [ev(ev_fiebre_alta, positivo), ev(ev_dolor_retroocular, positivo),
           ev(ev_mialgias_artralgias, positivo), ev(ev_ns1_dengue, positivo)],
    reverse(Evs, Invertidas),
    evaluar_diagnostico(caso_fiebre_01, s_b4, Evs, [], Dx1, E1, N1, R1, G1),
    evaluar_diagnostico(caso_fiebre_01, s_b4, Invertidas, [], Dx2, E2, N2, R2, G2),
    assertion(Dx1-E1-N1-R1-G1 == Dx2-E2-N2-R2-G2).

test(todas_las_candidatas_descartadas) :-
    Evs = [ev(ev_ns1_dengue, negativo), ev(ev_prueba_rapida_influenza, negativo),
           ev(ev_prueba_rapida_covid, negativo), ev(ev_radt_estreptococo, negativo)],
    evaluar_diagnostico(caso_fiebre_01, s_b5, Evs, [], Dx, Estado, _, _, _),
    assertion(Estado == todas_descartadas),
    assertion(Dx == ninguno).

test(farmacia_sin_edad_no_recomienda) :-
    recomendar_tratamiento(caso_fiebre_01, s_b6, dengue,
                           paciente(desconocido, 70.0, no_aplica, [], [], []), [], Estado, Rec, _, _),
    assertion(Estado == datos_insuficientes),
    assertion(Rec == []).

test(sin_alarma_revelada_no_hay_referencia, [forall(member(Caso, [caso_fiebre_01, caso_digestivo_01, caso_respiratorio_01]))]) :-
    evaluar_alarmas(Caso, s_b7, [], Ref, Alarmas, _),
    assertion(Ref-Alarmas == no-[]).

:- end_tests(reglas_comunes_bordes).
