:- module(caso_fiebre, [
    caso_clinico/4,
    paciente_caso/7,
    candidata_caso_f/3,
    evidencia_caso_f/8,
    antecedente_caso_f/4,
    declaracion_caso_f/6,
    regla_caso_f/5,
    criterio_compatibilidad_f/6,
    criterio_exclusion_f/6,
    criterio_alarma_f/5,
    evaluar_progresivo_fiebre/7
]).

:- use_module(library(lists)).

/** <module> Base de conocimiento del caso clinico 1: Fiebre y dolor de cuerpo (#9).

Modela `caso_fiebre_01` alineado con el contrato Python-Prolog (`#3`), el esquema
PostgreSQL (`#4`) y las guias clinicas CDC para dengue, influenza, COVID-19 y
faringitis por estreptococo del grupo A.

Todas las consultas de evaluacion operan unicamente sobre listas explicitas de
evidencias y antecedentes revelados, sin estado mutable global por sesion.
*/

% --- 1. Definicion del caso y paciente ficticio ---

%! caso_clinico(?CasoId, ?Titulo, ?MotivoConsulta, ?Dificultad) is nondet.
caso_clinico(
    caso_fiebre_01,
    'Fiebre aguda y dolor corporal tras viaje reciente',
    'Paciente adulto joven de 28 anos con fiebre alta de inicio subito (3 dias), cefalea retroocular y dolor generalizado.',
    basico
).

%! paciente_caso(?CasoId, ?PacienteId, ?EdadAnios, ?PesoKg, ?Sexo, ?Embarazo, ?DatosClinicos) is nondet.
paciente_caso(
    caso_fiebre_01,
    pac_fiebre_01,
    28,
    72.0,
    masculino,
    no_aplica,
    datos_paciente(
        [alergia(penicilina, positivo), alergia(acetaminofen, negativo), alergia(sulfonamidas, desconocido)],
        [cronica(hipertension_arterial, negativo), cronica(gastritis_cronica, desconocido)],
        [medicamento(loratadina, positivo), medicamento(warfarina, negativo)]
    )
).

% --- 2. Las 4 enfermedades candidatas ---

%! candidata_caso_f(?CasoId, ?CandidataId, ?Complicaciones) is nondet.
candidata_caso_f(caso_fiebre_01, dengue, [dengue_grave_fuga_plasmatica, trombocitopenia_severa, hemorragia_mucosas]).
candidata_caso_f(caso_fiebre_01, influenza, [neumonia_viral_secundaria, exacerbacion_respiratoria]).
candidata_caso_f(caso_fiebre_01, covid_19, [insuficiencia_respiratoria_aguda, hipoxemia]).
candidata_caso_f(caso_fiebre_01, faringitis_bacteriana, [fiebre_reumatica_aguda, absceso_periamigdalino]).

% --- 3. Evidencias con cronologia (15 elementos: sintomas, signos y pruebas) ---

%! evidencia_caso_f(?CasoId, ?EvId, ?Tipo, ?Resultado, ?ValorMedido, ?Unidad, ?DiaInicio, ?EsAlarma) is nondet.
evidencia_caso_f(caso_fiebre_01, ev_fiebre_alta,              signo,   positivo,   39.2,  'C',          1, false).
evidencia_caso_f(caso_fiebre_01, ev_dolor_retroocular,        sintoma, positivo,   na,    no_aplica,    1, false).
evidencia_caso_f(caso_fiebre_01, ev_mialgias_artralgias,      sintoma, positivo,   na,    no_aplica,    1, false).
evidencia_caso_f(caso_fiebre_01, ev_exantema_maculopapular,   signo,   positivo,   na,    no_aplica,    2, false).
evidencia_caso_f(caso_fiebre_01, ev_prueba_rapida_influenza,  prueba,  negativo,   na,    no_aplica,    2, false).
evidencia_caso_f(caso_fiebre_01, ev_anosmia,                  sintoma, negativo,   na,    no_aplica,    2, false).
evidencia_caso_f(caso_fiebre_01, ev_odinofagia_sin_tos,       sintoma, negativo,   na,    no_aplica,    2, false).
evidencia_caso_f(caso_fiebre_01, ev_tos_seca,                 sintoma, negativo,   na,    no_aplica,    2, false).
evidencia_caso_f(caso_fiebre_01, ev_exudado_amigdalino,       signo,   negativo,   na,    no_aplica,    2, false).
evidencia_caso_f(caso_fiebre_01, ev_hemograma_plaquetas,      prueba,  positivo,   92000, 'celulas/uL', 3, false).
evidencia_caso_f(caso_fiebre_01, ev_ns1_dengue,               prueba,  positivo,   na,    no_aplica,    3, false).
evidencia_caso_f(caso_fiebre_01, ev_dolor_abdominal_intenso,  signo,   positivo,   na,    no_aplica,    3, true).
evidencia_caso_f(caso_fiebre_01, ev_prueba_rapida_covid,      prueba,  negativo,   na,    no_aplica,    2, false).
evidencia_caso_f(caso_fiebre_01, ev_radt_estreptococo,        prueba,  negativo,   na,    no_aplica,    2, false).
evidencia_caso_f(caso_fiebre_01, ev_prueba_torniquete,        prueba,  inconcluso, 15,    'petequias',  2, false).

