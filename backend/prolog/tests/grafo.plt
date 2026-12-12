:- encoding(utf8).
:- use_module(library(plunit)).
:- use_module('../grafo').

:- begin_tests(grafo_enfermedad_sintoma_medicamento).

test(vacio_sin_evidencias_ni_farmacia) :-
    grafo:construir_grafo_sesion(
        caso_digestivo_01,
        [],
        [intoxicacion_alimentaria, gastroenteritis_viral, amebiasis, gastritis],
        paciente(23, 56, negativo, [salicilatos], [], [levotiroxina]),
        [],
        false,
        Nodos,
        Enlaces
    ),
    Nodos == [],
    Enlaces == [].

test(consulta_conocida_caso_digestivo_con_farmacia_e_integridad_referencial) :-
    Evs = [
        ev(ev_nauseas_intensas, positivo),
        ev(ev_vomitos_repetidos, positivo),
        ev(ev_colico_abdominal, positivo),
        ev(ev_inicio_subito_postprandial, positivo)
    ],
    grafo:construir_grafo_sesion(
        caso_digestivo_01,
        Evs,
        [intoxicacion_alimentaria, gastroenteritis_viral, amebiasis, gastritis],
        paciente(23, 56, negativo, [salicilatos], [], [levotiroxina]),
        [],
        true,
        Nodos,
        Enlaces
    ),
    memberchk(nodo(intoxicacion_alimentaria, enfermedad, probable), Nodos),
    memberchk(nodo(ev_nauseas_intensas, sintoma, revelado), Nodos),
    memberchk(nodo(med_ondansetron_4_tab, medicamento, recomendado), Nodos),
    memberchk(nodo(med_subsalicilato_bismuto_262_tab, medicamento, descartado), Nodos),
    memberchk(enlace(ev_nauseas_intensas, intoxicacion_alimentaria, apoya_diagnostico, r_comp_intox_clinica), Enlaces),
    memberchk(enlace(intoxicacion_alimentaria, med_ondansetron_4_tab, tratamiento_recomendado, r_farm_rec_segura), Enlaces),
    memberchk(enlace(intoxicacion_alimentaria, med_subsalicilato_bismuto_262_tab, tratamiento_descartado, r_farm_desc_alergia), Enlaces),
    memberchk(enlace(med_ondansetron_4_tab, med_subsalicilato_bismuto_262_tab, alternativa_terapeutica, r_farm_alt_ondansetron), Enlaces),
    % Integridad referencial estricta y cero nodos ocultos (amebiasis/ev_antigeno_entamoeba_heces ausentes)
    \+ memberchk(nodo(ev_antigeno_entamoeba_heces, _, _), Nodos),
    forall(
        member(enlace(Origen, Destino, _Tipo, _Regla), Enlaces),
        (
            memberchk(nodo(Origen, _, _), Nodos),
            memberchk(nodo(Destino, _, _), Nodos)
        )
    ).

test(aislamiento_progresivo_y_exclusion_con_alarma) :-
    Evs = [
        ev(ev_fiebre_alta, positivo),
        ev(ev_ns1_dengue, negativo),
        ev(ev_dolor_abdominal_intenso, positivo)
    ],
    grafo:construir_grafo_sesion(
        caso_fiebre_01,
        Evs,
        [dengue, influenza, covid_19, faringitis_bacteriana],
        paciente(28, 72, no_aplica, [], [], []),
        [],
        false,
        Nodos,
        Enlaces
    ),
    memberchk(nodo(ev_dolor_abdominal_intenso, sintoma, alarma), Nodos),
    memberchk(enlace(ev_ns1_dengue, dengue, descarta_diagnostico, r_excl_dengue_ns1_neg), Enlaces),
    memberchk(enlace(ev_dolor_abdominal_intenso, dengue, alarma_clinica, r_alarm_dengue_dolor_abdominal), Enlaces),
    \+ memberchk(nodo(ev_dolor_retroocular, _, _), Nodos),
    \+ memberchk(nodo(_, medicamento, _), Nodos).

:- end_tests(grafo_enfermedad_sintoma_medicamento).
