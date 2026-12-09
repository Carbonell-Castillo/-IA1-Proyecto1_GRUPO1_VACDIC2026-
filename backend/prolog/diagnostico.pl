:- module(diagnostico, [
    evaluar_diagnostico/9,
    detalle_candidata_diagnostico/8,
    resumen_reglas_diagnostico/6
]).

:- use_module(library(lists)).
:- use_module('compatibilidad').

/** <module> Motor de exclusiones, ranking academico y diagnostico probable (M3, #20).

Extiende declarativamente el motor de compatibilidad (`compatibilidad.pl`) sin
estado mutable por sesion para:
  1. Aplicar precedencia de criterios de exclusion explicita (`regla_exclusion_registrada/6`).
  2. Mantener abiertas las hipotesis cuando una evidencia esta en `desconocido`,
     `inconcluso`, `no_aplica` o aun no fue revelada.
  3. Ordenar deterministamente las candidatas (`compatible` > `evidencia_insuficiente`
     > `descartada`, por reglas completas activadas y hallazgos revelados a favor).
  4. Clasificar el escenario global en `{confirmado_probable, empate_clinico,
     evidencia_insuficiente, todas_descartadas}` y asignar un nivel academico de
     probabilidad en `{alto, medio, bajo, indeterminado}` (no estadistico).

Cada elemento de `RankingCandidatas` tiene forma estable serializable por PySwip:
`candidata_ranking(CandidataId, Estado, Nivel, PuntajeAcademico, EvidenciasAFavor, MotivosDescarte, ReglasCandidata)`.
*/

%! evaluar_diagnostico(+CasoId, +SesionId, +EvidenciasReveladas, +AntecedentesRevelados, -DiagnosticoProbable, -EstadoDiagnostico, -NivelProbabilidad, -RankingCandidatas, -ReglasActivadas) is det.
%
%  Evalua todas las candidatas registradas en `CasoId` usando exclusivamente
%  `EvidenciasReveladas` y `AntecedentesRevelados` de `SesionId`.
evaluar_diagnostico(
    CasoId,
    SesionId,
    EvidenciasReveladas,
    AntecedentesRevelados,
    DiagnosticoProbable,
    EstadoDiagnostico,
    NivelProbabilidad,
    RankingCandidatas,
    ReglasActivadas
) :-
    atom(CasoId),
    atom(SesionId),
    is_list(EvidenciasReveladas),
    is_list(AntecedentesRevelados),
    findall(CandId, compatibilidad:candidata_registrada(CasoId, CandId), CandsBrutas),
    list_to_set(CandsBrutas, Candidatas),
    Candidatas \= [],
    !,
    evaluar_todas_candidatas(
        Candidatas,
        CasoId,
        SesionId,
        EvidenciasReveladas,
        AntecedentesRevelados,
        Crudas
    ),
    contar_estados(Crudas, TotalAbiertas, TotalCompatibles),
    asignar_puntajes(Crudas, TotalAbiertas, EvaluadasConPuntaje),
    ordenar_candidatas_determinista(EvaluadasConPuntaje, Ordenadas),
    extraer_ranking_publico(Ordenadas, RankingCandidatas),
    resolver_diagnostico_global(
        Ordenadas,
        TotalAbiertas,
        TotalCompatibles,
        DiagnosticoProbable,
        EstadoDiagnostico,
        NivelProbabilidad,
        ReglasActivadas
    ).
evaluar_diagnostico(
    _CasoId,
    _SesionId,
    _EvidenciasReveladas,
    _AntecedentesRevelados,
    ninguno,
    evidencia_insuficiente,
    indeterminado,
    [],
    [r_prob_caso_no_registrado]
).

