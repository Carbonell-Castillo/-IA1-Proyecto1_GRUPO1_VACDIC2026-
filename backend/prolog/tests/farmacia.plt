:- use_module(library(plunit)).
:- use_module('../farmacia').
:- use_module('../catalogo_farmacia').

:- begin_tests(recomendacion_y_descartes_farmacia).

% U11 + Q02 (plan-de-pruebas.md): dengue en caso_fiebre_01 descarta AINEs con
% r_farm_desc_aine_dengue y propone acetaminofen (distinto principio activo).
test(u11_y_q02_dengue_descarta_aine_y_propone_acetaminofen) :-
    PacienteFiebre = paciente(28, 72.0, no_aplica, [penicilina], [], [loratadina]),
    recomendar_tratamiento(
        caso_fiebre_01,
        ses_u11_fiebre,
        dengue,
        PacienteFiebre,
        [],
        Estado,
        Recomendados,
        Descartados,
        Alternativas
    ),
    assertion(Estado == alternativa_recomendada),
    assertion(memberchk(recomendado(med_acetaminofen_500_tab, acetaminofen, oral, r_farm_rec_segura), Recomendados)),
    assertion(memberchk(descartado(med_ibuprofeno_400_tab, contraindicacion, dengue, r_farm_desc_aine_dengue), Descartados)),
    assertion(memberchk(descartado(med_naproxeno_220_tab, contraindicacion, dengue, r_farm_desc_aine_dengue), Descartados)),
    assertion(memberchk(descartado(med_subsalicilato_bismuto_262_tab, contraindicacion, dengue, r_farm_desc_aine_dengue), Descartados)),
    assertion(memberchk(
        alternativa(med_acetaminofen_500_tab, acetaminofen, med_ibuprofeno_400_tab, r_farm_alt_acetaminofen),
        Alternativas
    )),
    resumen_recomendacion_informe(Estado, Recomendados, Descartados, Alternativas, Resumen),
    assertion(Resumen == alternativa_con_otro_principio_activo_segura).

% Q03: cuando dengue se excluye y el diagnostico evaluado es influenza sin
% alergias ni interacciones, no dispara r_farm_desc_aine_dengue.
test(q03_diagnostico_no_dengue_no_descarta_aines_por_dengue) :-
    PacienteFiebre = paciente(28, 72.0, no_aplica, [penicilina], [], [loratadina]),
    recomendar_tratamiento(
        caso_fiebre_01,
        ses_q03_flu,
        influenza,
        PacienteFiebre,
        [],
        Estado,
        Recomendados,
        Descartados,
        Alternativas
    ),
    assertion(Estado == recomendado),
    assertion(memberchk(recomendado(med_oseltamivir_75_cap, oseltamivir, oral, r_farm_rec_segura), Recomendados)),
    assertion(memberchk(recomendado(med_ibuprofeno_400_tab, ibuprofeno, oral, r_farm_rec_segura), Recomendados)),
    assertion(\+ memberchk(descartado(med_ibuprofeno_400_tab, contraindicacion, dengue, r_farm_desc_aine_dengue), Descartados)),
    % La presentacion pediatrica si se descarta unicamente por edad (no es AINE)
    assertion(memberchk(descartado(med_acetaminofen_160_susp, edad, 28, r_farm_desc_edad), Descartados)),
    assertion(Alternativas == []).

