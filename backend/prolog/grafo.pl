:- module(grafo, [
    construir_grafo_sesion/8,
    construir_grafo_sesion_completo/10
]).

:- use_module(library(lists)).
:- use_module('compatibilidad').
:- use_module('diagnostico').
:- use_module('alarmas').
:- use_module('catalogo_farmacia').
:- use_module('farmacia').

/** <module> Construccion declarativa del grafo clinico enfermedad-sintoma-medicamento (#44).

Calcula nodos y aristas de forma 100 % determinista y sin estado mutable a partir de:
  - Las evidencias y antecedentes revelados en la sesion (`EvidenciasReveladas`).
  - Las reglas de compatibilidad, exclusion y alarmas (`compatibilidad.pl`, `alarmas.pl`).
  - Las recomendaciones, descartes y alternativas seguras (`farmacia.pl`).

Representacion estable:
  - Nodo: `nodo(Id, Tipo, Subtipo)` con `Tipo` en `{enfermedad, sintoma, medicamento}`.
  - Enlace: `enlace(OrigenId, DestinoId, TipoRelacion, ReglaId)`.
*/

%! construir_grafo_sesion(+CasoId, +EvidenciasReveladas, +Candidatas, +PacienteCtx, +AlarmasActivas, +IncluirFarmacia, -Nodos, -Enlaces) is det.
%
%  Construye el grafo visible de una sesion considerando unicamente
%  `EvidenciasReveladas` (y farmacia solo cuando `IncluirFarmacia == true`).
construir_grafo_sesion(
    CasoId,
    EvidenciasReveladas,
    Candidatas,
    PacienteCtx,
    AlarmasActivas,
    IncluirFarmacia,
    Nodos,
    Enlaces
) :-
    construir_grafo_sesion_completo(
        CasoId,
        EvidenciasReveladas,
        [],
        Candidatas,
        PacienteCtx,
        AlarmasActivas,
        ninguno,
        IncluirFarmacia,
        Nodos,
        Enlaces
    ).

%! construir_grafo_sesion_completo(+CasoId, +EvidenciasReveladas, +AntecedentesRevelados, +Candidatas, +PacienteCtx, +AlarmasActivas, +DiagObjetivo, +IncluirFarmacia, -Nodos, -Enlaces) is det.
construir_grafo_sesion_completo(
    CasoId,
    EvidenciasReveladas,
    AntecedentesRevelados,
    Candidatas,
    PacienteCtx,
    AlarmasActivas,
    DiagObjetivo,
    IncluirFarmacia,
    Nodos,
    Enlaces
) :-
    atom(CasoId),
    is_list(EvidenciasReveladas),
    is_list(AntecedentesRevelados),
    is_list(Candidatas),
    is_list(AlarmasActivas),
    normalizar_evidencias(EvidenciasReveladas, EvsNorm),
    determinar_candidatas(CasoId, Candidatas, CandsActivas),
    (   EvsNorm == [],
        IncluirFarmacia \== true
    ->  Nodos = [],
        Enlaces = []
    ;   diagnostico:evaluar_diagnostico(
            CasoId,
            grafo_sesion,
            EvsNorm,
            AntecedentesRevelados,
            DiagProbable,
            _EstadoDiag,
            _NivelProb,
            Ranking,
            _ReglasGlobales
        ),
        alarmas:evaluar_alarmas(
            CasoId,
            grafo_sesion,
            EvsNorm,
            _ReqRef,
            AlarmasEval,
            _CompsEval
        ),
        combinar_alarmas(AlarmasActivas, AlarmasEval, AlarmasTotales),
        enlaces_sintoma_enfermedad(
            CasoId,
            EvsNorm,
            CandsActivas,
            Ranking,
            AlarmasTotales,
            EnlacesClinicos
        ),
        resolver_diagnostico_farmacia(
            DiagProbable,
            DiagObjetivo,
            CandsActivas,
            DiagFarmacia
        ),
        (   IncluirFarmacia == true,
            DiagFarmacia \== ninguno
        ->  enlaces_farmacia(
                CasoId,
                DiagFarmacia,
                PacienteCtx,
                AlarmasTotales,
                EnlacesFarmacia,
                RolesMed
            )
        ;   EnlacesFarmacia = [],
            RolesMed = []
        ),
        append(EnlacesClinicos, EnlacesFarmacia, EnlacesBrutos),
        sort(EnlacesBrutos, Enlaces),
        extraer_extremos(Enlaces, Extremos),
        construir_nodos_referenciados(
            Extremos,
            EvsNorm,
            CandsActivas,
            Ranking,
            DiagProbable,
            DiagFarmacia,
            AlarmasTotales,
            RolesMed,
            Nodos
        )
    ),
    !.