%! detalle_candidata_diagnostico(+CasoId, +SesionId, +CandidataId, +EvidenciasReveladas, +AntecedentesRevelados, -Estado, -NivelProbabilidad, -Detalle) is det.
%
%  Expone el detalle estructurado de una candidata individual para integracion
%  con explicacion por reglas (#18) y graficas de relaciones (#44).
detalle_candidata_diagnostico(
    CasoId,
    SesionId,
    CandidataId,
    EvidenciasReveladas,
    AntecedentesRevelados,
    Estado,
    NivelProbabilidad,
    detalle_candidata(
        CriteriosCumplidos,
        CriteriosFaltantes,
        EvidenciasAFavor,
        MotivosDescarte,
        ReglasCandidata
    )
) :-
    evaluar_diagnostico(
        CasoId,
        SesionId,
        EvidenciasReveladas,
        AntecedentesRevelados,
        _Diag,
        _EstGlobal,
        _NivelGlobal,
        Ranking,
        _ReglasGlobales
    ),
    member(
        candidata_ranking(
            CandidataId,
            Estado,
            NivelProbabilidad,
            _Puntaje,
            EvidenciasAFavor,
            MotivosDescarte,
            ReglasCandidata
        ),
        Ranking
    ),
    compatibilidad:evaluar_compatibilidad_detalle(
        CasoId,
        SesionId,
        CandidataId,
        EvidenciasReveladas,
        AntecedentesRevelados,
        _EstComp,
        CriteriosCumplidos,
        CriteriosFaltantes,
        _SoporteComp,
        _ReglasComp
    ),
    !.
detalle_candidata_diagnostico(
    _CasoId,
    _SesionId,
    _CandidataId,
    _EvidenciasReveladas,
    _AntecedentesRevelados,
    evidencia_insuficiente,
    indeterminado,
    detalle_candidata([], [], [], [], [])
).

%! resumen_reglas_diagnostico(+CasoId, +CandidataId, +EvidenciasReveladas, +AntecedentesRevelados, -ReglasAFavor, -ReglasExclusion) is det.
%
%  Separa las reglas de compatibilidad satisfechas y las de exclusion activadas
%  para `CandidataId` a partir de lo revelado.
resumen_reglas_diagnostico(
    CasoId,
    CandidataId,
    EvidenciasReveladas,
    AntecedentesRevelados,
    ReglasAFavor,
    ReglasExclusion
) :-
    atom(CasoId),
    atom(CandidataId),
    is_list(EvidenciasReveladas),
    is_list(AntecedentesRevelados),
    compatibilidad:evaluar_compatibilidad_detalle(
        CasoId,
        sesion_consulta_reglas,
        CandidataId,
        EvidenciasReveladas,
        AntecedentesRevelados,
        EstadoComp,
        _Cumplidos,
        _Faltantes,
        _Soporte,
        ReglasComp
    ),
    compatibilidad:evaluar_exclusiones_candidata(
        CasoId,
        CandidataId,
        EvidenciasReveladas,
        Exclusiones
    ),
    (   EstadoComp == compatible
    ->  ReglasAFavor = ReglasComp
    ;   ReglasAFavor = []
    ),
    extraer_solo_reglas_exclusion(Exclusiones, ReglasExclusion),
    !.
resumen_reglas_diagnostico(_CasoId, _CandId, _Evs, _Ants, [], []).

% --- Evaluacion individual de cada candidata ---

evaluar_todas_candidatas([], _CasoId, _SesionId, _Evs, _Ants, []).
evaluar_todas_candidatas([CandId|Resto], CasoId, SesionId, Evs, Ants, [Eval|EvalsResto]) :-
    evaluar_una_candidata(CasoId, SesionId, CandId, Evs, Ants, Eval),
    evaluar_todas_candidatas(Resto, CasoId, SesionId, Evs, Ants, EvalsResto).

evaluar_una_candidata(
    CasoId,
    SesionId,
    CandId,
    Evs,
    Ants,
    eval_cand(
        CandId,
        Estado,
        EstadoPeso,
        NumReglasCompat,
        NumSoporte,
        EvidenciasAFavor,
        MotivosDescarte,
        ReglasCand,
        ReglasExcl
    )
) :-
    compatibilidad:evaluar_compatibilidad_detalle(
        CasoId,
        SesionId,
        CandId,
        Evs,
        Ants,
        Estado,
        _Cumplidos,
        _Faltantes,
        SoporteComp,
        ReglasComp
    ),
    compatibilidad:evaluar_exclusiones_candidata(CasoId, CandId, Evs, Exclusiones),
    extraer_motivos_y_reglas_excl(Exclusiones, MotivosDescarte, ReglasExcl),
    calcular_metricas_estado(
        Estado,
        CasoId,
        CandId,
        Evs,
        Ants,
        SoporteComp,
        ReglasComp,
        ReglasExcl,
        EstadoPeso,
        NumReglasCompat,
        EvidenciasAFavor,
        NumSoporte,
        ReglasCand
    ).

calcular_metricas_estado(
    descartada,
    CasoId,
    CandId,
    Evs,
    Ants,
    _SoporteComp,
    _ReglasComp,
    ReglasExcl,
    0,
    0,
    EvidenciasAFavor,
    0,
    ReglasExcl
) :-
    !,
    recolectar_respaldo_parcial(CasoId, CandId, Evs, Ants, EvidenciasAFavor).
calcular_metricas_estado(
    compatible,
    _CasoId,
    _CandId,
    _Evs,
    _Ants,
    SoporteComp,
    ReglasComp,
    _ReglasExcl,
    2,
    NumReglasCompat,
    SoporteComp,
    NumSoporte,
    ReglasComp
) :-
    !,
    length(ReglasComp, NumReglasCompat),
    length(SoporteComp, NumSoporte).
calcular_metricas_estado(
    evidencia_insuficiente,
    CasoId,
    CandId,
    Evs,
    Ants,
    _SoporteComp,
    _ReglasComp,
    _ReglasExcl,
    1,
    0,
    EvidenciasParciales,
    NumSoporte,
    []
) :-
    recolectar_respaldo_parcial(CasoId, CandId, Evs, Ants, EvidenciasParciales),
    length(EvidenciasParciales, NumSoporte).

% Recolecta unicamente hallazgos revelados con valor coincidente y dentro de
% ventana temporal de al menos una regla declarada para la candidata.
recolectar_respaldo_parcial(CasoId, CandId, Evs, Ants, HallazgosOrdenados) :-
    findall(
        HallazgoId,
        (
            compatibilidad:regla_compatibilidad_registrada(CasoId, CandId, _ReglaId, EvReq, AntReq, RangoDias),
            (
                hallazgo_evidencia_en_regla(CasoId, EvReq, Evs, RangoDias, HallazgoId)
            ;   hallazgo_antecedente_en_regla(AntReq, Ants, HallazgoId)
            )
        ),
        Brutos
    ),
    list_to_set(Brutos, HallazgosOrdenados).

hallazgo_evidencia_en_regla(CasoId, EvReq, Evs, rango_dias(MinDia, MaxDia), EvId) :-
    member(ev(EvId, ValorReq), EvReq),
    member(ev(EvId, ValorReal), Evs),
    ValorReal == ValorReq,
    compatibilidad:evidencia_cronologia_registrada(CasoId, EvId, DiaInicio),
    DiaInicio >= MinDia,
    DiaInicio =< MaxDia.

hallazgo_antecedente_en_regla(AntReq, Ants, AntId) :-
    member(ant(AntId, ValorReq), AntReq),
    member(ant(AntId, ValorReal), Ants),
    ValorReal == ValorReq.

contar_estados([], 0, 0).
contar_estados([eval_cand(_, Estado, _, _, _, _, _, _, _)|Resto], Abiertas, Compatibles) :-
    contar_estados(Resto, AbiertasR, CompatiblesR),
    (   Estado == descartada
    ->  Abiertas = AbiertasR,
        Compatibles = CompatiblesR
    ;   Abiertas is AbiertasR + 1,
        (   Estado == compatible
        ->  Compatibles is CompatiblesR + 1
        ;   Compatibles = CompatiblesR
        )
    ).

% --- Clasificacion academica y ordenamiento determinista ---

asignar_puntajes([], _TotalAbiertas, []).
asignar_puntajes(
    [eval_cand(CandId, Estado,Peso, NumReglas, NumSoporte, EvsFav, Motivos, ReglasC, ReglasEx)|Resto],
    TotalAbiertas,
    [ranked(CandId, Estado, Peso, NumReglas, NumSoporte, Nivel, Puntaje, EvsFav, Motivos, ReglasC, ReglasEx)|RestoOut]
) :-
    clasificar_nivel_y_puntaje(Estado, NumReglas, NumSoporte, TotalAbiertas, Nivel, Puntaje),
    asignar_puntajes(Resto, TotalAbiertas, RestoOut).

clasificar_nivel_y_puntaje(descartada, _NumReglas, _NumSoporte, _TotalAbiertas, descartada, 0) :-
    !.
clasificar_nivel_y_puntaje(compatible, NumReglas, NumSoporte, TotalAbiertas, alto, Puntaje) :-
    (   NumReglas >= 2
    ;   TotalAbiertas =:= 1
    ),
    !,
    Bruto is 80 + min(9, NumReglas * 2) + min(6, NumSoporte),
    Puntaje is min(95, Bruto).
clasificar_nivel_y_puntaje(compatible, _NumReglas, NumSoporte, _TotalAbiertas, medio, Puntaje) :-
    !,
    Bruto is 55 + min(24, NumSoporte * 4),
    Puntaje is min(79, Bruto).
clasificar_nivel_y_puntaje(evidencia_insuficiente, _NumReglas, 0, _TotalAbiertas, indeterminado, 0) :-
    !.
clasificar_nivel_y_puntaje(evidencia_insuficiente, _NumReglas, NumSoporte, _TotalAbiertas, bajo, Puntaje) :-
    Bruto is 10 + NumSoporte * 8,
    Puntaje is min(45, Bruto).

% Ordenamiento por insercion determinista:
%   1) EstadoPeso descendente (compatible=2 > insuficiente=1 > descartada=0)
%   2) NumReglasCompat descendente
%   3) NumSoporte descendente
%   4) CandId alfabetico ascendente (desempate estable de presentacion)
ordenar_candidatas_determinista([], []).
ordenar_candidatas_determinista([X|Xs], Ordenadas) :-
    ordenar_candidatas_determinista(Xs, Parciales),
    insertar_ordenada(X, Parciales, Ordenadas).

