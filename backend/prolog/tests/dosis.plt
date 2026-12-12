:- use_module(library(plunit)).
:- use_module('../dosis').

:- begin_tests(dosis_peso_y_edad).

% 1. Banda pediatrica FDA exacta en med_acetaminofen_160_susp
test(banda_peso_pediatrica_acetaminofen_y_limites_etiqueta) :-
    % Paciente de 6 anios y 20 kg -> banda 16.0-21.3 kg -> 240 mg c/4 h
    calcular_dosis(
        med_acetaminofen_160_susp,
        paciente(6, 20.0, no_aplica, [], [], []),
        Est1, Valor1, Uni1, Frec1, Reg1, Mot1
    ),
    assertion(Est1 == calculada),
    assertion(Valor1 =:= 240),
    assertion(Uni1 == mg),
    assertion(Frec1 =:= 4),
    assertion(Reg1 == r_dosis_banda_peso_pediatrica),
    assertion(Mot1 == dosis_pediatrica_por_banda_de_peso_dailymed),

    % Limite exacto superior (11 anios, 43.1 kg -> 480 mg c/4 h)
    calcular_dosis(
        med_acetaminofen_160_susp,
        paciente(11, 43.1, negativo, [], [], []),
        EstLim, ValorLim, UniLim, FrecLim, RegLim, _
    ),
    assertion(EstLim == calculada),
    assertion(ValorLim =:= 480),
    assertion(UniLim == mg),
    assertion(FrecLim =:= 4),
    assertion(RegLim == r_dosis_banda_peso_pediatrica),

    % Valor decimal intermedio (15.95 kg) entre bandas contiguas -> banda 240 mg
    calcular_dosis(
        med_acetaminofen_160_susp,
        paciente(4, 15.95, no_aplica, [], [], []),
        EstDec, ValDec, UniDec, FrecDec, RegDec, _
    ),
    assertion(EstDec == calculada),
    assertion(ValDec =:= 240),
    assertion(UniDec == mg),
    assertion(FrecDec =:= 4),
    assertion(RegDec == r_dosis_banda_peso_pediatrica),

    % Debajo de 2 anios o debajo de 10.9 kg -> fuera_de_alcance
    calcular_dosis(
        med_acetaminofen_160_susp,
        paciente(1, 9.0, no_aplica, [], [], []),
        EstBeb, ValBeb, UniBeb, FrecBeb, RegBeb, _
    ),
    assertion(EstBeb == fuera_de_alcance),
    assertion(ValBeb == no_aplica),
    assertion(UniBeb == no_aplica),
    assertion(FrecBeb == no_aplica),
    assertion(RegBeb == r_dosis_fuera_alcance_edad_peso),

    % Peso bajo (edad 2, peso 8.5 kg < 10.9 kg) -> fuera_de_alcance
    calcular_dosis(
        med_acetaminofen_160_susp,
        paciente(2, 8.5, no_aplica, [], [], []),
        EstBajo, ValBajo, _, _, RegBajo, _
    ),
    assertion(EstBajo == fuera_de_alcance),
    assertion(ValBajo == no_aplica),
    assertion(RegBajo == r_dosis_fuera_alcance_edad_peso).