construir_grafo_sesion_completo(
    _CasoId,
    _Evs,
    _Ants,
    _Cands,
    _PacienteCtx,
    _Alarmas,
    _DiagObj,
    _IncluirFarm,
    [],
    []
).

normalizar_evidencias([], []).
normalizar_evidencias([ev(EvId, Valor)|Resto], [ev(EvId, Valor)|Norm]) :-
    atom(EvId),
    atom(Valor),
    !,
    normalizar_evidencias(Resto, Norm).
normalizar_evidencias([ev(EvId, Valor, _Dia)|Resto], [ev(EvId, Valor)|Norm]) :-
    atom(EvId),
    atom(Valor),
    !,
    normalizar_evidencias(Resto, Norm).
normalizar_evidencias([_|Resto], Norm) :-
    normalizar_evidencias(Resto, Norm).

determinar_candidatas(_CasoId, Candidatas, CandsOrdenadas) :-
    Candidatas \= [],
    !,
    sort(Candidatas, CandsOrdenadas).
determinar_candidatas(CasoId, [], CandsOrdenadas) :-
    findall(C, compatibilidad:candidata_registrada(CasoId, C), Brutas),
    sort(Brutas, CandsOrdenadas).

combinar_alarmas(A1, A2, Combinadas) :-
    append(A1, A2, Brutas),
    sort(Brutas, Combinadas).

resolver_diagnostico_farmacia(DiagProbable, _DiagObj, Cands, DiagProbable) :-
    DiagProbable \== ninguno,
    memberchk(DiagProbable, Cands),
    !.
resolver_diagnostico_farmacia(ninguno, DiagObj, Cands, DiagObj) :-
    atom(DiagObj),
    DiagObj \== ninguno,
    memberchk(DiagObj, Cands),
    !.
resolver_diagnostico_farmacia(_, _, _, ninguno).

enlaces_sintoma_enfermedad(CasoId, EvsNorm, Cands, Ranking, AlarmasTotales, Enlaces) :-
    findall(
        enlace(EvId, CandId, apoya_diagnostico, ReglaId),
        (
            member(CandId, Cands),
            compatibilidad:regla_compatibilidad_registrada(CasoId, CandId, ReglaId, EvReqs, _AntReqs, _Rango),
            member(ev(EvId, ValorReq), EvReqs),
            member(ev(EvId, ValorReal), EvsNorm),
            ValorReal == ValorReq
        ),
        Apoyos
    ),
    findall(
        enlace(EvId, CandId, descarta_diagnostico, ReglaId),
        (
            member(CandId, Cands),
            compatibilidad:regla_exclusion_registrada(CasoId, CandId, ReglaId, EvId, ValorExcl, _Motivo),
            member(ev(EvId, ValorReal), EvsNorm),
            ValorReal == ValorExcl
        ),
        Descartes
    ),
    findall(
        enlace(EvId, CandId, alarma_clinica, ReglaId),
        (
            member(alarma(EvId, ReglaId), AlarmasTotales),
            member(ev(EvId, positivo), EvsNorm),
            candidata_destino_alarma(CasoId, ReglaId, EvId, Cands, Ranking, CandId)
        ),
        AlarmasEnlaces
    ),
    append(Apoyos, Descartes, Tmp),
    append(Tmp, AlarmasEnlaces, Enlaces).

candidata_destino_alarma(CasoId, ReglaId, EvId, Cands, _Ranking, CandId) :-
    alarmas:regla_alarma_registrada(CasoId, ReglaId, EvId, CandId, _),
    memberchk(CandId, Cands),
    !.
candidata_destino_alarma(CasoId, ReglaId, EvId, Cands, Ranking, CandId) :-
    \+ (
        alarmas:regla_alarma_registrada(CasoId, ReglaId, EvId, CandEsp, _),
        memberchk(CandEsp, Cands)
    ),
    (   findall(
            C,
            (
                member(candidata_ranking(C, Est, _, _, _, _, _), Ranking),
                Est \== descartada,
                memberchk(C, Cands)
            ),
            Abiertas
        ),
        Abiertas \= []
    ->  member(CandId, Abiertas)
    ;   member(CandId, Cands)
    ).

