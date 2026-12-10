:- module(caso_respiratorio, [
    caso_clinico_r/4,
    paciente_caso_r/7,
    candidata_caso_r/3,
    evidencia_caso_r/8,
    antecedente_caso_r/4,
    declaracion_caso_r/6,
    regla_caso_r/5,
    criterio_compatibilidad_r/6,
    criterio_exclusion_r/6,
    criterio_alarma_r/5,
    evaluar_progresivo_respiratorio/7
]).

:- use_module(library(lists)).

/** <module> Base de conocimiento del caso clinico 3: Problema respiratorio (#16).

Modela `caso_respiratorio_01` alineado con el contrato Python-Prolog (`#3`),
el esquema PostgreSQL (`#4`) y las fichas MedlinePlus para sinusitis, resfriado
comun, rinitis alergica y bronquitis aguda.

Todas las consultas de evaluacion operan unicamente sobre listas explicitas de
evidencias y antecedentes revelados, sin estado mutable global por sesion.
*/

% --- 1. Definicion del caso y paciente ficticio ---

%! caso_clinico_r(?CasoId, ?Titulo, ?MotivoConsulta, ?Dificultad) is nondet.
caso_clinico_r(
    caso_respiratorio_01,
    'Congestion nasal persistente y dolor facial tras cuadro gripal',
    'Paciente femenina de 34 anos con congestion nasal de 9 dias, secrecion espesa, dolor facial maxilar y empeoramiento tras mejoria inicial.',
    intermedio
).

%! paciente_caso_r(?CasoId, ?PacienteId, ?EdadAnios, ?PesoKg, ?Sexo, ?Embarazo, ?DatosClinicos) is nondet.
paciente_caso_r(
    caso_respiratorio_01,
    pac_respiratorio_01,
    34,
    64.0,
    femenino,
    negativo,
    datos_paciente(
        [
            alergia(penicilina, positivo),
            alergia(amoxicilina, positivo),
            alergia(acetaminofen, negativo),
            alergia(macrolidos, desconocido)
        ],
        [
            cronica(hipertension_arterial, positivo),
            cronica(asma_bronquial, negativo)
        ],
        [
            medicamento(losartan, positivo),
            medicamento(pseudoefedrina, negativo)
        ]
    )
).

% --- 2. Las 4 enfermedades candidatas ---

%! candidata_caso_r(?CasoId, ?CandidataId, ?Complicaciones) is nondet.
candidata_caso_r(caso_respiratorio_01, sinusitis,        [celulitis_periorbitaria, absceso_orbitario, meningitis_bacteriana_secundaria]).
candidata_caso_r(caso_respiratorio_01, resfriado_comun,  [sinusitis_aguda_secundaria, otitis_media_aguda]).
candidata_caso_r(caso_respiratorio_01, rinitis_alergica, [rinosinusitis_cronica, exacerbacion_hiperreactividad_bronquial]).
candidata_caso_r(caso_respiratorio_01, bronquitis,       [neumonia_secundaria, broncoespasmo_prolongado]).

% --- 3. Evidencias con cronologia (15 elementos: 6 sintomas, 4 signos y 5 pruebas) ---

%! evidencia_caso_r(?CasoId, ?EvId, ?Tipo, ?Resultado, ?ValorMedido, ?Unidad, ?DiaInicio, ?EsAlarma) is nondet.
evidencia_caso_r(caso_respiratorio_01, ev_congestion_nasal,                   sintoma, positivo,   na,   no_aplica, 1, false).
evidencia_caso_r(caso_respiratorio_01, ev_rinorrea_purulenta,                 signo,   positivo,   na,   no_aplica, 3, false).
evidencia_caso_r(caso_respiratorio_01, ev_dolor_facial_maxilar,               sintoma, positivo,   na,   no_aplica, 4, false).
evidencia_caso_r(caso_respiratorio_01, ev_fiebre_moderada,                    signo,   positivo,   38.3, 'C',       5, false).
evidencia_caso_r(caso_respiratorio_01, ev_empeoramiento_tras_mejoria,         sintoma, positivo,   na,   no_aplica, 7, false).
evidencia_caso_r(caso_respiratorio_01, ev_estornudos_salvas,                  sintoma, negativo,   na,   no_aplica, 1, false).
evidencia_caso_r(caso_respiratorio_01, ev_prurito_ocular_nasal,               sintoma, negativo,   na,   no_aplica, 1, false).
evidencia_caso_r(caso_respiratorio_01, ev_prueba_ige_especifica,              prueba,  negativo,   na,   no_aplica, 6, false).
evidencia_caso_r(caso_respiratorio_01, ev_tos_productiva_prolongada,          sintoma, negativo,   na,   no_aplica, 5, false).
evidencia_caso_r(caso_respiratorio_01, ev_sibilancias_auscultacion,           signo,   negativo,   na,   no_aplica, 6, false).
evidencia_caso_r(caso_respiratorio_01, ev_radiografia_torax,                  prueba,  negativo,   na,   no_aplica, 7, false).
evidencia_caso_r(caso_respiratorio_01, ev_prueba_rapida_viral_respiratoria,   prueba,  negativo,   na,   no_aplica, 7, false).
evidencia_caso_r(caso_respiratorio_01, ev_endoscopia_transiluminacion_sinusal, prueba, positivo,   na,   no_aplica, 8, false).
evidencia_caso_r(caso_respiratorio_01, ev_edema_periorbitario_alarma,         signo,   positivo,   na,   no_aplica, 8, true).
evidencia_caso_r(caso_respiratorio_01, ev_cultivo_exudado_nasal,              prueba,  inconcluso, na,   no_aplica, 6, false).

