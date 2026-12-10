:- use_module(library(plunit)).
:- use_module('../diagnostico').
:- use_module('../compatibilidad').

% Cuarto caso sintetico declarativo via multifile para comprobar reutilizacion
% del motor de diagnostico y exclusiones sin modificar compatibilidad.pl ni diagnostico.pl.
:- multifile
    compatibilidad:candidata_registrada/2,
    compatibilidad:evidencia_cronologia_registrada/3,
    compatibilidad:regla_compatibilidad_registrada/6,
    compatibilidad:regla_exclusion_registrada/6.

compatibilidad:candidata_registrada(caso_sintetico_diag, hip_alfa).
compatibilidad:candidata_registrada(caso_sintetico_diag, hip_beta).

compatibilidad:evidencia_cronologia_registrada(caso_sintetico_diag, ev_a1, 1).
compatibilidad:evidencia_cronologia_registrada(caso_sintetico_diag, ev_b1, 1).
compatibilidad:evidencia_cronologia_registrada(caso_sintetico_diag, ev_desc_alfa, 2).

compatibilidad:regla_compatibilidad_registrada(
    caso_sintetico_diag, hip_alfa, r_comp_sint_alfa, [ev(ev_a1, positivo)], [], rango_dias(1, 5)
).
compatibilidad:regla_compatibilidad_registrada(
    caso_sintetico_diag, hip_beta, r_comp_sint_beta, [ev(ev_b1, positivo)], [], rango_dias(1, 5)
).
compatibilidad:regla_exclusion_registrada(
    caso_sintetico_diag, hip_alfa, r_excl_sint_alfa, ev_desc_alfa, negativo, criterio_excl_alfa_negativo
).

puntajes_ordenados_desc([]).
puntajes_ordenados_desc([_]).
puntajes_ordenados_desc([
    candidata_ranking(_, _, _, P1, _, _, _),
    candidata_ranking(C2, E2, N2, P2, Ev2, M2, R2)|Resto
]) :-
    P1 >= P2,
    puntajes_ordenados_desc([candidata_ranking(C2, E2, N2, P2, Ev2, M2, R2)|Resto]).

:- begin_tests(diagnostico_exclusiones_y_probabilidad).