% 2. Formula proporcional por peso con corte de adulto en amoxicilina y metronidazol
test(formula_peso_con_corte_40kg_y_tope_diario) :-
    % Amoxicilina en >=40 kg -> pauta estandar 500 mg c/12 h
    calcular_dosis(
        med_amoxicilina_500_cap,
        paciente(28, 72.0, no_aplica, [], [], []),
        EstAd, ValAd, UniAd, FrecAd, RegAd, _
    ),
    assertion(EstAd == calculada),
    assertion(ValAd =:= 500),
    assertion(UniAd == mg),
    assertion(FrecAd =:= 12),
    assertion(RegAd == r_dosis_estandar_adulto),

    % Amoxicilina en pediatrico 25 kg (<40 kg) -> 20 mg/kg/dia = 500 mg/dia -> 250 mg c/12 h
    calcular_dosis(
        med_amoxicilina_500_cap,
        paciente(7, 25.0, no_aplica, [], [], []),
        EstPed, ValPed, UniPed, FrecPed, RegPed, _
    ),
    assertion(EstPed == calculada),
    assertion(ValPed =:= 250),
    assertion(UniPed == mg),
    assertion(FrecPed =:= 12),
    assertion(RegPed == r_dosis_peso_mg_kg),

    % Metronidazol pediatrico 30 kg (<18 anios) -> 35 mg/kg/dia / 3 tomas = 350 mg c/8 h
    calcular_dosis(
        med_metronidazol_500_tab,
        paciente(9, 30.0, no_aplica, [], [], []),
        EstMet, ValMet, UniMet, FrecMet, RegMet, _
    ),
    assertion(EstMet == calculada),
    assertion(ValMet =:= 350),
    assertion(UniMet == mg),
    assertion(FrecMet =:= 8),
    assertion(RegMet == r_dosis_peso_mg_kg),

    % Tope diario obligatorio: adolescente 16 anios, 75 kg -> 75*35=2625 acotado a 2250 mg/dia = 750 mg c/8 h
    calcular_dosis(
        med_metronidazol_500_tab,
        paciente(16, 75.0, no_aplica, [], [], []),
        EstTope, ValTope, UniTope, FrecTope, RegTope, _
    ),
    assertion(EstTope == calculada),
    assertion(ValTope =:= 750),
    assertion(UniTope == mg),
    assertion(FrecTope =:= 8),
    assertion(RegTope == r_dosis_peso_mg_kg).

% 3. Dosis fija verificada en adultos y restriccion etaria
test(dosis_fija_adultos_detalle_y_fuera_de_rango_etario) :-
    calcular_dosis_detalle(
        med_acetaminofen_500_tab,
        paciente(28, 72.0, no_aplica, [penicilina], [], [loratadina]),
        EstAce, ValAce, UniAce, FrecAce, RegAce, _Mot, PobAce, MaxAce, UrlAce
    ),
    assertion(EstAce == calculada),
    assertion(ValAce =:= 1000),
    assertion(UniAce == mg),
    assertion(FrecAce =:= 6),
    assertion(RegAce == r_dosis_estandar_adulto),
    assertion(PobAce == adultos_y_adolescentes_12_mas),
    assertion(MaxAce == '3000 mg'),
    assertion(sub_atom(UrlAce, 0, _, _, 'https://dailymed.nlm.nih.gov/')),

    calcular_dosis(
        med_loratadina_10_tab,
        paciente(34, 64.0, negativo, [penicilina], [hipertension_arterial], [losartan]),
        EstLor, ValLor, UniLor, FrecLor, RegLor, _
    ),
    assertion(EstLor == calculada),
    assertion(ValLor =:= 10),
    assertion(UniLor == mg),
    assertion(FrecLor =:= 24),
    assertion(RegLor == r_dosis_estandar_adulto),

    % Menor de 18 anios en ibuprofeno 400 mg Rx -> fuera_de_alcance
    calcular_dosis(
        med_ibuprofeno_400_tab,
        paciente(14, 52.0, no_aplica, [], [], []),
        EstIbuMen, ValIbuMen, UniIbuMen, FrecIbuMen, RegIbuMen, _
    ),
    assertion(EstIbuMen == fuera_de_alcance),
    assertion(ValIbuMen == no_aplica),
    assertion(UniIbuMen == no_aplica),
    assertion(FrecIbuMen == no_aplica),
    assertion(RegIbuMen == r_dosis_fuera_alcance_edad_peso).

