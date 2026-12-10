:- module(alarmas, [
    evaluar_alarmas/6,
    regla_alarma_registrada/5,
    evidencia_alarma_registrada/2
]).

:- use_module(library(lists)).
:- use_module('casos/caso_fiebre').
:- use_module('casos/caso_respiratorio').
:- use_module('casos/caso_digestivo').

:- multifile
    regla_alarma_registrada/5,
    evidencia_alarma_registrada/2.

/** <module> Alarmas, referencia prioritaria y complicaciones (#24).

Una alarma se activa solo con una evidencia revelada en `positivo` que el caso
marca con `es_alarma = true`. Si el caso define una regla `r_alarm_*` para esa
evidencia, la alarma usa esa regla y sus complicaciones; si no, usa la regla
generica `r_alarm_ref_prioritaria` sin complicaciones.

Salidas de `evaluar_alarmas/6`:
  - `RequiereReferencia`: `si` o `no`.
  - `AlarmasActivas`: lista ordenada de `alarma(EvidenciaId, ReglaId)`, la
    entrada de `farmacia:recomendar_tratamiento/9`.
  - `Complicaciones`: lista ordenada de
    `complicacion(ComplicacionId, CandidataId, ReglaId)`.
*/

% regla_alarma_registrada(CasoId, ReglaId, EvidenciaId, CandidataId, Complicaciones)

% Caso 1: Fiebre y dolor de cuerpo
regla_alarma_registrada(caso_fiebre_01, ReglaId, EvId, CandidataId, Complicaciones) :-
    caso_fiebre:criterio_alarma_f(caso_fiebre_01, ReglaId, EvId, CandidataId, Complicaciones).

evidencia_alarma_registrada(caso_fiebre_01, EvId) :-
    caso_fiebre:evidencia_caso_f(caso_fiebre_01, EvId, _Tipo, _Res, _Val, _Uni, _Dia, true).

% Caso 2: Malestar digestivo
regla_alarma_registrada(caso_digestivo_01, ReglaId, EvId, CandidataId, Complicaciones) :-
    caso_digestivo:criterio_alarma_d(caso_digestivo_01, ReglaId, EvId, CandidataId, Complicaciones).

evidencia_alarma_registrada(caso_digestivo_01, EvId) :-
    caso_digestivo:evidencia_caso_d(caso_digestivo_01, EvId, _Tipo, _Res, _Val, _Uni, _Dia, true).

% Caso 3: Problema respiratorio
regla_alarma_registrada(caso_respiratorio_01, ReglaId, EvId, CandidataId, Complicaciones) :-
    caso_respiratorio:criterio_alarma_r(caso_respiratorio_01, ReglaId, EvId, CandidataId, Complicaciones).

evidencia_alarma_registrada(caso_respiratorio_01, EvId) :-
    caso_respiratorio:evidencia_caso_r(caso_respiratorio_01, EvId, _Tipo, _Res, _Val, _Uni, _Dia, true).

% Casos creados desde administracion: hechos db_evidencia/9 cargados por FastAPI.
evidencia_alarma_registrada(CasoId, EvId) :-
    current_predicate(user:db_evidencia/9),
    user:db_evidencia(CasoId, EvId, _Tipo, _Res, _Val, _Uni, _Dia, _Orden, true).

%! evaluar_alarmas(+CasoId, +SesionId, +EvidenciasReveladas, -RequiereReferencia, -AlarmasActivas, -Complicaciones) is semidet.
%
%  Falla solo si los argumentos de entrada no son atomos o lista.
%  Acepta evidencias `ev(Id, Valor)` y `ev(Id, Valor, Dia)`.
evaluar_alarmas(CasoId, SesionId, EvidenciasReveladas, RequiereReferencia, AlarmasActivas, Complicaciones) :-
    atom(CasoId),
    atom(SesionId),
    is_list(EvidenciasReveladas),
    findall(
        EvId,
        (   evidencia_alarma_registrada(CasoId, EvId),
            revelada_positiva(EvId, EvidenciasReveladas)
        ),
        EvsBrutas
    ),
    sort(EvsBrutas, EvsAlarma),
    findall(Alarma-Comps, (member(EvId, EvsAlarma), alarma_de_evidencia(CasoId, EvId, Alarma, Comps)), Pares),
    pairs_keys_values(Pares, AlarmasBrutas, CompsAnidadas),
    sort(AlarmasBrutas, AlarmasActivas),
    append(CompsAnidadas, CompsPlanas),
    sort(CompsPlanas, Complicaciones),
    (   AlarmasActivas == []
    ->  RequiereReferencia = no
    ;   RequiereReferencia = si
    ).

revelada_positiva(EvId, EvidenciasReveladas) :-
    (   memberchk(ev(EvId, Valor), EvidenciasReveladas)
    ;   memberchk(ev(EvId, Valor, _Dia), EvidenciasReveladas)
    ),
    Valor == positivo,
    !.

% Regla especifica del caso; si no existe, referencia prioritaria generica.
alarma_de_evidencia(CasoId, EvId, alarma(EvId, ReglaId), Comps) :-
    regla_alarma_registrada(CasoId, ReglaId, EvId, CandidataId, ComplicacionIds),
    findall(complicacion(C, CandidataId, ReglaId), member(C, ComplicacionIds), Comps).
alarma_de_evidencia(CasoId, EvId, alarma(EvId, r_alarm_ref_prioritaria), []) :-
    \+ regla_alarma_registrada(CasoId, _, EvId, _, _).
