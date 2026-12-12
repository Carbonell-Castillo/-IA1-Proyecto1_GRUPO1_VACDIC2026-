:- module(dosis, [
    calcular_dosis/8,
    calcular_dosis_detalle/11,
    info_fuente_dosis/6
]).

:- use_module(library(lists)).
:- use_module('catalogo_farmacia').
:- use_module('farmacia_filtros').

/** <module> Calculo academico de dosis por peso y edad (M4, #45).

Implementa `calcular_dosis/8` conforme al contrato Python-Prolog (#3) y las
fichas DailyMed registradas en `catalogo_farmacia.pl` (#21), sin estado mutable
por sesion ni extrapolaciones fuera de etiqueta:
  - Reutiliza `farmacia_filtros.pl` (#22) para detectar contraindicaciones duras
    (alergia, enfermedad cronica, embarazo positivo o interaccion).
  - Calcula por banda pediatrica FDA (`banda_peso`), formula proporcional con
    tope diario (`por_kg_dia`) o dosis fija estandar verificada.
  - Devuelve `DosisValor = no_aplica`, `Unidad = no_aplica` y
    `FrecuenciaHoras = no_aplica` siempre que `EstadoDosis \= calculada`
    para garantizar salidas planas y sin variables libres en PySwip.
*/

%! calcular_dosis(+MedicamentoId, +PacienteCtx, -EstadoDosis, -DosisValor, -Unidad, -FrecuenciaHoras, -ReglaId, -Motivo) is det.
%
%  Calcula la dosis academica de `MedicamentoId` para `PacienteCtx`
%  (`paciente(EdadAnios, PesoKg, Embarazo, Alergias, Cronicas, MedsActuales)`).
calcular_dosis(
    MedicamentoId,
    PacienteCtx,
    EstadoDosis,
    DosisValor,
    Unidad,
    FrecuenciaHoras,
    ReglaId,
    Motivo
) :-
    (   atom(MedicamentoId),
        catalogo_farmacia:medicamento_catalogo(MedicamentoId, _N, _P, _C, _Pres, _Via, true)
    ->  evaluar_dosis_registrada(
            MedicamentoId,
            PacienteCtx,
            EstadoDosis,
            DosisValor,
            Unidad,
            FrecuenciaHoras,
            ReglaId,
            Motivo
        )
    ;   salida_no_calculada(
            fuera_de_alcance,
            r_dosis_medicamento_no_registrado,
            medicamento_no_registrado_en_catalogo,
            EstadoDosis,
            DosisValor,
            Unidad,
            FrecuenciaHoras,
            ReglaId,
            Motivo
        )
    ),
    !.

%! calcular_dosis_detalle(+MedicamentoId, +PacienteCtx, -EstadoDosis, -DosisValor, -Unidad, -FrecuenciaHoras, -ReglaId, -Motivo, -Poblacion, -MaxDiarioTexto, -FuenteUrl) is det.
%
%  Extiende `calcular_dosis/8` exponiendo `Poblacion`, el tope diario legible
%  (`MaxDiarioTexto`) y la `FuenteUrl` de DailyMed para presentacion web.
calcular_dosis_detalle(
    MedicamentoId,
    PacienteCtx,
    EstadoDosis,
    DosisValor,
    Unidad,
    FrecuenciaHoras,
    ReglaId,
    Motivo,
    Poblacion,
    MaxDiarioTexto,
    FuenteUrl
) :-
    calcular_dosis(
        MedicamentoId,
        PacienteCtx,
        EstadoDosis,
        DosisValor,
        Unidad,
        FrecuenciaHoras,
        ReglaId,
        Motivo
    ),
    info_fuente_dosis(MedicamentoId, Poblacion, MaxDiario, MaxDiarioUnidad, _Presentacion, FuenteUrl),
    formatear_max_diario(MaxDiario, MaxDiarioUnidad, MaxDiarioTexto),
    !.

%! info_fuente_dosis(+MedicamentoId, -Poblacion, -MaxDiario, -MaxDiarioUnidad, -Presentacion, -FuenteUrl) is det.
%
%  Expone metadatos poblacionales, techo diario y URL oficial de DailyMed de
%  `MedicamentoId` sin requerir consultas separadas desde FastAPI/PySwip.
info_fuente_dosis(MedicamentoId, Poblacion, MaxDiario, MaxDiarioUnidad, Presentacion, FuenteUrl) :-
    atom(MedicamentoId),
    catalogo_farmacia:medicamento_catalogo(MedicamentoId, _Nombre, _P, _C, Presentacion, _Via, true),
    catalogo_farmacia:medicamento_dosis(MedicamentoId, _Val, _Uni, Poblacion, _Frec, MaxDiario, MaxDiarioUnidad, _Verif),
    catalogo_farmacia:medicamento_fuente(MedicamentoId, _SetId, FuenteUrl, _Sec, _Fecha),
    !.