% U11 + Q09 + filtros multiples en caso_respiratorio_01:
%   - alergia a penicilina/amoxicilina (r_farm_desc_alergia)
%   - pseudoefedrina falla DOS filtros a la vez (contraindicacion HTA + interaccion losartan)
%   - alternativas seguras con distinto principio activo (doxiciclina, acetaminofen)
test(u11_y_q09_alergia_interaccion_y_multiples_filtros_en_respiratorio) :-
    PacienteResp = paciente(
        34,
        64.0,
        negativo,
        [penicilina, amoxicilina],
        [hipertension_arterial],
        [losartan]
    ),
    recomendar_tratamiento(
        caso_respiratorio_01,
        ses_u11_resp,
        sinusitis,
        PacienteResp,
        [],
        Estado,
        Recomendados,
        Descartados,
        Alternativas
    ),
    assertion(Estado == alternativa_recomendada),
    assertion(memberchk(descartado(med_amoxicilina_500_cap, alergia, penicilina, r_farm_desc_alergia), Descartados)),
    assertion(memberchk(descartado(med_amoxicilina_500_cap, alergia, amoxicilina, r_farm_desc_alergia), Descartados)),
    % Multiples filtros simultaneos en med_pseudoefedrina_30_tab
    assertion(memberchk(descartado(med_pseudoefedrina_30_tab, contraindicacion, hipertension_arterial, r_farm_desc_contraindicacion), Descartados)),
    assertion(memberchk(descartado(med_pseudoefedrina_30_tab, interaccion, losartan, r_farm_desc_interaccion), Descartados)),
    assertion(memberchk(descartado(med_ibuprofeno_400_tab, interaccion, losartan, r_farm_desc_interaccion), Descartados)),
    assertion(memberchk(recomendado(med_doxiciclina_100_cap, doxiciclina, oral, r_farm_rec_segura), Recomendados)),
    assertion(memberchk(recomendado(med_acetaminofen_500_tab, acetaminofen, oral, r_farm_rec_segura), Recomendados)),
    assertion(memberchk(
        alternativa(med_doxiciclina_100_cap, doxiciclina, med_amoxicilina_500_cap, r_farm_alt_doxiciclina),
        Alternativas
    )),
    assertion(memberchk(
        alternativa(med_acetaminofen_500_tab, acetaminofen, med_ibuprofeno_400_tab, r_farm_alt_acetaminofen),
        Alternativas
    )),
    % Toda alternativa usa un principio activo distinto y supero los 5 filtros
    forall(
        member(alternativa(MedAlt, PAlt, MedDesc, _), Alternativas),
        (
            catalogo_farmacia:medicamento_catalogo(MedDesc, _, PDesc, _, _, _, _),
            PAlt \= PDesc,
            memberchk(recomendado(MedAlt, PAlt, _, _), Recomendados)
        )
    ).

% Filtros individuales separados: alergia, edad, embarazo, interaccion y 5 filtros simultaneos
test(filtros_separados_edad_embarazo_interaccion_y_cinco_a_la_vez) :-
    % 0. Filtro de alergia e interaccion individuales y 5 filtros simultaneos en un solo farmaco
    filtro_alergia(med_amoxicilina_500_cap, [penicilina], DAlergSolo),
    assertion(DAlergSolo == [descartado(med_amoxicilina_500_cap, alergia, penicilina, r_farm_desc_alergia)]),
    filtro_interaccion(med_ibuprofeno_400_tab, [warfarina], DInterSolo),
    assertion(DInterSolo == [descartado(med_ibuprofeno_400_tab, interaccion, warfarina, r_farm_desc_interaccion)]),
    evaluar_filtros_medicamento(
        dengue,
        med_ibuprofeno_400_tab,
        paciente(15, 50.0, positivo, [ibuprofeno], [ulcera_peptica], [warfarina]),
        DescMulti5
    ),
    assertion(memberchk(descartado(med_ibuprofeno_400_tab, alergia, ibuprofeno, r_farm_desc_alergia), DescMulti5)),
    assertion(memberchk(descartado(med_ibuprofeno_400_tab, contraindicacion, dengue, r_farm_desc_aine_dengue), DescMulti5)),
    assertion(memberchk(descartado(med_ibuprofeno_400_tab, contraindicacion, ulcera_peptica, r_farm_desc_contraindicacion), DescMulti5)),
    assertion(memberchk(descartado(med_ibuprofeno_400_tab, edad, 15, r_farm_desc_edad), DescMulti5)),
    assertion(memberchk(descartado(med_ibuprofeno_400_tab, embarazo, embarazo_positivo, r_farm_desc_embarazo), DescMulti5)),
    assertion(memberchk(descartado(med_ibuprofeno_400_tab, interaccion, warfarina, r_farm_desc_interaccion), DescMulti5)),

    % 1. Edad pediatrica: nino de 8 anios en gastritis descarta omeprazol (>=18) y famotidina (>=12)
    filtro_edad(med_omeprazol_20_cap, 8, DEdadOmep),
    assertion(DEdadOmep == [descartado(med_omeprazol_20_cap, edad, 8, r_farm_desc_edad)]),
    recomendar_tratamiento(
        caso_digestivo_prueba,
        ses_edad_pediatrica,
        gastritis,
        paciente(8, 25.0, no_aplica, [], [], []),
        [],
        EstPed, RecPed, DescPed, AltPed
    ),
    assertion(EstPed == sin_opcion_segura),
    assertion(RecPed == []),
    assertion(AltPed == []),
    assertion(memberchk(descartado(med_omeprazol_20_cap, edad, 8, r_farm_desc_edad), DescPed)),
    assertion(memberchk(descartado(med_famotidina_10_tab, edad, 8, r_farm_desc_edad), DescPed)),

    % 2. Embarazo positivo en amebiasis: metronidazol (no) y paromomicina (seguridad desconocida)
    filtro_embarazo(med_doxiciclina_100_cap, positivo, DEmbDoxi),
    assertion(DEmbDoxi == [descartado(med_doxiciclina_100_cap, embarazo, embarazo_positivo, r_farm_desc_embarazo)]),
    recomendar_tratamiento(
        caso_digestivo_prueba,
        ses_embarazo_amebiasis,
        amebiasis,
        paciente(29, 60.0, positivo, [], [], []),
        [],
        EstEmb, RecEmb, DescEmb, _AltEmb
    ),
    assertion(EstEmb == sin_opcion_segura),
    assertion(RecEmb == []),
    assertion(memberchk(descartado(med_metronidazol_500_tab, embarazo, embarazo_positivo, r_farm_desc_embarazo), DescEmb)),
    assertion(memberchk(descartado(med_paromomicina_250_cap, embarazo, embarazo_seguridad_desconocida, r_farm_desc_embarazo_sin_evidencia), DescEmb)),

    % 3. Interaccion clopidogrel en gastritis: omeprazol descartado -> alternativa famotidina
    recomendar_tratamiento(
        caso_digestivo_prueba,
        ses_clopidogrel,
        gastritis,
        paciente(55, 74.0, no_aplica, [], [], [clopidogrel]),
        [],
        EstClop, RecClop, DescClop, AltClop
    ),
    assertion(EstClop == alternativa_recomendada),
    assertion(memberchk(descartado(med_omeprazol_20_cap, interaccion, clopidogrel, r_farm_desc_interaccion), DescClop)),
    assertion(memberchk(recomendado(med_famotidina_10_tab, famotidina, oral, r_farm_rec_segura), RecClop)),
    assertion(memberchk(
        alternativa(med_famotidina_10_tab, famotidina, med_omeprazol_20_cap, r_farm_alt_famotidina),
        AltClop
    )).

