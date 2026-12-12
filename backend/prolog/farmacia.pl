:- module(farmacia, [
    recomendar_tratamiento/9,
    resumen_recomendacion_informe/5,
    candidatos_por_diagnostico/2,
    evaluar_filtros_medicamento/4,
    filtrar_medicamentos_diagnostico/5,
    filtro_alergia/3,
    filtro_contraindicacion/4,
    filtro_edad/3,
    filtro_embarazo/3,
    filtro_interaccion/3
]).

:- use_module(library(lists)).
:- use_module('catalogo_farmacia').
:- use_module('farmacia_filtros').

/** <module> Motor de recomendacion segura, alternativas y referencia prioritaria (M3, #22).

Implementa `recomendar_tratamiento/9` segun el contrato Python-Prolog (#3) y la
matriz de pruebas (#8, U11, Q02, Q03, Q07, Q09), sin estado mutable por sesion:
  - Evalua los 5 filtros independientes (`farmacia_filtros.pl`).
  - Prioriza `AlarmasActivas` activando `referencia_prioritaria` e indicacion
    explicita de referir a atencion medica.
  - Cuando existe un descarte clinico y sobreviven opciones seguras con otro
    `principio_activo` que superan exactamente los mismos 5 filtros, propone
    `alternativa_recomendada` en `Alternativas`.
  - Si ninguna opcion segura sobrevive por datos faltantes en `desconocido`,
    responde `datos_insuficientes`; si todas quedan descartadas por seguridad
    clinica, responde `sin_opcion_segura`.
*/

%! recomendar_tratamiento(+CasoId, +SesionId, +DiagnosticoId, +PacienteCtx, +AlarmasActivas, -EstadoFarmacia, -Recomendados, -Descartados, -Alternativas) is det.
%
%  Determina el estado terapeutico, medicamentos recomendados, descartes
%  justificados y alternativas seguras con otro principio activo.
recomendar_tratamiento(
    CasoId,
    SesionId,
    DiagnosticoId,
    PacienteCtx,
    AlarmasActivas,
    EstadoFarmacia,
    Recomendados,
    Descartados,
    Alternativas
) :-
    atom(CasoId),
    atom(SesionId),
    atom(DiagnosticoId),
    PacienteCtx = paciente(_Edad, _Peso, _Emb, _Alerg, _Cron, _Meds),
    is_list(AlarmasActivas),
    candidatos_por_diagnostico(DiagnosticoId, Candidatos),
    Candidatos \= [],
    !,
    filtrar_medicamentos_diagnostico(
        DiagnosticoId,
        PacienteCtx,
        Aptos,
        DescartadosFiltros,
        TienePendientePorDato
    ),
    resolver_salida_farmacia(
        AlarmasActivas,
        Aptos,
        DescartadosFiltros,
        TienePendientePorDato,
        EstadoFarmacia,
        Recomendados,
        Descartados,
        Alternativas
    ).
recomendar_tratamiento(
    _CasoId,
    _SesionId,
    _DiagnosticoId,
    _PacienteCtx,
    AlarmasActivas,
    EstadoFarmacia,
    [],
    Descartados,
    []
) :-
    (   is_list(AlarmasActivas),
        AlarmasActivas \= []
    ->  EstadoFarmacia = referencia_prioritaria,
        generar_descartes_alarma_general(AlarmasActivas, Descartados)
    ;   EstadoFarmacia = sin_opcion_segura,
        Descartados = []
    ).

% Prioridad 1: signos de alarma activos -> referencia medica prioritaria.
resolver_salida_farmacia(
    AlarmasActivas,
    Aptos,
    DescartadosFiltros,
    _TienePendiente,
    referencia_prioritaria,
    [],
    DescartadosTotales,
    []
) :-
    AlarmasActivas \= [],
    !,
    generar_descartes_por_alarma(Aptos, AlarmasActivas, DescartesAlarma),
    append(DescartadosFiltros, DescartesAlarma, Brutos),
    list_to_set(Brutos, DescartadosTotales).

% Prioridad 2a: ninguna opcion segura por falta de datos criticos (edad/embarazo).
resolver_salida_farmacia(
    [],
    [],
    DescartadosFiltros,
    true,
    datos_insuficientes,
    [],
    DescartadosFiltros,
    []
) :-
    !.

% Prioridad 2b: ninguna opcion segura por exclusiones clinicas definitivas.
resolver_salida_farmacia(
    [],
    [],
    DescartadosFiltros,
    false,
    sin_opcion_segura,
    [],
    DescartadosFiltros,
    []
) :-
    !.

% Prioridad 3: al menos una opcion segura supera los 5 filtros.
resolver_salida_farmacia(
    [],
    Aptos,
    DescartadosFiltros,
    _TienePendiente,
    EstadoFarmacia,
    Recomendados,
    DescartadosFiltros,
    Alternativas
) :-
    Aptos \= [],
    construir_recomendados(Aptos, Recomendados),
    construir_alternativas(Aptos, DescartadosFiltros, Alternativas),
    (   Alternativas \= []
    ->  EstadoFarmacia = alternativa_recomendada
    ;   hay_descarte_clinico(DescartadosFiltros)
    ->  EstadoFarmacia = alternativa_recomendada
    ;   EstadoFarmacia = recomendado
    ).

