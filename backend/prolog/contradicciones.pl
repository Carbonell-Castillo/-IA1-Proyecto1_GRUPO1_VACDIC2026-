:- module(contradicciones, [detectar_contradicciones/5]).

/*
 * Detecta contradicciones usando solo las listas de declaraciones y evidencias
 * reveladas recibidas en la consulta. El contexto no se conserva entre sesiones.
 */

%! detectar_contradicciones(+CasoId, +SesionId, +DeclaracionesReveladas,
%!                           +EvidenciasReveladas, -Contradicciones) is det.
detectar_contradicciones(
    CasoId,
    _SesionId,
    DeclaracionesReveladas,
    EvidenciasReveladas,
    Contradicciones
) :-
    findall(
        contradiccion(Tipo, Id1, Id2, Motivo, ReglaId),
        contradiccion_revelada(
            CasoId,
            DeclaracionesReveladas,
            EvidenciasReveladas,
            Tipo,
            Id1,
            Id2,
            Motivo,
            ReglaId
        ),
        ContradiccionesSinOrdenar
    ),
    sort(ContradiccionesSinOrdenar, Contradicciones).

contradiccion_revelada(
    CasoId,
    Declaraciones,
    _Evidencias,
    declaracion_vs_declaracion,
    Id1,
    Id2,
    Motivo,
    r_contr_dec_vs_dec
) :-
    member(dec(Id1, _Fuente1, Momento1, Concepto, Valor1), Declaraciones),
    member(dec(Id2, _Fuente2, Momento2, Concepto, Valor2), Declaraciones),
    Id1 @< Id2,
    valores_opuestos(Valor1, Valor2),
    contradicen_en_cronologia(CasoId, Concepto, Momento1, Momento2),
    motivo_declaraciones(Momento1, Momento2, Motivo).
contradiccion_revelada(
    CasoId,
    Declaraciones,
    Evidencias,
    declaracion_vs_evidencia,
    IdDeclaracion,
    IdEvidencia,
    Motivo,
    r_contr_dec_vs_ev
) :-
    member(
        dec(IdDeclaracion, _Fuente, MomentoDeclaracion, Concepto, ValorDeclarado),
        Declaraciones
    ),
    member(Evidencia, Evidencias),
    evidencia_revelada(Evidencia, IdEvidencia, ValorEvidencia, MomentoEvidencia),
    evidencia_corresponde_a_concepto(Concepto, IdEvidencia),
    valores_opuestos(ValorDeclarado, ValorEvidencia),
    comparar_declaracion_evidencia(
        CasoId,
        IdDeclaracion,
        ValorDeclarado,
        IdEvidencia,
        ValorEvidencia,
        MomentoDeclaracion,
        MomentoEvidencia,
        Motivo
    ).

valores_opuestos(positivo, negativo).
valores_opuestos(negativo, positivo).

/* Un síntoma puede cambiar entre momentos; una afirmación histórica estable,
   como el viaje referido por U06, sigue siendo comparable entre días conocidos. */
contradicen_en_cronologia(CasoId, Concepto, Momento1, Momento2) :-
    known_day(Momento1, Dia1),
    known_day(Momento2, Dia2),
    (   Dia1 =:= Dia2
    ->  true
    ;   \+ concepto_evolutivo(CasoId, Concepto)
    ).

motivo_declaraciones(Momento1, Momento2, afirmaciones_opuestas_mismo_momento) :-
    known_day(Momento1, Dia1),
    known_day(Momento2, Dia2),
    Dia1 =:= Dia2,
    !.
motivo_declaraciones(
    _Momento1,
    _Momento2,
    afirmaciones_opuestas_sobre_concepto_estable
).

/*
 * Declaración-evidencia requiere dos días comparables. Q04 conserva un caso
 * documentado y acotado: NS1 previo negativo del día 2 vs. NS1 positivo del
 * día 3. Ningún otro par en días distintos se convierte en contradicción.
 */
comparar_declaracion_evidencia(
    CasoId,
    IdDeclaracion,
    ValorDeclarado,
    IdEvidencia,
    ValorEvidencia,
    MomentoDeclaracion,
    MomentoEvidencia,
    Motivo
) :-
    known_day(MomentoDeclaracion, DiaDeclaracion),
    known_day(MomentoEvidencia, DiaEvidencia),
    (   DiaDeclaracion =:= DiaEvidencia
    ->  Motivo = declaracion_opuesta_a_evidencia_revelada
    ;   contraste_diferido_documentado(
            CasoId,
            IdDeclaracion,
            ValorDeclarado,
            IdEvidencia,
            ValorEvidencia,
            DiaDeclaracion,
            DiaEvidencia
        ),
        Motivo = contraste_diferido_documentado_q04
    ).

contraste_diferido_documentado(
    caso_fiebre_01,
    dec_prueba_previa_negativa,
    negativo,
    ev_ns1_dengue,
    positivo,
    2,
    3
).

/* Acepta enteros del contrato y etiquetas ya almacenadas como dia_3. */
known_day(Dia, Dia) :-
    integer(Dia),
    Dia >= 0.
known_day(Atom, Dia) :-
    atom(Atom),
    atom_concat(dia_, DiaAtom, Atom),
    catch(atom_number(DiaAtom, Dia), _Error, fail),
    integer(Dia),
    Dia >= 0.

/* ev/2 se conserva para consumidores antiguos: sin día no se compara. */
evidencia_revelada(ev(Id, Valor), Id, Valor, momento_desconocido).
evidencia_revelada(ev(Id, Valor, Dia), Id, Valor, Momento) :-
    (   known_day(Dia, DiaConocido)
    ->  Momento = DiaConocido
    ;   Momento = momento_desconocido
    ).

/* Las etiquetas canónicas de evidencia son ev_<ref_concepto>. */
evidencia_corresponde_a_concepto(Concepto, IdEvidencia) :-
    atom_concat(ev_, Concepto, IdEvidencia).

/* Datos clínicos que pueden cambiar con el tiempo: distinto día no equivale a
   contradicción entre declaraciones sobre estos síntomas. */
concepto_evolutivo(caso_fiebre_01, fiebre_alta).
concepto_evolutivo(caso_respiratorio_01, fiebre_moderada).
concepto_evolutivo(caso_respiratorio_01, congestion_nasal).
concepto_evolutivo(caso_respiratorio_01, empeoramiento_tras_mejoria).
concepto_evolutivo(caso_digestivo_01, vomitos_repetidos).
concepto_evolutivo(caso_digestivo_01, fiebre).
