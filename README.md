<p align="center">
  <img src="documentacion/imagenes/portada.png" alt="Capriva: los datos de tu hato caprino, convertidos en decisiones productivas" width="100%">
</p>

<p align="center">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white">
  <img alt="Symfony 8.2" src="https://img.shields.io/badge/Symfony-8.2-1f2937?style=flat-square&logo=symfony&logoColor=white">
  <img alt="PHP 8.5" src="https://img.shields.io/badge/PHP-8.5-777BB4?style=flat-square&logo=php&logoColor=white">
  <img alt="Oracle Autonomous DB" src="https://img.shields.io/badge/Oracle-Autonomous%20DB-C74634?style=flat-square">
  <img alt="FastAPI Python 3.12+" src="https://img.shields.io/badge/FastAPI-Python%203.12+-009688?style=flat-square&logo=fastapi&logoColor=white">
  <img alt="Ollama IA local" src="https://img.shields.io/badge/Ollama-IA%20local-111827?style=flat-square&logo=ollama&logoColor=white">
  <img alt="Capacitor Android" src="https://img.shields.io/badge/Capacitor-Android-119EFF?style=flat-square&logo=capacitor&logoColor=white">
  <img alt="AWS EC2" src="https://img.shields.io/badge/AWS-EC2-FF9900?style=flat-square">
  <img alt="HTTPS" src="https://img.shields.io/badge/HTTPS-capriva.duckdns.org-15803d?style=flat-square">
</p>

<p align="center">
  <a href="#módulos">Módulos</a> ·
  <a href="#capturas">Capturas</a> ·
  <a href="#arquitectura">Arquitectura</a> ·
  <a href="#instalación">Instalación</a> ·
  <a href="#app-móvil">App móvil</a> ·
  <a href="#api">API</a> ·
  <a href="documentacion/04-manual-de-usuario.md">Manual de usuario</a>
</p>