%! resumen_recomendacion_informe(+EstadoFarmacia, +Recomendados, +Descartados, +Alternativas, -IndicacionFinal) is det.
%
%  Produce un atomo resumido y estable para apoyar la presentacion del informe
%  final (#29) sin alterar los terminos estructurados principales.
resumen_recomendacion_informe(referencia_prioritaria, _Rec, _Desc, _Alt, referir_a_medico_de_inmediato_por_alarma) :- !.
resumen_recomendacion_informe(sin_opcion_segura, _Rec, _Desc, _Alt, referir_a_medico_sin_opcion_segura_en_catalogo) :- !.
resumen_recomendacion_informe(datos_insuficientes, _Rec, _Desc, _Alt, completar_edad_o_embarazo_antes_de_recomendar) :- !.
resumen_recomendacion_informe(alternativa_recomendada, _Rec, _Desc, _Alt, alternativa_con_otro_principio_activo_segura) :- !.
resumen_recomendacion_informe(recomendado, _Rec, _Desc, _Alt, opciones_terapeuticas_seguras_disponibles) :- !.
resumen_recomendacion_informe(_Estado, _Rec, _Desc, _Alt, revision_clinica_requerida).

% --- Auxiliares internos deterministas ---

generar_descartes_alarma_general([], []).
generar_descartes_alarma_general([alarma(EvId, _ReglaAlarma)|Resto], [descartado(referencia_medica, alarma, EvId, r_farm_ref_alarma)|RestoDesc]) :-
    !,
    generar_descartes_alarma_general(Resto, RestoDesc).
generar_descartes_alarma_general([_Otra|Resto], RestoDesc) :-
    generar_descartes_alarma_general(Resto, RestoDesc).

generar_descartes_por_alarma([], _Alarmas, []).
generar_descartes_por_alarma([MedId|Resto], AlarmasActivas, DescartesTotales) :-
    descartes_alarma_med(AlarmasActivas, MedId, DescartesMed),
    generar_descartes_por_alarma(Resto, AlarmasActivas, DescartesResto),
    append(DescartesMed, DescartesResto, DescartesTotales).

descartes_alarma_med([], _MedId, []).
descartes_alarma_med([alarma(EvId, _ReglaAlarma)|Resto], MedId, [descartado(MedId, alarma, EvId, r_farm_ref_alarma)|Rs]) :-
    !,
    descartes_alarma_med(Resto, MedId, Rs).
descartes_alarma_med([_Otra|Resto], MedId, Rs) :-
    descartes_alarma_med(Resto, MedId, Rs).

construir_recomendados([], []).
construir_recomendados([MedId|Resto], [recomendado(MedId, Principio, Via, r_farm_rec_segura)|RestoRec]) :-
    catalogo_farmacia:medicamento_catalogo(MedId, _N, Principio, _C, _Pres, Via, true),
    construir_recomendados(Resto, RestoRec).

construir_alternativas(Aptos, DescartadosFiltros, Alternativas) :-
    principios_con_descarte_clinico(DescartadosFiltros, PrincipiosBloqueados),
    findall(
        alternativa(MedAlt, PrincipioAlt, MedDesc, ReglaAlt),
        (
            member(descartado(MedDesc, Categoria, _Dato, _ReglaDesc), DescartadosFiltros),
            memberchk(Categoria, [alergia, contraindicacion, embarazo, interaccion]),
            catalogo_farmacia:medicamento_catalogo(MedDesc, _ND, PrincipioDesc, ClaseDesc, _PD, _VD, _AD),
            member(MedAlt, Aptos),
            catalogo_farmacia:medicamento_catalogo(MedAlt, _NA, PrincipioAlt, ClaseAlt, _PA, _VA, true),
            PrincipioAlt \= PrincipioDesc,
            reemplazo_terapeuticamente_compatible(ClaseDesc, ClaseAlt),
            \+ memberchk(PrincipioAlt, PrincipiosBloqueados),
            atom_concat(r_farm_alt_, PrincipioAlt, ReglaAlt)
        ),
        Brutas
    ),
    list_to_set(Brutas, Alternativas).

% El catalogo incluye medicamentos sintomaticos como indicados para varias
% enfermedades. No deben reemplazar un tratamiento antibacteriano descartado.
% Se clasifican usando las clases farmacologicas ya persistidas en el catalogo.
reemplazo_terapeuticamente_compatible(ClaseDesc, ClaseAlt) :-
    (   clase_antibacteriana(ClaseDesc)
    ->  clase_antibacteriana(ClaseAlt)
    ;   true
    ).

clase_antibacteriana(penicilina).
clase_antibacteriana(macrolidos).
clase_antibacteriana(tetraciclina).

principios_con_descarte_clinico(Descartados, Principios) :-
    findall(
        Principio,
        (
            member(descartado(MedId, Cat, _Dato, _Regla), Descartados),
            memberchk(Cat, [alergia, contraindicacion, embarazo, interaccion]),
            catalogo_farmacia:medicamento_catalogo(MedId, _N, Principio, _C, _P, _V, _A)
        ),
        Brutos
    ),
    list_to_set(Brutos, Principios).

hay_descarte_clinico(Descartados) :-
    member(descartado(_MedId, Cat, _Dato, _Regla), Descartados),
    memberchk(Cat, [alergia, contraindicacion, embarazo, interaccion]),
    !.
