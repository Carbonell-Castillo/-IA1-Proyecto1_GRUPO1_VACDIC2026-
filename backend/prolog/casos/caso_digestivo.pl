:- module(caso_digestivo, [
    caso_clinico_d/4,
    paciente_caso_d/7,
    candidata_caso_d/3,
    evidencia_caso_d/8,
    antecedente_caso_d/4,
    declaracion_caso_d/6,
    regla_caso_d/5,
    criterio_compatibilidad_d/6,
    criterio_exclusion_d/6,
    criterio_alarma_d/5,
    evaluar_progresivo_digestivo/7
]).

:- use_module(library(lists)).

/** <module> Base de conocimiento del caso clinico 2: Malestar digestivo (#23).

Modela `caso_digestivo_01` con el mismo contrato que los casos de fiebre y
respiratorio. Las candidatas se distinguen por tiempo de evolucion, alimentos
consumidos y resultados de laboratorio (CDC y MedlinePlus).

Las evaluaciones usan solo las listas reveladas de la sesion.
*/

% --- 1. Caso y paciente ficticio ---

%! caso_clinico_d(?CasoId, ?Titulo, ?MotivoConsulta, ?Dificultad) is nondet.
caso_clinico_d(
    caso_digestivo_01,
    'Vomitos, colico y diarrea de inicio subito',
    'Paciente femenina de 23 anos que consulta por nauseas, vomitos repetidos, colico abdominal y diarrea acuosa que comenzaron de forma subita hace unas horas.',
    dificil
).

%! paciente_caso_d(?CasoId, ?PacienteId, ?EdadAnios, ?PesoKg, ?Sexo, ?Embarazo, ?DatosClinicos) is nondet.
paciente_caso_d(
    caso_digestivo_01,
    pac_digestivo_01,
    23,
    56.0,
    femenino,
    negativo,
    datos_paciente(
        [
            alergia(salicilatos, positivo),
            alergia(acetaminofen, negativo),
            alergia(metronidazol, desconocido)
        ],
        [
            cronica(enfermedad_renal_cronica, negativo),
            cronica(diabetes_mellitus, negativo)
        ],
        [
            medicamento(levotiroxina, positivo),
            medicamento(omeprazol, negativo)
        ]
    )
).

% --- 2. Las 4 candidatas del enunciado ---

%! candidata_caso_d(?CasoId, ?CandidataId, ?Complicaciones) is nondet.
candidata_caso_d(caso_digestivo_01, intoxicacion_alimentaria, [deshidratacion_moderada_grave, desequilibrio_electrolitico]).
candidata_caso_d(caso_digestivo_01, gastroenteritis_viral,    [deshidratacion, transmision_intrafamiliar]).
candidata_caso_d(caso_digestivo_01, amebiasis,                [disenteria_amebiana, absceso_hepatico_amebiano]).
candidata_caso_d(caso_digestivo_01, gastritis,                [ulcera_peptica, hemorragia_digestiva_alta]).

% --- 3. Evidencias con cronologia (16: 7 sintomas, 4 signos y 5 pruebas) ---
% Dia 1 = dia de la comida y del inicio de los sintomas.

%! evidencia_caso_d(?CasoId, ?EvId, ?Tipo, ?Resultado, ?ValorMedido, ?Unidad, ?DiaInicio, ?EsAlarma) is nondet.
evidencia_caso_d(caso_digestivo_01, ev_nauseas_intensas,             sintoma, positivo,   na,   no_aplica, 1, false).
evidencia_caso_d(caso_digestivo_01, ev_vomitos_repetidos,            sintoma, positivo,   na,   no_aplica, 1, false).
evidencia_caso_d(caso_digestivo_01, ev_colico_abdominal,             sintoma, positivo,   na,   no_aplica, 1, false).
evidencia_caso_d(caso_digestivo_01, ev_diarrea_acuosa,               sintoma, positivo,   na,   no_aplica, 1, false).
evidencia_caso_d(caso_digestivo_01, ev_inicio_subito_postprandial,   sintoma, positivo,   na,   no_aplica, 1, false).
evidencia_caso_d(caso_digestivo_01, ev_diarrea_sanguinolenta,        sintoma, negativo,   na,   no_aplica, 2, false).
evidencia_caso_d(caso_digestivo_01, ev_dolor_epigastrico,            sintoma, negativo,   na,   no_aplica, 1, false).
evidencia_caso_d(caso_digestivo_01, ev_fiebre,                       signo,   negativo,   37.2, 'C',       1, false).
evidencia_caso_d(caso_digestivo_01, ev_ruidos_hidroaereos_aumentados, signo,  positivo,   na,   no_aplica, 1, false).
evidencia_caso_d(caso_digestivo_01, ev_deshidratacion_alarma,        signo,   positivo,   na,   no_aplica, 1, true).
evidencia_caso_d(caso_digestivo_01, ev_hepatomegalia_dolorosa,       signo,   negativo,   na,   no_aplica, 2, false).
evidencia_caso_d(caso_digestivo_01, ev_panel_viral_gastrointestinal, prueba,  negativo,   na,   no_aplica, 2, false).
evidencia_caso_d(caso_digestivo_01, ev_antigeno_entamoeba_heces,     prueba,  negativo,   na,   no_aplica, 2, false).
evidencia_caso_d(caso_digestivo_01, ev_antigeno_h_pylori_heces,      prueba,  negativo,   na,   no_aplica, 2, false).
evidencia_caso_d(caso_digestivo_01, ev_leucocitos_fecales,           prueba,  negativo,   na,   no_aplica, 2, false).
evidencia_caso_d(caso_digestivo_01, ev_coprocultivo,                 prueba,  inconcluso, na,   no_aplica, 3, false).