info_fuente_dosis(_MedicamentoId, no_aplica, no_aplica, no_aplica, no_aplica, no_aplica).

% --- Flujo principal de validacion y calculo ---

evaluar_dosis_registrada(
    MedId,
    paciente(EdadAnios, PesoKg, Embarazo, Alergias, Cronicas, MedsActuales),
    EstadoDosis,
    DosisValor,
    Unidad,
    FrecuenciaHoras,
    ReglaId,
    Motivo
) :-
    is_list(Alergias),
    is_list(Cronicas),
    is_list(MedsActuales),
    !,
    evaluar_seguridad_y_datos(
        MedId,
        EdadAnios,
        PesoKg,
        Embarazo,
        Alergias,
        Cronicas,
        MedsActuales,
        EstadoDosis,
        DosisValor,
        Unidad,
        FrecuenciaHoras,
        ReglaId,
        Motivo
    ).
evaluar_dosis_registrada(
    _MedId,
    _CtxInvalido,
    EstadoDosis,
    DosisValor,
    Unidad,
    FrecuenciaHoras,
    ReglaId,
    Motivo
) :-
    salida_no_calculada(
        fuera_de_alcance,
        r_dosis_fuera_alcance_edad_peso,
        contexto_paciente_invalido,
        EstadoDosis,
        DosisValor,
        Unidad,
        FrecuenciaHoras,
        ReglaId,
        Motivo
    ).

% Prioridad 1: contraindicacion dura por perfil clinico (reutiliza farmacia_filtros.pl).
evaluar_seguridad_y_datos(
    MedId,
    _EdadAnios,
    _PesoKg,
    Embarazo,
    Alergias,
    Cronicas,
    MedsActuales,
    EstadoDosis,
    DosisValor,
    Unidad,
    FrecuenciaHoras,
    ReglaId,
    Motivo
) :-
    detectar_contraindicacion_perfil(MedId, Embarazo, Alergias, Cronicas, MedsActuales, MotivoContra),
    !,
    salida_no_calculada(
        contraindicado,
        r_dosis_contraindicado_perfil,
        MotivoContra,
        EstadoDosis,
        DosisValor,
        Unidad,
        FrecuenciaHoras,
        ReglaId,
        Motivo
    ).

% Prioridad 2: valores numericos invalidos (edad < 0 o peso =< 0).
evaluar_seguridad_y_datos(
    _MedId,
    EdadAnios,
    PesoKg,
    _Embarazo,
    _Alergias,
    _Cronicas,
    _MedsActuales,
    EstadoDosis,
    DosisValor,
    Unidad,
    FrecuenciaHoras,
    ReglaId,
    Motivo
) :-
    (   (number(EdadAnios), EdadAnios < 0)
    ->  MotivoInv = edad_negativa_fuera_de_rango
    ;   (number(PesoKg), PesoKg =< 0)
    ->  MotivoInv = peso_no_positivo_fuera_de_rango
    ),
    !,
    salida_no_calculada(
        fuera_de_alcance,
        r_dosis_fuera_alcance_edad_peso,
        MotivoInv,
        EstadoDosis,
        DosisValor,
        Unidad,
        FrecuenciaHoras,
        ReglaId,
        Motivo
    ).

% Prioridad 3: ficha marcada como verificacion parcial/pendiente en #21 (nunca inventar dosis).
evaluar_seguridad_y_datos(
    MedId,
    _EdadAnios,
    _PesoKg,
    _Embarazo,
    _Alergias,
    _Cronicas,
    _MedsActuales,
    EstadoDosis,
    DosisValor,
    Unidad,
    FrecuenciaHoras,
    ReglaId,
    Motivo
) :-
    catalogo_farmacia:medicamento_dosis(MedId, _V, _U, _P, _F, _M, _MU, EstadoVerif),
    EstadoVerif \== verificado,
    !,
    salida_no_calculada(
        fuera_de_alcance,
        r_dosis_ficha_parcial_pendiente,
        ficha_con_verificacion_parcial_pendiente,
        EstadoDosis,
        DosisValor,
        Unidad,
        FrecuenciaHoras,
        ReglaId,
        Motivo
    ).

