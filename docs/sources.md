# Fuentes de datos

Verificado el 25/12/2026 (hora canaria). La primera revisión solo usó direcciones que el `robots.txt` de cada sitio no excluye; la segunda descargó los datos.

Estados usados: **comprobado** (visto en esta revisión), **según el encargo** (dato previo que no se ha podido volver a comprobar) e **hipótesis** (deducido del código, sin confirmar).

## Resumen por isla

| Isla | Colegio | Formato de las guardias | Turnos | Farmacias en OSM (con nombre) |
|---|---|---|---|---|
| Tenerife | Santa Cruz de Tenerife | PDF por zona y mes | Autorizado | 297 (177) |
| La Palma | Santa Cruz de Tenerife | PDF por zona y mes | Autorizado | 32 (18) |
| La Gomera | Santa Cruz de Tenerife | PDF por zona y mes | Autorizado | 12 (8) |
| El Hierro | Santa Cruz de Tenerife | PDF por zona y mes | Autorizado | 4 (2) |
| Gran Canaria | Las Palmas | Buscador con API interna | Autorizado | 192 (115) |
| Lanzarote | Las Palmas | Buscador con API interna | Autorizado | 39 (28) |
| La Graciosa | Las Palmas | Buscador con API interna | Autorizado | 1 (1) |
| Fuerteventura | Las Palmas | Buscador con API interna | Autorizado | 21 (10) |

El recuento de OSM asigna cada farmacia a una isla con rectángulos aproximados. No equivale al censo oficial.

## Autorización

El responsable del proyecto confirmó el 26/12/2026 que tiene autorización para usar y publicar los datos. Conviene guardar el documento de cada colegio. Cada fuente se desactiva con `PERMISO_COFTF` o `PERMISO_COFLP` en `.github/workflows/deploy.yml`.

## Condiciones de uso

**Ningún colegio permite reutilizar sus contenidos sin autorización.** Esto afecta también a los PDF descargados a mano, no solo a la descarga automática.

| | Santa Cruz de Tenerife | Las Palmas |
|---|---|---|
| Aviso legal | <https://www.coftenerife.es/aviso-legal/> | <https://www.coflaspalmas.es/es/aviso-legal/> |
| Reutilización | Prohíbe copia, reproducción, descarga, distribución y transformación sin autorización, salvo que esté legalmente permitido | Prohíbe reproducción, distribución, comunicación pública y transformación sin autorización «previa, expresa y por escrito» |
| Enlaces | Pide que los enlaces externos vayan **solo a la página principal** | El apartado de enlaces solo trata los que pone el colegio |
| `robots.txt` | Excluye `/wp-admin/` y `/wp-content/plugins/`, donde están el listado y los PDF | Excluye `/wp-admin/`, pero permite `/wp-admin/admin-ajax.php`. Excluye `/wp-json/` |

Consecuencias para el proyecto:

- Solo se publican turnos de los colegios que lo han autorizado.
- En el repositorio solo se guardan los turnos validados y vigentes (`data/shifts.json`), no los PDF.
- El enlace a Tenerife apunta a su página principal, como pide su aviso legal.

## A. Colegio de Santa Cruz de Tenerife

Página pública: <https://www.coftenerife.es/ciudadanos/farmacias-de-guardia/>

| Punto | Estado | Resultado |
|---|---|---|
| Página y selector de mes | Comprobado | Responde 200. La tabla de zonas se carga con JavaScript, no está en el HTML |
| Origen del listado | Comprobado en el código | `admin-ajax.php?action=getguardias&fecha=MM\|AAAA` |
| 32 zonas | Comprobado | Coinciden con el listado |
| Recorrido hasta el PDF | Comprobado | 32 PDF descargados sin fallos |
| Buscador `/farmacias/` | Comprobado | La página carga, pero su API falla |

### API del buscador y `/open/now`

El 404 **no significa que no haya guardias**. En esta revisión respondieron 404 con cuerpo vacío todas las rutas probadas, incluidas las que no filtran por horario:

- `/open/now`, `/municipios`, `/municipios/` y `/nombres`
- `/cercanas/LAT/LNG/` y `/cercanas/LAT/LNG/open/now`

Además, el código de la web nunca llama a `/open/now` solo, sino como sufijo, por ejemplo `/municipios/<municipio>/open/now`. Lo más probable es que la API esté averiada o rechace clientes que no sean su web; no se ha determinado cuál. En ambos casos, no sirve como fuente. Además, su código habla de farmacias «abiertas», no de guardias.

### `MesResponse` es el último mes publicado

