:- module(explicacion_pistas, [
    explicar_conclusion/8,
    sugerir_pista/10,
    sugerir_pista/11
]).

:- use_module(library(lists)).
:- use_module('contrato').
:- use_module('compatibilidad').
:- use_module('casos/caso_fiebre').
:- use_module('casos/caso_respiratorio').
:- use_module('casos/caso_digestivo').

/** <module> Explicaciones trazables y pistas de acción básica (#18).

Cada consulta recibe su propio contexto revelado. Los catálogos del caso solo
se consultan para escoger un objetivo pendiente; nunca se devuelve su valor.
*/

%! explicar_conclusion(+CasoId, +SesionId, +CandidataId, +EvidenciasReveladas,
%!                      +AntecedentesRevelados, -ResumenMotivo,
%!                      -ReglasActivadas, -EvidenciasClave) is det.
explicar_conclusion(
    CasoId,
    SesionId,
    CandidataId,
    EvidenciasReveladas,
    AntecedentesRevelados,
    ResumenMotivo,
    ReglasActivadas,
    EvidenciasClave
) :-
    evaluar_estado_candidata(
        CasoId,
        SesionId,
        CandidataId,
        EvidenciasReveladas,
        AntecedentesRevelados,
        Estado,
        Motivo,
        ReglasActivadas,
        SoporteBruto,
        CriteriosCumplidos
    ),
    filtrar_soporte_revelado(SoporteBruto, EvidenciasReveladas, EvidenciasClave),
    resumen_estado(
        Estado,
        Motivo,
        CriteriosCumplidos,
        ReglasActivadas,
        SoporteBruto,
        EvidenciasReveladas,
        AntecedentesRevelados,
        ResumenMotivo
    ).

evaluar_estado_candidata(
    caso_demo, SesionId, CandidataId, Evs, Ants,
    Estado, Motivo, Reglas, Soporte, Cumplidos
) :-
    contrato:evaluar_candidata(
        caso_demo, SesionId, CandidataId, Evs, EstadoDemo, ReglaDemo, Motivo
    ),
    (   EstadoDemo == descartada
    ->  Estado = descartada,
        Reglas = [ReglaDemo],
        evidencia_que_activa_exclusion(caso_demo, CandidataId, Evs, Soporte),
        Cumplidos = []
    ;   compatibilidad:evaluar_compatibilidad_detalle(
            caso_demo, SesionId, CandidataId, Evs, Ants,
            Estado, Cumplidos, _Faltantes, Soporte, Reglas
        )
    ),
    !.
evaluar_estado_candidata(
    CasoId, SesionId, CandidataId, Evs, Ants,
    descartada, MotivoProg, ReglasProg, EvidenciaExclusion, []
) :-
    estado_progresivo(CasoId, SesionId, CandidataId, Evs, Ants,
                      descartada, ReglasProg, MotivoProg),
    !,
    evidencia_que_activa_exclusion(CasoId, CandidataId, Evs, EvidenciaExclusion).
evaluar_estado_candidata(
    CasoId, SesionId, CandidataId, Evs, Ants,
    EstadoComp, Motivo, ReglasComp, SoporteComp, Cumplidos
) :-
    compatibilidad:evaluar_compatibilidad_detalle(
        CasoId, SesionId, CandidataId, Evs, Ants,
        EstadoComp, Cumplidos, _Faltantes, SoporteComp, ReglasComp
    ),
    (   motivo_progresivo(CasoId, SesionId, CandidataId, Evs, Ants, MotivoProg)
    ->  Motivo = MotivoProg
    ;   motivo_compatibilidad(EstadoComp, Motivo)
    ),
    !.

estado_progresivo(caso_fiebre_01, SesionId, CandidataId, Evs, Ants,
                  Estado, Reglas, Motivo) :-
    caso_fiebre:evaluar_progresivo_fiebre(
        SesionId, CandidataId, Evs, Ants, Estado, Reglas, Motivo
    ).
estado_progresivo(caso_respiratorio_01, SesionId, CandidataId, Evs, Ants,
                  Estado, Reglas, Motivo) :-
    caso_respiratorio:evaluar_progresivo_respiratorio(
        SesionId, CandidataId, Evs, Ants, Estado, Reglas, Motivo
    ).