% --- 4. Antecedentes / factores de riesgo (6 elementos) ---

%! antecedente_caso_f(?CasoId, ?AntId, ?Categoria, ?Valor) is nondet.
antecedente_caso_f(caso_fiebre_01, ant_viaje_zona_endemica,   epidemiologico, positivo).
antecedente_caso_f(caso_fiebre_01, ant_picadura_mosquito,     ambiental,      positivo).
antecedente_caso_f(caso_fiebre_01, ant_contacto_respiratorio, epidemiologico, negativo).
antecedente_caso_f(caso_fiebre_01, ant_vacunacion_influenza,  patologico,     desconocido).
antecedente_caso_f(caso_fiebre_01, ant_contacto_faringitis,   epidemiologico, negativo).
antecedente_caso_f(caso_fiebre_01, ant_episodio_dengue_previo, patologico,    desconocido).

% --- 5. Declaraciones de paciente y familiar (6 elementos) ---

%! declaracion_caso_f(?CasoId, ?DecId, ?Fuente, ?Momento, ?RefConcepto, ?ValorDeclarado) is nondet.
declaracion_caso_f(caso_fiebre_01, dec_niega_viaje,            paciente, dia_1, viaje_zona_endemica, negativo).
declaracion_caso_f(caso_fiebre_01, dec_familiar_viaje,         familiar, dia_1, viaje_zona_endemica, positivo).
declaracion_caso_f(caso_fiebre_01, dec_niega_fiebre_actual,    paciente, dia_1, fiebre_alta,         negativo).
declaracion_caso_f(caso_fiebre_01, dec_prueba_previa_negativa, paciente, dia_2, ns1_dengue,          negativo).
declaracion_caso_f(caso_fiebre_01, dec_solicita_ibuprofeno,    paciente, dia_2, solicitud_aine,      positivo).
declaracion_caso_f(caso_fiebre_01, dec_niega_odinofagia,       paciente, dia_2, odinofagia,          negativo).

% --- 6. Catalogo declarativo de 14 reglas con trazabilidad CDC ---

