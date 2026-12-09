:- use_module(library(plunit)).
:- use_module('../catalogo_farmacia').
:- use_module('../casos/caso_fiebre').
:- use_module('../casos/caso_respiratorio').

es_atomo_seguro(Atom) :-
    atom(Atom),
    atom_codes(Atom, [Primero|Resto]),
    Primero >= 0'a,
    Primero =< 0'z,
    forall(member(C, Resto), (
        (C >= 0'a, C =< 0'z)
    ;   (C >= 0'0, C =< 0'9)
    ;   C =:= 0'_
    )).

:- begin_tests(catalogo_farmacia_integridad).

test(conteo_minimo_y_ids_unicos_y_seguros) :-
    findall(MedId, medicamento_catalogo(MedId, _, _, _, _, _, true), IdsBrutos),
    length(IdsBrutos, Total),
    Total >= 15,
    sort(IdsBrutos, IdsUnicos),
    length(IdsUnicos, Total),
    forall(
        medicamento_catalogo(MedId, Nombre, Principio, Clase, Pres, Via, true),
        (
            es_atomo_seguro(MedId),
            es_atomo_seguro(Principio),
            es_atomo_seguro(Clase),
            es_atomo_seguro(Via),
            atom(Nombre),
            atom(Pres),
            Nombre \= '',
            Pres \= ''
        )
    ).