% U04 (plan-de-pruebas.md): diagnostico con evidencia suficiente en fiebre (#9),
% respiratorio (#16) y contrato M1 (caso_demo).
test(u04_diagnostico_confirmado_en_fiebre_respiratorio_y_demo) :-
    % 1. Caso fiebre (solucion dengue con NS1 y diferenciales excluidos)
    EvsFiebre = [
        ev(ev_fiebre_alta, positivo),
        ev(ev_dolor_retroocular, positivo),
        ev(ev_mialgias_artralgias, positivo),
        ev(ev_ns1_dengue, positivo),
        ev(ev_prueba_rapida_influenza, negativo),
        ev(ev_prueba_rapida_covid, negativo),
        ev(ev_radt_estreptococo, negativo)
    ],
    AntsFiebre = [ant(ant_viaje_zona_endemica, positivo)],
    evaluar_diagnostico(
        caso_fiebre_01,
        ses_u04_fiebre,
        EvsFiebre,
        AntsFiebre,
        DiagF, EstF, NivF, RankF, RegF
    ),
    assertion(EstF == confirmado_probable),
    assertion(DiagF == dengue),
    assertion(NivF == alto),
    RankF = [candidata_ranking(dengue, compatible, alto, PF1, _, _, _)|_],
    assertion(PF1 >= 80),
    assertion(puntajes_ordenados_desc(RankF)),
    assertion(memberchk(r_prob_diagnostico_unico, RegF)),
    assertion(memberchk(r_comp_dengue_ns1, RegF)),
    assertion(memberchk(r_excl_influenza_prueba_neg, RegF)),

    % 2. Caso respiratorio (solucion sinusitis dominante sobre resfriado_comun)
    EvsResp = [
        ev(ev_congestion_nasal, positivo),
        ev(ev_rinorrea_purulenta, positivo),
        ev(ev_dolor_facial_maxilar, positivo),
        ev(ev_fiebre_moderada, positivo),
        ev(ev_empeoramiento_tras_mejoria, positivo),
        ev(ev_endoscopia_transiluminacion_sinusal, positivo)
    ],
    AntsResp = [ant(ant_infeccion_viral_previa, positivo)],
    evaluar_diagnostico(
        caso_respiratorio_01,
        ses_u04_resp,
        EvsResp,
        AntsResp,
        DiagR, EstR, NivR, RankR, RegR
    ),
    assertion(EstR == confirmado_probable),
    assertion(DiagR == sinusitis),
    assertion(memberchk(NivR, [alto, medio])),
    RankR = [candidata_ranking(sinusitis, compatible, _, PR1, _, _, _)|_],
    assertion(PR1 >= 55),
    assertion(puntajes_ordenados_desc(RankR)),
    assertion(memberchk(r_prob_diagnostico_unico, RegR)),
    assertion(memberchk(r_comp_sinusitis_confirmatoria, RegR)),

    % 3. Caso contrato M1 (caso_demo -> enf_demo_a)
    evaluar_diagnostico(
        caso_demo,
        ses_u04_demo,
        [ev(ev_fiebre, positivo), ev(ev_dolor_retroocular, positivo)],
        [],
        DiagD, EstD, NivD, RankD, RegD
    ),
    assertion(EstD == confirmado_probable),
    assertion(DiagD == enf_demo_a),
    assertion(memberchk(NivD, [alto, medio])),
    RankD = [candidata_ranking(enf_demo_a, compatible, _, PD1, _, _, _)|_],
    assertion(PD1 >= 55),
    assertion(memberchk(r_prob_diagnostico_unico, RegD)).

% Q10 (plan-de-pruebas.md): caso respiratorio con patron de rinitis alergica
test(q10_caso_respiratorio_rinitis_alergica_probable) :-
    Evs = [
        ev(ev_congestion_nasal, positivo),
        ev(ev_estornudos_salvas, positivo),
        ev(ev_prurito_ocular_nasal, positivo),
        ev(ev_fiebre_moderada, negativo)
    ],
    Ants = [ant(ant_exposicion_alergenos_estacionales, positivo)],
    evaluar_diagnostico(
        caso_respiratorio_01,
        ses_q10,
        Evs,
        Ants,
        Diag, Est, Niv, Rank, Reg
    ),
    assertion(Est == confirmado_probable),
    assertion(Diag == rinitis_alergica),
    assertion(memberchk(Niv, [alto, medio])),
    Rank = [candidata_ranking(rinitis_alergica, compatible, _, PRin1, _, _, _)|_],
    assertion(PRin1 >= 55),
    assertion(memberchk(r_prob_diagnostico_unico, Reg)).

% U05 + Q01 + Q11: vacio -> insuficiente/indeterminado; compartida -> empate_clinico;
% todas excluidas -> todas_descartadas.
test(u05_vacio_empate_parcial_y_todas_descartadas) :-
    % 1. Lista vacia []
    evaluar_diagnostico(
        caso_fiebre_01,
        ses_u05_vacia,
        [],
        [],
        Diag0, Est0, Niv0, Rank0, Reg0
    ),
    assertion(Est0 == evidencia_insuficiente),
    assertion(Diag0 == ninguno),
    assertion(Niv0 == indeterminado),
    assertion(length(Rank0, 4)),
    forall(member(candidata_ranking(_, E, N, P, _, _, _), Rank0), (
        E == evidencia_insuficiente,
        N == indeterminado,
        P =:= 0
    )),
    assertion(memberchk(r_prob_evidencia_insuficiente, Reg0)),

    % 2a. Evidencia compartida parcial (fiebre: solo ev_fiebre_alta)
    evaluar_diagnostico(
        caso_fiebre_01,
        ses_u05_compartida,
        [ev(ev_fiebre_alta, positivo)],
        [],
        DiagE, EstE, _NivE, RankE, RegE
    ),
    assertion(EstE == empate_clinico),
    assertion(DiagE == ninguno),
    assertion(memberchk(r_prob_empate, RegE)),
    assertion(length(RankE, 4)),

    % 2b. Una sola evidencia no discriminante en respiratorio (Q11)
    evaluar_diagnostico(
        caso_respiratorio_01,
        ses_q11,
        [ev(ev_congestion_nasal, positivo)],
        [],
        DiagR, EstR, _NivR, _RankR, RegR
    ),
    assertion(memberchk(EstR, [evidencia_insuficiente, empate_clinico])),
    assertion(DiagR == ninguno),
    assertion(memberchk(r_prob_empate, RegR)),

    % 2b2. Evidencia parcial solo en una candidata (bronquitis) mantiene insuficiente sin forzar diagnostico
    evaluar_diagnostico(
        caso_respiratorio_01,
        ses_parcial_unica,
        [ev(ev_tos_productiva_prolongada, positivo)],
        [],
        DiagPar, EstPar, NivPar, RankPar, RegPar
    ),
    assertion(EstPar == evidencia_insuficiente),
    assertion(DiagPar == ninguno),
    assertion(NivPar == bajo),
    RankPar = [candidata_ranking(bronquitis, evidencia_insuficiente, bajo, _, [ev_tos_productiva_prolongada], [], [])|_],
    assertion(memberchk(r_prob_evidencia_insuficiente, RegPar)),

    % 2c. Empate entre dos candidatas ya compatibles (caso sintetico)
    evaluar_diagnostico(
        caso_sintetico_diag,
        ses_u05_empate_comp,
        [ev(ev_a1, positivo), ev(ev_b1, positivo)],
        [],
        DiagS, EstS, NivS, _RankS, RegS
    ),
    assertion(EstS == empate_clinico),
    assertion(DiagS == ninguno),
    assertion(NivS == bajo),
    assertion(memberchk(r_prob_empate, RegS)),

    % 3. Todas las candidatas descartadas (caso fiebre con las 4 pruebas negativas)
    EvsTodasDesc = [
        ev(ev_ns1_dengue, negativo),
        ev(ev_prueba_rapida_influenza, negativo),
        ev(ev_prueba_rapida_covid, negativo),
        ev(ev_radt_estreptococo, negativo)
    ],
    evaluar_diagnostico(
        caso_fiebre_01,
        ses_u05_todas_desc,
        EvsTodasDesc,
        [],
        DiagT, EstT, NivT, RankT, RegT
    ),
    assertion(EstT == todas_descartadas),
    assertion(DiagT == ninguno),
    assertion(NivT == indeterminado),
    assertion(memberchk(r_prob_todas_descartadas, RegT)),
    forall(member(candidata_ranking(_, ET, NT, PT, _, MotT, RegCT), RankT), (
        ET == descartada,
        NT == descartada,
        PT =:= 0,
        MotT \= [],
        RegCT \= []
    )).

% Q03 + U03 en diagnostico/9: NS1 negativo descarta dengue y revela motivo;
% evidencia en desconocido mantiene estado abierto.
test(u03_y_desconocido_no_descarta_en_diagnostico) :-
    EvsDesc = [
        ev(ev_fiebre_alta, positivo),
        ev(ev_dolor_retroocular, positivo),
        ev(ev_mialgias_artralgias, positivo),
        ev(ev_ns1_dengue, negativo)
    ],
    Ants = [ant(ant_viaje_zona_endemica, positivo)],
    evaluar_diagnostico(
        caso_fiebre_01,
        ses_q03,
        EvsDesc,
        Ants,
        DiagDesc, EstDesc, _NivDesc, RankDesc, RegDesc
    ),
    assertion(DiagDesc == ninguno),
    assertion(EstDesc \= confirmado_probable),
    assertion(memberchk(r_excl_dengue_ns1_neg, RegDesc)),
    once(member(
        candidata_ranking(
            dengue,
            descartada,
            descartada,
            0,
            EvsFavDengue,
            [criterio_exclusion_ev_ns1_dengue_negativo],
            [r_excl_dengue_ns1_neg]
        ),
        RankDesc
    )),
    assertion(memberchk(ev_fiebre_alta, EvsFavDengue)),

    % Con ev_ns1_dengue = desconocido, dengue NO se descarta y conserva confirmacion clinica media
    evaluar_diagnostico(
        caso_fiebre_01,
        ses_ns1_desconocido,
        [
            ev(ev_fiebre_alta, positivo),
            ev(ev_dolor_retroocular, positivo),
            ev(ev_mialgias_artralgias, positivo),
            ev(ev_ns1_dengue, desconocido)
        ],
        Ants,
        DiagAbierto, EstAbierto, NivAbierto, _RankAbierto, _RegAbierto
    ),
    assertion(EstAbierto == confirmado_probable),
    assertion(DiagAbierto == dengue),
    assertion(NivAbierto == medio).

% Q12 y control de aislamiento con sesion paralela intercalada y detalle (#18/#44)
test(aislamiento_sesion_paralela_y_detalle_candidata) :-
    evaluar_diagnostico(
        caso_fiebre_01,
        ses_paralela_a,
        [ev(ev_fiebre_alta, positivo), ev(ev_ns1_dengue, positivo)],
        [],
        DiagA, EstA, NivA, _RankA, _RegA
    ),
    evaluar_diagnostico(
        caso_fiebre_01,
        ses_paralela_b,
        [],
        [],
        DiagB, EstB, NivB, RankB, _RegB
    ),
    % Reutilizacion multifile de caso_sintetico_diag con exclusion via regla_exclusion_registrada/6
    evaluar_diagnostico(
        caso_sintetico_diag,
        ses_sint_excl,
        [ev(ev_a1, positivo), ev(ev_desc_alfa, negativo), ev(ev_b1, positivo)],
        [],
        DiagSint, EstSint, NivSint, _RankSint, RegSint
    ),
    detalle_candidata_diagnostico(
        caso_fiebre_01,
        ses_paralela_a,
        dengue,
        [ev(ev_fiebre_alta, positivo), ev(ev_ns1_dengue, positivo)],
        [],
        EstDet, NivDet, Detalle
    ),
    resumen_reglas_diagnostico(
        caso_fiebre_01,
        dengue,
        [ev(ev_fiebre_alta, positivo), ev(ev_ns1_dengue, negativo)],
        [],
        RegFavor, RegExcl
    ),

    assertion(EstA == confirmado_probable),
    assertion(DiagA == dengue),
    assertion(memberchk(NivA, [alto, medio])),
    assertion(EstB == evidencia_insuficiente),
    assertion(DiagB == ninguno),
    assertion(NivB == indeterminado),
    % Ninguna evidencia oculta aparece en RankingCandidatas de sesion B vacia
    forall(member(candidata_ranking(_, _, _, _, EvsFavB, _, _), RankB), EvsFavB == []),

    assertion(EstSint == confirmado_probable),
    assertion(DiagSint == hip_beta),
    assertion(NivSint == alto),
    assertion(memberchk(r_excl_sint_alfa, RegSint)),

    assertion(EstDet == compatible),
    assertion(NivDet == medio),
    assertion(Detalle = detalle_candidata(_, _, _, [], [r_comp_dengue_ns1])),
    assertion(RegFavor == []),
    assertion(RegExcl == [r_excl_dengue_ns1_neg]).

:- end_tests(diagnostico_exclusiones_y_probabilidad).
