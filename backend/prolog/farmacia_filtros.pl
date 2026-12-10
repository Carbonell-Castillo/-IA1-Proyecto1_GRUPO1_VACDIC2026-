:- module(farmacia_filtros, [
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

/** <module> Filtros independientes de seguridad farmaceutica (M3, #22 parte 1).

Evalua de forma determinista y sin estado mutable los cinco filtros de seguridad
sobre los medicamentos del catalogo (`catalogo_farmacia.pl`) aplicables a un
diagnostico:
  1. Alergia (por principio activo, clase farmacologica o reactividad cruzada).
  2. Contraindicacion (por diagnostico, como AINEs en dengue, o enfermedad cronica).
  3. Edad (`edad_min_anios` / `edad_max_anios`).
  4. Embarazo (`embarazo = positivo` frente a `seguro_embarazo`).
  5. Interaccion con medicamentos actuales del paciente.

Ante campos criticos en `desconocido` (edad o embarazo), emite descartes
explicitos (`r_farm_dato_edad_desconocida`, `r_farm_dato_embarazo_desconocido`)
sin asumir seguridad clinica.
*/

%! candidatos_por_diagnostico(+DiagnosticoId, -ListaMeds) is det.
%
%  Selecciona los medicamentos activos del catalogo indicados para
%  `DiagnosticoId` o con contraindicacion explicita frente a dicho diagnostico
%  (por ejemplo AINEs contraindicados ante sospecha de dengue) para dejar
%  trazabilidad de su descarte.
candidatos_por_diagnostico(DiagnosticoId, ListaMeds) :-
    atom(DiagnosticoId),
    findall(
        MedId,
        (
            catalogo_farmacia:medicamento_catalogo(MedId, _N, _P, _C, _Pres, _Via, true),
            (
                catalogo_farmacia:medicamento_indicacion(MedId, DiagnosticoId)
            ;   catalogo_farmacia:medicamento_contraindicacion(MedId, DiagnosticoId)
            )
        ),
        Bruta
    ),
    sort(Bruta, ListaMeds),
    !.
candidatos_por_diagnostico(_Diag, []).

%! filtrar_medicamentos_diagnostico(+DiagnosticoId, +PacienteCtx, -Aptos, -Descartados, -TienePendientePorDato) is det.
%
%  Clasifica todas las candidatas farmacologicas aplicables a `DiagnosticoId`
%  en `Aptos` (superan los 5 filtros) y `Descartados` (`descartado/4`).
%  `TienePendientePorDato` es `true` cuando al menos un descarte se origino por
%  un campo critico en `desconocido`.
filtrar_medicamentos_diagnostico(DiagnosticoId, PacienteCtx, Aptos, Descartados, TienePendientePorDato) :-
    candidatos_por_diagnostico(DiagnosticoId, Candidatos),
    evaluar_lista_candidatos(Candidatos, DiagnosticoId, PacienteCtx, Aptos, Descartados),
    (   hay_descarte_por_dato_faltante(Descartados)
    ->  TienePendientePorDato = true
    ;   TienePendientePorDato = false
    ).

evaluar_lista_candidatos([], _Diag, _Ctx, [], []).
evaluar_lista_candidatos([MedId|Resto], DiagnosticoId, PacienteCtx, Aptos, DescartadosTotal) :-
    evaluar_filtros_medicamento(DiagnosticoId, MedId, PacienteCtx, DescartesMed),
    evaluar_lista_candidatos(Resto, DiagnosticoId, PacienteCtx, AptosResto, DescResto),
    (   DescartesMed == []
    ->  Aptos = [MedId|AptosResto],
        DescartadosTotal = DescResto
    ;   Aptos = AptosResto,
        append(DescartesMed, DescResto, DescartadosTotal)
    ).

%! evaluar_filtros_medicamento(+DiagnosticoId, +MedId, +PacienteCtx, -Descartes) is det.
%
%  Ejecuta independientemente los 5 filtros de seguridad sobre `MedId`.
%  Si multiples filtros se activan simultaneamente, todos quedan registrados.
evaluar_filtros_medicamento(
    DiagnosticoId,
    MedId,
    paciente(EdadAnios, _PesoKg, Embarazo, Alergias, Cronicas, MedsActuales),
    Descartes
) :-
    filtro_alergia(MedId, Alergias, DAlergia),
    filtro_contraindicacion(MedId, DiagnosticoId, Cronicas, DContra),
    filtro_edad(MedId, EdadAnios, DEdad),
    filtro_embarazo(MedId, Embarazo, DEmb),
    filtro_interaccion(MedId, MedsActuales, DInter),
    append([DAlergia, DContra, DEdad, DEmb, DInter], Brutos),
    list_to_set(Brutos, Descartes),
    !.
evaluar_filtros_medicamento(
    _Diag,
    MedId,
    _CtxInvalido,
    [descartado(MedId, contraindicacion, contexto_paciente_invalido, r_farm_dato_contexto_invalido)]
).

% --- 1. Filtro de alergia ---

%! filtro_alergia(+MedId, +AlergiasPositivas, -DescartesAlergia) is det.
filtro_alergia(MedId, AlergiasPositivas, Descartes) :-
    is_list(AlergiasPositivas),
    catalogo_farmacia:medicamento_catalogo(MedId, _N, Principio, Clase, _Pres, _Via, true),
    findall(
        descartado(MedId, alergia, Alergia, r_farm_desc_alergia),
        (
            member(Alergia, AlergiasPositivas),
            (
                Alergia == Principio
            ;   Alergia == Clase
            ;   catalogo_farmacia:medicamento_alergia_cruzada(Principio, Alergia)
            ;   coincide_prefijo_alergia(MedId, Alergia)
            )
        ),
        Brutos
    ),
    list_to_set(Brutos, Descartes),
    !.
filtro_alergia(_MedId, _Alergias, []).

coincide_prefijo_alergia(MedId, Alergia) :-
    atom(Alergia),
    (   catalogo_farmacia:medicamento_contraindicacion(MedId, Alergia)
    ->  true
    ;   atom_concat(alergia_, Alergia, CondicionAlergia),
        catalogo_farmacia:medicamento_contraindicacion(MedId, CondicionAlergia)
    ).

% --- 2. Filtro de contraindicacion ---

%! filtro_contraindicacion(+MedId, +DiagnosticoId, +CronicasPositivas, -DescartesContra) is det.
filtro_contraindicacion(MedId, DiagnosticoId, CronicasPositivas, Descartes) :-
    is_list(CronicasPositivas),
    catalogo_farmacia:medicamento_catalogo(MedId, _N, _P, Clase, _Pres, _Via, true),
    contra_dengue(MedId, DiagnosticoId, Clase, DDengue),
    contra_diagnostico_general(MedId, DiagnosticoId, DDiag),
    contra_cronicas(MedId, CronicasPositivas, DCronicas),
    append([DDengue, DDiag, DCronicas], Brutos),
    list_to_set(Brutos, Descartes),
    !.
filtro_contraindicacion(_MedId, _Diag, _Cronicas, []).

contra_dengue(MedId, dengue, Clase, [descartado(MedId, contraindicacion, dengue, r_farm_desc_aine_dengue)]) :-
    (   catalogo_farmacia:medicamento_contraindicacion(MedId, dengue)
    ;   Clase == aine
    ),
    !.
contra_dengue(_MedId, _Diag, _Clase, []).

contra_diagnostico_general(MedId, DiagnosticoId, [descartado(MedId, contraindicacion, DiagnosticoId, r_farm_desc_contraindicacion_diag)]) :-
    DiagnosticoId \= dengue,
    catalogo_farmacia:medicamento_contraindicacion(MedId, DiagnosticoId),
    !.
contra_diagnostico_general(_MedId, _Diag, []).

contra_cronicas(MedId, CronicasPositivas, Descartes) :-
    findall(
        descartado(MedId, contraindicacion, Cond, r_farm_desc_contraindicacion),
        (
            member(Cond, CronicasPositivas),
            catalogo_farmacia:medicamento_contraindicacion(MedId, Cond)
        ),
        Descartes
    ).

% --- 3. Filtro de edad ---

%! filtro_edad(+MedId, +EdadAnios, -DescartesEdad) is det.
filtro_edad(MedId, EdadAnios, [descartado(MedId, edad, edad_desconocida, r_farm_dato_edad_desconocida)]) :-
    catalogo_farmacia:medicamento_limites(MedId, EdadMin, EdadMax, _Emb),
    (EdadMin \== no_aplica ; EdadMax \== no_aplica),
    \+ number(EdadAnios),
    !.
filtro_edad(MedId, EdadAnios, [descartado(MedId, edad, EdadAnios, r_farm_desc_edad)]) :-
    number(EdadAnios),
    catalogo_farmacia:medicamento_limites(MedId, EdadMin, EdadMax, _Emb),
    (
        (EdadMin \== no_aplica, EdadAnios < EdadMin)
    ;   (EdadMax \== no_aplica, EdadAnios > EdadMax)
    ),
    !.
filtro_edad(_MedId, _EdadAnios, []).

% --- 4. Filtro de embarazo ---

%! filtro_embarazo(+MedId, +Embarazo, -DescartesEmbarazo) is det.
filtro_embarazo(MedId, positivo, [descartado(MedId, embarazo, embarazo_positivo, r_farm_desc_embarazo)]) :-
    catalogo_farmacia:medicamento_limites(MedId, _Min, _Max, no),
    !.
filtro_embarazo(MedId, positivo, [descartado(MedId, embarazo, embarazo_seguridad_desconocida, r_farm_desc_embarazo_sin_evidencia)]) :-
    catalogo_farmacia:medicamento_limites(MedId, _Min, _Max, desconocido),
    !.
filtro_embarazo(MedId, desconocido, [descartado(MedId, embarazo, embarazo_desconocido, r_farm_dato_embarazo_desconocido)]) :-
    catalogo_farmacia:medicamento_limites(MedId, _Min, _Max, SeguroEmb),
    SeguroEmb \== si,
    !.
filtro_embarazo(_MedId, _Embarazo, []).

% --- 5. Filtro de interaccion medicamentosa ---

%! filtro_interaccion(+MedId, +MedicamentosActuales, -DescartesInteraccion) is det.
filtro_interaccion(MedId, MedicamentosActuales, Descartes) :-
    is_list(MedicamentosActuales),
    findall(
        descartado(MedId, interaccion, MedActual, r_farm_desc_interaccion),
        (
            member(MedActual, MedicamentosActuales),
            catalogo_farmacia:medicamento_interaccion(MedId, MedActual)
        ),
        Brutos
    ),
    list_to_set(Brutos, Descartes),
    !.
filtro_interaccion(_MedId, _Meds, []).

% --- Auxiliar de trazabilidad de datos faltantes ---

hay_descarte_por_dato_faltante(Descartados) :-
    member(descartado(_MedId, _Cat, _Dato, ReglaId), Descartados),
    memberchk(ReglaId, [r_farm_dato_edad_desconocida, r_farm_dato_embarazo_desconocido]),
    !.