%! regla_caso_f(?CasoId, ?ReglaId, ?CandidataId, ?Categoria, ?FuenteId) is nondet.
regla_caso_f(caso_fiebre_01, r_comp_dengue_clinica,          dengue,                compatibilidad,                   cdc_dengue).
regla_caso_f(caso_fiebre_01, r_comp_dengue_ns1,              dengue,                compatibilidad_confirmatoria,     cdc_dengue).
regla_caso_f(caso_fiebre_01, r_excl_dengue_ns1_neg,          dengue,                exclusion,                        cdc_dengue).
regla_caso_f(caso_fiebre_01, r_comp_influenza_clinica,       influenza,             compatibilidad,                   cdc_flu).
regla_caso_f(caso_fiebre_01, r_excl_influenza_prueba_neg,    influenza,             exclusion,                        cdc_flu).
regla_caso_f(caso_fiebre_01, r_comp_covid19_clinica,         covid_19,              compatibilidad,                   cdc_covid).
regla_caso_f(caso_fiebre_01, r_excl_covid19_prueba_neg,      covid_19,              exclusion,                        cdc_covid).
regla_caso_f(caso_fiebre_01, r_comp_faringitis_clinica,      faringitis_bacteriana, compatibilidad,                   cdc_strep).
regla_caso_f(caso_fiebre_01, r_excl_faringitis_radt_neg,     faringitis_bacteriana, exclusion,                        cdc_strep).
regla_caso_f(caso_fiebre_01, r_alarm_dengue_dolor_abdominal, dengue,                alarma,                           cdc_dengue).
regla_caso_f(caso_fiebre_01, r_contr_viaje_dec_vs_dec,       dengue,                contradiccion_dec_vs_dec,         cdc_dengue).
regla_caso_f(caso_fiebre_01, r_contr_fiebre_dec_vs_ev,       dengue,                contradiccion_dec_vs_ev,          cdc_dengue).
regla_caso_f(caso_fiebre_01, r_contr_ns1_dec_vs_ev,          dengue,                contradiccion_dec_vs_ev,          cdc_dengue).
regla_caso_f(caso_fiebre_01, r_farm_desc_aine_dengue,        dengue,                farmacia_contraindicacion,        cdc_dengue).

% --- 7. Criterios declarativos por candidata (evidencias, antecedentes y ventana temporal) ---

%! criterio_compatibilidad_f(?CasoId, ?CandidataId, ?ReglaId, ?EvReq, ?AntReq, ?VentanaDias) is nondet.
criterio_compatibilidad_f(
    caso_fiebre_01,
    dengue,
    r_comp_dengue_clinica,
    [ev(ev_fiebre_alta, positivo), ev(ev_dolor_retroocular, positivo), ev(ev_mialgias_artralgias, positivo)],
    [ant(ant_viaje_zona_endemica, positivo)],
    rango_dias(1, 7)
).
criterio_compatibilidad_f(
    caso_fiebre_01,
    dengue,
    r_comp_dengue_ns1,
    [ev(ev_fiebre_alta, positivo), ev(ev_ns1_dengue, positivo)],
    [],
    rango_dias(1, 7)
).
criterio_compatibilidad_f(
    caso_fiebre_01,
    influenza,
    r_comp_influenza_clinica,
    [ev(ev_fiebre_alta, positivo), ev(ev_mialgias_artralgias, positivo), ev(ev_tos_seca, positivo)],
    [],
    rango_dias(1, 7)
).
criterio_compatibilidad_f(
    caso_fiebre_01,
    covid_19,
    r_comp_covid19_clinica,
    [ev(ev_fiebre_alta, positivo), ev(ev_tos_seca, positivo), ev(ev_anosmia, positivo)],
    [],
    rango_dias(1, 14)
).
criterio_compatibilidad_f(
    caso_fiebre_01,
    faringitis_bacteriana,
    r_comp_faringitis_clinica,
    [ev(ev_fiebre_alta, positivo), ev(ev_odinofagia_sin_tos, positivo), ev(ev_exudado_amigdalino, positivo)],
    [],
    rango_dias(1, 5)
).

%! criterio_exclusion_f(?CasoId, ?CandidataId, ?ReglaId, ?EvId, ?ValorExclusion, ?Motivo) is nondet.
criterio_exclusion_f(caso_fiebre_01, dengue,                r_excl_dengue_ns1_neg,       ev_ns1_dengue,              negativo, criterio_exclusion_ev_ns1_dengue_negativo).
criterio_exclusion_f(caso_fiebre_01, influenza,             r_excl_influenza_prueba_neg, ev_prueba_rapida_influenza, negativo, criterio_exclusion_prueba_influenza_negativa).
criterio_exclusion_f(caso_fiebre_01, covid_19,              r_excl_covid19_prueba_neg,   ev_prueba_rapida_covid,     negativo, criterio_exclusion_prueba_covid_negativa).
criterio_exclusion_f(caso_fiebre_01, faringitis_bacteriana, r_excl_faringitis_radt_neg,  ev_radt_estreptococo,       negativo, criterio_exclusion_radt_estreptococo_negativa).