estado_progresivo(caso_digestivo_01, SesionId, CandidataId, Evs, Ants,
                  Estado, Reglas, Motivo) :-
    caso_digestivo:evaluar_progresivo_digestivo(
        SesionId, CandidataId, Evs, Ants, Estado, Reglas, Motivo
    ).

motivo_progresivo(caso_fiebre_01, SesionId, CandidataId, Evs, Ants, Motivo) :-
    caso_fiebre:evaluar_progresivo_fiebre(
        SesionId, CandidataId, Evs, Ants, _Estado, _Reglas, Motivo
    ).
motivo_progresivo(caso_respiratorio_01, SesionId, CandidataId, Evs, Ants, Motivo) :-
    caso_respiratorio:evaluar_progresivo_respiratorio(
        SesionId, CandidataId, Evs, Ants, _Estado, _Reglas, Motivo
    ).
motivo_progresivo(caso_digestivo_01, SesionId, CandidataId, Evs, Ants, Motivo) :-
    caso_digestivo:evaluar_progresivo_digestivo(
        SesionId, CandidataId, Evs, Ants, _Estado, _Reglas, Motivo
    ).

motivo_compatibilidad(compatible, cumple_criterios_minimos) :- !.
motivo_compatibilidad(evidencia_insuficiente, faltan_criterios_revelados) :- !.
motivo_compatibilidad(Estado, Estado).

evidencia_que_activa_exclusion(caso_fiebre_01, CandidataId, Evs, Soporte) :-
    caso_fiebre:criterio_exclusion_f(
        caso_fiebre_01, CandidataId, _Regla, EvId, ValorExclusion, _Motivo
    ),
    member(ev(EvId, ValorExclusion), Evs),
    !,
    Soporte = [EvId].
evidencia_que_activa_exclusion(caso_respiratorio_01, CandidataId, Evs, Soporte) :-
    caso_respiratorio:criterio_exclusion_r(
        caso_respiratorio_01, CandidataId, _Regla, EvId, ValorExclusion, _Motivo
    ),
    member(ev(EvId, ValorExclusion), Evs),
    !,
    Soporte = [EvId].
evidencia_que_activa_exclusion(caso_digestivo_01, CandidataId, Evs, Soporte) :-
    caso_digestivo:criterio_exclusion_d(
        caso_digestivo_01, CandidataId, _Regla, EvId, ValorExclusion, _Motivo
    ),
    member(ev(EvId, ValorExclusion), Evs),
    !,
    Soporte = [EvId].
evidencia_que_activa_exclusion(caso_demo, CandidataId, Evs, Soporte) :-
    contrato:regla_exclusion(
        caso_demo, CandidataId, EvId, ValorExclusion, _Regla, _Motivo
    ),
    member(ev(EvId, ValorExclusion), Evs),
    !,
    Soporte = [EvId].
evidencia_que_activa_exclusion(_CasoId, _CandidataId, _Evs, []).

filtrar_soporte_revelado(Soporte, Evs, EvidenciasClave) :-
    findall(
        Id,
        (   member(Id, Soporte),
            member(ev(Id, _), Evs)
        ),
        Filtrado
    ),
    sort(Filtrado, EvidenciasClave).

resumen_estado(descartada, Motivo, _Cumplidos, Reglas, _Soporte, _Evs, _Ants, Resumen) :-
    !,
    lista_texto(Reglas, 'sin regla activada', ReglasTexto),
    format(
        atom(Resumen),
        'Descartada en SWI-Prolog por criterio de exclusión (~w) mediante la regla ~w.',
        [Motivo, ReglasTexto]
    ).
resumen_estado(compatible, _Motivo, Cumplidos, Reglas, Soporte, _Evs, _Ants, Resumen) :-
    !,
    lista_texto(Cumplidos, 'criterios mínimos', CumplidosTexto),
    lista_texto(Soporte, CumplidosTexto, SoporteTexto),
    lista_texto(Reglas, 'sin regla activada', ReglasTexto),
    format(
        atom(Resumen),
        'Compatible en SWI-Prolog: criterios cumplidos (~w) respaldados por (~w) bajo regla(s) ~w.',
        [CumplidosTexto, SoporteTexto, ReglasTexto]
    ).
