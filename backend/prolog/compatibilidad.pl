:- module(compatibilidad, [
    evaluar_compatibilidad_detalle/10,
    evaluar_evidencias_compatibles/5,
    evaluar_antecedentes_compatibles/4,
    evaluar_evolucion_temporal/5,
    evaluar_exclusiones_candidata/4
]).

:- use_module(library(lists)).
:- use_module('contrato').
:- use_module('casos/caso_fiebre').
:- use_module('casos/caso_respiratorio').
:- use_module('casos/caso_digestivo').

:- multifile
    candidata_registrada/2,
    evidencia_cronologia_registrada/3,
    regla_compatibilidad_registrada/6,
    regla_exclusion_registrada/6.

/** <module> Motor comun de compatibilidad y criterios minimos (#10).

Implementa `evaluar_compatibilidad_detalle/10` de forma generica, determinista
y sin estado mutable por sesion, integrando tres dimensiones clinicas:
  1. Evidencias reveladas (sintomas, signos y pruebas).
  2. Antecedentes / factores de riesgo revelados.
  3. Evolucion temporal (ventana clinica en dias respecto al caso).

Reutilizable por cualquier caso registrado en `caso_fiebre` u otros casos
futuros declarados mediante los predicados multifile `candidata_registrada/2`,
`evidencia_cronologia_registrada/3` y `regla_compatibilidad_registrada/6`.
*/

% --- Puente declarativo para casos existentes (sin hardcodear en las reglas) ---

% Caso 1: Fiebre y dolor de cuerpo (delegado a caso_fiebre.pl)
candidata_registrada(caso_fiebre_01, CandidataId) :-
    caso_fiebre:candidata_caso_f(caso_fiebre_01, CandidataId, _Complicaciones).

evidencia_cronologia_registrada(caso_fiebre_01, EvId, DiaInicio) :-
    caso_fiebre:evidencia_caso_f(caso_fiebre_01, EvId, _Tipo, _Res, _Val, _Uni, DiaInicio, _Alarma).

regla_compatibilidad_registrada(caso_fiebre_01, CandidataId, ReglaId, EvReq, AntReq, RangoDias) :-
    caso_fiebre:criterio_compatibilidad_f(caso_fiebre_01, CandidataId, ReglaId, EvReq, AntReq, RangoDias).

regla_exclusion_registrada(caso_fiebre_01, CandidataId, ReglaId, EvId, ValorExclusion, Motivo) :-
    caso_fiebre:criterio_exclusion_f(caso_fiebre_01, CandidataId, ReglaId, EvId, ValorExclusion, Motivo).

% Caso 3: Problema respiratorio (delegado a caso_respiratorio.pl)
candidata_registrada(caso_respiratorio_01, CandidataId) :-
    caso_respiratorio:candidata_caso_r(caso_respiratorio_01, CandidataId, _Complicaciones).

evidencia_cronologia_registrada(caso_respiratorio_01, EvId, DiaInicio) :-
    caso_respiratorio:evidencia_caso_r(caso_respiratorio_01, EvId, _Tipo, _Res, _Val, _Uni, DiaInicio, _Alarma).

regla_compatibilidad_registrada(caso_respiratorio_01, CandidataId, ReglaId, EvReq, AntReq, RangoDias) :-
    caso_respiratorio:criterio_compatibilidad_r(caso_respiratorio_01, CandidataId, ReglaId, EvReq, AntReq, RangoDias).

regla_exclusion_registrada(caso_respiratorio_01, CandidataId, ReglaId, EvId, ValorExclusion, Motivo) :-
    caso_respiratorio:criterio_exclusion_r(caso_respiratorio_01, CandidataId, ReglaId, EvId, ValorExclusion, Motivo).

% Caso 2: Malestar digestivo (delegado a caso_digestivo.pl)
candidata_registrada(caso_digestivo_01, CandidataId) :-
    caso_digestivo:candidata_caso_d(caso_digestivo_01, CandidataId, _Complicaciones).

evidencia_cronologia_registrada(caso_digestivo_01, EvId, DiaInicio) :-
    caso_digestivo:evidencia_caso_d(caso_digestivo_01, EvId, _Tipo, _Res, _Val, _Uni, DiaInicio, _Alarma).

regla_compatibilidad_registrada(caso_digestivo_01, CandidataId, ReglaId, EvReq, AntReq, RangoDias) :-
    caso_digestivo:criterio_compatibilidad_d(caso_digestivo_01, CandidataId, ReglaId, EvReq, AntReq, RangoDias).