% --- 4. Antecedentes / factores de riesgo (6 elementos) ---

%! antecedente_caso_r(?CasoId, ?AntId, ?Categoria, ?Valor) is nondet.
antecedente_caso_r(caso_respiratorio_01, ant_infeccion_viral_previa,           patologico,     positivo).
antecedente_caso_r(caso_respiratorio_01, ant_exposicion_alergenos_estacionales, ambiental,     negativo).
antecedente_caso_r(caso_respiratorio_01, ant_tabaquismo_activo,                ambiental,      negativo).
antecedente_caso_r(caso_respiratorio_01, ant_contacto_respiratorio_reciente,   epidemiologico, positivo).
antecedente_caso_r(caso_respiratorio_01, ant_desviacion_tabique_nasal,         patologico,     desconocido).
antecedente_caso_r(caso_respiratorio_01, ant_asma_bronquial,                   patologico,     negativo).

% --- 5. Declaraciones de paciente y familiar (6 elementos) ---

%! declaracion_caso_r(?CasoId, ?DecId, ?Fuente, ?Momento, ?RefConcepto, ?ValorDeclarado) is nondet.
declaracion_caso_r(caso_respiratorio_01, dec_niega_fiebre_reciente,         paciente, dia_5, fiebre_moderada,            negativo).
declaracion_caso_r(caso_respiratorio_01, dec_familiar_confirma_fiebre,      familiar, dia_5, fiebre_moderada,            positivo).
declaracion_caso_r(caso_respiratorio_01, dec_niega_alergia_penicilina,      paciente, dia_6, alergia_penicilina,         negativo).
declaracion_caso_r(caso_respiratorio_01, dec_familiar_reaccion_amoxicilina, familiar, dia_6, alergia_penicilina,         positivo).
declaracion_caso_r(caso_respiratorio_01, dec_niega_empeoramiento,           paciente, dia_7, empeoramiento_tras_mejoria, negativo).
declaracion_caso_r(caso_respiratorio_01, dec_acepta_congestion_nasal,       paciente, dia_1, congestion_nasal,           positivo).

% --- 6. Catalogo de 12 reglas con trazabilidad MedlinePlus (11 de compatibilidad, 1 de alarma) ---

%! regla_caso_r(?CasoId, ?ReglaId, ?CandidataId, ?Categoria, ?FuenteId) is nondet.
regla_caso_r(caso_respiratorio_01, r_comp_sinusitis_clinica,       sinusitis,        compatibilidad,               medlineplus_sinusitis).
regla_caso_r(caso_respiratorio_01, r_comp_sinusitis_confirmatoria, sinusitis,        compatibilidad_confirmatoria, medlineplus_sinusitis).
regla_caso_r(caso_respiratorio_01, r_comp_sinusitis_febril,        sinusitis,        compatibilidad,               medlineplus_sinusitis).
regla_caso_r(caso_respiratorio_01, r_comp_sinusitis_persistente,   sinusitis,        compatibilidad,               medlineplus_sinusitis).
regla_caso_r(caso_respiratorio_01, r_comp_resfriado_clinica,       resfriado_comun,  compatibilidad,               medlineplus_resfriado).
regla_caso_r(caso_respiratorio_01, r_comp_resfriado_rinorrea,      resfriado_comun,  compatibilidad,               medlineplus_resfriado).
regla_caso_r(caso_respiratorio_01, r_comp_rinitis_clinica,         rinitis_alergica, compatibilidad,               medlineplus_rinitis).
regla_caso_r(caso_respiratorio_01, r_comp_rinitis_sintomatica,     rinitis_alergica, compatibilidad,               medlineplus_rinitis).
regla_caso_r(caso_respiratorio_01, r_comp_bronquitis_clinica,      bronquitis,       compatibilidad,               medlineplus_bronquitis).
regla_caso_r(caso_respiratorio_01, r_comp_bronquitis_tos_fiebre,   bronquitis,       compatibilidad,               medlineplus_bronquitis).
regla_caso_r(caso_respiratorio_01, r_comp_bronquitis_tabaquismo,   bronquitis,       compatibilidad,               medlineplus_bronquitis).
regla_caso_r(caso_respiratorio_01, r_alarm_sinusitis_celulitis_orbitaria, sinusitis, alarma,                   medlineplus_sinusitis_adultos).