% 4. U11 (plan-de-pruebas.md): datos faltantes (PesoKg y EdadAnios en desconocido) y valores invalidos
test(u11_datos_faltantes_y_valores_invalidos) :-
    % U11: PesoKg = desconocido en farmaco dependiente de peso -> dato_faltante
    calcular_dosis(
        med_acetaminofen_160_susp,
        paciente(6, desconocido, no_aplica, [], [], []),
        EstSinPeso, ValSinPeso, UniSinPeso, FrecSinPeso, RegSinPeso, _
    ),
    assertion(EstSinPeso == dato_faltante),
    assertion(ValSinPeso == no_aplica),
    assertion(UniSinPeso == no_aplica),
    assertion(FrecSinPeso == no_aplica),
    assertion(sub_atom(RegSinPeso, 0, _, _, r_dosis_dato_faltante)),
    assertion(RegSinPeso == r_dosis_dato_faltante_peso),

    % EdadAnios = desconocido -> dato_faltante
    calcular_dosis(
        med_ibuprofeno_400_tab,
        paciente(desconocido, 70.0, no_aplica, [], [], []),
        EstSinEdad, ValSinEdad, UniSinEdad, FrecSinEdad, RegSinEdad, _
    ),
    assertion(EstSinEdad == dato_faltante),
    assertion(ValSinEdad == no_aplica),
    assertion(UniSinEdad == no_aplica),
    assertion(FrecSinEdad == no_aplica),
    assertion(RegSinEdad == r_dosis_dato_faltante_edad),

    % Peso <= 0 y Edad < 0 -> fuera_de_alcance
    calcular_dosis(
        med_acetaminofen_160_susp,
        paciente(6, 0, no_aplica, [], [], []),
        EstPesoCero, _, _, _, RegPesoCero, _
    ),
    assertion(EstPesoCero == fuera_de_alcance),
    assertion(RegPesoCero == r_dosis_fuera_alcance_edad_peso),

    calcular_dosis(
        med_acetaminofen_500_tab,
        paciente(-2, 15.0, no_aplica, [], [], []),
        EstEdadNeg, _, _, _, RegEdadNeg, _
    ),
    assertion(EstEdadNeg == fuera_de_alcance),
    assertion(RegEdadNeg == r_dosis_fuera_alcance_edad_peso).

% 5. Contraindicaciones duras del perfil, fichas parciales, no registrados y aislamiento
test(contraindicado_parcial_pendiente_no_registrado_y_aislamiento) :-
    % Alergia / embarazo / cronica / interaccion en ibuprofeno -> contraindicado
    calcular_dosis(
        med_ibuprofeno_400_tab,
        paciente(28, 72.0, no_aplica, [ibuprofeno], [], []),
        EstAl, VAl, UAl, FAl, RegAl, _
    ),
    assertion(EstAl == contraindicado),
    assertion(VAl == no_aplica),
    assertion(UAl == no_aplica),
    assertion(FAl == no_aplica),
    assertion(RegAl == r_dosis_contraindicado_perfil),

    calcular_dosis(
        med_ibuprofeno_400_tab,
        paciente(28, 62.0, positivo, [], [], []),
        EstEmb, _, _, _, RegEmb, _
    ),
    assertion(EstEmb == contraindicado),
    assertion(RegEmb == r_dosis_contraindicado_perfil),

    calcular_dosis(
        med_ibuprofeno_400_tab,
        paciente(45, 75.0, no_aplica, [], [ulcera_peptica], []),
        EstCr, _, _, _, RegCr, _
    ),
    assertion(EstCr == contraindicado),
    assertion(RegCr == r_dosis_contraindicado_perfil),

    calcular_dosis(
        med_ibuprofeno_400_tab,
        paciente(34, 64.0, negativo, [], [], [warfarina]),
        EstInt, _, _, _, RegInt, _
    ),
    assertion(EstInt == contraindicado),
    assertion(RegInt == r_dosis_contraindicado_perfil),

    % Ficha parcial/pendiente en #21 y medicamento inexistente -> fuera_de_alcance sin inventar
    calcular_dosis(
        med_albuterol_90mcg_inh,
        paciente(25, 68.0, negativo, [], [], []),
        EstParcial, VPar, UPar, FPar, RegParcial, _
    ),
    assertion(EstParcial == fuera_de_alcance),
    assertion(VPar == no_aplica),
    assertion(UPar == no_aplica),
    assertion(FPar == no_aplica),
    assertion(RegParcial == r_dosis_ficha_parcial_pendiente),

    calcular_dosis(
        med_inexistente_demo,
        paciente(28, 72.0, no_aplica, [], [], []),
        EstInex, _, _, _, RegInex, _
    ),
    assertion(EstInex == fuera_de_alcance),
    assertion(RegInex == r_dosis_medicamento_no_registrado),

    % Aislamiento: consultas intercaladas no alteran resultados previos
    calcular_dosis(
        med_acetaminofen_500_tab,
        paciente(28, 72.0, no_aplica, [], [], []),
        EstOk, ValOk, _, _, RegOk, _
    ),
    assertion(EstOk == calculada),
    assertion(ValOk =:= 1000),
    assertion(RegOk == r_dosis_estandar_adulto).

:- end_tests(dosis_peso_y_edad).
