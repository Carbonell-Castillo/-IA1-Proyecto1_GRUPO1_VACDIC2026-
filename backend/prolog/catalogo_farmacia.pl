:- module(catalogo_farmacia, [
    medicamento_catalogo/7,
    medicamento_indicacion/2,
    medicamento_contraindicacion/2,
    medicamento_interaccion/2,
    medicamento_limites/4,
    medicamento_alergia_cruzada/2,
    medicamento_dosis/8,
    medicamento_dosis_peso/8,
    medicamento_fuente/5,
    medicamentos_para_enfermedad/2,
    alternativa_distinto_principio/4,
    alternativa_segura_sin_riesgo/5
]).

/** <module> Catalogo farmaceutico estructurado en Prolog (M3, #21).

Modela 21 medicamentos verificados en DailyMed (NLM) cubriendo los tres
escenarios clinicos de Logic Detective (fiebre, respiratorio y digestivo),
alineados 1:1 con `backend/data/medicamentos/catalogo_medicamentos.json`,
el contrato Python-Prolog (#3) y el esquema PostgreSQL `medications` (#4).

Disenado para ser consumido sin colisiones ni estado mutable por los motores
de recomendacion segura (#22) y calculo de dosis academica (#45).
*/

% --- 0. Puente transparente hacia catalogo dinamico sincronizado desde BD (#28) ---

catalogo_dinamico_activo :-
    current_predicate(user:db_catalogo_farmacia_activo/0),
    user:db_catalogo_farmacia_activo.

%! medicamento_catalogo(?MedId, ?Nombre, ?PrincipioActivo, ?ClaseFarmacologica, ?Presentacion, ?Via, ?Activo) is nondet.
medicamento_catalogo(MedId, Nombre, Principio, Clase, Presentacion, Via, Activo) :-
    (   catalogo_dinamico_activo
    ->  current_predicate(user:db_medicamento/7),
        user:db_medicamento(MedId, Nombre, Principio, Clase, Presentacion, Via, Activo)
    ;   static_medicamento_catalogo(MedId, Nombre, Principio, Clase, Presentacion, Via, Activo)
    ).

%! medicamento_indicacion(?MedId, ?EnfermedadId) is nondet.
medicamento_indicacion(MedId, EnfermedadId) :-
    (   catalogo_dinamico_activo
    ->  current_predicate(user:db_medicamento_indicacion/2),
        user:db_medicamento_indicacion(MedId, EnfermedadId)
    ;   static_medicamento_indicacion(MedId, EnfermedadId)
    ).

%! medicamento_contraindicacion(?MedId, ?CondicionId) is nondet.
medicamento_contraindicacion(MedId, CondicionId) :-
    (   catalogo_dinamico_activo
    ->  current_predicate(user:db_medicamento_contraindicacion/2),
        user:db_medicamento_contraindicacion(MedId, CondicionId)
    ;   static_medicamento_contraindicacion(MedId, CondicionId)
    ).

%! medicamento_interaccion(?MedId, ?SustanciaId) is nondet.
medicamento_interaccion(MedId, SustanciaId) :-
    (   catalogo_dinamico_activo
    ->  current_predicate(user:db_medicamento_interaccion/2),
        user:db_medicamento_interaccion(MedId, SustanciaId)
    ;   static_medicamento_interaccion(MedId, SustanciaId)
    ).

%! medicamento_limites(?MedId, ?EdadMinAnios, ?EdadMaxAnios, ?SeguroEmbarazo) is nondet.
medicamento_limites(MedId, EdadMin, EdadMax, SeguroEmbarazo) :-
    (   catalogo_dinamico_activo
    ->  current_predicate(user:db_medicamento_limites/4),
        user:db_medicamento_limites(MedId, EdadMin, EdadMax, SeguroEmbarazo)
    ;   static_medicamento_limites(MedId, EdadMin, EdadMax, SeguroEmbarazo)
    ).

%! medicamento_alergia_cruzada(?PrincipioActivo, ?GrupoAlergia) is nondet.
medicamento_alergia_cruzada(PrincipioActivo, GrupoAlergia) :-
    (   catalogo_dinamico_activo
    ->  current_predicate(user:db_medicamento_alergia_cruzada/2),
        user:db_medicamento_alergia_cruzada(PrincipioActivo, GrupoAlergia)
    ;   static_medicamento_alergia_cruzada(PrincipioActivo, GrupoAlergia)
    ).

%! medicamento_dosis(?MedId, ?Valor, ?Unidad, ?Poblacion, ?FrecuenciaHoras, ?MaxDiario, ?MaxDiarioUnidad, ?EstadoVerificacion) is nondet.
medicamento_dosis(MedId, Valor, Unidad, Poblacion, FrecuenciaHoras, MaxDiario, MaxDiarioUnidad, EstadoVerificacion) :-
    (   catalogo_dinamico_activo
    ->  current_predicate(user:db_medicamento_dosis/8),
        user:db_medicamento_dosis(MedId, Valor, Unidad, Poblacion, FrecuenciaHoras, MaxDiario, MaxDiarioUnidad, EstadoVerificacion)
    ;   static_medicamento_dosis(MedId, Valor, Unidad, Poblacion, FrecuenciaHoras, MaxDiario, MaxDiarioUnidad, EstadoVerificacion)
    ).

%! medicamento_dosis_peso(?MedId, ?TipoRegla, ?MinPesoKg, ?MaxPesoKg, ?DosisMinOExacta, ?DosisMax, ?Unidad, ?FrecuenciaHoras) is nondet.
medicamento_dosis_peso(MedId, TipoRegla, MinPesoKg, MaxPesoKg, DosisMinOExacta, DosisMax, Unidad, FrecuenciaHoras) :-
    (   catalogo_dinamico_activo
    ->  current_predicate(user:db_medicamento_dosis_peso/8),
        user:db_medicamento_dosis_peso(MedId, TipoRegla, MinPesoKg, MaxPesoKg, DosisMinOExacta, DosisMax, Unidad, FrecuenciaHoras)
    ;   static_medicamento_dosis_peso(MedId, TipoRegla, MinPesoKg, MaxPesoKg, DosisMinOExacta, DosisMax, Unidad, FrecuenciaHoras)
    ).

%! medicamento_fuente(?MedId, ?SetId, ?Url, ?Seccion, ?FechaConsulta) is nondet.
medicamento_fuente(MedId, SetId, Url, Seccion, FechaConsulta) :-
    (   catalogo_dinamico_activo
    ->  current_predicate(user:db_medicamento_fuente/5),
        user:db_medicamento_fuente(MedId, SetId, Url, Seccion, FechaConsulta)
    ;   static_medicamento_fuente(MedId, SetId, Url, Seccion, FechaConsulta)
    ).

% --- 1. Metadatos principales del catalogo (21 medicamentos activos) ---

static_medicamento_catalogo(med_acetaminofen_500_tab,        'Acetaminofen 500 mg (tableta recubierta)',                      acetaminofen,             analgesico_antipiretico,               'Tableta recubierta 500 mg',                 oral,             true).
static_medicamento_catalogo(med_acetaminofen_160_susp,       'Acetaminofen infantil 160 mg/5 mL (suspension oral)',           acetaminofen,             analgesico_antipiretico,               'Suspension oral 160 mg/5 mL',               oral,             true).
static_medicamento_catalogo(med_ibuprofeno_400_tab,          'Ibuprofeno 400 mg (tableta recubierta)',                        ibuprofeno,               aine,                                  'Tableta recubierta 400 mg',                 oral,             true).
static_medicamento_catalogo(med_naproxeno_220_tab,           'Naproxeno sodico 220 mg / Aleve (capleta)',                     naproxeno,                aine,                                  'Capleta oral 220 mg',                       oral,             true).
static_medicamento_catalogo(med_oseltamivir_75_cap,          'Oseltamivir fosfato 75 mg (capsula)',                           oseltamivir,              antiviral_inhibidor_neuraminidasa,     'Capsula oral 75 mg',                        oral,             true).
static_medicamento_catalogo(med_amoxicilina_500_cap,         'Amoxicilina 500 mg (capsula)',                                  amoxicilina,              penicilina,                            'Capsula oral 500 mg',                        oral,             true).
static_medicamento_catalogo(med_azitromicina_500_tab,        'Azitromicina 500 mg (tableta recubierta)',                      azitromicina,             macrolidos,                            'Tableta recubierta 500 mg',                 oral,             true).
static_medicamento_catalogo(med_doxiciclina_100_cap,         'Doxiciclina 100 mg (capsula)',                                  doxiciclina,              tetraciclina,                          'Capsula oral 100 mg',                        oral,             true).
static_medicamento_catalogo(med_pseudoefedrina_30_tab,       'Pseudoefedrina HCl 30 mg / SudoGest (tableta)',                 pseudoefedrina,           descongestionante_simpaticomimetico,   'Tableta oral 30 mg',                        oral,             true).
static_medicamento_catalogo(med_loratadina_10_tab,           'Loratadina 10 mg (tableta)',                                    loratadina,               antihistaminico_h1,                    'Tableta oral 10 mg',                        oral,             true).
static_medicamento_catalogo(med_cetirizina_10_tab,           'Cetirizina HCl 10 mg (tableta recubierta)',                     cetirizina,               antihistaminico_h1,                    'Tableta recubierta 10 mg',                  oral,             true).
static_medicamento_catalogo(med_fluticasona_50mcg_spr,       'Propionato de fluticasona 50 mcg/aplicacion (spray nasal)',     propionato_fluticasona,   corticosteroide_nasal,                 'Spray nasal medido 50 mcg/aplicacion',      nasal,            true).
static_medicamento_catalogo(med_albuterol_90mcg_inh,         'Albuterol sulfato 90 mcg/inhalacion (aerosol inhalador)',       albuterol,                broncodilatador_beta2_agonista,        'Aerosol para inhalacion oral 90 mcg/aplicacion', inhalatoria_oral, true).
static_medicamento_catalogo(med_dextrometorfano_30_susp,     'Dextrometorfano polistirex 30 mg/5 mL (suspension liberacion prolongada)', dextrometorfano_polistirex, antitusivo,                        'Suspension oral LP 30 mg/5 mL',             oral,             true).
static_medicamento_catalogo(med_metronidazol_500_tab,        'Metronidazol 500 mg (tableta)',                                 metronidazol,             antiparasitario_nitroimidazol,         'Tableta oral 500 mg',                        oral,             true).
static_medicamento_catalogo(med_paromomicina_250_cap,        'Paromomicina sulfato 250 mg / Humatin (capsula)',               paromomicina,             aminoglucosido_luminal,                'Capsula oral 250 mg',                        oral,             true).
static_medicamento_catalogo(med_loperamida_2_cap,            'Loperamida HCl 2 mg (capsula blanda)',                          loperamida,               antidiarreico_antimotilidad,           'Capsula blanda 2 mg',                       oral,             true).
static_medicamento_catalogo(med_subsalicilato_bismuto_262_tab, 'Subsalicilato de bismuto 262 mg (tableta masticable)',        subsalicilato_bismuto,    antidiarreico_gastroprotector_salicilato, 'Tableta masticable 262 mg',               oral,             true).
static_medicamento_catalogo(med_omeprazol_20_cap,            'Omeprazol magnesio 20 mg (capsula liberacion retardada)',       omeprazol,                inhibidor_bomba_protones,              'Capsula liberacion retardada 20 mg',        oral,             true).
static_medicamento_catalogo(med_famotidina_10_tab,           'Famotidina 10 mg (tableta)',                                    famotidina,               antagonista_h2,                        'Tableta oral 10 mg',                        oral,             true).
static_medicamento_catalogo(med_ondansetron_4_tab,           'Ondansetron HCl 4 mg (tableta recubierta)',                     ondansetron,              antiemetico_antagonista_5ht3,          'Tableta recubierta 4 mg',                   oral,             true).

% --- 2. Indicaciones terapeuticas por enfermedad candidata ---

static_medicamento_indicacion(med_acetaminofen_500_tab, dengue).
static_medicamento_indicacion(med_acetaminofen_500_tab, influenza).
static_medicamento_indicacion(med_acetaminofen_500_tab, covid_19).
static_medicamento_indicacion(med_acetaminofen_500_tab, faringitis_bacteriana).
static_medicamento_indicacion(med_acetaminofen_500_tab, resfriado_comun).
static_medicamento_indicacion(med_acetaminofen_500_tab, sinusitis).
static_medicamento_indicacion(med_acetaminofen_500_tab, bronquitis).

static_medicamento_indicacion(med_acetaminofen_160_susp, dengue).
static_medicamento_indicacion(med_acetaminofen_160_susp, influenza).
static_medicamento_indicacion(med_acetaminofen_160_susp, covid_19).
static_medicamento_indicacion(med_acetaminofen_160_susp, faringitis_bacteriana).
static_medicamento_indicacion(med_acetaminofen_160_susp, resfriado_comun).
static_medicamento_indicacion(med_acetaminofen_160_susp, sinusitis).

static_medicamento_indicacion(med_ibuprofeno_400_tab, influenza).
static_medicamento_indicacion(med_ibuprofeno_400_tab, covid_19).
static_medicamento_indicacion(med_ibuprofeno_400_tab, faringitis_bacteriana).
static_medicamento_indicacion(med_ibuprofeno_400_tab, resfriado_comun).
static_medicamento_indicacion(med_ibuprofeno_400_tab, sinusitis).
static_medicamento_indicacion(med_ibuprofeno_400_tab, bronquitis).

static_medicamento_indicacion(med_naproxeno_220_tab, influenza).
static_medicamento_indicacion(med_naproxeno_220_tab, covid_19).
static_medicamento_indicacion(med_naproxeno_220_tab, faringitis_bacteriana).
static_medicamento_indicacion(med_naproxeno_220_tab, resfriado_comun).
static_medicamento_indicacion(med_naproxeno_220_tab, sinusitis).

static_medicamento_indicacion(med_oseltamivir_75_cap, influenza).

static_medicamento_indicacion(med_amoxicilina_500_cap, faringitis_bacteriana).
static_medicamento_indicacion(med_amoxicilina_500_cap, sinusitis).

static_medicamento_indicacion(med_azitromicina_500_tab, faringitis_bacteriana).
static_medicamento_indicacion(med_azitromicina_500_tab, sinusitis).
static_medicamento_indicacion(med_azitromicina_500_tab, bronquitis).

static_medicamento_indicacion(med_doxiciclina_100_cap, bronquitis).
static_medicamento_indicacion(med_doxiciclina_100_cap, sinusitis).

static_medicamento_indicacion(med_pseudoefedrina_30_tab, resfriado_comun).
static_medicamento_indicacion(med_pseudoefedrina_30_tab, rinitis_alergica).
static_medicamento_indicacion(med_pseudoefedrina_30_tab, sinusitis).

static_medicamento_indicacion(med_loratadina_10_tab, rinitis_alergica).

static_medicamento_indicacion(med_cetirizina_10_tab, rinitis_alergica).

static_medicamento_indicacion(med_fluticasona_50mcg_spr, rinitis_alergica).

static_medicamento_indicacion(med_albuterol_90mcg_inh, bronquitis).

static_medicamento_indicacion(med_dextrometorfano_30_susp, bronquitis).
static_medicamento_indicacion(med_dextrometorfano_30_susp, resfriado_comun).

static_medicamento_indicacion(med_metronidazol_500_tab, amebiasis).

static_medicamento_indicacion(med_paromomicina_250_cap, amebiasis).

static_medicamento_indicacion(med_loperamida_2_cap, gastroenteritis_viral).

static_medicamento_indicacion(med_subsalicilato_bismuto_262_tab, gastroenteritis_viral).
static_medicamento_indicacion(med_subsalicilato_bismuto_262_tab, intoxicacion_alimentaria).

static_medicamento_indicacion(med_omeprazol_20_cap, gastritis).

static_medicamento_indicacion(med_famotidina_10_tab, gastritis).

static_medicamento_indicacion(med_ondansetron_4_tab, gastroenteritis_viral).
static_medicamento_indicacion(med_ondansetron_4_tab, intoxicacion_alimentaria).

% --- 3. Contraindicaciones por condicion clinica, enfermedad o alergia ---

static_medicamento_contraindicacion(med_acetaminofen_500_tab, alergia_acetaminofen).
static_medicamento_contraindicacion(med_acetaminofen_500_tab, insuficiencia_hepatica_grave).

static_medicamento_contraindicacion(med_acetaminofen_160_susp, alergia_acetaminofen).
static_medicamento_contraindicacion(med_acetaminofen_160_susp, insuficiencia_hepatica_grave).

static_medicamento_contraindicacion(med_ibuprofeno_400_tab, dengue).
static_medicamento_contraindicacion(med_ibuprofeno_400_tab, ulcera_peptica).
static_medicamento_contraindicacion(med_ibuprofeno_400_tab, hemorragia_digestiva).
static_medicamento_contraindicacion(med_ibuprofeno_400_tab, gastritis).
static_medicamento_contraindicacion(med_ibuprofeno_400_tab, gastritis_cronica).
static_medicamento_contraindicacion(med_ibuprofeno_400_tab, insuficiencia_renal_grave).
static_medicamento_contraindicacion(med_ibuprofeno_400_tab, cirugia_bypass_coronario).
static_medicamento_contraindicacion(med_ibuprofeno_400_tab, asma_sensible_aines).
static_medicamento_contraindicacion(med_ibuprofeno_400_tab, alergia_ibuprofeno).
static_medicamento_contraindicacion(med_ibuprofeno_400_tab, alergia_aines).
static_medicamento_contraindicacion(med_ibuprofeno_400_tab, embarazo_tercer_trimestre).

static_medicamento_contraindicacion(med_naproxeno_220_tab, dengue).
static_medicamento_contraindicacion(med_naproxeno_220_tab, ulcera_peptica).
static_medicamento_contraindicacion(med_naproxeno_220_tab, hemorragia_digestiva).
static_medicamento_contraindicacion(med_naproxeno_220_tab, gastritis).
static_medicamento_contraindicacion(med_naproxeno_220_tab, gastritis_cronica).
static_medicamento_contraindicacion(med_naproxeno_220_tab, asma_sensible_aines).
static_medicamento_contraindicacion(med_naproxeno_220_tab, alergia_naproxeno).
static_medicamento_contraindicacion(med_naproxeno_220_tab, alergia_aines).
static_medicamento_contraindicacion(med_naproxeno_220_tab, embarazo_tercer_trimestre).

static_medicamento_contraindicacion(med_oseltamivir_75_cap, alergia_oseltamivir).

static_medicamento_contraindicacion(med_amoxicilina_500_cap, alergia_amoxicilina).
static_medicamento_contraindicacion(med_amoxicilina_500_cap, alergia_penicilina).
static_medicamento_contraindicacion(med_amoxicilina_500_cap, alergia_betalactamicos).

static_medicamento_contraindicacion(med_azitromicina_500_tab, alergia_azitromicina).
static_medicamento_contraindicacion(med_azitromicina_500_tab, alergia_macrolidos).
static_medicamento_contraindicacion(med_azitromicina_500_tab, disfuncion_hepatica_por_azitromicina).

static_medicamento_contraindicacion(med_doxiciclina_100_cap, alergia_doxiciclina).
static_medicamento_contraindicacion(med_doxiciclina_100_cap, alergia_tetraciclinas).
static_medicamento_contraindicacion(med_doxiciclina_100_cap, embarazo).

static_medicamento_contraindicacion(med_pseudoefedrina_30_tab, hipertension_arterial).
static_medicamento_contraindicacion(med_pseudoefedrina_30_tab, cardiopatia).
static_medicamento_contraindicacion(med_pseudoefedrina_30_tab, uso_imao).
static_medicamento_contraindicacion(med_pseudoefedrina_30_tab, alergia_pseudoefedrina).

static_medicamento_contraindicacion(med_loratadina_10_tab, alergia_loratadina).
static_medicamento_contraindicacion(med_loratadina_10_tab, alergia_antihistaminicos).
static_medicamento_contraindicacion(med_loratadina_10_tab, insuficiencia_hepatica_o_renal_sin_supervision).

static_medicamento_contraindicacion(med_cetirizina_10_tab, alergia_cetirizina).
static_medicamento_contraindicacion(med_cetirizina_10_tab, alergia_hidroxizina).
static_medicamento_contraindicacion(med_cetirizina_10_tab, alergia_antihistaminicos).
static_medicamento_contraindicacion(med_cetirizina_10_tab, insuficiencia_renal_grave).

static_medicamento_contraindicacion(med_fluticasona_50mcg_spr, alergia_propionato_fluticasona).

static_medicamento_contraindicacion(med_albuterol_90mcg_inh, alergia_albuterol).
static_medicamento_contraindicacion(med_albuterol_90mcg_inh, broncoespasmo_paradojico_previo).

static_medicamento_contraindicacion(med_dextrometorfano_30_susp, uso_imao).
static_medicamento_contraindicacion(med_dextrometorfano_30_susp, alergia_dextrometorfano).
static_medicamento_contraindicacion(med_dextrometorfano_30_susp, alergia_sulfitos).
static_medicamento_contraindicacion(med_dextrometorfano_30_susp, tos_productiva_cronica_asma).

static_medicamento_contraindicacion(med_metronidazol_500_tab, alergia_metronidazol).
static_medicamento_contraindicacion(med_metronidazol_500_tab, alergia_nitroimidazoles).
static_medicamento_contraindicacion(med_metronidazol_500_tab, embarazo_primer_trimestre).
static_medicamento_contraindicacion(med_metronidazol_500_tab, consumo_alcohol).
static_medicamento_contraindicacion(med_metronidazol_500_tab, uso_disulfiram).

static_medicamento_contraindicacion(med_paromomicina_250_cap, alergia_paromomicina).
static_medicamento_contraindicacion(med_paromomicina_250_cap, alergia_aminoglucosidos).
static_medicamento_contraindicacion(med_paromomicina_250_cap, obstruccion_intestinal).
static_medicamento_contraindicacion(med_paromomicina_250_cap, lesiones_ulcerativas_intestinales_graves).

static_medicamento_contraindicacion(med_loperamida_2_cap, amebiasis).
static_medicamento_contraindicacion(med_loperamida_2_cap, heces_con_sangre_o_negras).
static_medicamento_contraindicacion(med_loperamida_2_cap, fiebre_alta_disenteria).
static_medicamento_contraindicacion(med_loperamida_2_cap, alergia_loperamida).

static_medicamento_contraindicacion(med_subsalicilato_bismuto_262_tab, alergia_salicilatos).
static_medicamento_contraindicacion(med_subsalicilato_bismuto_262_tab, ulcera_peptica).
static_medicamento_contraindicacion(med_subsalicilato_bismuto_262_tab, hemorragia_digestiva).
static_medicamento_contraindicacion(med_subsalicilato_bismuto_262_tab, heces_con_sangre_o_negras).
static_medicamento_contraindicacion(med_subsalicilato_bismuto_262_tab, dengue).
static_medicamento_contraindicacion(med_subsalicilato_bismuto_262_tab, amebiasis).
static_medicamento_contraindicacion(med_subsalicilato_bismuto_262_tab, sindrome_reye_pediatrico).

static_medicamento_contraindicacion(med_omeprazol_20_cap, alergia_omeprazol).
static_medicamento_contraindicacion(med_omeprazol_20_cap, alergia_ibp).
static_medicamento_contraindicacion(med_omeprazol_20_cap, disfagia_hematemesis_alarma).
static_medicamento_contraindicacion(med_omeprazol_20_cap, heces_con_sangre_o_negras).

static_medicamento_contraindicacion(med_famotidina_10_tab, alergia_famotidina).
static_medicamento_contraindicacion(med_famotidina_10_tab, alergia_antagonistas_h2).
static_medicamento_contraindicacion(med_famotidina_10_tab, disfagia_hematemesis_alarma).
static_medicamento_contraindicacion(med_famotidina_10_tab, heces_con_sangre_o_negras).

static_medicamento_contraindicacion(med_ondansetron_4_tab, alergia_ondansetron).
static_medicamento_contraindicacion(med_ondansetron_4_tab, uso_apomorfina).
static_medicamento_contraindicacion(med_ondansetron_4_tab, sindrome_qt_largo_congenito).

% --- 4. Interacciones medicamentosas por principio activo o clase ---

static_medicamento_interaccion(med_acetaminofen_500_tab, warfarina).
static_medicamento_interaccion(med_acetaminofen_500_tab, alcohol).

static_medicamento_interaccion(med_acetaminofen_160_susp, warfarina).
static_medicamento_interaccion(med_acetaminofen_160_susp, alcohol).

static_medicamento_interaccion(med_ibuprofeno_400_tab, losartan).
static_medicamento_interaccion(med_ibuprofeno_400_tab, warfarina).
static_medicamento_interaccion(med_ibuprofeno_400_tab, clopidogrel).
static_medicamento_interaccion(med_ibuprofeno_400_tab, aspirina).
static_medicamento_interaccion(med_ibuprofeno_400_tab, ieca).
static_medicamento_interaccion(med_ibuprofeno_400_tab, naproxeno).
static_medicamento_interaccion(med_ibuprofeno_400_tab, litio).
static_medicamento_interaccion(med_ibuprofeno_400_tab, metotrexato).

static_medicamento_interaccion(med_naproxeno_220_tab, losartan).
static_medicamento_interaccion(med_naproxeno_220_tab, warfarina).
static_medicamento_interaccion(med_naproxeno_220_tab, clopidogrel).
static_medicamento_interaccion(med_naproxeno_220_tab, aspirina).
static_medicamento_interaccion(med_naproxeno_220_tab, ibuprofeno).

static_medicamento_interaccion(med_oseltamivir_75_cap, vacuna_influenza_viva_atenuada).

static_medicamento_interaccion(med_amoxicilina_500_cap, warfarina).
static_medicamento_interaccion(med_amoxicilina_500_cap, alopurinol).
static_medicamento_interaccion(med_amoxicilina_500_cap, probenecid).
static_medicamento_interaccion(med_amoxicilina_500_cap, anticonceptivos_orales).

static_medicamento_interaccion(med_azitromicina_500_tab, warfarina).
static_medicamento_interaccion(med_azitromicina_500_tab, nelfinavir).
static_medicamento_interaccion(med_azitromicina_500_tab, ondansetron).
static_medicamento_interaccion(med_azitromicina_500_tab, farmacos_prolongan_qt).

static_medicamento_interaccion(med_doxiciclina_100_cap, subsalicilato_bismuto).
static_medicamento_interaccion(med_doxiciclina_100_cap, warfarina).
static_medicamento_interaccion(med_doxiciclina_100_cap, antiacidos_calcio_hierro_magnesio).

static_medicamento_interaccion(med_pseudoefedrina_30_tab, imao).
static_medicamento_interaccion(med_pseudoefedrina_30_tab, losartan).
static_medicamento_interaccion(med_pseudoefedrina_30_tab, antihipertensivos).
static_medicamento_interaccion(med_pseudoefedrina_30_tab, albuterol).

static_medicamento_interaccion(med_loratadina_10_tab, alcohol).

static_medicamento_interaccion(med_cetirizina_10_tab, alcohol).
static_medicamento_interaccion(med_cetirizina_10_tab, depresores_snc).

static_medicamento_interaccion(med_fluticasona_50mcg_spr, ritonavir).
static_medicamento_interaccion(med_fluticasona_50mcg_spr, ketoconazol).

static_medicamento_interaccion(med_albuterol_90mcg_inh, betabloqueadores).
static_medicamento_interaccion(med_albuterol_90mcg_inh, pseudoefedrina).
static_medicamento_interaccion(med_albuterol_90mcg_inh, diureticos).
static_medicamento_interaccion(med_albuterol_90mcg_inh, imao).
static_medicamento_interaccion(med_albuterol_90mcg_inh, antidepresivos_triciclicos).

static_medicamento_interaccion(med_dextrometorfano_30_susp, imao).
static_medicamento_interaccion(med_dextrometorfano_30_susp, isrs).
static_medicamento_interaccion(med_dextrometorfano_30_susp, ondansetron).

static_medicamento_interaccion(med_metronidazol_500_tab, alcohol).
static_medicamento_interaccion(med_metronidazol_500_tab, disulfiram).
static_medicamento_interaccion(med_metronidazol_500_tab, warfarina).
static_medicamento_interaccion(med_metronidazol_500_tab, litio).

static_medicamento_interaccion(med_loperamida_2_cap, farmacos_prolongan_qt).

static_medicamento_interaccion(med_subsalicilato_bismuto_262_tab, doxiciclina).
static_medicamento_interaccion(med_subsalicilato_bismuto_262_tab, warfarina).
static_medicamento_interaccion(med_subsalicilato_bismuto_262_tab, clopidogrel).
static_medicamento_interaccion(med_subsalicilato_bismuto_262_tab, aspirina).
static_medicamento_interaccion(med_subsalicilato_bismuto_262_tab, ibuprofeno).
static_medicamento_interaccion(med_subsalicilato_bismuto_262_tab, naproxeno).

static_medicamento_interaccion(med_omeprazol_20_cap, clopidogrel).
static_medicamento_interaccion(med_omeprazol_20_cap, warfarina).
static_medicamento_interaccion(med_omeprazol_20_cap, metotrexato).
static_medicamento_interaccion(med_omeprazol_20_cap, atazanavir).

static_medicamento_interaccion(med_famotidina_10_tab, otros_reductores_acido).

static_medicamento_interaccion(med_ondansetron_4_tab, apomorfina).
static_medicamento_interaccion(med_ondansetron_4_tab, dextrometorfano).
static_medicamento_interaccion(med_ondansetron_4_tab, isrs).
static_medicamento_interaccion(med_ondansetron_4_tab, azitromicina).
static_medicamento_interaccion(med_ondansetron_4_tab, farmacos_prolongan_qt).

% --- 5. Limites poblacionales (edad en anios y embarazo) ---

static_medicamento_limites(med_acetaminofen_500_tab,          12,        no_aplica, precaucion).
static_medicamento_limites(med_acetaminofen_160_susp,         2,         11,        desconocido).
static_medicamento_limites(med_ibuprofeno_400_tab,            18,        no_aplica, no).
static_medicamento_limites(med_naproxeno_220_tab,             12,        no_aplica, no).
static_medicamento_limites(med_oseltamivir_75_cap,            13,        no_aplica, precaucion).
static_medicamento_limites(med_amoxicilina_500_cap,           0.25,      no_aplica, precaucion).
static_medicamento_limites(med_azitromicina_500_tab,          18,        no_aplica, precaucion).
static_medicamento_limites(med_doxiciclina_100_cap,           8,         no_aplica, no).
static_medicamento_limites(med_pseudoefedrina_30_tab,         6,         no_aplica, precaucion).
static_medicamento_limites(med_loratadina_10_tab,             6,         no_aplica, precaucion).
static_medicamento_limites(med_cetirizina_10_tab,             6,         no_aplica, precaucion).
static_medicamento_limites(med_fluticasona_50mcg_spr,         4,         no_aplica, precaucion).
static_medicamento_limites(med_albuterol_90mcg_inh,           4,         no_aplica, precaucion).
static_medicamento_limites(med_dextrometorfano_30_susp,       4,         no_aplica, precaucion).
static_medicamento_limites(med_metronidazol_500_tab,          no_aplica, no_aplica, no).
static_medicamento_limites(med_paromomicina_250_cap,          no_aplica, no_aplica, desconocido).
static_medicamento_limites(med_loperamida_2_cap,              12,        no_aplica, precaucion).
static_medicamento_limites(med_subsalicilato_bismuto_262_tab, 12,        no_aplica, no).
static_medicamento_limites(med_omeprazol_20_cap,              18,        no_aplica, precaucion).
static_medicamento_limites(med_famotidina_10_tab,             12,        no_aplica, precaucion).
static_medicamento_limites(med_ondansetron_4_tab,             4,         no_aplica, precaucion).

% --- 6. Reactividad cruzada de alergias por principio activo ---

static_medicamento_alergia_cruzada(acetaminofen,             acetaminofen).
static_medicamento_alergia_cruzada(ibuprofeno,               ibuprofeno).
static_medicamento_alergia_cruzada(ibuprofeno,               aines).
static_medicamento_alergia_cruzada(naproxeno,                naproxeno).
static_medicamento_alergia_cruzada(naproxeno,                aines).
static_medicamento_alergia_cruzada(oseltamivir,              oseltamivir).
static_medicamento_alergia_cruzada(amoxicilina,              amoxicilina).
static_medicamento_alergia_cruzada(amoxicilina,              penicilina).
static_medicamento_alergia_cruzada(amoxicilina,              betalactamicos).
static_medicamento_alergia_cruzada(azitromicina,             azitromicina).
static_medicamento_alergia_cruzada(azitromicina,             macrolidos).
static_medicamento_alergia_cruzada(doxiciclina,              doxiciclina).
static_medicamento_alergia_cruzada(doxiciclina,              tetraciclinas).
static_medicamento_alergia_cruzada(pseudoefedrina,           pseudoefedrina).
static_medicamento_alergia_cruzada(pseudoefedrina,           simpaticomimeticos).
static_medicamento_alergia_cruzada(loratadina,               loratadina).
static_medicamento_alergia_cruzada(loratadina,               antihistaminicos).
static_medicamento_alergia_cruzada(cetirizina,               cetirizina).
static_medicamento_alergia_cruzada(cetirizina,               hidroxizina).
static_medicamento_alergia_cruzada(cetirizina,               antihistaminicos).
static_medicamento_alergia_cruzada(propionato_fluticasona,   propionato_fluticasona).
static_medicamento_alergia_cruzada(propionato_fluticasona,   corticosteroides_nasales).
static_medicamento_alergia_cruzada(albuterol,                albuterol).
static_medicamento_alergia_cruzada(albuterol,                beta2_agonistas).
static_medicamento_alergia_cruzada(dextrometorfano_polistirex, dextrometorfano_polistirex).
static_medicamento_alergia_cruzada(dextrometorfano_polistirex, dextrometorfano).
static_medicamento_alergia_cruzada(dextrometorfano_polistirex, sulfitos).
static_medicamento_alergia_cruzada(metronidazol,             metronidazol).
static_medicamento_alergia_cruzada(metronidazol,             nitroimidazoles).
static_medicamento_alergia_cruzada(paromomicina,             paromomicina).
static_medicamento_alergia_cruzada(paromomicina,             aminoglucosidos).
static_medicamento_alergia_cruzada(loperamida,               loperamida).
static_medicamento_alergia_cruzada(subsalicilato_bismuto,    subsalicilato_bismuto).
static_medicamento_alergia_cruzada(subsalicilato_bismuto,    salicilatos).
static_medicamento_alergia_cruzada(subsalicilato_bismuto,    aines).
static_medicamento_alergia_cruzada(omeprazol,                omeprazol).
static_medicamento_alergia_cruzada(omeprazol,                ibp).
static_medicamento_alergia_cruzada(famotidina,               famotidina).
static_medicamento_alergia_cruzada(famotidina,               antagonistas_h2).
static_medicamento_alergia_cruzada(ondansetron,              ondansetron).
static_medicamento_alergia_cruzada(ondansetron,              antagonistas_5ht3).

% --- 7. Dosis de referencia estandar y reglas ponderales para #45 ---

static_medicamento_dosis(med_acetaminofen_500_tab,        1000,      mg,            adultos_y_adolescentes_12_mas,        6,  3000,      mg,        verificado).
static_medicamento_dosis(med_acetaminofen_160_susp,       160,       mg,            pediatrico_2_a_11_anios_por_peso,     4,  2400,      mg,        verificado).
static_medicamento_dosis(med_ibuprofeno_400_tab,          400,       mg,            adultos,                              6,  3200,      mg,        verificado).
static_medicamento_dosis(med_naproxeno_220_tab,           220,       mg,            adultos_y_adolescentes_12_mas,        8,  660,       mg,        verificado).
static_medicamento_dosis(med_oseltamivir_75_cap,          75,        mg,            adultos_y_adolescentes_13_mas,        12, 150,       mg,        verificado).
static_medicamento_dosis(med_amoxicilina_500_cap,         500,       mg,            adultos_y_pediatrico_mayor_40_kg,     12, 1750,      mg,        verificado).
static_medicamento_dosis(med_azitromicina_500_tab,        500,       mg,            adultos,                              24, 500,       mg,        verificado).
static_medicamento_dosis(med_doxiciclina_100_cap,         100,       mg,            adultos_y_pediatrico_mayor_45_kg,     12, 200,       mg,        verificado).
static_medicamento_dosis(med_pseudoefedrina_30_tab,       60,        mg,            adultos_y_adolescentes_12_mas,        6,  240,       mg,        verificado).
static_medicamento_dosis(med_loratadina_10_tab,           10,        mg,            adultos_y_ninos_6_mas,                24, 10,        mg,        verificado).
static_medicamento_dosis(med_cetirizina_10_tab,           10,        mg,            adultos_y_ninos_6_mas,                24, 10,        mg,        verificado).
static_medicamento_dosis(med_fluticasona_50mcg_spr,       200,       mcg,           adultos_y_adolescentes_12_mas,        24, 200,       mcg,       verificado).
static_medicamento_dosis(med_albuterol_90mcg_inh,         180,       mcg,           adultos_y_ninos_4_mas,                4,  no_aplica, no_aplica, parcial_pendiente_techo_24h).
static_medicamento_dosis(med_dextrometorfano_30_susp,     60,        mg,            adultos_y_adolescentes_12_mas,        12, 120,       mg,        verificado).
static_medicamento_dosis(med_metronidazol_500_tab,        750,       mg,            adultos,                              8,  2250,      mg,        verificado).
static_medicamento_dosis(med_paromomicina_250_cap,        no_aplica, 'mg/kg/dia',   adultos_y_pediatrico_por_peso,        8,  no_aplica, no_aplica, parcial_pendiente_techo_peso).
static_medicamento_dosis(med_loperamida_2_cap,            4,         mg,            adultos_y_adolescentes_12_mas,        6,  8,         mg,        verificado).
static_medicamento_dosis(med_subsalicilato_bismuto_262_tab, 524,     mg,            adultos_y_adolescentes_12_mas,        1,  4192,      mg,        verificado).
static_medicamento_dosis(med_omeprazol_20_cap,            20,        mg,            adultos_18_mas,                       24, 20,        mg,        verificado).
static_medicamento_dosis(med_famotidina_10_tab,           10,        mg,            adultos_y_adolescentes_12_mas,        12, 20,        mg,        verificado).
static_medicamento_dosis(med_ondansetron_4_tab,           4,         mg,            adultos_y_ninos_4_mas_nausea_emesis,  8,  24,        mg,        parcial_indicacion_antiemetica_general).

static_medicamento_dosis_peso(med_acetaminofen_160_susp, banda_peso, 10.9,      15.9,      160, 160, mg,           4).
static_medicamento_dosis_peso(med_acetaminofen_160_susp, banda_peso, 16.0,      21.3,      240, 240, mg,           4).
static_medicamento_dosis_peso(med_acetaminofen_160_susp, banda_peso, 21.4,      26.8,      320, 320, mg,           4).
static_medicamento_dosis_peso(med_acetaminofen_160_susp, banda_peso, 26.9,      32.2,      400, 400, mg,           4).
static_medicamento_dosis_peso(med_acetaminofen_160_susp, banda_peso, 32.3,      43.1,      480, 480, mg,           4).
static_medicamento_dosis_peso(med_amoxicilina_500_cap,   por_kg_dia, no_aplica, 40.0,      20,  45,  'mg/kg/dia',  12).
static_medicamento_dosis_peso(med_metronidazol_500_tab,  por_kg_dia, no_aplica, no_aplica, 35,  50,  'mg/kg/dia',  8).
static_medicamento_dosis_peso(med_paromomicina_250_cap,  por_kg_dia, no_aplica, no_aplica, 25,  35,  'mg/kg/dia',  8).

% --- 8. Trazabilidad DailyMed (URL especifica, seccion y fecha) ---

static_medicamento_fuente(med_acetaminofen_500_tab,        '60b17fc3-3a97-e613-e063-6394a90a8934', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=60b17fc3-3a97-e613-e063-6394a90a8934', 'DRUG FACTS (Uses, Warnings, Directions, Overdose warning)', '2026-12-09').
static_medicamento_fuente(med_acetaminofen_160_susp,       '8ebd2cb6-ab13-432f-a60b-f9a8e089abf0', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=8ebd2cb6-ab13-432f-a60b-f9a8e089abf0', 'Active ingredient, Uses, Warnings, Directions (chart)', '2026-12-09').
static_medicamento_fuente(med_ibuprofeno_400_tab,          '2572ed69-d5a7-4513-a202-aca3230e7ec5', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2572ed69-d5a7-4513-a202-aca3230e7ec5', 'INDICATIONS AND USAGE, CONTRAINDICATIONS, WARNINGS, Drug Interactions, Pregnancy, Pediatric Use, DOSAGE AND ADMINISTRATION', '2026-12-09').
static_medicamento_fuente(med_naproxeno_220_tab,           '46e7b298-9e19-49b6-be71-e4fdcb09a5d4', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=46e7b298-9e19-49b6-be71-e4fdcb09a5d4', 'Uses, Warnings, Allergy alert, Stomach bleeding warning, Do not use, Directions, If pregnant or breast-feeding', '2026-12-09').
static_medicamento_fuente(med_oseltamivir_75_cap,          '339778ee-0b6f-6d81-e063-6394a90a2d32', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=339778ee-0b6f-6d81-e063-6394a90a2d32', '1.1 Treatment of Influenza, 2.2 Recommended Dosage, 4 CONTRAINDICATIONS, 7 DRUG INTERACTIONS, 8.1 Pregnancy', '2026-12-09').
static_medicamento_fuente(med_amoxicilina_500_cap,         '2772a745-1276-405b-b229-95edf5534b2a', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2772a745-1276-405b-b229-95edf5534b2a', '1 INDICATIONS AND USAGE, 2.2 Dosage for Adults and Pediatric Patients >=3 Months (Table 1), 4 CONTRAINDICATIONS, 7 DRUG INTERACTIONS, 8.1 Pregnancy', '2026-12-09').
static_medicamento_fuente(med_azitromicina_500_tab,        '12e39d3d-de16-4735-8897-cbf82148a3f5', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=12e39d3d-de16-4735-8897-cbf82148a3f5', '1.1 Indications in Adult Patients, 2.1 Recommended Dosage for Adult Patients (Table 1), 4 CONTRAINDICATIONS, 7 DRUG INTERACTIONS, 8.1 Pregnancy, 8.4 Pediatric Use', '2026-12-09').
static_medicamento_fuente(med_doxiciclina_100_cap,         '619993ae-8de2-ba45-e063-6394a90a4eca', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=619993ae-8de2-ba45-e063-6394a90a4eca', 'INDICATIONS AND USAGE, CONTRAINDICATIONS, WARNINGS, Drug Interactions, Pregnancy, DOSAGE AND ADMINISTRATION', '2026-12-09').
static_medicamento_fuente(med_pseudoefedrina_30_tab,       '78faa497-6743-b85b-e053-2a91aa0ae822', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=78faa497-6743-b85b-e053-2a91aa0ae822', 'Uses, Do not use (MAOI), Ask a doctor before use (high blood pressure/heart disease), Directions, If pregnant or breast-feeding', '2026-12-09').
static_medicamento_fuente(med_loratadina_10_tab,           '5a71de5c-a844-9dd4-e063-6294a90af015', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=5a71de5c-a844-9dd4-e063-6294a90af015', 'Uses, Warnings, Directions, If pregnant or breast-feeding', '2026-12-09').
static_medicamento_fuente(med_cetirizina_10_tab,           '1ba51042-de28-4350-aa13-23aec263b051', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=1ba51042-de28-4350-aa13-23aec263b051', 'Uses, Warnings, Directions, If pregnant or breast-feeding', '2026-12-09').
static_medicamento_fuente(med_fluticasona_50mcg_spr,       '4250d331-17b0-46be-a779-fb4f09bade16', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4250d331-17b0-46be-a779-fb4f09bade16', 'Use(s), Warnings, Do not use, Directions, If pregnant or breastfeeding', '2026-12-09').
static_medicamento_fuente(med_albuterol_90mcg_inh,         '52e209ac-7156-4496-ba5a-42ee59d45deb', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=52e209ac-7156-4496-ba5a-42ee59d45deb', '1.1 Bronchospasm, 2.1 Bronchospasm, 4 CONTRAINDICATIONS, 5 WARNINGS AND PRECAUTIONS, 7 DRUG INTERACTIONS, 8.1 Pregnancy', '2026-12-09').
static_medicamento_fuente(med_dextrometorfano_30_susp,     '956f0bd4-3266-4754-9bd2-ac480e3bcbce', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=956f0bd4-3266-4754-9bd2-ac480e3bcbce', 'Uses, Warnings, Do not use (MAOI), Ask a doctor before use, Directions, If pregnant or breast-feeding', '2026-12-09').
static_medicamento_fuente(med_metronidazol_500_tab,        '7a235c58-49af-48c2-86c9-d3a876148e6b', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=7a235c58-49af-48c2-86c9-d3a876148e6b', 'INDICATIONS AND USAGE (Amebiasis), CONTRAINDICATIONS, WARNINGS, Drug Interactions, Pregnancy, Pediatric Use, DOSAGE AND ADMINISTRATION', '2026-12-09').
static_medicamento_fuente(med_paromomicina_250_cap,        'a725f022-ec3c-430d-8021-96c861b9893c', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a725f022-ec3c-430d-8021-96c861b9893c', 'INDICATIONS AND USAGE, CONTRAINDICATIONS, PRECAUTIONS, ADVERSE REACTIONS, DOSAGE AND ADMINISTRATION', '2026-12-09').
static_medicamento_fuente(med_loperamida_2_cap,            '5a728c6d-26ec-3316-e063-6394a90ade08', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=5a728c6d-26ec-3316-e063-6394a90ade08', 'Use, Warnings, Do not use, Ask a doctor before use, Directions', '2026-12-09').
static_medicamento_fuente(med_subsalicilato_bismuto_262_tab, '09967ac3-0013-c6ea-e063-6294a90a38d4', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=09967ac3-0013-c6ea-e063-6294a90a38d4', 'Active ingredient, Uses, Warnings, Do not use, Directions', '2026-12-09').
static_medicamento_fuente(med_omeprazol_20_cap,            '1dc00f13-d1f5-15a0-32cc-4fc041865e72', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=1dc00f13-d1f5-15a0-32cc-4fc041865e72', 'Use, Warnings, Do not use if you have, Ask a doctor or pharmacist, Directions, If pregnant or breast-feeding', '2026-12-09').
static_medicamento_fuente(med_famotidina_10_tab,           '8c6d07b3-6891-4aca-89a2-0c22abfb27b7', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=8c6d07b3-6891-4aca-89a2-0c22abfb27b7', 'ACTIVE INGREDIENT, USES, WARNINGS, DIRECTIONS (For Famotidine 10 mg)', '2026-12-09').
static_medicamento_fuente(med_ondansetron_4_tab,           'dafe875e-391f-47a2-97b7-89840a760e44', 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=dafe875e-391f-47a2-97b7-89840a760e44', '2.1 Recommended Dosage, 2.2 Dosage in Hepatic Impairment, 4 CONTRAINDICATIONS, 5.2 QT Prolongation, 7 DRUG INTERACTIONS, 8.1 Pregnancy', '2026-12-09').

% --- 9. Predicados auxiliares de consulta y alternativas seguras ---

%! medicamentos_para_enfermedad(+EnfermedadId, -ListaMeds) is det.
%
%  Devuelve la lista ordenada de IDs de medicamentos activos indicados
%  para `EnfermedadId` (sin filtrar contraindicaciones ni alergias).
medicamentos_para_enfermedad(EnfermedadId, ListaMeds) :-
    atom(EnfermedadId),
    findall(
        MedId,
        (
            medicamento_indicacion(MedId, EnfermedadId),
            medicamento_catalogo(MedId, _Nombre, _Principio, _Clase, _Pres, _Via, true)
        ),
        Bruta
    ),
    sort(Bruta, ListaMeds).

%! alternativa_distinto_principio(+MedDescartadoId, +EnfermedadId, -MedAltId, -PrincipioAlt) is nondet.
%
%  Encuentra una alternativa activa indicada para `EnfermedadId` cuyo
%  `PrincipioAlt` sea distinto al del medicamento descartado y que no este
%  contraindicada directamente por `EnfermedadId`.
alternativa_distinto_principio(MedDescartadoId, EnfermedadId, MedAltId, PrincipioAlt) :-
    alternativa_segura_sin_riesgo(MedDescartadoId, EnfermedadId, [], MedAltId, PrincipioAlt).

%! alternativa_segura_sin_riesgo(+MedDescartadoId, +EnfermedadId, +RiesgosEvitar, -MedAltId, -PrincipioAlt) is nondet.
%
%  Encuentra un medicamento alternativo para `EnfermedadId` con distinto
%  `principio_activo` que no tenga contraindicacion con `EnfermedadId` ni con
%  ningun elemento de `RiesgosEvitar` (condiciones, sustancias o alergias).
alternativa_segura_sin_riesgo(MedDescartadoId, EnfermedadId, RiesgosEvitar, MedAltId, PrincipioAlt) :-
    atom(MedDescartadoId),
    atom(EnfermedadId),
    is_list(RiesgosEvitar),
    medicamento_catalogo(MedDescartadoId, _NombreDesc, PrincipioDesc, _ClaseDesc, _PresDesc, _ViaDesc, _ActivoDesc),
    medicamento_indicacion(MedAltId, EnfermedadId),
    MedAltId \= MedDescartadoId,
    medicamento_catalogo(MedAltId, _NombreAlt, PrincipioAlt, _ClaseAlt, _PresAlt, _ViaAlt, true),
    PrincipioAlt \= PrincipioDesc,
    \+ medicamento_contraindicacion(MedAltId, EnfermedadId),
    \+ tiene_riesgo_evitar(MedAltId, PrincipioAlt, RiesgosEvitar).

tiene_riesgo_evitar(MedId, Principio, RiesgosEvitar) :-
    member(Riesgo, RiesgosEvitar),
    (
        medicamento_contraindicacion(MedId, Riesgo)
    ;   medicamento_interaccion(MedId, Riesgo)
    ;   medicamento_alergia_cruzada(Principio, Riesgo)
    ;   Principio == Riesgo
    ;   (Riesgo == embarazo, medicamento_limites(MedId, _, _, no))
    ),
    !.