% --- 4. Antecedentes (6) ---

%! antecedente_caso_d(?CasoId, ?AntId, ?Categoria, ?Valor) is nondet.
antecedente_caso_d(caso_digestivo_01, ant_ingesta_alimento_riesgo,     alimentario,    positivo).
antecedente_caso_d(caso_digestivo_01, ant_comensales_afectados,        epidemiologico, positivo).
antecedente_caso_d(caso_digestivo_01, ant_contacto_gastroenteritis,    epidemiologico, negativo).
antecedente_caso_d(caso_digestivo_01, ant_viaje_saneamiento_deficiente, epidemiologico, negativo).
antecedente_caso_d(caso_digestivo_01, ant_uso_aines_alcohol,           habitos,        negativo).
antecedente_caso_d(caso_digestivo_01, ant_gastritis_previa,            patologico,     desconocido).

% --- 5. Declaraciones de paciente y familiar (6) ---

%! declaracion_caso_d(?CasoId, ?DecId, ?Fuente, ?Momento, ?RefConcepto, ?ValorDeclarado) is nondet.
declaracion_caso_d(caso_digestivo_01, dec_niega_vomitos,                   paciente, dia_1, vomitos_repetidos,       negativo).
declaracion_caso_d(caso_digestivo_01, dec_familiar_confirma_vomitos,       familiar, dia_1, vomitos_repetidos,       positivo).
declaracion_caso_d(caso_digestivo_01, dec_niega_comida_reunion,            paciente, dia_1, ingesta_alimento_riesgo, negativo).
declaracion_caso_d(caso_digestivo_01, dec_familiar_confirma_comida_reunion, familiar, dia_1, ingesta_alimento_riesgo, positivo).
declaracion_caso_d(caso_digestivo_01, dec_refiere_sangre_heces,            paciente, dia_2, diarrea_sanguinolenta,   positivo).
declaracion_caso_d(caso_digestivo_01, dec_niega_fiebre,                    paciente, dia_1, fiebre,                  negativo).

% --- 6. Catalogo de 12 reglas (11 de compatibilidad y exclusion, 1 de alarma) ---

%! regla_caso_d(?CasoId, ?ReglaId, ?CandidataId, ?Categoria, ?FuenteId) is nondet.
regla_caso_d(caso_digestivo_01, r_comp_intox_clinica,              intoxicacion_alimentaria, compatibilidad, cdc_staph).
regla_caso_d(caso_digestivo_01, r_comp_intox_inicio_rapido,        intoxicacion_alimentaria, compatibilidad, cdc_staph).
regla_caso_d(caso_digestivo_01, r_comp_intox_brote,                intoxicacion_alimentaria, compatibilidad, cdc_staph).
regla_caso_d(caso_digestivo_01, r_comp_gastro_viral_clinica,       gastroenteritis_viral,    compatibilidad, medlineplus_gastro_viral).
regla_caso_d(caso_digestivo_01, r_comp_gastro_viral_contacto,      gastroenteritis_viral,    compatibilidad, medlineplus_gastro_viral).
regla_caso_d(caso_digestivo_01, r_excl_gastro_viral_panel_neg,     gastroenteritis_viral,    exclusion,      cdc_norovirus).
regla_caso_d(caso_digestivo_01, r_comp_amebiasis_disenteria,       amebiasis,                compatibilidad, cdc_amebiasis).
regla_caso_d(caso_digestivo_01, r_comp_amebiasis_antigeno,         amebiasis,                compatibilidad_confirmatoria, cdc_amebiasis).
regla_caso_d(caso_digestivo_01, r_excl_amebiasis_antigeno_neg,     amebiasis,                exclusion,      cdc_amebiasis).
regla_caso_d(caso_digestivo_01, r_comp_gastritis_clinica,          gastritis,                compatibilidad, medlineplus_gastritis).
regla_caso_d(caso_digestivo_01, r_comp_gastritis_h_pylori,         gastritis,                compatibilidad_confirmatoria, medlineplus_gastritis).
regla_caso_d(caso_digestivo_01, r_alarm_intox_deshidratacion,      intoxicacion_alimentaria, alarma,         cdc_food_poisoning).