% Prioridad 4: validacion de edad requerida (dato_faltante o fuera_de_alcance).
evaluar_seguridad_y_datos(
    MedId,
    EdadAnios,
    _PesoKg,
    _Embarazo,
    _Alergias,
    _Cronicas,
    _MedsActuales,
    EstadoDosis,
    DosisValor,
    Unidad,
    FrecuenciaHoras,
    ReglaId,
    Motivo
) :-
    requiere_edad_validada(MedId),
    \+ number(EdadAnios),
    !,
    salida_no_calculada(
        dato_faltante,
        r_dosis_dato_faltante_edad,
        falta_edad_paciente_para_validar_rango,
        EstadoDosis,
        DosisValor,
        Unidad,
        FrecuenciaHoras,
        ReglaId,
        Motivo
    ).

evaluar_seguridad_y_datos(
    MedId,
    EdadAnios,
    _PesoKg,
    _Embarazo,
    _Alergias,
    _Cronicas,
    _MedsActuales,
    EstadoDosis,
    DosisValor,
    Unidad,
    FrecuenciaHoras,
    ReglaId,
    Motivo
) :-
    number(EdadAnios),
    farmacia_filtros:filtro_edad(MedId, EdadAnios, DEdad),
    DEdad \= [],
    !,
    salida_no_calculada(
        fuera_de_alcance,
        r_dosis_fuera_alcance_edad_peso,
        edad_fuera_de_rango_documentado_dailymed,
        EstadoDosis,
        DosisValor,
        Unidad,
        FrecuenciaHoras,
        ReglaId,
        Motivo
    ).

% Prioridad 5: calculo segun esquema documentado del medicamento.
evaluar_seguridad_y_datos(
    MedId,
    EdadAnios,
    PesoKg,
    _Embarazo,
    _Alergias,
    _Cronicas,
    _MedsActuales,
    EstadoDosis,
    DosisValor,
    Unidad,
    FrecuenciaHoras,
    ReglaId,
    Motivo
) :-
    calcular_por_esquema(
        MedId,
        EdadAnios,
        PesoKg,
        EstadoDosis,
        DosisValor,
        Unidad,
        FrecuenciaHoras,
        ReglaId,
        Motivo
    ).

% --- Deteccion de contraindicaciones duras del perfil ---

detectar_contraindicacion_perfil(MedId, Embarazo, Alergias, Cronicas, MedsActuales, Motivo) :-
    (   farmacia_filtros:filtro_alergia(MedId, Alergias, DAl), DAl \= []
    ->  Motivo = contraindicado_por_alergia_al_principio_o_clase
    ;   farmacia_filtros:filtro_contraindicacion(MedId, ninguno, Cronicas, DCr), DCr \= []
    ->  Motivo = contraindicado_por_enfermedad_cronica
    ;   Embarazo == positivo,
        farmacia_filtros:filtro_embarazo(MedId, positivo, DEmb), DEmb \= []
    ->  Motivo = contraindicado_en_embarazo
    ;   farmacia_filtros:filtro_interaccion(MedId, MedsActuales, DInt), DInt \= []
    ->  Motivo = contraindicado_por_interaccion_medicamentosa
    ).

requiere_edad_validada(MedId) :-
    catalogo_farmacia:medicamento_limites(MedId, EdadMin, EdadMax, _Emb),
    (   EdadMin \== no_aplica
    ;   EdadMax \== no_aplica
    ;   catalogo_farmacia:medicamento_dosis_peso(MedId, por_kg_dia, _MinK, no_aplica, _Min, _Max, _U, _F)
    ),
    !.

% --- Calculo por banda pediatrica, formula mg/kg/dia o pauta estandar ---

% Modalidad A: bandas pediatricas por peso (ej. med_acetaminofen_160_susp).
calcular_por_esquema(
    MedId,
    _EdadAnios,
    PesoKg,
    EstadoDosis,
    DosisValor,
    Unidad,
    FrecuenciaHoras,
    ReglaId,
    Motivo
) :-
    catalogo_farmacia:medicamento_dosis_peso(MedId, banda_peso, _, _, _, _, _, _),
    !,
    (   \+ number(PesoKg)
    ->  salida_no_calculada(
            dato_faltante,
            r_dosis_dato_faltante_peso,
            falta_peso_paciente_para_banda_pediatrica,
            EstadoDosis,
            DosisValor,
            Unidad,
            FrecuenciaHoras,
            ReglaId,
            Motivo
        )
    ;   buscar_banda_peso(MedId, PesoKg, DosisValor, Unidad, FrecuenciaHoras)
    ->  EstadoDosis = calculada,
        ReglaId = r_dosis_banda_peso_pediatrica,
        Motivo = dosis_pediatrica_por_banda_de_peso_dailymed
    ;   salida_no_calculada(
            fuera_de_alcance,
            r_dosis_fuera_alcance_edad_peso,
            peso_fuera_de_bandas_pediatricas_dailymed,
            EstadoDosis,
            DosisValor,
            Unidad,
            FrecuenciaHoras,
            ReglaId,
            Motivo
        )
    ).