% --- 7. Criterios declarativos por candidata (evidencias, antecedentes y ventana temporal) ---

%! criterio_compatibilidad_r(?CasoId, ?CandidataId, ?ReglaId, ?EvReq, ?AntReq, ?VentanaDias) is nondet.
criterio_compatibilidad_r(
    caso_respiratorio_01,
    sinusitis,
    r_comp_sinusitis_clinica,
    [
        ev(ev_congestion_nasal, positivo),
        ev(ev_rinorrea_purulenta, positivo),
        ev(ev_dolor_facial_maxilar, positivo),
        ev(ev_empeoramiento_tras_mejoria, positivo)
    ],
    [ant(ant_infeccion_viral_previa, positivo)],
    rango_dias(1, 14)
).
criterio_compatibilidad_r(
    caso_respiratorio_01,
    sinusitis,
    r_comp_sinusitis_confirmatoria,
    [
        ev(ev_dolor_facial_maxilar, positivo),
        ev(ev_endoscopia_transiluminacion_sinusal, positivo)
    ],
    [],
    rango_dias(1, 14)
).
criterio_compatibilidad_r(
    caso_respiratorio_01,
    sinusitis,
    r_comp_sinusitis_febril,
    [
        ev(ev_rinorrea_purulenta, positivo),
        ev(ev_fiebre_moderada, positivo),
        ev(ev_dolor_facial_maxilar, positivo)
    ],
    [],
    rango_dias(1, 14)
).
criterio_compatibilidad_r(
    caso_respiratorio_01,
    sinusitis,
    r_comp_sinusitis_persistente,
    [
        ev(ev_congestion_nasal, positivo),
        ev(ev_empeoramiento_tras_mejoria, positivo),
        ev(ev_fiebre_moderada, positivo)
    ],
    [],
    rango_dias(1, 14)
).
criterio_compatibilidad_r(
    caso_respiratorio_01,
    resfriado_comun,
    r_comp_resfriado_clinica,
    [ev(ev_congestion_nasal, positivo)],
    [ant(ant_contacto_respiratorio_reciente, positivo)],
    rango_dias(1, 5)
).
criterio_compatibilidad_r(
    caso_respiratorio_01,
    resfriado_comun,
    r_comp_resfriado_rinorrea,
    [
        ev(ev_congestion_nasal, positivo),
        ev(ev_rinorrea_purulenta, positivo)
    ],
    [],
    rango_dias(1, 5)
).
criterio_compatibilidad_r(
    caso_respiratorio_01,
    rinitis_alergica,
    r_comp_rinitis_clinica,
    [
        ev(ev_congestion_nasal, positivo),
        ev(ev_estornudos_salvas, positivo),
        ev(ev_prurito_ocular_nasal, positivo)
    ],
    [ant(ant_exposicion_alergenos_estacionales, positivo)],
    rango_dias(1, 14)
).
criterio_compatibilidad_r(
    caso_respiratorio_01,
    rinitis_alergica,
    r_comp_rinitis_sintomatica,
    [
        ev(ev_estornudos_salvas, positivo),
        ev(ev_prurito_ocular_nasal, positivo)
    ],
    [],
    rango_dias(1, 14)
).
criterio_compatibilidad_r(
    caso_respiratorio_01,
    bronquitis,
    r_comp_bronquitis_clinica,
    [
        ev(ev_tos_productiva_prolongada, positivo),
        ev(ev_sibilancias_auscultacion, positivo)
    ],
    [],
    rango_dias(1, 14)
).
criterio_compatibilidad_r(
    caso_respiratorio_01,
    bronquitis,
    r_comp_bronquitis_tos_fiebre,
    [
        ev(ev_tos_productiva_prolongada, positivo),
        ev(ev_fiebre_moderada, positivo)
    ],
    [],
    rango_dias(1, 14)
).
criterio_compatibilidad_r(
    caso_respiratorio_01,
    bronquitis,
    r_comp_bronquitis_tabaquismo,
    [ev(ev_tos_productiva_prolongada, positivo)],
    [ant(ant_tabaquismo_activo, positivo)],
    rango_dias(1, 14)
).