% --- 7. Criterios por candidata (evidencias, antecedentes y ventana en dias) ---

%! criterio_compatibilidad_d(?CasoId, ?CandidataId, ?ReglaId, ?EvReq, ?AntReq, ?VentanaDias) is nondet.
% Toxina estafilococica: inicio de 30 min a 8 h tras comer y duracion <= 24 h.
criterio_compatibilidad_d(
    caso_digestivo_01,
    intoxicacion_alimentaria,
    r_comp_intox_clinica,
    [
        ev(ev_nauseas_intensas, positivo),
        ev(ev_vomitos_repetidos, positivo),
        ev(ev_colico_abdominal, positivo)
    ],
    [ant(ant_ingesta_alimento_riesgo, positivo)],
    rango_dias(1, 1)
).
criterio_compatibilidad_d(
    caso_digestivo_01,
    intoxicacion_alimentaria,
    r_comp_intox_inicio_rapido,
    [
        ev(ev_inicio_subito_postprandial, positivo),
        ev(ev_nauseas_intensas, positivo),
        ev(ev_vomitos_repetidos, positivo)
    ],
    [],
    rango_dias(1, 1)
).
criterio_compatibilidad_d(
    caso_digestivo_01,
    intoxicacion_alimentaria,
    r_comp_intox_brote,
    [ev(ev_vomitos_repetidos, positivo)],
    [
        ant(ant_ingesta_alimento_riesgo, positivo),
        ant(ant_comensales_afectados, positivo)
    ],
    rango_dias(1, 1)
).
% Gastroenteritis viral: inicio de 4 a 48 h tras el contacto; dura pocos dias.
criterio_compatibilidad_d(
    caso_digestivo_01,
    gastroenteritis_viral,
    r_comp_gastro_viral_clinica,
    [
        ev(ev_diarrea_acuosa, positivo),
        ev(ev_vomitos_repetidos, positivo),
        ev(ev_colico_abdominal, positivo)
    ],
    [],
    rango_dias(1, 3)
).
criterio_compatibilidad_d(
    caso_digestivo_01,
    gastroenteritis_viral,
    r_comp_gastro_viral_contacto,
    [ev(ev_diarrea_acuosa, positivo)],
    [ant(ant_contacto_gastroenteritis, positivo)],
    rango_dias(1, 3)
).
% Amebiasis: inicio habitual de 2 a 4 semanas; disenteria con sangre.
criterio_compatibilidad_d(
    caso_digestivo_01,
    amebiasis,
    r_comp_amebiasis_disenteria,
    [
        ev(ev_diarrea_sanguinolenta, positivo),
        ev(ev_colico_abdominal, positivo)
    ],
    [ant(ant_viaje_saneamiento_deficiente, positivo)],
    rango_dias(1, 28)
).
criterio_compatibilidad_d(
    caso_digestivo_01,
    amebiasis,
    r_comp_amebiasis_antigeno,
    [
        ev(ev_antigeno_entamoeba_heces, positivo),
        ev(ev_colico_abdominal, positivo)
    ],
    [],
    rango_dias(1, 28)
).
% Gastritis: dolor en abdomen superior con nauseas; AINE, alcohol o H. pylori.
criterio_compatibilidad_d(
    caso_digestivo_01,
    gastritis,
    r_comp_gastritis_clinica,
    [
        ev(ev_dolor_epigastrico, positivo),
        ev(ev_nauseas_intensas, positivo)
    ],
    [ant(ant_uso_aines_alcohol, positivo)],
    rango_dias(1, 30)
).
criterio_compatibilidad_d(
    caso_digestivo_01,
    gastritis,
    r_comp_gastritis_h_pylori,
    [
        ev(ev_dolor_epigastrico, positivo),
        ev(ev_antigeno_h_pylori_heces, positivo)
    ],
    [],
    rango_dias(1, 30)
).

