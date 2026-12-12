# Manual web de usuario — Logic Detective

Este manual describe los recorridos que se ejecutaron en la aplicación web real con los nombres actuales de sus controles. Logic Detective es una herramienta académica con casos ficticios; no debe usarse para diagnosticar ni tratar personas reales.

## Entorno y evidencia

El recorrido y las capturas de esta versión se obtuvieron localmente, con frontend Next.js, API FastAPI, PostgreSQL y SWI-Prolog en contenedores aislados. El árbol de trabajo parte de `origin/main` SHA `8d4d9b1bd8588c3fc56e7ade286150b1f1705c0e` e incluye los cambios locales de B33 y la corrección Q09, aún sin commit. Se usaron credenciales de prueba y bases desechables; las escrituras se hicieron en ellas. Ninguna captura contiene credenciales.

El registro de operación de GCP documenta el SHA desplegado `6361726`, distinto del SHA local probado. En esta validación no se ejecutó el recorrido contra la VM. Para iniciar, operar o comprobar el despliegue, consulta [Operación de la VM](deploy/operacion-vm.md) y el [recorrido de QA del caso de fiebre](qa/recorrido-caso-fiebre.md).

## 1. Abrir la aplicación y elegir un caso

1. Abre la URL configurada para tu entorno. La portada muestra el propósito académico y el estado del sistema.
2. Pulsa **Explorar casos** o **Casos** para abrir el catálogo. Cada tarjeta muestra el nombre, dificultad sugerida y estado de la sesión.
3. En el caso elegido, pulsa **Configurar e Iniciar**. En el modal **Configurar e Iniciar Sesión**, selecciona **Fácil**, **Normal** o **Difícil** y pulsa **Iniciar Sesión**. Si el caso ya tiene una sesión abierta, usa la acción de reanudar que aparece en su tarjeta.
4. La consulta abre con las evidencias ocultas y una ficha inicial del paciente ficticio.

![Portada de Logic Detective con navegación y acceso al catálogo](evidencias/manual-web/01-inicio.png)

![Catálogo con los casos disponibles y su estado](evidencias/manual-web/02-catalogo.png)

![Modal de inicio con la selección de dificultad](evidencias/manual-web/03-configurar-sesion.png)

## 2. Investigar y revisar las inferencias

En la consulta, abre las pestañas **Síntomas**, **Signos**, **Pruebas**, **Antecedentes** o **Declaraciones**. Pulsa **Consultar** únicamente en cada hallazgo que decidas revelar. La acción sugerida por **Pedir pista** también requiere que el usuario elija y consulte una evidencia; pedir la pista no la revela por sí sola.

Después de cada consulta, revisa **Hipótesis y Explicación (SWI-Prolog)** y **Bitácora de hallazgos revelados**. Solo los hallazgos revelados en la sesión se utilizan en la inferencia. El encabezado de la consulta muestra el temporizador, el puntaje y el total de hallazgos revelados.

Para revisar la cronología, abre **Línea temporal**. Los hallazgos revelados aparecen con su texto y orden clínico. Al revelar declaraciones o pruebas que se contradicen, abre **Contradicciones** y comprueba el tipo y el motivo. El recorrido de prueba reveló declaraciones incompatibles sobre un viaje y sobre fiebre, y la evidencia de temperatura; las dos contradicciones aparecieron en la interfaz.

![Consulta recién iniciada: ficha ficticia, pestañas de investigación e hipótesis](evidencias/manual-web/04-consulta-inicial.png)

![Consulta con hallazgos revelados y bitácora de la sesión](evidencias/manual-web/05-consulta-y-bitacora.png)

![Línea temporal con los hallazgos revelados y contradicciones detectadas](evidencias/manual-web/18-linea-temporal-contradicciones.png)

### Recorrido reproducible: caso de fiebre

En `caso_fiebre_01`, el recorrido probado en una sesión **Normal** reveló `ev_fiebre_alta`, `ev_dolor_retroocular`, `ev_mialgias_artralgias`, `ev_exantema_maculopapular`, `ant_viaje_zona_endemica`, `ev_prueba_rapida_influenza`, `ev_prueba_rapida_covid` y `ev_radt_estreptococo`. Con esos ocho registros, la hipótesis de dengue queda compatible y las pruebas negativas descartan las otras candidatas del caso. El informe resultante muestra Dengue, explicación, tratamiento y medicamentos descartados.