resumen_estado(
    evidencia_insuficiente, _Motivo, Cumplidos, _Reglas, _Soporte, Evs, Ants, Resumen
) :-
    !,
    criterios_visibles(Cumplidos, Evs, Ants, Visibles),
    (   Visibles = [_|_]
    ->  atomic_list_concat(Visibles, ', ', CriteriosTexto),
        format(
            atom(Resumen),
            'Evidencia insuficiente en SWI-Prolog: hallazgos revelados compatibles hasta ahora (~w); aún se requieren hallazgos clínicos adicionales del expediente.',
            [CriteriosTexto]
        )
    ;   Resumen = 'Evidencia insuficiente en SWI-Prolog: aún faltan hallazgos clínicos por recabar en el expediente para evaluar esta hipótesis.'
    ).
resumen_estado(Estado, Motivo, _Cumplidos, _Reglas, _Soporte, _Evs, _Ants, Resumen) :-
    format(atom(Resumen), 'Estado ~w: ~w.', [Estado, Motivo]).

lista_texto([], Alternativa, Alternativa) :- !.
lista_texto(Elementos, _Alternativa, Texto) :-
    atomic_list_concat(Elementos, ', ', Texto).

criterios_visibles(Cumplidos, Evs, Ants, Visibles) :-
    findall(
        Criterio,
        (   member(Criterio, Cumplidos),
            (member(ev(Criterio, _), Evs) ; member(ant(Criterio, _), Ants))
        ),
        VisiblesBrutos
    ),
    sort(VisiblesBrutos, Visibles).

%! sugerir_pista(+CasoId, +SesionId, +Dificultad, +EvidenciasReveladas,
%!                +AntecedentesRevelados, +DeclaracionesReveladas,
%!                -TipoPista, -ObjetivoSugerido, -ReglaId, -MensajeAtom) is det.
%
% Compatibilidad B18: las llamadas anteriores siguen pidiendo una acción concreta.
sugerir_pista(
    CasoId,
    SesionId,
    Dificultad,
    EvidenciasReveladas,
    AntecedentesRevelados,
    DeclaracionesReveladas,
    TipoPista,
    Objetivo,
    ReglaId,
    Mensaje
) :-
    sugerir_pista(
        CasoId, SesionId, Dificultad, 2,
        EvidenciasReveladas, AntecedentesRevelados, DeclaracionesReveladas,
        TipoPista, Objetivo, ReglaId, Mensaje
    ).

%! sugerir_pista(+CasoId, +SesionId, +Dificultad, +NumeroPista,
%!                +EvidenciasReveladas, +AntecedentesRevelados,
%!                +DeclaracionesReveladas, -TipoPista, -ObjetivoSugerido,
%!                -ReglaId, -MensajeAtom) is det.
sugerir_pista(
    CasoId,
    _SesionId,
    _Dificultad,
    1,
    EvidenciasReveladas,
    AntecedentesRevelados,
    DeclaracionesReveladas,
    orientacion,
    sin_objetivo,
    r_pista_orientacion,
    'Relaciona el motivo de consulta con los hallazgos que ya revelaste y decide qué dato adicional puede ayudarte a distinguir las posibilidades.'
) :-
    siguiente_accion_pendiente(
        CasoId,
        EvidenciasReveladas,
        AntecedentesRevelados,
        DeclaracionesReveladas,
        _ObjetivoPendiente
    ),
    !.
sugerir_pista(
    CasoId,
    _SesionId,
    _Dificultad,
    _NumeroPista,
    EvidenciasReveladas,
    AntecedentesRevelados,
    DeclaracionesReveladas,
    accion_sugerida,
    Objetivo,
    r_pista_accion_pendiente,
    'Explora una acción pendiente para reunir más información del expediente.'
) :-
    siguiente_accion_pendiente(
        CasoId,
        EvidenciasReveladas,
        AntecedentesRevelados,
        DeclaracionesReveladas,
        Objetivo
    ),
    !.
sugerir_pista(
    _CasoId, _SesionId, _Dificultad, _NumeroPista, _Evs, _Ants, _Decs,
    sin_pista_disponible, sin_objetivo, r_pista_sin_disponible,
    'No hay acciones pendientes para esta sesión.'
).

siguiente_accion_pendiente(CasoId, Evs, Ants, _Decs, Objetivo) :-
    objetivo_de_regla_pendiente(CasoId, Evs, Ants, Objetivo),
    !.