insertar_ordenada(X, [], [X]) :- !.
insertar_ordenada(X, [Y|Ys], [X, Y|Ys]) :-
    precede_en_ranking(X, Y),
    !.
insertar_ordenada(X, [Y|Ys], [Y|Zs]) :-
    insertar_ordenada(X, Ys, Zs).

precede_en_ranking(
    ranked(CandX, _Ex, PesoX, RegX, SopX, _Nx, _Px, _EFx, _Mx, _RCx, _REx),
    ranked(CandY, _Ey, PesoY, RegY, SopY, _Ny, _Py, _EFy, _My, _RCy, _REy)
) :-
    (   PesoX > PesoY
    ->  true
    ;   PesoX =:= PesoY,
        (   RegX > RegY
        ->  true
        ;   RegX =:= RegY,
            (   SopX > SopY
            ->  true
            ;   SopX =:= SopY,
                CandX @< CandY
            )
        )
    ).

extraer_ranking_publico([], []).
extraer_ranking_publico(
    [ranked(CandId, Estado, _Peso, _NumReglas, _NumSoporte, Nivel, Puntaje, EvsFav, Motivos, ReglasC, _RegEx)|Resto],
    [candidata_ranking(CandId, Estado, Nivel, Puntaje, EvsFav, Motivos, ReglasC)|RestoOut]
) :-
    extraer_ranking_publico(Resto, RestoOut).