Para cerrar, pulsa **Finalizar y emitir diagnóstico**, selecciona el diagnóstico que deseas registrar, escribe una nota si hace falta y pulsa **Confirmar cierre**. La sesión pasa a cerrada y el sistema conserva el resultado y la bitácora.

![Diálogo para confirmar el cierre con diagnóstico](evidencias/manual-web/06-cierre-confirmado.png)

## 3. Leer y recuperar el informe final

Al cerrar, pulsa **Ver resolución completa**. El informe final presenta la resolución persistida, el diagnóstico y la explicación, además de la sección farmacéutica. **Descargar PDF** genera una copia del informe cuando está disponible.

Para recuperar el mismo informe más tarde, abre **Historial** y, en la fila de la sesión cerrada, pulsa **Ver resolución**. La URL `/consulta/<id-de-sesión>/informe` corresponde a esa sesión. Recargarla vuelve a mostrar el informe persistido; no inicia una sesión ni abre el caso para edición.

![Informe final persistido con diagnóstico, explicación y resolución](evidencias/manual-web/07-informe-final.png)

![Historial con la sesión cerrada y su acceso a la resolución](evidencias/manual-web/08-historial.png)

![Informe recuperado desde el historial y cargado de nuevo](evidencias/manual-web/08-informe-recuperado-desde-historial.png)

## 4. Administración de casos y medicamentos

La administración pide iniciar sesión antes de mostrar el panel. Desde la portada, pulsa **Administración**, escribe el usuario y la contraseña de la cuenta de demostración y pulsa **Ingresar**. La sesión se conserva en una cookie protegida del servidor; no copies contraseñas ni tokens en capturas, documentos o mensajes. Para terminar, pulsa **Cerrar sesión**. El investigador sigue usando casos, consulta, historial e informes sin iniciar sesión.

### Crear y editar un medicamento y comprobar persistencia

1. En **Medicamentos**, pulsa **Nuevo medicamento** para abrir el formulario. Completa identificación, principio activo, clase, presentación e indicaciones. Si la dosis sigue pendiente de revisión, registra esa condición y su fuente; no inventes una dosis clínica.
2. Pulsa **Crear medicamento**. La confirmación indica que PostgreSQL guardó el registro y que SWI-Prolog recibió la sincronización.
3. En **Medicamentos**, busca el identificador y pulsa **Editar**. Cambia la clase farmacológica y la nota de posología pendiente; pulsa **Guardar cambios**.
4. Recarga el formulario para verificar que ambos valores persisten. En **Base de conocimiento**, busca el medicamento y comprueba su identificador, nombre y clase en los hechos activos de Prolog.

En la verificación de este manual se desactivó temporalmente `med_loratadina_10_tab`: el catálogo Prolog pasó de 21 a 20 medicamentos y el identificador dejó de aparecer en los hechos activos. Al restaurar el medicamento, el recuento volvió a 21 y el hecho reapareció. El cambio se revirtió en la misma ejecución de prueba.

![Acceso al área administrativa sin mostrar la credencial](evidencias/manual-web/09-portal-administrativo.png)

![Catálogo administrativo de medicamentos](evidencias/manual-web/10-catalogo-administrativo.png)

![Edición de medicamento y control de disponibilidad en Prolog](evidencias/manual-web/11-edicion-administrativa.png)

![Confirmación de guardado en PostgreSQL y sincronización con Prolog](evidencias/manual-web/12-guardado-administrativo.png)

![Base de conocimiento Prolog después del cambio de disponibilidad](evidencias/manual-web/13-cambio-reflejado-en-prolog.png)

![Medicamento ficticio editado, persistido y reflejado en los hechos Prolog](evidencias/manual-web/21-medicamento-reflejado-en-prolog.png)

### Crear y editar un caso y comprobar persistencia