**Comprobado** el 25/12/2026, con diciembre como último mes publicado: al pedir noviembre, diciembre y enero, `MesResponse` devuelve 12 en los tres casos. El Anexo A lo comparaba con el mes pedido, así que habría dado por «no publicado» el mes en curso en cuanto saliera el siguiente. `scripts/download-tenerife.mjs` ya mide cuántos meses va por delante.

### Formato real de los PDF (diciembre de 2026, 32 zonas)

- 29 zonas: una tabla, con el titular y el teléfono en una línea y la dirección en la siguiente. La modalidad está en la cabecera. Algunas añaden un segundo teléfono, que se usa para la guardia localizada.
- La Orotava y La Matanza: dos columnas, hasta medianoche y 24 horas.
- Santa Cruz de Tenerife: no hay turnos por día, sino una farmacia fija de 24 horas. El PDF no lleva fecha.
- La Frontera: falta el día 31.
- Las páginas de «horario ampliado» no se leen: no son guardias.

### Fuente nueva: mapa de farmacias

El sitio incluye un script de mapa que usa `/wp-json/mpf/v1/farmacias`, con filtros `isla`, `municipio` y `servicio`, y campos `lat` y `lon`. Sin `servicio` devuelve 400 (`Falta el parámetro "servicio"`). No se ha seguido probando.

Por su diseño parece un mapa de farmacias por servicio, no de guardias. Podría aportar coordenadas oficiales, así que se pregunta por él en la solicitud.

## B. Colegio de Las Palmas

Página pública: <https://www.coflaspalmas.es/es/buscador-de-farmacias/>

Comprobado con peticiones reales el 25/12/2026. Sin indicar municipio, una sola petición por día devuelve las guardias de las cuatro islas, con coordenadas. Había turnos hasta el 31/12; enero no estaba publicado.

- `POST /wp-admin/admin-ajax.php` con `action=bearer_authentication_with_params`, `nonce` y `vbf_req_endpoint`.
- Rutas: `/configuraciones`, `/municipios` y **`/farmacias-abiertas`**, que es la que trae las farmacias y no figuraba en el encargo.
- Filtros: fecha, código postal, municipio, posición y solo guardias. El calendario no permite fechas pasadas.
- Cada guardia trae `tipo_guardia` (`presencial`; cualquier otro valor se muestra como localizada), `guardia_hora_inicio` y `guardia_hora_fin`.
- Cada farmacia puede traer coordenadas, nota de localización y `guardias_telefono`.
- Las respuestas están paginadas.

`abierta` no equivale a `de guardia`: existe el estado `abierta_sin_guardia`. El adaptador deberá leer `guardias`, no el estado.

El enlace antiguo `farmaciasguardia.farmaceuticos.com/...?id=35` sigue acabando en un 404.

## C. Fuentes descartadas

- **farmaciasdecanarias.com:** su portada avisa de que las peticiones automatizadas pueden bloquearse o recibir «datos de prueba alterados». No se extrae nada. Como competencia, su portada anuncia 68 zonas, no 62: Tenerife 20, La Palma 8, La Gomera 5, El Hierro 3, Gran Canaria 21, Lanzarote 6 y Fuerteventura 5. Sus 36 zonas de la provincia de Tenerife no coinciden con las 32 del colegio, así que no sirven como referencia de zonas.
- **Google Maps y Places:** descartado según el encargo. No se han revisado sus condiciones.

## D. Coordenadas

- **OpenStreetMap:** comprobado. Overpass devuelve 598 farmacias en Canarias. De ellas, 359 tienen nombre, 100 tienen calle y 57 tienen teléfono. Hay ubicaciones, pero con tan pocos datos el cruce automático con el listado oficial será parcial. Licencia ODbL, con atribución. El 26/12/2026 se añadió el cruce por nombre del titular (`scripts/geo.mjs`): coincide con las 21 posiciones ya conocidas que se podían comparar (20 a menos de 100 m y una a 150 m) y añadió 15. `data/osm.json` se actualiza con `pnpm update-osm`.
- **CartoCiudad:** el buscador de candidatos responde, pero en la prueba de una calle sin número devolvió `lat` y `lng` a 0. Hay que tratar 0,0 como «sin coordenada» y pedir el detalle del candidato.

## Pendiente

- [x] Autorización de los colegios, según el responsable del proyecto.
- [ ] Confirmar qué municipios cubre cada zona: `scripts/zones.mjs` los deduce del nombre.
- [ ] Calendario de festivos: solo están los de diciembre y enero (`scripts/parse-pdf.mjs`).
- [ ] Cobertura de La Graciosa en el buscador de Las Palmas.
