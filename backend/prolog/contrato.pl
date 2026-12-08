:- module(contrato, [
    ping_motor/1,
    evaluar_candidata/7
]).

:- use_module(library(lists)).

/** <module> Contrato base Python-Prolog para Logic Detective (M1, #3 y #5).

Implementa la verificacion de disponibilidad (`ping_motor/1`) y la evaluacion
aislada por sesion (`evaluar_candidata/7`) usando exclusivamente las evidencias
reveladas recibidas como argumento desde FastAPI/PySwip.
*/

%! ping_motor(-Estado) is det.
%
%  Verifica que el modulo base de Prolog esta cargado y listo para consultas.
ping_motor(ok_logic_detective).

% --- Catalogo ficticio minimo del contrato (alineado con docs/ejemplos/caso_contrato_ejemplo.json) ---

caso_definido(caso_demo).

candidata_caso(caso_demo, enf_demo_a).
candidata_caso(caso_demo, enf_demo_b).
candidata_caso(caso_demo, enf_demo_c).
candidata_caso(caso_demo, enf_demo_d).

% Evidencias definidas en el caso (solo referencia estatica del caso;
% evaluar_candidata/7 nunca las lee si no fueron reveladas en la sesion).
evidencia_definida_caso(caso_demo, ev_fiebre, positivo).
evidencia_definida_caso(caso_demo, ev_dolor_retroocular, positivo).
evidencia_definida_caso(caso_demo, ev_prueba_descarte, negativo).
evidencia_definida_caso(caso_demo, ev_sangrado_mucosas, negativo).

% Reglas de exclusion: tienen precedencia sobre la compatibilidad.
regla_exclusion(
    caso_demo,
    enf_demo_a,
    ev_prueba_descarte,
    negativo,
    r_demo_excl_a,
    criterio_exclusion_ev_prueba_descarte
).

% Reglas de criterios minimos para compatibilidad.
criterios_minimos(
    caso_demo,
    enf_demo_a,
    [ev(ev_fiebre, positivo), ev(ev_dolor_retroocular, positivo)],
    r_demo_comp_a,
    cumple_criterios_minimos
).

criterios_minimos(
    caso_demo,
    enf_demo_b,
    [ev(ev_fiebre, positivo), ev(ev_prueba_descarte, positivo)],
    r_demo_comp_b,
    cumple_criterios_minimos
).

%! evaluar_candidata(+CasoId, +SesionId, +CandidataId, +EvidenciasReveladas, -Estado, -ReglaId, -Motivo) is det.
%
%  Evalua una candidata clinica usando unicamente `EvidenciasReveladas`
%  (lista de terminos `ev(IdEvidencia, Valor)`). No consulta evidencias ocultas
%  ni mantiene estado mutable compartido entre sesiones.
evaluar_candidata(CasoId, SesionId, CandidataId, EvidenciasReveladas, Estado, ReglaId, Motivo) :-
    atom(CasoId),
    atom(SesionId),
    atom(CandidataId),
    is_list(EvidenciasReveladas),
    candidata_caso(CasoId, CandidataId),
    !,
    evaluar_por_precedencia(CasoId, CandidataId, EvidenciasReveladas, Estado, ReglaId, Motivo).
evaluar_candidata(_CasoId, _SesionId, _CandidataId, _EvidenciasReveladas,
                  evidencia_insuficiente, r_demo_no_definida, candidata_o_caso_no_registrado).

% Precedencia 1: exclusion explicita activada por evidencia revelada.
evaluar_por_precedencia(CasoId, CandidataId, EvidenciasReveladas, descartada, ReglaId, Motivo) :-
    regla_exclusion(CasoId, CandidataId, EvId, ValorExclusion, ReglaId, Motivo),
    evidencia_revelada_con_valor(EvId, ValorExclusion, EvidenciasReveladas),
    !.
% Precedencia 2: criterios minimos completos en evidencias reveladas.
evaluar_por_precedencia(CasoId, CandidataId, EvidenciasReveladas, compatible, ReglaId, Motivo) :-
    criterios_minimos(CasoId, CandidataId, Requeridos, ReglaId, Motivo),
    todos_criterios_cumplidos(Requeridos, EvidenciasReveladas),
    !.
% Precedencia 3a: sesion sin ninguna evidencia revelada.
evaluar_por_precedencia(_CasoId, _CandidataId, [], evidencia_insuficiente, r_demo_insuf, faltan_evidencias_reveladas) :-
    !.
% Precedencia 3b: evidencia revelada parcial, inconclusa, negativa no excluyente o desconocida.
evaluar_por_precedencia(_CasoId, _CandidataId, EvidenciasReveladas, evidencia_insuficiente, r_demo_insuf, criterios_minimos_incompletos) :-
    EvidenciasReveladas \= [].

evidencia_revelada_con_valor(EvId, ValorEsperado, EvidenciasReveladas) :-
    member(ev(EvId, ValorReal), EvidenciasReveladas),
    ValorReal == ValorEsperado.

% Verificacion recursiva de todos los criterios minimos requeridos.
todos_criterios_cumplidos([], _EvidenciasReveladas).
todos_criterios_cumplidos([ev(EvId, ValorEsperado)|Resto], EvidenciasReveladas) :-
    evidencia_revelada_con_valor(EvId, ValorEsperado, EvidenciasReveladas),
    todos_criterios_cumplidos(Resto, EvidenciasReveladas).