En **Casos**, pulsa **Nuevo caso**. Completa el identificador, título, motivo, paciente y al menos una hipótesis y un síntoma; pulsa **Crear caso clínico**. En la edición, cambia el nombre de la hipótesis y la descripción del síntoma y pulsa **Guardar cambios**. Recarga la página para verificar los valores en PostgreSQL. En **Base de conocimiento**, comprueba que el título, la hipótesis y el síntoma actualizados se reflejan en los hechos activos de Prolog. Este recorrido usó un expediente ficticio y una base aislada.

![Formulario administrativo del expediente y paciente ficticio](evidencias/manual-web/14-caso-administrativo-guardado.png)

![Hecho del caso actualizado visible en la base de conocimiento Prolog](evidencias/manual-web/15-cambio-del-caso-reflejado-en-prolog.png)

![Formulario de un caso ficticio con sus componentes editados y persistidos](evidencias/manual-web/19-caso-creado-editado.png)

![Caso ficticio con título y componentes actualizados en la base de conocimiento Prolog](evidencias/manual-web/20-caso-reflejado-en-prolog.png)

### Importar un caso JSON o CSV

1. En **Casos**, pulsa **Importar JSON o CSV** después de iniciar sesión en Administración.
2. Elige un archivo de ejemplo JSON o CSV válido y pulsa **Importar caso**. Espera la confirmación que incluye el identificador del caso.
3. Repite con el otro formato. Pulsa **Ver catálogo de casos** y confirma que ambos identificadores aparecen en `/casos`.

La validación se hizo en una base PostgreSQL desechable con los ejemplos versionados en `backend/data/importacion/`; ambos casos importados quedaron disponibles en el catálogo.

![Catálogo con los casos importados desde JSON y CSV](evidencias/manual-web/22-importacion-json-csv-catalogo.png)

Las consultas web de los casos digestivo y respiratorio también se abrieron en esta ejecución; cada una mostró su ficha, hipótesis y bitácora aislada.

![Consulta de prueba del caso digestivo](evidencias/manual-web/16-consulta-caso-digestivo.png)

![Consulta de prueba del caso respiratorio](evidencias/manual-web/17-consulta-caso-respiratorio.png)

## Problemas comunes

| Síntoma | Cómo recuperarse |
|---|---|
| El catálogo, la consulta o el informe no carga | Espera a que el indicador de sistema esté listo y usa **Reintentar** si aparece. Si continúa, comprueba `GET /health` y revisa los logs `docker compose logs backend frontend` siguiendo [Operación de la VM](deploy/operacion-vm.md). |
| Acceso administrativo rechazado | Comprueba que el entorno tenga configurada la credencial administrativa correcta y que la API esté disponible. Solicita la credencial por el canal seguro del equipo; nunca la agregues al repositorio ni a una captura. |
| Informe no disponible | Confirma que la sesión se cerró con **Confirmar cierre**. El historial enlaza informes de sesiones cerradas que tienen resolución persistida. Si no existe informe, vuelve al flujo de consulta solo si la sesión sigue abierta; una sesión cerrada no se reabre para edición. |
| El cambio administrativo no aparece en la consulta | Reabre el formulario para verificar el valor guardado y consulta **Base de conocimiento**. Revisa la confirmación de sincronización con Prolog; si falla, consulta los logs del backend antes de repetir la escritura. |
| La base local contiene sesiones de una ejecución anterior | Cada sesión queda aislada. Para repetir la prueba desde cero, usa una base desechable de desarrollo/pruebas; no borres ni reinicies el volumen compartido o de producción. |

## Evidencia y limitaciones

Las capturas se generaron desde una ejecución local real contra servicios aislados y datos de prueba; las imágenes muestran controles legibles y no incluyen credenciales. El historial e informe se comprobaron después de recargar. No se verificó la URL pública de GCP en esta ejecución. El SHA desplegado registrado en [operacion-vm.md](deploy/operacion-vm.md) es `6361726`; la validación local usa como base `8d4d9b1bd8588c3fc56e7ade286150b1f1705c0e` más los cambios locales sin commit de esta rama. Son referencias distintas.