%! criterio_exclusion_r(?CasoId, ?CandidataId, ?ReglaId, ?EvId, ?ValorExclusion, ?Motivo) is nondet.
%  Sin reglas de exclusion automatica por pruebas aisladas: ni IgE serica
%  negativa aislada, ni radiografia de torax normal, ni panel viral limitado
%  negativo descartan por si solos las candidatas del caso respiratorio.
criterio_exclusion_r(caso_respiratorio_01, none, none, none, none, none) :- fail.

%! criterio_alarma_r(?CasoId, ?ReglaId, ?EvId, ?CandidataId, ?Complicaciones) is nondet.
% MedlinePlus (sinusitis en adultos): celulitis orbitaria como complicacion (#24).
criterio_alarma_r(caso_respiratorio_01, r_alarm_sinusitis_celulitis_orbitaria, ev_edema_periorbitario_alarma, sinusitis, [celulitis_periorbitaria, absceso_orbitario]).

%! evaluar_progresivo_respiratorio(+SesionId, +CandidataId, +EvidenciasReveladas, +AntecedentesRevelados, -Estado, -ReglasActivadas, -Motivo) is det.
%
%  Evalua una candidata de `caso_respiratorio_01` unicamente a partir de las
%  listas reveladas en `SesionId`, respetando precedencia:
%  `descartada` > `compatible` > `evidencia_insuficiente`.
evaluar_progresivo_respiratorio(SesionId, CandidataId, EvidenciasReveladas, AntecedentesRevelados,
                                Estado, ReglasActivadas, Motivo) :-
    atom(SesionId),
    atom(CandidataId),
    is_list(EvidenciasReveladas),
    is_list(AntecedentesRevelados),
    candidata_caso_r(caso_respiratorio_01, CandidataId, _Complicaciones),
    !,
    evaluar_candidata_respiratorio(CandidataId, EvidenciasReveladas, AntecedentesRevelados,
                                   Estado, ReglasActivadas, Motivo).
evaluar_progresivo_respiratorio(_SesionId, _CandidataId, _Evs, _Ants,
                                evidencia_insuficiente, [], candidata_no_registrada).

% Precedencia 1: exclusion explicita activada por evidencia revelada.
evaluar_candidata_respiratorio(CandidataId, EvidenciasReveladas, _AntecedentesRevelados,
                               descartada, [ReglaId], Motivo) :-
    criterio_exclusion_r(caso_respiratorio_01, CandidataId, ReglaId, EvId, ValorExcl, Motivo),
    member(ev(EvId, ValorReal), EvidenciasReveladas),
    ValorReal == ValorExcl,
    !.
% Precedencia 2: al menos una regla de compatibilidad satisfecha por completo.
evaluar_candidata_respiratorio(CandidataId, EvidenciasReveladas, AntecedentesRevelados,
                               compatible, ReglasActivas, cumple_criterios_minimos) :-
    findall(
        ReglaId,
        (
            criterio_compatibilidad_r(caso_respiratorio_01, CandidataId, ReglaId, EvReq, AntReq, RangoDias),
            cumple_evs_r(EvReq, EvidenciasReveladas, RangoDias),
            cumple_ants_r(AntReq, AntecedentesRevelados)
        ),
        ReglasBrutas
    ),
    ReglasBrutas \= [],
    sort(ReglasBrutas, ReglasActivas),
    !.
% Precedencia 3a: sin evidencias ni antecedentes revelados.
evaluar_candidata_respiratorio(_CandidataId, [], [], evidencia_insuficiente, [], faltan_evidencias_reveladas) :-
    !.
% Precedencia 3b: criterios minimos aun incompletos.
evaluar_candidata_respiratorio(_CandidataId, _Evs, _Ants, evidencia_insuficiente, [], criterios_minimos_incompletos).

cumple_evs_r([], _EvsRev, _Rango).
cumple_evs_r([ev(EvId, ValorReq)|Resto], EvsRev, rango_dias(MinDia, MaxDia)) :-
    member(ev(EvId, ValorReal), EvsRev),
    ValorReal == ValorReq,
    evidencia_caso_r(caso_respiratorio_01, EvId, _Tipo, _Res, _Val, _Uni, Dia, _Alarma),
    Dia >= MinDia,
    Dia =< MaxDia,
    cumple_evs_r(Resto, EvsRev, rango_dias(MinDia, MaxDia)).

cumple_ants_r([], _AntsRev).
cumple_ants_r([ant(AntId, ValorReq)|Resto], AntsRev) :-
    member(ant(AntId, ValorReal), AntsRev),
    ValorReal == ValorReq,
    cumple_ants_r(Resto, AntsRev).