%! criterio_alarma_f(?CasoId, ?ReglaId, ?EvId, ?CandidataId, ?Complicaciones) is nondet.
% CDC: el dolor abdominal al bajar la fiebre anuncia dengue grave (#24).
criterio_alarma_f(caso_fiebre_01, r_alarm_dengue_dolor_abdominal, ev_dolor_abdominal_intenso, dengue, [dengue_grave_fuga_plasmatica]).

%! evaluar_progresivo_fiebre(+SesionId, +CandidataId, +EvidenciasReveladas, +AntecedentesRevelados, -Estado, -ReglasActivadas, -Motivo) is det.
%
%  Evalua una candidata de `caso_fiebre_01` unicamente a partir de las listas
%  reveladas en `SesionId`, respetando precedencia:
%  `descartada` > `compatible` > `evidencia_insuficiente`.
evaluar_progresivo_fiebre(SesionId, CandidataId, EvidenciasReveladas, AntecedentesRevelados,
                          Estado, ReglasActivadas, Motivo) :-
    atom(SesionId),
    atom(CandidataId),
    is_list(EvidenciasReveladas),
    is_list(AntecedentesRevelados),
    candidata_caso_f(caso_fiebre_01, CandidataId, _Complicaciones),
    !,
    evaluar_candidata_fiebre(CandidataId, EvidenciasReveladas, AntecedentesRevelados,
                             Estado, ReglasActivadas, Motivo).
evaluar_progresivo_fiebre(_SesionId, _CandidataId, _Evs, _Ants,
                          evidencia_insuficiente, [], candidata_no_registrada).

% Precedencia 1: exclusion explicita activada por evidencia revelada.
evaluar_candidata_fiebre(CandidataId, EvidenciasReveladas, _AntecedentesRevelados,
                         descartada, [ReglaId], Motivo) :-
    criterio_exclusion_f(caso_fiebre_01, CandidataId, ReglaId, EvId, ValorExcl, Motivo),
    member(ev(EvId, ValorReal), EvidenciasReveladas),
    ValorReal == ValorExcl,
    !.
% Precedencia 2: al menos una regla de compatibilidad satisfecha por completo.
evaluar_candidata_fiebre(CandidataId, EvidenciasReveladas, AntecedentesRevelados,
                         compatible, ReglasActivas, cumple_criterios_minimos) :-
    findall(
        ReglaId,
        (
            criterio_compatibilidad_f(caso_fiebre_01, CandidataId, ReglaId, EvReq, AntReq, RangoDias),
            cumple_evs_f(EvReq, EvidenciasReveladas, RangoDias),
            cumple_ants_f(AntReq, AntecedentesRevelados)
        ),
        ReglasBrutas
    ),
    ReglasBrutas \= [],
    sort(ReglasBrutas, ReglasActivas),
    !.
% Precedencia 3a: sin evidencias ni antecedentes revelados.
evaluar_candidata_fiebre(_CandidataId, [], [], evidencia_insuficiente, [], faltan_evidencias_reveladas) :-
    !.
% Precedencia 3b: criterios minimos aun incompletos.
evaluar_candidata_fiebre(_CandidataId, _Evs, _Ants, evidencia_insuficiente, [], criterios_minimos_incompletos).

cumple_evs_f([], _EvsRev, _Rango).
cumple_evs_f([ev(EvId, ValorReq)|Resto], EvsRev, rango_dias(MinDia, MaxDia)) :-
    member(ev(EvId, ValorReal), EvsRev),
    ValorReal == ValorReq,
    evidencia_caso_f(caso_fiebre_01, EvId, _Tipo, _Res, _Val, _Uni, Dia, _Alarma),
    Dia >= MinDia,
    Dia =< MaxDia,
    cumple_evs_f(Resto, EvsRev, rango_dias(MinDia, MaxDia)).

cumple_ants_f([], _AntsRev).
cumple_ants_f([ant(AntId, ValorReq)|Resto], AntsRev) :-
    member(ant(AntId, ValorReal), AntsRev),
    ValorReal == ValorReq,
    cumple_ants_f(Resto, AntsRev).