regla_exclusion_registrada(caso_digestivo_01, CandidataId, ReglaId, EvId, ValorExclusion, Motivo) :-
    caso_digestivo:criterio_exclusion_d(caso_digestivo_01, CandidataId, ReglaId, EvId, ValorExclusion, Motivo).

% Casos importados desde administración (#48): hechos db_* que carga FastAPI.
% Los casos base ya tienen su enganche propio y se excluyen para no duplicarlos.
caso_base(caso_fiebre_01).
caso_base(caso_digestivo_01).
caso_base(caso_respiratorio_01).
caso_base(caso_demo).

caso_importado(CasoId) :-
    current_predicate(user:db_caso/4),
    user:db_caso(CasoId, _Titulo, _Motivo, _Dificultad),
    \+ caso_base(CasoId).

candidata_registrada(CasoId, CandidataId) :-
    caso_importado(CasoId),
    user:db_candidata(CasoId, CandidataId, _Complicaciones).

evidencia_cronologia_registrada(CasoId, EvId, DiaInicio) :-
    caso_importado(CasoId),
    user:db_evidencia(CasoId, EvId, _Tipo, _Res, _Val, _Uni, DiaInicio, _Orden, _Alarma),
    integer(DiaInicio).

regla_compatibilidad_registrada(CasoId, CandidataId, ReglaId, EvReq, AntReq, RangoDias) :-
    caso_importado(CasoId),
    current_predicate(user:db_regla_compatibilidad/6),
    user:db_regla_compatibilidad(CasoId, CandidataId, ReglaId, EvReq, AntReq, RangoDias).

regla_exclusion_registrada(CasoId, CandidataId, ReglaId, EvId, ValorExclusion, Motivo) :-
    caso_importado(CasoId),
    current_predicate(user:db_regla_exclusion/6),
    user:db_regla_exclusion(CasoId, CandidataId, ReglaId, EvId, ValorExclusion, Motivo).

% Caso base de contrato M1: caso_demo
candidata_registrada(caso_demo, enf_demo_a).
candidata_registrada(caso_demo, enf_demo_b).
candidata_registrada(caso_demo, enf_demo_c).
candidata_registrada(caso_demo, enf_demo_d).

evidencia_cronologia_registrada(caso_demo, ev_fiebre, 1).
evidencia_cronologia_registrada(caso_demo, ev_dolor_retroocular, 1).
evidencia_cronologia_registrada(caso_demo, ev_prueba_descarte, 2).
evidencia_cronologia_registrada(caso_demo, ev_sangrado_mucosas, 2).

regla_compatibilidad_registrada(
    caso_demo,
    enf_demo_a,
    r_demo_comp_a,
    [ev(ev_fiebre, positivo), ev(ev_dolor_retroocular, positivo)],
    [],
    rango_dias(1, 7)
).
regla_compatibilidad_registrada(
    caso_demo,
    enf_demo_b,
    r_demo_comp_b,
    [ev(ev_fiebre, positivo), ev(ev_prueba_descarte, positivo)],
    [],
    rango_dias(1, 7)
).

regla_exclusion_registrada(caso_demo, CandidataId, ReglaId, EvId, ValorExclusion, Motivo) :-
    contrato:regla_exclusion(caso_demo, CandidataId, EvId, ValorExclusion, ReglaId, Motivo).

%! evaluar_compatibilidad_detalle(+CasoId, +SesionId, +CandidataId, +EvidenciasReveladas, +AntecedentesRevelados, -Estado, -CriteriosCumplidos, -CriteriosFaltantes, -EvidenciasSoporte, -ReglasActivadas) is det.
%
%  Evalua compatibilidad por sintomas/signos/pruebas, antecedentes y evolucion
%  temporal usando exclusivamente los datos revelados de `SesionId`.
evaluar_compatibilidad_detalle(
    CasoId,
    SesionId,
    CandidataId,
    EvidenciasReveladas,
    AntecedentesRevelados,
    Estado,
    CriteriosCumplidos,
    CriteriosFaltantes,
    EvidenciasSoporte,
    ReglasActivadas
) :-
    atom(CasoId),
    atom(SesionId),
    atom(CandidataId),
    is_list(EvidenciasReveladas),
    is_list(AntecedentesRevelados),
    candidata_registrada(CasoId, CandidataId),
    !,
    findall(
        evaluacion(ReglaId, Cumplidos, Faltantes, Soporte),
        evaluar_regla_unica(
            CasoId,
            CandidataId,
            EvidenciasReveladas,
            AntecedentesRevelados,
            ReglaId,
            Cumplidos,
            Faltantes,
            Soporte
        ),
        Evaluaciones
    ),
    consolidar_evaluaciones(
        Evaluaciones,
        EstadoComp,
        CumplidosComp,
        FaltantesComp,
        SoporteComp,
        ReglasComp
    ),
    evaluar_exclusiones_candidata(CasoId, CandidataId, EvidenciasReveladas, ExclusionesActivas),
    resolver_estado_con_exclusiones(
        ExclusionesActivas,
        EstadoComp,
        CumplidosComp,
        FaltantesComp,
        SoporteComp,
        ReglasComp,
        Estado,
        CriteriosCumplidos,
        CriteriosFaltantes,
        EvidenciasSoporte,
        ReglasActivadas
    ).
evaluar_compatibilidad_detalle(
    _CasoId,
    _SesionId,
    _CandidataId,
    _EvidenciasReveladas,
    _AntecedentesRevelados,
    evidencia_insuficiente,
    [],
    [],
    [],
    []
).

%! evaluar_exclusiones_candidata(+CasoId, +CandidataId, +EvidenciasReveladas, -ExclusionesActivas) is det.
%
%  Evalua las reglas de exclusion registradas (`regla_exclusion_registrada/6`)
%  sobre `EvidenciasReveladas`. Valores `desconocido`, `inconcluso`, `no_aplica`
%  o evidencias no reveladas no activan exclusion y mantienen abierto el estado.
evaluar_exclusiones_candidata(CasoId, CandidataId, EvidenciasReveladas, ExclusionesActivas) :-
    atom(CasoId),
    atom(CandidataId),
    is_list(EvidenciasReveladas),
    findall(
        exclusion(ReglaId, EvId, Motivo),
        (
            regla_exclusion_registrada(CasoId, CandidataId, ReglaId, EvId, ValorExcl, Motivo),
            member(ev(EvId, ValorReal), EvidenciasReveladas),
            ValorReal == ValorExcl
        ),
        ExclusionesBrutas
    ),
    sort(ExclusionesBrutas, ExclusionesActivas),
    !.
evaluar_exclusiones_candidata(_CasoId, _CandidataId, _Evs, []).

% Precedencia de exclusion explicita sobre criterios de compatibilidad.
resolver_estado_con_exclusiones(
    [],
    EstadoComp,
    CumplidosComp,
    FaltantesComp,
    SoporteComp,
    ReglasComp,
    EstadoComp,
    CumplidosComp,
    FaltantesComp,
    SoporteComp,
    ReglasComp
) :-
    !.
resolver_estado_con_exclusiones(
    ExclusionesActivas,
    _EstadoComp,
    CumplidosComp,
    _FaltantesComp,
    SoporteComp,
    _ReglasComp,
    descartada,
    CumplidosComp,
    [],
    EvidenciasSoporte,
    ReglasExclusion
) :-
    extraer_reglas_y_evidencias_excl(ExclusionesActivas, ReglasExclBrutas, EvsExcl),
    sort(ReglasExclBrutas, ReglasExclusion),
    append(SoporteComp, EvsExcl, SoporteBruto),
    deduplicar_ordenado(SoporteBruto, EvidenciasSoporte).

extraer_reglas_y_evidencias_excl([], [], []).
extraer_reglas_y_evidencias_excl([exclusion(ReglaId, EvId, _Motivo)|Resto], [ReglaId|Rs], [EvId|Es]) :-
    extraer_reglas_y_evidencias_excl(Resto, Rs, Es).

% Evalua una regla declarativa combinando evidencias, antecedentes y evolucion.
evaluar_regla_unica(
    CasoId,
    CandidataId,
    EvidenciasReveladas,
    AntecedentesRevelados,
    ReglaId,
    CriteriosCumplidos,
    CriteriosFaltantes,
    EvidenciasSoporte
) :-
    regla_compatibilidad_registrada(CasoId, CandidataId, ReglaId, EvReq, AntReq, RangoDias),
    evaluar_evidencias_compatibles(EvReq, EvidenciasReveladas, EvCumplidos, EvFaltantes, EvSoporte),
    evaluar_antecedentes_compatibles(AntReq, AntecedentesRevelados, AntCumplidos, AntFaltantes),
    evaluar_evolucion_temporal(CasoId, EvReq, EvidenciasReveladas, RangoDias, TempFaltantes),
    append(EvCumplidos, AntCumplidos, CumplidosBase),
    agregar_evolucion_si_aplica(EvCumplidos, TempFaltantes, CumplidosBase, CriteriosCumplidos),
    append(EvFaltantes, AntFaltantes, FaltantesBase),
    append(FaltantesBase, TempFaltantes, CriteriosFaltantesBrutos),
    deduplicar_ordenado(CriteriosFaltantesBrutos, CriteriosFaltantes),
    append(EvSoporte, AntCumplidos, SoporteBruto),
    deduplicar_ordenado(SoporteBruto, EvidenciasSoporte).

agregar_evolucion_si_aplica([], _TempFaltantes, Base, Base) :- !.
agregar_evolucion_si_aplica([_|_], [], Base, Resultado) :-
    !,
    append(Base, [evolucion_temporal], Resultado).
agregar_evolucion_si_aplica([_|_], [_|_], Base, Base).

% Consolida las evaluaciones de todas las reglas de una candidata:
%   - Si al menos una regla tiene CriteriosFaltantes == [], la candidata es `compatible`.
%   - Si ninguna se completa, devuelve `evidencia_insuficiente` con la regla mejor
%     respaldada (mayor cantidad cumplida y menor cantidad faltante).
consolidar_evaluaciones([], evidencia_insuficiente, [], [], [], []) :- !.
consolidar_evaluaciones(Evaluaciones, compatible, CriteriosCumplidos, [], EvidenciasSoporte, ReglasActivadas) :-
    findall(
        evaluacion(ReglaId, Cumplidos, Soporte),
        (
            member(evaluacion(ReglaId, Cumplidos, Faltantes, Soporte), Evaluaciones),
            \+ Faltantes = [_|_]
        ),
        Completas
    ),
    Completas \= [],
    !,
    extraer_reglas_completas(Completas, ReglasBrutas, CumplidosBrutos, SoporteBruto),
    deduplicar_ordenado(ReglasBrutas, ReglasActivadas),
    deduplicar_ordenado(CumplidosBrutos, CriteriosCumplidos),
    deduplicar_ordenado(SoporteBruto, EvidenciasSoporte).
consolidar_evaluaciones(Evaluaciones, evidencia_insuficiente, CriteriosCumplidos, CriteriosFaltantes, EvidenciasSoporte, []) :-
    seleccionar_regla_mas_cercana(Evaluaciones, evaluacion(_ReglaId, Cumplidos, Faltantes, Soporte)),
    deduplicar_ordenado(Cumplidos, CriteriosCumplidos),
    deduplicar_ordenado(Faltantes, CriteriosFaltantes),
    deduplicar_ordenado(Soporte, EvidenciasSoporte).

extraer_reglas_completas([], [], [], []).
extraer_reglas_completas(
    [evaluacion(R, C, S)|Resto],
    [R|Rs],
    CumplidosTotal,
    SoporteTotal
) :-
    extraer_reglas_completas(Resto, Rs, Cs, Ss),
    append(C, Cs, CumplidosTotal),
    append(S, Ss, SoporteTotal).

% Seleccion en orden declarativo cuando no hay avance (NumC == 0), o la de
% mayor respaldo revelado y menor faltantes cuando existe avance parcial.
seleccionar_regla_mas_cercana([Primera|Resto], Mejor) :-
    seleccionar_mejor_acc(Resto, Primera, Mejor).

seleccionar_mejor_acc([], Actual, Actual) :- !.
seleccionar_mejor_acc([Candidata|Resto], Actual, Mejor) :-
    mejor_progreso(Candidata, Actual, Siguiente),
    seleccionar_mejor_acc(Resto, Siguiente, Mejor).

mejor_progreso(E1, E2, E1) :-
    E1 = evaluacion(_R1, C1, F1, _S1),
    E2 = evaluacion(_R2, C2, F2, _S2),
    length(C1, NumC1),
    length(C2, NumC2),
    length(F1, NumF1),
    length(F2, NumF2),
    (   NumC1 > NumC2
    ->  true
    ;   NumC1 =:= NumC2,
        NumC1 > 0,
        NumF1 < NumF2
    ),
    !.
mejor_progreso(_E1, E2, E2).

%! evaluar_evidencias_compatibles(+EvRequeridas, +EvidenciasReveladas, -Cumplidos, -Faltantes, -Soporte) is det.
%
%  Verifica recursivamente cada requisito `ev(Id, ValorReq)` contra `EvidenciasReveladas`.
%  Solo unificacion exacta con un valor revelado valido satisface el criterio;
%  valores `inconcluso`, `desconocido`, `no_aplica` o ausentes pasan a `Faltantes`.
evaluar_evidencias_compatibles([], _EvsRev, [], [], []) :- !.
evaluar_evidencias_compatibles([ev(EvId, ValorReq)|Resto], EvsRev, [EvId|Cs], Fs, [EvId|Ss]) :-
    member(ev(EvId, ValorReal), EvsRev),
    ValorReal == ValorReq,
    !,
    evaluar_evidencias_compatibles(Resto, EvsRev, Cs, Fs, Ss).
evaluar_evidencias_compatibles([ev(EvId, _ValorReq)|Resto], EvsRev, Cs, [EvId|Fs], Ss) :-
    evaluar_evidencias_compatibles(Resto, EvsRev, Cs, Fs, Ss).

%! evaluar_antecedentes_compatibles(+AntRequeridos, +AntecedentesRevelados, -Cumplidos, -Faltantes) is det.
%
%  Verifica recursivamente cada requisito `ant(Id, ValorReq)` contra `AntecedentesRevelados`.
evaluar_antecedentes_compatibles([], _AntsRev, [], []) :- !.
evaluar_antecedentes_compatibles([ant(AntId, ValorReq)|Resto], AntsRev, [AntId|Cs], Fs) :-
    member(ant(AntId, ValorReal), AntsRev),
    ValorReal == ValorReq,
    !,
    evaluar_antecedentes_compatibles(Resto, AntsRev, Cs, Fs).
evaluar_antecedentes_compatibles([ant(AntId, _ValorReq)|Resto], AntsRev, Cs, [AntId|Fs]) :-
    evaluar_antecedentes_compatibles(Resto, AntsRev, Cs, Fs).

%! evaluar_evolucion_temporal(+CasoId, +EvRequeridas, +EvidenciasReveladas, +RangoDias, -FaltantesTemporales) is det.
%
%  Comprueba que las evidencias requeridas presentes en `EvidenciasReveladas`
%  tengan una cronologia (`evidencia_cronologia_registrada/3`) compatible con
%  la ventana `rango_dias(MinDia, MaxDia)` de la candidata en `CasoId`.
evaluar_evolucion_temporal(CasoId, EvRequeridas, EvidenciasReveladas, rango_dias(MinDia, MaxDia), Faltantes) :-
    verificar_ventana_rec(EvRequeridas, CasoId, EvidenciasReveladas, rango_dias(MinDia, MaxDia), Faltantes),
    !.

verificar_ventana_rec([], _CasoId, _EvsRev, _Rango, []) :- !.
verificar_ventana_rec([ev(EvId, ValorReq)|Resto], CasoId, EvsRev, rango_dias(MinDia, MaxDia), Faltantes) :-
    member(ev(EvId, ValorReal), EvsRev),
    ValorReal == ValorReq,
    !,
    (   evidencia_cronologia_registrada(CasoId, EvId, DiaInicio),
        DiaInicio >= MinDia,
        DiaInicio =< MaxDia
    ->  verificar_ventana_rec(Resto, CasoId, EvsRev, rango_dias(MinDia, MaxDia), Faltantes)
    ;   Faltantes = [evolucion_temporal|RestoFaltantes],
        verificar_ventana_rec(Resto, CasoId, EvsRev, rango_dias(MinDia, MaxDia), RestoFaltantes)
    ).
verificar_ventana_rec([_NoPresente|Resto], CasoId, EvsRev, Rango, Faltantes) :-
    verificar_ventana_rec(Resto, CasoId, EvsRev, Rango, Faltantes).

% Deduplicacion preservando el orden de aparicion mediante negacion explicita (\+).
deduplicar_ordenado(Lista, SinDuplicados) :-
    deduplicar_acc(Lista, [], SinDuplicados).

deduplicar_acc([], _Vistos, []) :- !.
deduplicar_acc([X|Xs], Vistos, Ys) :-
    memberchk(X, Vistos),
    !,
    deduplicar_acc(Xs, Vistos, Ys).
deduplicar_acc([X|Xs], Vistos, [X|Ys]) :-
    \+ memberchk(X, Vistos),
    deduplicar_acc(Xs, [X|Vistos], Ys).