% --- Resolucion global del diagnostico probable ---

resolver_diagnostico_global(
    Ordenadas,
    0,
    _TotalCompatibles,
    ninguno,
    todas_descartadas,
    indeterminado,
    ReglasActivadas
) :-
    !,
    recolectar_todas_reglas_exclusion(Ordenadas, ReglasExcl),
    list_to_set([r_prob_todas_descartadas|ReglasExcl], ReglasActivadas).

resolver_diagnostico_global(
    Ordenadas,
    _TotalAbiertas,
    0,
    ninguno,
    EstadoDiagnostico,
    NivelProbabilidad,
    ReglasActivadas
) :-
    !,
    recolectar_todas_reglas_exclusion(Ordenadas, ReglasExcl),
    incluir_solo_abiertas(Ordenadas, Abiertas),
    Abiertas = [ranked(_C1, _, _, _, Sop1, _, _, _, _, _, _)|RestoAbiertas],
    clasificar_sin_compatibles(Sop1, RestoAbiertas, ReglasExcl, EstadoDiagnostico, NivelProbabilidad, ReglasActivadas).

resolver_diagnostico_global(
    [Top1|Resto],
    _TotalAbiertas,
    _TotalCompatibles,
    DiagnosticoProbable,
    EstadoDiagnostico,
    NivelProbabilidad,
    ReglasActivadas
) :-
    Top1 = ranked(Cand1, compatible, _Peso1, Reg1, Sop1, Nivel1, _Punt1, _EF1, _M1, ReglasC1, _RE1),
    recolectar_todas_reglas_exclusion([Top1|Resto], ReglasExcl),
    (   hay_empate_compatible(Reg1, Sop1, Resto, ReglasEmpatadas)
    ->  DiagnosticoProbable = ninguno,
        EstadoDiagnostico = empate_clinico,
        NivelProbabilidad = bajo,
        append([r_prob_empate|ReglasC1], ReglasEmpatadas, BaseReglas),
        append(BaseReglas, ReglasExcl, Brutas),
        list_to_set(Brutas, ReglasActivadas)
    ;   DiagnosticoProbable = Cand1,
        EstadoDiagnostico = confirmado_probable,
        NivelProbabilidad = Nivel1,
        append([r_prob_diagnostico_unico|ReglasC1], ReglasExcl, Brutas),
        list_to_set(Brutas, ReglasActivadas)
    ).