% Modalidad B1: corte por peso adulto/pediatrico (ej. med_amoxicilina_500_cap con corte 40 kg).
calcular_por_esquema(
    MedId,
    _EdadAnios,
    PesoKg,
    EstadoDosis,
    DosisValor,
    Unidad,
    FrecuenciaHoras,
    ReglaId,
    Motivo
) :-
    catalogo_farmacia:medicamento_dosis_peso(MedId, por_kg_dia, _MinK, MaxKgCorte, MgKgMin, _MgKgMax, 'mg/kg/dia', FrecKg),
    number(MaxKgCorte),
    !,
    (   \+ number(PesoKg)
    ->  salida_no_calculada(
            dato_faltante,
            r_dosis_dato_faltante_peso,
            falta_peso_paciente_para_corte_peso_dailymed,
            EstadoDosis,
            DosisValor,
            Unidad,
            FrecuenciaHoras,
            ReglaId,
            Motivo
        )
    ;   PesoKg >= MaxKgCorte
    ->  catalogo_farmacia:medicamento_dosis(MedId, DosisValor, Unidad, _Pob, FrecuenciaHoras, _MaxD, _MaxU, verificado),
        EstadoDosis = calculada,
        ReglaId = r_dosis_estandar_adulto,
        Motivo = dosis_estandar_mayor_o_igual_corte_peso_dailymed
    ;   PesoKg < 5.0
    ->  salida_no_calculada(
            fuera_de_alcance,
            r_dosis_fuera_alcance_edad_peso,
            peso_menor_al_minimo_documentado_para_capsula_oral,
            EstadoDosis,
            DosisValor,
            Unidad,
            FrecuenciaHoras,
            ReglaId,
            Motivo
        )
    ;   catalogo_farmacia:medicamento_dosis(MedId, _V, _U, _Pob, _F, MaxDiario, _MU, verificado),
        calcular_por_kg_con_tope(PesoKg, MgKgMin, FrecKg, MaxDiario, DosisValor),
        Unidad = mg,
        FrecuenciaHoras = FrecKg,
        EstadoDosis = calculada,
        ReglaId = r_dosis_peso_mg_kg,
        Motivo = dosis_ponderal_pediatrica_con_tope_diario_usar_presentacion_equivalente
    ).

% Modalidad B2: formula pediatrica por peso sin corte fijo y dosis estandar >=18 (ej. med_metronidazol_500_tab).
calcular_por_esquema(
    MedId,
    EdadAnios,
    PesoKg,
    EstadoDosis,
    DosisValor,
    Unidad,
    FrecuenciaHoras,
    ReglaId,
    Motivo
) :-
    catalogo_farmacia:medicamento_dosis_peso(MedId, por_kg_dia, _MinK, no_aplica, MgKgMin, _MgKgMax, 'mg/kg/dia', FrecKg),
    !,
    (   number(EdadAnios),
        EdadAnios >= 18
    ->  catalogo_farmacia:medicamento_dosis(MedId, DosisValor, Unidad, _Pob, FrecuenciaHoras, _MaxD, _MaxU, verificado),
        EstadoDosis = calculada,
        ReglaId = r_dosis_estandar_adulto,
        Motivo = dosis_estandar_verificada_dailymed
    ;   \+ number(PesoKg)
    ->  salida_no_calculada(
            dato_faltante,
            r_dosis_dato_faltante_peso,
            falta_peso_pediatrico_para_calculo_mg_kg,
            EstadoDosis,
            DosisValor,
            Unidad,
            FrecuenciaHoras,
            ReglaId,
            Motivo
        )
    ;   PesoKg < 5.0
    ->  salida_no_calculada(
            fuera_de_alcance,
            r_dosis_fuera_alcance_edad_peso,
            peso_menor_al_minimo_seguro_pediatrico,
            EstadoDosis,
            DosisValor,
            Unidad,
            FrecuenciaHoras,
            ReglaId,
            Motivo
        )
    ;   catalogo_farmacia:medicamento_dosis(MedId, _V, _U, _Pob, _F, MaxDiario, _MU, verificado),
        calcular_por_kg_con_tope(PesoKg, MgKgMin, FrecKg, MaxDiario, DosisValor),
        Unidad = mg,
        FrecuenciaHoras = FrecKg,
        EstadoDosis = calculada,
        ReglaId = r_dosis_peso_mg_kg,
        Motivo = dosis_pediatrica_por_peso_con_tope_diario
    ).

