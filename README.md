# Prisma · Finanzas personales

Prisma es un dashboard para organizar ingresos y gastos en pesos colombianos, definir presupuestos mensuales y analizar cómo cambia el flujo de efectivo. Es un proyecto de portafolio de **Camilo Gonzalez Cardona**.

## Probar la aplicación

Abre `index.html` en el navegador y selecciona **Ingresar como invitado**. La demo trae doce meses de movimientos y presupuestos. Puedes editar un registro, añadir uno nuevo, cambiar de mes o seleccionar una categoría del gráfico para ver sus movimientos. En **Ajustes** puedes volver a cargar los ejemplos o crear un espacio vacío.

| Vista | Qué puedes hacer |
| --- | --- |
| Resumen | Consultar el balance del mes, comparar con el mes anterior y explorar gráficos interactivos de flujo de efectivo y gastos por categoría. |
| Movimientos | Registrar, editar o eliminar ingresos y gastos. Filtrar por mes, tipo o categoría y buscar por texto. |
| Presupuestos | Establecer un límite para cada categoría y mes. Consultar lo gastado, el monto disponible y los límites superados. |
| Ajustes | Cargar datos de la demo o iniciar un espacio personal vacío. |

## Ejecutar en local

Puedes abrir `index.html` con doble clic desde la carpeta del proyecto. El archivo incluye una versión de JavaScript ya compilada y todos sus recursos son locales. También puedes servir la raíz por HTTP desde un editor o con Python 3.

```bash
python -m http.server 8000 --bind 127.0.0.1
```

En ese caso, abre [localhost:8000](http://localhost:8000/). Cada origen del navegador (archivo local, localhost o sitio publicado) guarda sus propios registros.

### Actualizar el JavaScript

Si modificas los módulos de `assets/js` o el conjunto de iconos, regenera el archivo que ejecuta el navegador. Con Node.js y npm instalados, ejecuta estos comandos desde la raíz y conserva `assets/js/prisma.bundle.js` en el repositorio. El navegador carga Vue desde ese archivo generado.

```bash
npm install --no-save --no-package-lock vue@3.5.46
npx --yes esbuild@0.27.0 assets/js/app.js --bundle --format=iife --loader:.svg=text --minify --outfile=assets/js/prisma.bundle.js
```

## Publicar

Sube los archivos del proyecto al repositorio de GitHub, incluido el JavaScript compilado. El sitio se publica como archivos estáticos y las vistas como `#movimientos` se pueden enlazar directamente.

- **GitHub Pages.** En **Settings → Pages**, elige **Deploy from a branch**, la rama `main` y la carpeta **/(root)**. [Guía de GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
- **Netlify.** Importa el repositorio de GitHub y selecciona la rama `main`. El archivo `netlify.toml` indica que se publique la raíz. Deja vacío el comando de compilación porque el JavaScript ya está preparado. [Guía de Netlify](https://docs.netlify.com/manage/projects/add-new-project/).

## Decisiones técnicas

- **Centavos enteros.** El texto del monto se valida y se convierte separando la parte entera de los decimales. Por ejemplo, `0,10` más `0,20` se calcula como `10 + 20` centavos. El formato de pesos colombianos se aplica al mostrar el resultado con `Intl.NumberFormat`.
- **Envíos repetidos.** El primer envío bloquea el formulario mientras se guarda. Cada movimiento nuevo recibe un ID antes del envío. Si se repite el guardado con ese ID, se conserva el registro existente. En un sitio servido por HTTP o HTTPS con Web Locks disponible, las pestañas serializan sus escrituras. Cada categoría admite un único presupuesto por mes.
- **Alcance de la demo.** Prisma registra movimientos y presupuestos en `localStorage` del navegador. Las transferencias reales requerirían un backend que aplique idempotencia y valide cada operación. El estado guardado está versionado y se valida al leerlo.
- **Accesibilidad y rendimiento.** Los formularios tienen etiquetas, gestión de foco y mensajes de error. El gráfico de flujo ofrece una tabla con sus valores y el gráfico de categorías incluye un listado con enlaces. Vue actualiza las vistas a partir del estado y Chart.js reutiliza las instancias mientras permanecen visibles.

## Estructura

```text
.
├── .gitignore
├── .nojekyll
├── index.html
├── netlify.toml
├── README.md
└── assets/
    ├── js/
    │   ├── app.js       # Estado de Vue, navegación y formularios
    │   ├── finance.js   # Categorías, fechas y cálculos en centavos
    │   ├── storage.js   # Persistencia, validación y datos de ejemplo
    │   ├── charts.js    # Configuración de Chart.js
    │   ├── prisma.bundle.js # Archivo generado para el navegador
    │   └── vendor/      # Chart.js 4.6.1 y licencias de Chart.js y Vue
    ├── styles/
    │   └── main.css     # Diseño y reglas responsivas
    └── img/             # Identidad, iconos y tipografía local
```