siguiente_accion_pendiente(CasoId, Evs, Ants, Decs, Objetivo) :-
    objetivo_catalogo_pendiente(CasoId, Evs, Ants, Decs, Objetivo).

objetivo_de_regla_pendiente(caso_fiebre_01, Evs, Ants, Objetivo) :-
    caso_fiebre:criterio_compatibilidad_f(
        caso_fiebre_01, _Candidata, _Regla, EvReq, AntReq, _Ventana
    ),
    (   member(ev(Objetivo, _), EvReq),
        \+ member(ev(Objetivo, _), Evs)
    ;   member(ant(Objetivo, _), AntReq),
        \+ member(ant(Objetivo, _), Ants)
    ).
objetivo_de_regla_pendiente(caso_respiratorio_01, Evs, Ants, Objetivo) :-
    caso_respiratorio:criterio_compatibilidad_r(
        caso_respiratorio_01, _Candidata, _Regla, EvReq, AntReq, _Ventana
    ),
    (   member(ev(Objetivo, _), EvReq),
        \+ member(ev(Objetivo, _), Evs)
    ;   member(ant(Objetivo, _), AntReq),
        \+ member(ant(Objetivo, _), Ants)
    ).
objetivo_de_regla_pendiente(caso_digestivo_01, Evs, Ants, Objetivo) :-
    caso_digestivo:criterio_compatibilidad_d(
        caso_digestivo_01, _Candidata, _Regla, EvReq, AntReq, _Ventana
    ),
    (   member(ev(Objetivo, _), EvReq),
        \+ member(ev(Objetivo, _), Evs)
    ;   member(ant(Objetivo, _), AntReq),
        \+ member(ant(Objetivo, _), Ants)
    ).
objetivo_de_regla_pendiente(caso_demo, Evs, _Ants, Objetivo) :-
    contrato:criterios_minimos(caso_demo, _Candidata, EvReq, _Regla, _Motivo),
    member(ev(Objetivo, _), EvReq),
    \+ member(ev(Objetivo, _), Evs).

objetivo_catalogo_pendiente(caso_fiebre_01, Evs, Ants, Decs, Objetivo) :-
    (   caso_fiebre:evidencia_caso_f(caso_fiebre_01, Objetivo, _, _, _, _, _, _),
        \+ member(ev(Objetivo, _), Evs)
    ;   caso_fiebre:antecedente_caso_f(caso_fiebre_01, Objetivo, _, _),
        \+ member(ant(Objetivo, _), Ants)
    ;   caso_fiebre:declaracion_caso_f(caso_fiebre_01, Objetivo, _, _, _, _),
        \+ member(dec(Objetivo, _, _, _, _), Decs)
    ).
objetivo_catalogo_pendiente(caso_respiratorio_01, Evs, Ants, Decs, Objetivo) :-
    (   caso_respiratorio:evidencia_caso_r(caso_respiratorio_01, Objetivo, _, _, _, _, _, _),
        \+ member(ev(Objetivo, _), Evs)
    ;   caso_respiratorio:antecedente_caso_r(caso_respiratorio_01, Objetivo, _, _),
        \+ member(ant(Objetivo, _), Ants)
    ;   caso_respiratorio:declaracion_caso_r(caso_respiratorio_01, Objetivo, _, _, _, _),
        \+ member(dec(Objetivo, _, _, _, _), Decs)
    ).
objetivo_catalogo_pendiente(caso_digestivo_01, Evs, Ants, Decs, Objetivo) :-
    (   caso_digestivo:evidencia_caso_d(caso_digestivo_01, Objetivo, _, _, _, _, _, _),
        \+ member(ev(Objetivo, _), Evs)
    ;   caso_digestivo:antecedente_caso_d(caso_digestivo_01, Objetivo, _, _),
        \+ member(ant(Objetivo, _), Ants)
    ;   caso_digestivo:declaracion_caso_d(caso_digestivo_01, Objetivo, _, _, _, _),
        \+ member(dec(Objetivo, _, _, _, _), Decs)
    ).
objetivo_catalogo_pendiente(caso_demo, Evs, _Ants, _Decs, Objetivo) :-
    contrato:evidencia_definida_caso(caso_demo, Objetivo, _Valor),
    \+ member(ev(Objetivo, _), Evs).