% Modalidad C: dosis fija estandar verificada (controlando corte >45 kg en doxiciclina 100 mg).
calcular_por_esquema(
    med_doxiciclina_100_cap,
    _EdadAnios,
    PesoKg,
    EstadoDosis,
    DosisValor,
    Unidad,
    FrecuenciaHoras,
    ReglaId,
    Motivo
) :-
    number(PesoKg),
    PesoKg =< 45.0,
    !,
    salida_no_calculada(
        fuera_de_alcance,
        r_dosis_fuera_alcance_edad_peso,
        peso_menor_o_igual_45kg_requiere_ajuste_2_2_mg_kg_no_fijo,
        EstadoDosis,
        DosisValor,
        Unidad,
        FrecuenciaHoras,
        ReglaId,
        Motivo
    ).

calcular_por_esquema(
    MedId,
    _EdadAnios,
    _PesoKg,
    calculada,
    DosisValor,
    Unidad,
    FrecuenciaHoras,
    r_dosis_estandar_adulto,
    dosis_estandar_verificada_dailymed
) :-
    catalogo_farmacia:medicamento_dosis(MedId, DosisValor, Unidad, _Pob, FrecuenciaHoras, _MaxD, _MaxU, verificado),
    number(DosisValor),
    !.

% --- Auxiliares matematicos y de formato plano para PySwip ---

buscar_banda_peso(MedId, PesoKg, DosisValor, Unidad, FrecuenciaHoras) :-
    catalogo_farmacia:medicamento_dosis_peso(MedId, banda_peso, MinKg, MaxKg, DosisBand, _, Unidad, FrecuenciaHoras),
    PesoKg >= MinKg,
    PesoKg =< MaxKg,
    !,
    DosisValor = DosisBand.
buscar_banda_peso(MedId, PesoKg, DosisValor, Unidad, FrecuenciaHoras) :-
    % Ajuste para valores decimales intermedios entre bandas contiguas (ej. 15.95 kg -> 16.0 kg)
    findall(MinK, catalogo_farmacia:medicamento_dosis_peso(MedId, banda_peso, MinK, _, _, _, _, _), Mins),
    findall(MaxK, catalogo_farmacia:medicamento_dosis_peso(MedId, banda_peso, _, MaxK, _, _, _, _), Maxs),
    Mins \= [],
    min_list(Mins, MinGlobal),
    max_list(Maxs, MaxGlobal),
    PesoKg >= MinGlobal,
    PesoKg =< MaxGlobal,
    PesoRedondeado is round(PesoKg * 10) / 10,
    catalogo_farmacia:medicamento_dosis_peso(MedId, banda_peso, MinKg, MaxKg, DosisBand, _, Unidad, FrecuenciaHoras),
    PesoRedondeado >= MinKg,
    PesoRedondeado =< MaxKg,
    !,
    DosisValor = DosisBand.

calcular_por_kg_con_tope(PesoKg, MgKgDia, FrecuenciaHoras, MaxDiario, DosisPorToma) :-
    DosisDiaBruta is PesoKg * MgKgDia,
    (   number(MaxDiario)
    ->  DosisDiaAcotada is min(DosisDiaBruta, MaxDiario)
    ;   DosisDiaAcotada = DosisDiaBruta
    ),
    TomasDia is 24 / FrecuenciaHoras,
    DosisTomaRaw is DosisDiaAcotada / TomasDia,
    normalizar_numero_dosis(DosisTomaRaw, DosisPorToma).

normalizar_numero_dosis(ValorRaw, ValorLimpio) :-
    Redondeado1 is round(ValorRaw * 10) / 10,
    Entero is round(Redondeado1),
    Diff is abs(Redondeado1 - Entero),
    (   Diff < 0.001
    ->  ValorLimpio = Entero
    ;   ValorLimpio = Redondeado1
    ).

formatear_max_diario(MaxDiario, _Unidad, no_aplica) :-
    MaxDiario == no_aplica,
    !.
formatear_max_diario(MaxDiario, Unidad, MaxTexto) :-
    number(MaxDiario),
    atomic_list_concat([MaxDiario, ' ', Unidad], MaxTexto),
    !.
formatear_max_diario(_Max, _Uni, no_aplica).

salida_no_calculada(
    Estado,
    ReglaId,
    Motivo,
    Estado,
    no_aplica,
    no_aplica,
    no_aplica,
    ReglaId,
    Motivo
).