clasificar_sin_compatibles(0, _RestoAbiertas, ReglasExcl, evidencia_insuficiente, indeterminado, ReglasActivadas) :-
    !,
    list_to_set([r_prob_evidencia_insuficiente|ReglasExcl], ReglasActivadas).
clasificar_sin_compatibles(
    Sop1,
    [ranked(_C2, _, _, _, Sop2, _, _, _, _, _, _)|_],
    ReglasExcl,
    empate_clinico,
    bajo,
    ReglasActivadas
) :-
    Sop1 > 0,
    Sop2 =:= Sop1,
    !,
    list_to_set([r_prob_empate|ReglasExcl], ReglasActivadas).
clasificar_sin_compatibles(_Sop1, _RestoAbiertas, ReglasExcl, evidencia_insuficiente, bajo, ReglasActivadas) :-
    list_to_set([r_prob_evidencia_insuficiente|ReglasExcl], ReglasActivadas).

hay_empate_compatible(Reg1, Sop1, [ranked(_, compatible, _, Reg2, Sop2, _, _, _, _, ReglasC2, _)|_], ReglasC2) :-
    Reg1 =:= Reg2,
    Sop1 =:= Sop2.

incluir_solo_abiertas([], []).
incluir_solo_abiertas([X|Xs], [X|Ys]) :-
    X = ranked(_, Estado, _, _, _, _, _, _, _, _, _),
    Estado \= descartada,
    !,
    incluir_solo_abiertas(Xs, Ys).
incluir_solo_abiertas([_|Xs], Ys) :-
    incluir_solo_abiertas(Xs, Ys).

recolectar_todas_reglas_exclusion([], []).
recolectar_todas_reglas_exclusion([ranked(_, _, _, _, _, _, _, _, _, _, RegEx)|Resto], Todas) :-
    recolectar_todas_reglas_exclusion(Resto, RestoEx),
    append(RegEx, RestoEx, Brutas),
    list_to_set(Brutas, Todas).

extraer_motivos_y_reglas_excl([], [], []).
extraer_motivos_y_reglas_excl([exclusion(ReglaId, _EvId, Motivo)|Resto], [Motivo|Ms], [ReglaId|Rs]) :-
    extraer_motivos_y_reglas_excl(Resto, Ms, Rs).

extraer_solo_reglas_exclusion([], []).
extraer_solo_reglas_exclusion([exclusion(ReglaId, _EvId, _Motivo)|Resto], [ReglaId|Rs]) :-
    extraer_solo_reglas_exclusion(Resto, Rs).