% Manejo de datos faltantes en desconocido (sin asumir seguridad)
test(datos_faltantes_desconocido_emite_datos_insuficientes) :-
    recomendar_tratamiento(
        caso_fiebre_01,
        ses_edad_desconocida,
        influenza,
        paciente(desconocido, 70.0, no_aplica, [], [], []),
        [],
        EstEdad, RecEdad, DescEdad, _AltEdad
    ),
    assertion(EstEdad == datos_insuficientes),
    assertion(RecEdad == []),
    assertion(memberchk(descartado(med_oseltamivir_75_cap, edad, edad_desconocida, r_farm_dato_edad_desconocida), DescEdad)),

    recomendar_tratamiento(
        caso_respiratorio_01,
        ses_embarazo_desconocido,
        rinitis_alergica,
        paciente(30, 62.0, desconocido, [], [], []),
        [],
        EstEmb, RecEmb, DescEmb, _AltEmb
    ),
    assertion(EstEmb == datos_insuficientes),
    assertion(RecEmb == []),
    assertion(memberchk(descartado(med_loratadina_10_tab, embarazo, embarazo_desconocido, r_farm_dato_embarazo_desconocido), DescEmb)).

% Q07 + alarma activa en caso_fiebre_01: referencia_prioritaria + registro de descarte por alarma
test(q07_alarma_activa_dispara_referencia_prioritaria_e_aislamiento) :-
    PacienteFiebre = paciente(28, 72.0, no_aplica, [penicilina], [], [loratadina]),
    Alarmas = [alarma(ev_dolor_abdominal_intenso, r_alarm_dengue_dolor_abdominal)],
    recomendar_tratamiento(
        caso_fiebre_01,
        ses_alarma_a,
        dengue,
        PacienteFiebre,
        Alarmas,
        EstA, RecA, DescA, AltA
    ),
    % Sesion paralela B sin alarmas no se contamina por sesion A
    recomendar_tratamiento(
        caso_fiebre_01,
        ses_sin_alarma_b,
        dengue,
        PacienteFiebre,
        [],
        EstB, RecB, _DescB, AltB
    ),
    assertion(EstA == referencia_prioritaria),
    assertion(RecA == []),
    assertion(AltA == []),
    assertion(memberchk(descartado(med_ibuprofeno_400_tab, contraindicacion, dengue, r_farm_desc_aine_dengue), DescA)),
    assertion(memberchk(descartado(med_acetaminofen_500_tab, alarma, ev_dolor_abdominal_intenso, r_farm_ref_alarma), DescA)),
    resumen_recomendacion_informe(EstA, RecA, DescA, AltA, ResumenRef),
    assertion(ResumenRef == referir_a_medico_de_inmediato_por_alarma),

    assertion(EstB == alternativa_recomendada),
    assertion(RecB \= []),
    assertion(AltB \= []).

:- end_tests(recomendacion_y_descartes_farmacia).