**Capriva** ([capriva.duckdns.org](https://capriva.duckdns.org)) es el sistema de gestión del hato caprino de la Granja Experimental de la Universidad Francisco de Paula Santander Ocaña (UFPSO). Lleva la historia de cada cabra desde que nace: familia, partos, salud, leche, peso y corral. Con esos datos evalúa el bienestar animal con la metodología MEBA del ICA y ayuda a elegir los cruces con genética cuantitativa e inteligencia artificial.

- **Se usa en el corral.** Funciona en el teléfono, con tres tamaños de letra, y la app Android guarda los registros sin señal.
- **Se apoya en métodos publicados.** MEBA del ICA, clasificación lineal ADGA, FAMACHA y medidas de referencia de 13 razas con su fuente.
- **La IA corre en el propio servidor.** Redacta lo que el motor genético ya calculó, y un validador marca cualquier cifra que no esté en el informe.

## Módulos

<table>
  <tr>
    <td width="33%" valign="top">
      <img src="documentacion/imagenes/modulo-animales.png" alt="" width="100%"><br>
      <b>Mis Cabras</b><br>
      Ficha de cada animal con galería de fotos, doble chapeta, propósito, estado y expediente completo. Búsqueda y filtros al instante.
    </td>
    <td width="33%" valign="top">
      <img src="documentacion/imagenes/modulo-corrales.png" alt="" width="100%"><br>
      <b>Corrales y Lotes</b><br>
      Dónde está cada cabra, la capacidad de cada corral y cuántas hay de cada etapa.
    </td>
    <td width="33%" valign="top">
      <img src="documentacion/imagenes/modulo-genealogia.png" alt="" width="100%"><br>
      <b>Genealogía</b><br>
      Árbol de 4 generaciones, consanguinidad exacta, mejor pareja para cada cabra y análisis con IA.
    </td>
  </tr>
  <tr>
    <td width="33%" valign="top">
      <img src="documentacion/imagenes/modulo-salud.png" alt="" width="100%"><br>
      <b>Salud y Vacunas</b><br>
      Vacunas, tratamientos, diagnósticos y control de parásitos con FAMACHA.
    </td>
    <td width="33%" valign="top">
      <img src="documentacion/imagenes/modulo-reproduccion.png" alt="" width="100%"><br>
      <b>Reproducción</b><br>
      Montas, diagnóstico de gestación y partos. Cada cría queda registrada con su genealogía.
    </td>
    <td width="33%" valign="top">
      <img src="documentacion/imagenes/modulo-bienestar.png" alt="" width="100%"><br>
      <b>Bienestar Animal</b><br>
      Evaluación MEBA del ICA por pasos, con el tamaño de muestra y los puntajes calculados.
    </td>
  </tr>
  <tr>
    <td width="33%" valign="top">
      <img src="documentacion/imagenes/modulo-produccion.png" alt="" width="100%"><br>
      <b>Producción de Leche</b><br>
      Litros por ordeño, con grasa, proteína y células somáticas.
    </td>
    <td width="33%" valign="top">
      <img src="documentacion/imagenes/modulo-peso.png" alt="" width="100%"><br>
      <b>Control de Peso</b><br>
      Pesajes y condición corporal con sus tendencias.
    </td>
    <td width="33%" valign="top">
      <img src="documentacion/imagenes/modulo-clasificacion-lineal.png" alt="" width="100%"><br>
      <b>Clasificación Lineal</b><br>
      Rasgos del método ADGA y medidas comparadas con el promedio de la raza.
    </td>
  </tr>
  <tr>
    <td valign="top"><img src="documentacion/imagenes/modulo-reportes.png" alt="" width="100%"></td>
    <td colspan="2"><b>Reportes</b><br>Panel con los indicadores del periodo y 17 informes del hato, la leche, la reproducción, la salud, el peso, el bienestar y la clasificación lineal, en Excel o PDF.</td>
  </tr>
</table>

<br>

<details>
<summary><b>Ver el detalle de cada módulo</b></summary>

- **Mis cabras**: registro con galería de fotos (una principal y carrusel), doble chapeta (nueva y vieja), estado general (activo, vendido, muerto, donado, descartado) y, en hembras, tipo de estado (producción, seca, preñada, cabretona, cabrita). Los filtros combinan tipo de estado, propósito, sexo, raza, corral, edad, peso y color. Expediente individual con todo su historial. Las cabras sin nombre se identifican por la chapeta.
- **Genealogía y mejoramiento genético**: árbol horizontal de 4 generaciones editable. Consanguinidad exacta con todo el pedigrí, leche esperada de las hijas por BLUP, probabilidad de parto con un modelo que aprende de la granja, árbol de la futura cría, ranking de la mejor pareja y análisis narrativo con IA.
- **Reproducción**: monta o servicio, diagnóstico de gestación y parto (sencillo, gemelar o trillizo). Cada cría queda registrada como animal con su genealogía y el tipo de estado de la madre se actualiza solo.
- **Salud y FAMACHA**: vacunas, tratamientos, diagnósticos y control de parásitos por color de mucosa.
- **Producción de leche**: registros por ordeño con grasa, proteína y células somáticas.
- **Pesajes**: peso y condición corporal con tendencias.
- **Corrales**: capacidad, lote, rango de peso y asignación de animales. El corral es el lugar; la etapa (producción, seca, preñada…) es de cada cabra, y el corral muestra cuántas hay de cada una.
- **Bienestar animal**: evaluación MEBA del ICA (v3.0, 2026) por pasos, con los criterios de cada puntaje en pantalla. El tamaño de muestra sale de la tabla del ICA según el grupo de edad, y en los indicadores de muestreo basta escribir cuántos animales se revisaron y cuántos cumplen para que el puntaje salga solo. Incluye RSPP/ASI, documentos del ICA, fotos de evidencia por indicador y borradores.
- **Clasificación lineal**: hembras (17 rasgos del método ADGA, Cedeño et al., 2024) y machos (escala de reproductores, con testículos y sin sistema mamario). Se toman medidas zoométricas con bastón, cinta y compás, o se estiman sobre una foto en la app, y cada medida se compara con el promedio de la raza y el sexo para calificar sola los rasgos medibles. Los demás se califican a la vista con los dibujos del artículo. Guarda fotos de evidencia por vista.
- **Medidas de referencia por raza**: el promedio y la desviación de cada medida para 13 razas, con la fuente de cada valor (publicado, aproximado o ajustado por el docente). Muestra los estudios publicados por edad, los estándares ADGA, ANGBA y CAPRIGRAN, la ficha técnica de cada medida y la bibliografía. Los datos salen de `documentacion/24-11-26 Parametros morfometricos caprinos APP.xlsx`.
- **Reportes**: panel con indicadores del periodo y 17 informes (hato, leche, reproducción, salud, peso, bienestar y clasificación lineal) que se descargan en Excel o PDF.
- **Alertas**: vacunas por aplicar, aplicaciones vencidas y partos próximos, resumidas en la pantalla de inicio.
- **Auditoría y perfil de usuario**: quién hizo cada cambio y cuándo.

La web tiene tres tamaños de letra (A, A+ y A++) para leer en el corral o en pantallas pequeñas.

</details>

## Capturas

<table>
  <tr>
    <td width="50%"><img src="documentacion/imagenes/inicio.png" alt="Pantalla de inicio con los módulos agrupados"><br><sub>Inicio, con los módulos por grupos y las alertas del rebaño</sub></td>
    <td width="50%"><img src="documentacion/imagenes/mis-cabras.jpg" alt="Inventario de animales con filtros"><br><sub>Mis Cabras, con filtros y conteos</sub></td>
  </tr>
  <tr>
    <td><img src="documentacion/imagenes/genealogia.png" alt="Genealogía y mejoramiento genético"><br><sub>Genealogía y mejoramiento genético</sub></td>
    <td><img src="documentacion/imagenes/clasificacion.png" alt="Clasificación lineal de hembras y machos"><br><sub>Clasificación lineal de hembras y machos</sub></td>
  </tr>
</table>

<p align="center">
  <img src="documentacion/imagenes/tel-inicio.png" alt="Inicio en el teléfono" width="250">
  &nbsp;&nbsp;&nbsp;
  <img src="documentacion/imagenes/tel-cabras.jpg" alt="Mis Cabras en el teléfono" width="250">
  <br><sub>La misma web en el teléfono</sub>
</p>

## Arquitectura

```mermaid
flowchart LR
    web["<b>Web</b><br>React + Vite"]
    app["<b>App Android</b><br>Capacitor, sin conexión"]
    api["<b>API REST</b><br>Symfony 8.2"]
    bd[("<b>Oracle</b><br>Autonomous Database")]
    ml["<b>ml-service</b><br>FastAPI: genética y modelo"]
    ia["<b>Ollama</b><br>qwen2.5 local"]

    web -- "JSON + JWT" --> api
    app -- "JSON + JWT" --> api
    api -- "wallet TNS" --> bd
    api -- "instantánea del rebaño" --> ml
    ml -- "streaming" --> ia

    classDef verde fill:#15803d,stroke:#14532d,color:#ffffff
    classDef rojo fill:#b23a26,stroke:#7f2416,color:#ffffff
    classDef azul fill:#1d4ed8,stroke:#1e3a8a,color:#ffffff
    class web,app verde
    class bd rojo
    class api,ml,ia azul
```

El backend arma una instantánea de todo el rebaño (pedigrí, producción por lactancia, servicios, salud, condición corporal, FAMACHA y clasificación lineal) y se la envía al microservicio. Ahí se calculan la consanguinidad exacta, los valores genéticos por BLUP y la probabilidad de parto. La IA local solo redacta lo que el motor ya calculó y un validador marca cualquier cifra que no esté en el informe. El detalle está en [`ml-service/IA-GENERATIVA.md`](ml-service/IA-GENERATIVA.md).

| Capa | Tecnología |
|------|-----------|
| Frontend | React 19, Vite 8, Tailwind CSS 4, React Router 7, Recharts 3; cada módulo se descarga al abrirlo |
| Backend | Symfony 8.2 con Doctrine DBAL 4 (SQL directo, sin ORM), PHP 8.5 |
| Autenticación | LexikJWT (HS256, token de 24 h) |
| Base de datos | Oracle Autonomous Database `DBCaprino` en la nube, conexión por wallet TNS |
| Microservicio ML | FastAPI, scikit-learn 1.9, SciPy, SHAP (Python 3.12 o superior) |
| IA generativa | Ollama, local y en streaming (`qwen2.5:3b-instruct` en desarrollo, `qwen2.5:1.5b-instruct` en el servidor) |
| App móvil | Capacitor 5 + React 19, Android, con trabajo sin conexión |
| Producción | AWS EC2 (Ubuntu 24.04, nginx con HTTPS de Let's Encrypt, PHP 8.5-FPM) |
| Respaldo de fotos | Copia en Oracle (tabla `FOTO_RESPALDO`) con los comandos `app:respaldar-fotos` y `app:restaurar-fotos` |

## Instalación

### Requisitos

- PHP 8.4 o superior (en producción, 8.5) con la extensión `oci8`
- Composer 2
- Node.js 20.19 o superior (lo pide Vite 8)
- Oracle Instant Client y el wallet del Autonomous Database (carpeta `~/Caprino-Wallet` en Linux, `C:\Caprino-Wallet` en Windows)
- Python 3.12 o superior para el microservicio ML
- Ollama, o Docker para levantar la capa de IA con `docker-compose.ia.yml`

### Con los scripts

Los scripts automatizan todo el proceso. En Linux:

```bash
bash 01-SCRIPTS-LINUX/00-INSTALACION-COMPLETA.sh
```

En Windows, desde PowerShell como administrador:

```powershell
cd 00-SCRIPTS-INSTALACION
powershell -ExecutionPolicy Bypass -File "00-INSTALACION-COMPLETA.ps1"
```

Cada carpeta de scripts tiene su README con el paso a paso. Para instalar a mano:

```bash
cd backend-symfony && composer install
cd ../frontend-web && npm install
cd ../ml-service && python -m venv venv && venv/bin/pip install -r requirements.txt
```

### Configuración

`backend-symfony/.env.local` (no se sube al repositorio):

```dotenv
DATABASE_TNS_NAME=dbcaprino_high          # alias del tnsnames.ora del wallet
DATABASE_USER=caprino_user
DATABASE_PASSWORD=...
DATABASE_WALLET_PATH=/ruta/a/Caprino-Wallet
JWT_SECRET=...                            # cadena aleatoria larga
CORS_ALLOW_ORIGIN='^https?://(localhost|127\.0\.0\.1)(:[0-9]+)?$'
ML_SERVICE_URL=http://localhost:8001
APP_UPLOADS_DIR=/var/www/caprino-uploads  # opcional: fotos fuera del código
```

`ml-service/.env`:

```dotenv
OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=qwen2.5:3b-instruct
OLLAMA_TIMEOUT=120
```

El backend necesita la variable `TNS_ADMIN` apuntando al wallet. Los scripts de inicio la configuran; si arrancas PHP a mano y no está definida, el backend se queda esperando al conectar con Oracle.

### Ejecución en desarrollo

Se necesitan cuatro procesos. Con los scripts de Linux:

```bash
bash 01-SCRIPTS-LINUX/07-INICIAR-BACKEND.sh      # http://localhost:8000
bash 01-SCRIPTS-LINUX/08-INICIAR-FRONTEND.sh     # http://localhost:5173
```

La capa de IA se levanta con Docker:

```bash
docker compose -f docker-compose.ia.yml up -d
docker compose -f docker-compose.ia.yml exec ollama ollama pull qwen2.5:3b-instruct   # solo la primera vez
```

O sin Docker:

```bash
ollama serve &
cd ml-service && venv/bin/uvicorn main:app --host 127.0.0.1 --port 8001
```

El servidor integrado de PHP atiende una petición a la vez, y el análisis de la IA puede tardar unos 3 minutos en CPU. Para que las demás pantallas no se bloqueen mientras tanto, arráncalo con varios procesos:

```bash
cd backend-symfony
PHP_CLI_SERVER_WORKERS=4 TNS_ADMIN=~/Caprino-Wallet php -S localhost:8000 -t public
```

## Base de datos

La base `DBCaprino` vive en Oracle Autonomous Database. El orden completo de los scripts está en `base-de-datos/INSTALAR-BASE-DATOS.sql`. Los parches de `base-de-datos/esquemas/` se ejecutan como `caprino_user`, en orden, y se pueden correr varias veces sin error:

<details>
<summary><b>Ver los 25 scripts y su contenido</b></summary>

| Script | Contenido |
|--------|-----------|
| `01-tablas-principales.sql` | Tablas núcleo (ANIMAL, RAZA, GENEALOGIA, REPRODUCCION, SALUD…) |
| `02-datos-iniciales-razas.sql` | Catálogo de razas |
| `03` y `04` | Usuarios y perfil |
| `05-tabla-famacha.sql` | Control FAMACHA |
| `06-parche-columnas-faltantes.sql` | Columnas de auditoría y perfil |
| `07-reformas-granja.sql` | Doble chapeta, corrales, trazabilidad de crías, estado "donado" |
| `08-limpieza-entrega.sql` | Opcional: deja la base vacía para una entrega |
| `09-bienestar.sql` | Módulo de bienestar animal (catálogo MEBA) |
| `10-clasificacion-lineal.sql` | Módulo de clasificación lineal |
| `11-estado-productivo-y-raza-alpina.sql` | Tipo de estado de la hembra y raza "Alpina" |
| `12-bienestar-evidencias.sql` | Criterios del ICA, conteos de muestreo, fotos y borradores |
| `13-clasificacion-lineal-guia.sql` | Guía en lenguaje sencillo y puntos por rasgo |
| `14-clasificacion-lineal-medidas.sql` | Catálogo de medidas zoométricas y fotos de la medición |
| `15-cabras-sin-nombre.sql` | Cabras identificadas por la chapeta cuando no tienen nombre |
| `16-medidas-metodo.sql` | Método de cada medida (instrumento o foto) |
| `17-bienestar-muestra-y-documentos-ica.sql` | Muestra por grupo de edad, RSPP/ASI y documentos del ICA |
| `18-lineal-machos-razas-reglas.sql` | Lineal de machos, referencias por raza y reglas morfométricas |
| `19-fotos-animal.sql` | Galería de fotos de cada cabra |
| `20-morfometria-publicada.sql` | Base morfométrica publicada: estudios, estándares, ficha técnica y bibliografía |
| `21-correcciones-estudiantes.sql` | Propósito del animal, conteos de corrales y potreros en bienestar, y fotos antiguas en la galería |
| `22-datos-opcionales-y-auditoria.sql` | Fecha de ingreso y código de los padres; auditoría sin registros repetidos |
| `23-condicion-corporal-medios-puntos.sql` | Condición corporal con medios puntos en los pesajes |
| `24-corrales-sin-etapa.sql` | Los corrales dejan de estar atados a una etapa |
| `25-respaldo-fotos.sql` | Tabla `FOTO_RESPALDO` con la copia de las fotos (el comando `app:respaldar-fotos` la crea si falta) |

</details>

El parche 20 lo genera `base-de-datos/herramientas/gen20_morfometria.py` a partir del Excel de parámetros morfométricos. Si el Excel cambia, se vuelve a generar en lugar de editar el `.sql` a mano.

## Servidor de producción (AWS)

La web, la API, el microservicio ML y Ollama corren en una instancia EC2 de AWS con nginx y PHP 8.5-FPM, en `https://capriva.duckdns.org`. Quien escribe la IP en el navegador llega al dominio. La base sigue en Oracle Autonomous. Los scripts de `01-SCRIPTS-LINUX/aws/` se ejecutan desde el equipo de desarrollo:

```bash
cd 01-SCRIPTS-LINUX/aws
./ejecutar-sql.sh ../../base-de-datos/esquemas/20-morfometria-publicada.sql   # aplica un parche
./desplegar-backend.sh    # sube src, config y dependencias, limpia la caché y recarga PHP
./desplegar-web.sh        # compila frontend-web y lo publica
./desplegar-ml.sh         # sube ml-service y lo reinicia
```

Antes de cada despliegue los scripts dejan un respaldo en el servidor. La versión anterior (PHP 8.2) sigue instalada y se vuelve a ella con `sudo bash /root/capriva-volver.sh`. Las fotos se copian a Oracle con `app:respaldar-fotos` y se recuperan con `app:restaurar-fotos`. La llave SSH no está en el repositorio. Las rutas, la configuración de nginx, PHP y systemd, y los costos están en [`01-SCRIPTS-LINUX/aws/README.md`](01-SCRIPTS-LINUX/aws/README.md).

## App móvil

`aplicacion-movil/` es la app Android para trabajar en el corral. Usa la misma API y el mismo usuario de la web, guarda los datos en el teléfono y los envía cuando vuelve la señal. Cubre el rebaño (con lectura del QR de la chapeta), registros rápidos de salud, pesaje, leche y FAMACHA, bienestar animal y clasificación lineal de hembras y machos, con medición sobre la foto. El APK se compila con `./compilar-apk.sh`. El paso a paso está en [`aplicacion-movil/README.md`](aplicacion-movil/README.md).

## Estructura

```
Proyecto-Caprino/
├── backend-symfony/        API REST (Symfony 8.2)
│   └── src/
│       ├── Controller/     un controlador por módulo
│       ├── Command/        miniaturas y copia de seguridad de las fotos
│       ├── Service/        lógica compartida (RebanoService, MlService, BienestarService…)
│       └── Doctrine/       conexión a Oracle por alias TNS
├── frontend-web/           SPA en React
│   ├── src/componentes/    módulos de la interfaz (genealogia/ agrupa el módulo de IA)
│   └── public/img/lineal/  dibujos de referencia de la clasificación lineal
├── ml-service/             microservicio de genética e IA (FastAPI)
├── aplicacion-movil/       app Android de campo con Capacitor
├── base-de-datos/          esquemas, parches, vistas y el generador del parche 20
├── documentacion/          imágenes del README, reglas de negocio, manual de usuario, PDF de MEBA y del artículo ADGA, Excel morfométrico
├── 00-SCRIPTS-INSTALACION/ instalación en Windows
├── 01-SCRIPTS-LINUX/       instalación en Linux y despliegue en AWS (aws/)
└── docker-compose.ia.yml   ml-service + Ollama
```

## API

Todas las rutas, salvo el login, piden el encabezado `Authorization: Bearer <token>`.

| Prefijo | Rutas principales |
|---------|-------------------|
| `/api/auth` | `POST login` (no hay registro público: las cuentas las crea el administrador) |
| `/api/me`, `/api/perfil` | datos del usuario, actualizar perfil y contraseña |
| `/api/usuarios` | solo administrador: listar, crear, editar (nombre, correo, rol, estado) y cambiar contraseña |
| `/api/animales` | listar (filtros `sexo`, `estado`), detalle, crear, actualizar, dar de baja, galería de fotos (`{id}/fotos`) |
| `/api/genealogia` | padres, vincular, `GET arbol/{id}`, `POST compatibilidad`, `POST analisis-ia`, `POST ranking`, `POST ranking/analisis-ia`, `GET modelo`, `POST modelo/entrenar` |
| `/api/reproduccion` | listar, servicio, `POST {id}/parto`, actualizar (diagnóstico) |
| `/api/salud`, `/api/famacha` | registros sanitarios y FAMACHA |
| `/api/produccion`, `/api/pesaje` | producción de leche y pesajes |
| `/api/corrales` | CRUD de corrales |
| `/api/bienestar` | catálogo, sugerencias, evaluaciones (crear, editar, borrar) y fotos |
| `/api/clasificacion-lineal` | catálogo por sexo, `medidas/catalogo`, `referencias` (leer y guardar), `morfometria` (base publicada), evaluaciones y fotos |
| `/api/reportes` | resumen, panel del periodo e informes con estructura común (`/informe/{clave}`) |
| `/api/notificaciones`, `/api/auditoria`, `/api/razas`, `/api/health` | |

## Roles y cuentas

No hay registro público. El administrador crea las cuentas en **Usuarios** (botón de la barra superior), les asigna el rol y puede desactivarlas; una cuenta desactivada no puede iniciar sesión. Un administrador no puede quitarse su propio rol ni desactivarse.

La tabla `USUARIO` admite cuatro roles: `administrador`, `zootecnista`, `veterinario` y `tecnico` (en pantalla, "Pasante"). Solo los tres primeros pueden reentrenar el modelo de predicción de partos y cambiar las medidas de referencia por raza. Los módulos **Usuarios** y **Auditoría** son solo del administrador. Borrar registros sigue abierto a todos los roles, incluidos los pasantes, a propósito: así corrigen sus propios errores de digitación, y cada borrado queda en la auditoría.

## Solución de problemas

<details>
<summary><b>El backend no responde o tarda indefinidamente</b></summary>

Falta `TNS_ADMIN`. Verifica que apunte a la carpeta del wallet y que exista `tnsnames.ora`.

</details>

<details>
<summary><b><code>Call to undefined function oci_connect()</code></b></summary>

La extensión no está cargada: `php -m | grep oci8`. Si no aparece, ejecuta `03-INSTALAR-OCI8`.

</details>

<details>
<summary><b>Error 401</b></summary>

El token venció (dura 24 h) o cambió `JWT_SECRET`. Vuelve a iniciar sesión.

</details>

<details>
<summary><b>La genealogía dice que el servicio de IA no está encendido</b></summary>

Comprueba `curl http://localhost:8001/ml/health` y `curl http://localhost:8001/ml/ia-health`, y que `ML_SERVICE_URL` del backend apunte al microservicio.

</details>

<details>
<summary><b>Cambios en el código PHP que no se notan</b></summary>

Con `opcache.revalidate_freq` alto, PHP guarda el código hasta 3 minutos. Reinicia el servidor.

</details>

<details>
<summary><b>No se ven las fotos</b></summary>

La carpeta de subidas (`var/uploads` o `APP_UPLOADS_DIR`) y `public/uploads/animales/` deben tener permisos de escritura.

</details>

## Documentación

| Documento | Contenido |
|-----------|-----------|
| [Manual de usuario](documentacion/04-manual-de-usuario.md) | Cómo usar cada módulo de la web y la app, paso a paso. También en [PDF](documentacion/Manual-de-usuario-Capriva.pdf) |
| [Reglas de negocio zootécnicas](documentacion/02-reglas-de-negocio-zootecnicas.md) | Los criterios zootécnicos que aplica el sistema |
| [IA generativa](ml-service/IA-GENERATIVA.md) | Qué calcula el motor, qué redacta la IA y cómo se valida |
| [App móvil](aplicacion-movil/README.md) | Compilar, instalar y probar el APK |
| [Servidor AWS](01-SCRIPTS-LINUX/aws/README.md) | Despliegue, rutas y configuración |

## Pendiente

- [x] Copia diaria de las fotos en Oracle a las 3 a. m. (`config/cron-capriva-respaldo-fotos`).
- [ ] Limitar los intentos fallidos de inicio de sesión.
- [ ] Cambiar la contraseña de la base y `JWT_SECRET`: aparecen en el historial del repositorio.
- [x] Firewall (ufw) activo: solo 22, 80 y 443. Actualizaciones de Ubuntu instaladas el 8 de diciembre de 2026.
- [ ] Reiniciar el servidor en un momento sin usuarios (~1 min fuera de línea) para cargar el kernel nuevo y los servicios que quedaron pendientes (IA, Ollama, SSH).
- [ ] Respaldo completo de la base Oracle fuera de Oracle Cloud (Data Pump semanal a un bucket y copia al servidor y al PC).
- [ ] Compilar la APK con `https://capriva.duckdns.org/api`. Cuando todos la tengan, cerrar `/api/` y `/uploads/` por la IP y subir HSTS a un año.
- [ ] Mover las fotos de las cabras a `/var/www/caprino-datos` y retirar la versión anterior (PHP 8.2).
- [ ] Pasar la app móvil a Capacitor 9 (exige JDK 21 y otro plugin para leer el QR).
- [ ] Llevar a la app móvil la base morfométrica publicada (estudios por edad, estándares, ficha técnica y bibliografía).
- [ ] Reentrenar el modelo de partos cuando se acumulen servicios nuevos: el botón está en la portada de Genealogía.

---

<p align="center">
  <b>Capriva</b> · Granja Experimental · Universidad Francisco de Paula Santander Ocaña<br>
  <sub>Versión 4.0 · Diciembre de 2026</sub>
</p>