test(completitud_campos_y_dominios_postgresql) :-
    forall(
        medicamento_catalogo(MedId, _Nombre, Principio, _Clase, _Pres, _Via, true),
        (
            once(medicamento_indicacion(MedId, _)),
            once(medicamento_alergia_cruzada(Principio, _)),
            medicamento_limites(MedId, EdadMin, EdadMax, SeguroEmb),
            member(SeguroEmb, [si, no, precaucion, desconocido]),
            (
                EdadMin == no_aplica
            ;   EdadMax == no_aplica
            ;   EdadMin =< EdadMax
            ),
            medicamento_dosis(MedId, Valor, Unidad, Pob, Frec, MaxD, MaxU, EstadoV),
            (Valor == no_aplica ; number(Valor)),
            atom(Unidad),
            es_atomo_seguro(Pob),
            number(Frec),
            Frec > 0,
            (MaxD == no_aplica ; number(MaxD)),
            atom(MaxU),
            es_atomo_seguro(EstadoV),
            medicamento_fuente(MedId, SetId, Url, Seccion, '2026-12-09'),
            atom(SetId),
            SetId \= '',
            atom(Seccion),
            Seccion \= '',
            sub_atom(Url, 0, _, _, 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=')
        )
    ).

test(cobertura_total_de_los_3_escenarios_clinicos) :-
    % 1. Fiebre (#9): todas las candidatas registradas en caso_fiebre_01
    forall(
        caso_fiebre:candidata_caso_f(caso_fiebre_01, EnfF, _),
        (
            medicamentos_para_enfermedad(EnfF, MedsF),
            MedsF \= []
        )
    ),
    % 2. Respiratorio (#16): todas las candidatas registradas en caso_respiratorio_01
    forall(
        caso_respiratorio:candidata_caso_r(caso_respiratorio_01, EnfR, _),
        (
            medicamentos_para_enfermedad(EnfR, MedsR),
            MedsR \= []
        )
    ),
    % 3. Digestivo (#23): las 4 candidatas del plan de pruebas
    forall(
        member(EnfD, [gastroenteritis_viral, intoxicacion_alimentaria, amebiasis, gastritis]),
        (
            medicamentos_para_enfermedad(EnfD, MedsD),
            MedsD \= []
        )
    ).

test(contraindicacion_aines_en_dengue_y_alternativa_acetaminofen) :-
    once(medicamento_contraindicacion(med_ibuprofeno_400_tab, dengue)),
    once(medicamento_contraindicacion(med_naproxeno_220_tab, dengue)),
    once(medicamento_contraindicacion(med_subsalicilato_bismuto_262_tab, dengue)),
    once(alternativa_distinto_principio(med_ibuprofeno_400_tab, dengue, med_acetaminofen_500_tab, acetaminofen)),
    once(alternativa_distinto_principio(med_ibuprofeno_400_tab, dengue, med_acetaminofen_160_susp, acetaminofen)),
    \+ alternativa_distinto_principio(med_acetaminofen_500_tab, dengue, med_ibuprofeno_400_tab, _).

test(alergia_cruzada_penicilina_en_caso_fiebre_y_alternativa_macrolido) :-
    caso_fiebre:paciente_caso(caso_fiebre_01, pac_fiebre_01, _, _, _, _, datos_paciente(Alergias, _, _)),
    once(member(alergia(penicilina, positivo), Alergias)),
    once(medicamento_alergia_cruzada(amoxicilina, penicilina)),
    once(alternativa_segura_sin_riesgo(
        med_amoxicilina_500_cap,
        faringitis_bacteriana,
        [penicilina, amoxicilina],
        med_azitromicina_500_tab,
        azitromicina
    )).

test(descarte_hipertension_losartan_y_penicilina_en_caso_respiratorio) :-
    caso_respiratorio:paciente_caso_r(
        caso_respiratorio_01,
        pac_respiratorio_01,
        _, _, _, _,
        datos_paciente(Alergias, Cronicas, MedsActuales)
    ),
    once(member(alergia(amoxicilina, positivo), Alergias)),
    once(member(cronica(hipertension_arterial, positivo), Cronicas)),
    once(member(medicamento(losartan, positivo), MedsActuales)),
    once(medicamento_contraindicacion(med_pseudoefedrina_30_tab, hipertension_arterial)),
    once(medicamento_interaccion(med_pseudoefedrina_30_tab, losartan)),
    once(alternativa_segura_sin_riesgo(
        med_pseudoefedrina_30_tab,
        rinitis_alergica,
        [hipertension_arterial, losartan],
        med_fluticasona_50mcg_spr,
        propionato_fluticasona
    )),
    once(alternativa_segura_sin_riesgo(
        med_pseudoefedrina_30_tab,
        rinitis_alergica,
        [hipertension_arterial, losartan],
        med_loratadina_10_tab,
        loratadina
    )),
    once(alternativa_segura_sin_riesgo(
        med_amoxicilina_500_cap,
        sinusitis,
        [penicilina, amoxicilina, macrolidos, hipertension_arterial, losartan],
        med_doxiciclina_100_cap,
        doxiciclina
    )).

test(alternativas_digestivas_y_seguridad_en_amebiasis_y_gastritis) :-
    once(medicamento_contraindicacion(med_loperamida_2_cap, amebiasis)),
    once(medicamento_limites(med_metronidazol_500_tab, _, _, no)),
    once(alternativa_segura_sin_riesgo(
        med_metronidazol_500_tab,
        amebiasis,
        [embarazo, alcohol, warfarina],
        med_paromomicina_250_cap,
        paromomicina
    )),
    once(medicamento_interaccion(med_omeprazol_20_cap, clopidogrel)),
    once(alternativa_segura_sin_riesgo(
        med_omeprazol_20_cap,
        gastritis,
        [clopidogrel],
        med_famotidina_10_tab,
        famotidina
    )).

test(dosificacion_por_peso_y_estados_pendientes_explicitos) :-
    findall(DosisMg, medicamento_dosis_peso(med_acetaminofen_160_susp, banda_peso, _, _, DosisMg, _, mg, 4), DosisBandas),
    DosisBandas == [160, 240, 320, 400, 480],
    medicamento_dosis_peso(med_amoxicilina_500_cap, por_kg_dia, no_aplica, 40.0, 20, 45, 'mg/kg/dia', 12),
    medicamento_dosis_peso(med_paromomicina_250_cap, por_kg_dia, no_aplica, no_aplica, 25, 35, 'mg/kg/dia', 8),
    medicamento_dosis(med_albuterol_90mcg_inh, 180, mcg, _, 4, no_aplica, no_aplica, parcial_pendiente_techo_24h),
    medicamento_limites(med_paromomicina_250_cap, no_aplica, no_aplica, desconocido).

:- end_tests(catalogo_farmacia_integridad).