%! criterio_exclusion_d(?CasoId, ?CandidataId, ?ReglaId, ?EvId, ?ValorExclusion, ?Motivo) is nondet.
% Simplificacion academica: una prueba dirigida negativa descarta la candidata.
% Gastritis no tiene exclusion: un H. pylori negativo no descarta gastritis por AINE o alcohol.
criterio_exclusion_d(caso_digestivo_01, gastroenteritis_viral, r_excl_gastro_viral_panel_neg, ev_panel_viral_gastrointestinal, negativo, criterio_exclusion_panel_viral_negativo).
criterio_exclusion_d(caso_digestivo_01, amebiasis,             r_excl_amebiasis_antigeno_neg, ev_antigeno_entamoeba_heces,     negativo, criterio_exclusion_antigeno_entamoeba_negativo).

%! criterio_alarma_d(?CasoId, ?ReglaId, ?EvId, ?CandidataId, ?Complicaciones) is nondet.
criterio_alarma_d(caso_digestivo_01, r_alarm_intox_deshidratacion, ev_deshidratacion_alarma, intoxicacion_alimentaria, [deshidratacion_moderada_grave, desequilibrio_electrolitico]).

%! evaluar_progresivo_digestivo(+SesionId, +CandidataId, +EvidenciasReveladas, +AntecedentesRevelados, -Estado, -ReglasActivadas, -Motivo) is det.
%
%  Precedencia: `descartada` > `compatible` > `evidencia_insuficiente`.
evaluar_progresivo_digestivo(SesionId, CandidataId, EvidenciasReveladas, AntecedentesRevelados,
                             Estado, ReglasActivadas, Motivo) :-
    atom(SesionId),
    atom(CandidataId),
    is_list(EvidenciasReveladas),
    is_list(AntecedentesRevelados),
    candidata_caso_d(caso_digestivo_01, CandidataId, _Complicaciones),
    !,
    evaluar_candidata_digestivo(CandidataId, EvidenciasReveladas, AntecedentesRevelados,
                                Estado, ReglasActivadas, Motivo).
evaluar_progresivo_digestivo(_SesionId, _CandidataId, _Evs, _Ants,
                             evidencia_insuficiente, [], candidata_no_registrada).

% 1. Exclusion activada por una evidencia revelada.
evaluar_candidata_digestivo(CandidataId, EvidenciasReveladas, _AntecedentesRevelados,
                            descartada, [ReglaId], Motivo) :-
    criterio_exclusion_d(caso_digestivo_01, CandidataId, ReglaId, EvId, ValorExcl, Motivo),
    member(ev(EvId, ValorReal), EvidenciasReveladas),
    ValorReal == ValorExcl,
    !.
% 2. Al menos una regla de compatibilidad cumplida por completo.
evaluar_candidata_digestivo(CandidataId, EvidenciasReveladas, AntecedentesRevelados,
                            compatible, ReglasActivas, cumple_criterios_minimos) :-
    findall(
        ReglaId,
        (
            criterio_compatibilidad_d(caso_digestivo_01, CandidataId, ReglaId, EvReq, AntReq, RangoDias),
            cumple_evs_d(EvReq, EvidenciasReveladas, RangoDias),
            cumple_ants_d(AntReq, AntecedentesRevelados)
        ),
        ReglasBrutas
    ),
    ReglasBrutas \= [],
    sort(ReglasBrutas, ReglasActivas),
    !.
% 3a. Nada revelado.
evaluar_candidata_digestivo(_CandidataId, [], [], evidencia_insuficiente, [], faltan_evidencias_reveladas) :-
    !.
% 3b. Criterios minimos incompletos.
evaluar_candidata_digestivo(_CandidataId, _Evs, _Ants, evidencia_insuficiente, [], criterios_minimos_incompletos).

cumple_evs_d([], _EvsRev, _Rango).
cumple_evs_d([ev(EvId, ValorReq)|Resto], EvsRev, rango_dias(MinDia, MaxDia)) :-
    member(ev(EvId, ValorReal), EvsRev),
    ValorReal == ValorReq,
    evidencia_caso_d(caso_digestivo_01, EvId, _Tipo, _Res, _Val, _Uni, Dia, _Alarma),
    Dia >= MinDia,
    Dia =< MaxDia,
    cumple_evs_d(Resto, EvsRev, rango_dias(MinDia, MaxDia)).

cumple_ants_d([], _AntsRev).
cumple_ants_d([ant(AntId, ValorReq)|Resto], AntsRev) :-
    member(ant(AntId, ValorReal), AntsRev),
    ValorReal == ValorReq,
    cumple_ants_d(Resto, AntsRev).