enlaces_farmacia(CasoId, DiagEvaluado, PacienteCtx, AlarmasTotales, Enlaces, RolesMed) :-
    PacienteCtx = paciente(_Edad, _Peso, _Emb, _Alerg, _Cron, _Meds),
    !,
    farmacia:recomendar_tratamiento(
        CasoId,
        grafo_sesion,
        DiagEvaluado,
        PacienteCtx,
        AlarmasTotales,
        _EstadoFarmacia,
        Recomendados,
        Descartados,
        Alternativas
    ),
    findall(
        enlace(DiagEvaluado, MedId, tratamiento_recomendado, ReglaId),
        member(recomendado(MedId, _Principio, _Via, ReglaId), Recomendados),
        RecEdges
    ),
    findall(
        enlace(DiagEvaluado, MedId, tratamiento_descartado, ReglaId),
        (
            member(descartado(MedId, _Cat, _Dato, ReglaId), Descartados),
            MedId \== referencia_medica
        ),
        DescEdges
    ),
    findall(
        enlace(Orig, Dest, alternativa_terapeutica, ReglaId),
        (
            member(alternativa(MedAlt, _, MedDesc, ReglaId), Alternativas),
            (   MedDesc \== ninguno,
                member(descartado(MedDesc, _, _, _), Descartados)
            ->  Orig = MedAlt,
                Dest = MedDesc
            ;   Orig = DiagEvaluado,
                Dest = MedAlt
            )
        ),
        AltEdges
    ),
    findall(
        enlace(DiagEvaluado, MedAlt, alternativa_terapeutica, ReglaId),
        (
            member(alternativa(MedAlt, _, _MedDesc, ReglaId), Alternativas),
            \+ member(recomendado(MedAlt, _, _, _), Recomendados)
        ),
        AltDiagEdges
    ),
    findall(med_rol(MedId, recomendado), member(recomendado(MedId, _, _, _), Recomendados), RolesRec),
    findall(
        med_rol(MedAlt, alternativa),
        (
            member(alternativa(MedAlt, _, _, _), Alternativas),
            \+ member(recomendado(MedAlt, _, _, _), Recomendados)
        ),
        RolesAlt
    ),
    findall(
        med_rol(MedId, descartado),
        (
            member(descartado(MedId, _, _, _), Descartados),
            MedId \== referencia_medica
        ),
        RolesDesc
    ),
    append(RecEdges, DescEdges, F1),
    append(AltEdges, AltDiagEdges, F2),
    append(F1, F2, Enlaces),
    append(RolesRec, RolesAlt, R1),
    append(R1, RolesDesc, RolesMed).
enlaces_farmacia(_CasoId, _Diag, _Ctx, _Alarmas, [], []).

extraer_extremos(Enlaces, Extremos) :-
    findall(Id, (member(enlace(O, D, _, _), Enlaces), (Id = O ; Id = D)), Brutos),
    sort(Brutos, Extremos).

construir_nodos_referenciados([], _Evs, _Cands, _Ranking, _DiagProb, _DiagFarm, _Alarmas, _RolesMed, []).
construir_nodos_referenciados([Id|Resto], EvsNorm, Cands, Ranking, DiagProb, DiagFarm, Alarmas, RolesMed, [Nodo|Nodos]) :-
    construir_nodo(Id, EvsNorm, Cands, Ranking, DiagProb, DiagFarm, Alarmas, RolesMed, Nodo),
    construir_nodos_referenciados(Resto, EvsNorm, Cands, Ranking, DiagProb, DiagFarm, Alarmas, RolesMed, Nodos).

construir_nodo(Id, EvsNorm, _Cands, _Ranking, _DiagProb, _DiagFarm, Alarmas, _RolesMed, nodo(Id, sintoma, Subtipo)) :-
    memberchk(ev(Id, _), EvsNorm),
    !,
    (   memberchk(alarma(Id, _), Alarmas)
    ->  Subtipo = alarma
    ;   Subtipo = revelado
    ).
construir_nodo(Id, _EvsNorm, Cands, Ranking, DiagProb, DiagFarm, _Alarmas, _RolesMed, nodo(Id, enfermedad, Subtipo)) :-
    memberchk(Id, Cands),
    !,
    (   (Id == DiagProb ; Id == DiagFarm)
    ->  Subtipo = probable
    ;   memberchk(candidata_ranking(Id, Est, _, _, _, _, _), Ranking)
    ->  Subtipo = Est
    ;   Subtipo = evaluada
    ).
construir_nodo(Id, _EvsNorm, _Cands, _Ranking, _DiagProb, _DiagFarm, _Alarmas, RolesMed, nodo(Id, medicamento, Subtipo)) :-
    (   memberchk(med_rol(Id, Subtipo), RolesMed)
    ->  true
    ;   Subtipo = catalogo
    ).
