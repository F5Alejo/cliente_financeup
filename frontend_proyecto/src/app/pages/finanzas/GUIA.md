# Guía de Finanzas (cliente Angular)

Esta guía explica **qué es cada carpeta y cada archivo**, en pocas palabras.
Cada archivo de finanzas tiene arriba una línea `GUÍA:` con lo mismo, resumido.
Las rutas son desde `src/app/`.

> **Consejo de instructor:** en la sustentación no recites archivos. Explica **el camino de un dato**
> (sección 2) y usa esta guía para saber **dónde está** cada cosa cuando te pregunten.

---

## 1. Palabras que te van a preguntar

| Palabra | Qué es, en corto |
|---|---|
| **Componente** | Una pieza de pantalla: un `.ts` (lógica), un `.html` (lo que se ve) y un `.css` (estilo). |
| **standalone** | El componente trae su propia lista de lo que usa (`imports: [...]`); no necesita un "módulo". |
| **Service** | Clase que **habla con el MID** y guarda datos que comparten varias pantallas. Hay una sola copia para toda la app (`providedIn: 'root'`). |
| **inject()** | Pide un service, por ejemplo `inject(FinanzasService)`, en vez de crearlo con `new`. |
| **signal** | Una variable que **avisa a la pantalla cuando cambia**. Se lee con `()`: `movimientos()`. Se cambia con `.set()` o `.update()`. |
| **computed** | Un valor que se **calcula solo** a partir de signals, como un total. Si cambian los datos, se recalcula. |
| **Observable / subscribe** | La respuesta del MID llega "después". `subscribe({ next, error })` dice qué hacer cuando llega o cuando falla. |
| **Interceptor** | Código que se mete en **todas** las peticiones al MID (aquí: pega el token). |
| **Guard** | Portero de una ruta: deja entrar o manda al login. |
| **Pipe** | Transforma un dato en el HTML. `{{ 1200000 \| moneda }}` muestra `$ 1.200.000`. |
| **Directiva** | Le agrega un comportamiento a una etiqueta que ya existe, por ejemplo `appTarjetaFoco`. |
| **input() / output()** | `input` = dato que **entra** al componente desde el padre. `output` = aviso que el componente **manda** al padre, como "guardé". |
| **Lazy loading** | La pantalla se descarga solo cuando entras a ella (`loadComponent` en `app.routes.ts`). La app abre más rápido. |

---

## 2. El camino de un dato (lo más importante)

Ejemplo: el usuario borra un movimiento en el Libro mayor.

```
1. libro-mayor.html   clic en el botón de la basura
2. libro-mayor.ts     "Sí, eliminar" → confirmarEliminar() llama al service
3. services/finanzas.ts   eliminarMovimiento() → HTTP DELETE al MID
4. token.interceptor.ts   le pega el token (Authorization: Bearer ...)
5. MID  →  crud_finanzas  →  PostgreSQL
6. services/finanzas.ts   al responder, quita el movimiento del signal "movimientos"
7. La pantalla se actualiza sola, porque lee ese signal
```

**El cliente nunca habla con la base de datos ni con el CRUD.** Solo habla con el MID.

---

## 3. Carpetas del cliente (`src/app/`)

| Carpeta | Qué guarda |
|---|---|
| `pages/` | Las **pantallas**. Una carpeta por módulo: `finanzas/`, `educacion/`, `admin/`... |
| `services/` | Los que **hablan con el MID** (uno por tema). |
| `shared/` | **Piezas reutilizables**: botón, modal, gráficas, utilidades. Las usan muchas pantallas. |
| `layout/` | El "marco" fijo: `header/` (menú de arriba), `footer/` (pie) y `layout/` (los une). |
| `guards/` | `auth.guard.ts`: no deja entrar sin sesión y manda a aceptar la política si falta. (El del admin está en `pages/admin/admin.guard.ts`). |
| `pipes/` | `moneda.pipe.ts`: formatea pesos colombianos. |
| `app.routes.ts` | **Qué URL abre qué pantalla** (`/finanzas`, `/libro-mayor`, `/metas`...) y cuál pide sesión (`canActivate: [authGuard]`). |
| `app.config.ts` | Configuración de arranque: router, HttpClient con el interceptor. |
| `src/styles.css` | Colores, letras y tamaños de **toda** la app (las variables `--verde-*`, `--texto`...). |

---

## 4. Las pantallas de Finanzas (`pages/finanzas/`)

Cada pantalla tiene 3 archivos: `.ts` = lógica, `.html` = lo que se ve, `.css` = estilos **solo de esa pantalla**.

| Archivo | Qué hace |
|---|---|
| `finanzas-pagina.css` | Estilos **comunes** de Libro mayor, Metas e Inversiones: bloques, formularios, tablas, filtros y `.boton-icono` (lápiz y basura). |
| `GUIA.md` | Esta guía. |

### `finanzas/` → el **Panel** (`/finanzas`)
| Archivo | Qué hace |
|---|---|
| `finanzas.ts` | Al abrir (`ngOnInit`) pide movimientos, metas e inversiones. Arma el resumen (saldo, ingresos, gastos) y la lista de "primeros pasos" para un usuario nuevo. |
| `finanzas.html` | Tarjetas con cifras, gráficas y accesos a las otras pantallas. |
| `finanzas.css` | Estilos solo del Panel. |

### `libro-mayor/` → **movimientos** (`/libro-mayor`)
| Archivo | Qué hace |
|---|---|
| `libro-mayor.ts` | Filtros (todo, ingresos, gastos), orden de columnas, "ver más" (de 20 en 20), borrar (pide "Sí, eliminar" en la misma fila), **`exportar()`** (llena la plantilla con los movimientos, ver `exportar-plantilla.ts`) e **importar** (`validarImportacion()` lee el Excel y `confirmarImportacion()` lo envía). |
| `libro-mayor.html` | La tabla, los filtros, los botones Importar/Exportar y la ventana (modal) de importar. |
| `exportar-plantilla.ts` | Exportar con el diseño de la plantilla: abre `public/plantilla-control-finanzas.xlsx` (un ZIP con XML), escribe los movimientos en sus 3 columnas (máximo 40 filas; los conceptos repetidos se suman y el resto va en "Otros") y la vuelve a empacar. Así el Excel trae el Panel, las gráficas y la tabla dinámica. |
| `libro-mayor.css` | Estilos solo de esta pantalla, incluidos los botones del modal (`.btn-primario`, `.btn-secundario`). |

### `libro-mayor/formulario-movimiento/` → formulario de agregar o editar
| Archivo | Qué hace |
|---|---|
| `formulario-movimiento.ts` | Recibe el movimiento a editar (`input`), valida los campos y avisa al padre con `guardar` o `cerrar` (`output`). Usa los **formularios con signals**, lo más nuevo de Angular. |
| `formulario-movimiento.html` | Los campos: tipo, concepto, valor, categoría y fecha. |
| `formulario-movimiento.css` | Estilos del formulario. |

### `metas/` → **metas de ahorro** (`/metas`)
| Archivo | Qué hace |
|---|---|
| `metas.ts` | Crear, editar y borrar metas; **abonar** dinero; filtrar y ordenar. Calcula lo que falta, los meses restantes y el **aporte mensual** necesario. |
| `metas.html` | El formulario "Nueva meta" y una tarjeta por meta, con su medidor de avance. |
| `metas.css` | Estilos solo de Metas. |

### `inversiones/` → **inversiones** (`/inversiones`)
| Archivo | Qué hace |
|---|---|
| `inversiones.ts` | Crear, editar y borrar inversiones; reparto por riesgo; ordenar por rendimiento; **exportar a Excel** (`exportar()`, un Excel sencillo). |
| `inversiones.html` | El formulario "Nueva inversión", la lista y la gráfica del portafolio. |
| `inversiones.css` | Estilos solo de Inversiones. |

### `finanzas-menu/` → el **submenú** (Panel · Libro mayor · Metas · Inversiones)
| Archivo | Qué hace |
|---|---|
| `finanzas-menu.ts` | Los enlaces del submenú. Aquí se agrega o cambia uno. Va arriba de las 4 pantallas y también abre solo en `/menu`. |
| `finanzas-menu.html` | La estructura del submenú. |
| `finanzas-menu.css` | Color y tamaño del submenú. |

---

## 5. Services (`services/`): los que hablan con el MID

Todos siguen el mismo patrón: un **signal** con la lista, más `cargando` y `error`, y funciones que llaman al MID y **actualizan el signal** cuando responde.

### Los de finanzas (estos te los van a preguntar)
| Archivo | Funciones principales |
|---|---|
| `finanzas.ts` | `movimientos` (signal) · `cargar()` · `agregarMovimiento()` · `agregarMovimientos()` (los del Excel, en una sola llamada) · `editarMovimiento()` · `eliminarMovimiento()` · `resumenMensual()` y `gastosPorCategoria()` para las gráficas. |
| `metas.ts` | `metas` (signal) · `cargar()` · `agregarMeta()` · `editarMeta()` · `abonar()` · `eliminarMeta()`. |
| `inversiones.ts` | `inversiones` y `grafica` (signals) · `valorActual` (computed: suma del portafolio) · `cargar()` · `historial()` · `agregarInversion()` · `editarInversion()` · `eliminarInversion()`. |
| `finanzas-admin.ts` | Las finanzas de **todos** los usuarios, para las pantallas del admin. |

### Los que usa todo el mundo
| Archivo | Qué hace |
|---|---|
| `api.ts` | `API_URL`: la dirección del MID (`http://localhost:8080/v1`). `mensajeDeError()`: convierte un error del MID en un texto para el usuario. Si el MID no manda un mensaje, muestra "Ocurrió un error inesperado". |
| `token.interceptor.ts` | Pega el token a **cada** petición. Si el MID responde **401** (sesión vencida), cierra la sesión y manda al login. |
| `auth.ts` | Login, registro, código por correo, sesión guardada en `sessionStorage`, perfil y política de datos. |

### Los de otros módulos (una línea cada uno)
| Archivo | Módulo |
|---|---|
| `educacion.ts` | Cursos, lecciones y progreso. (Finanzas lo usa para el aviso de cursos). |
| `textos-educacion.ts` | Textos editables de Educación, con una copia de respaldo si el MID no responde. |
| `alianzas.ts` | Bancos aliados y sus productos. |
| `pqr.ts` | Peticiones, quejas y reclamos. |
| `preguntas-frecuentes.ts` | Preguntas del centro de ayuda. |
| `usuarios.ts` | Usuarios, para el admin. |
| `roles.ts` | Roles y permisos, para el admin. |

---

## 6. Shared (`shared/`): piezas reutilizables

**La regla:** si cambias algo en `shared/`, cambia en **todas** las pantallas que lo usan.
Leyenda: ⭐ lo usa Finanzas · ⚠️ no lo usa ninguna pantalla (código sin uso).

### `shared/components/`: componentes visuales
| Archivo | Qué es |
|---|---|
| ⭐ `ui/boton/` | **El botón de la app** (`<app-boton>`). Tiene variantes (primario, secundario...) y tamaños (`sm`, `md`, `lg`). Su color y tamaño están en `boton.css`. |
| ⭐ `ui/esqueleto/` | Bloques grises que se ven **mientras carga**. Así la pantalla no "salta" cuando llegan los datos. |
| ⭐ `banda-seccion/` | La **banda verde de arriba**, con el título de cada página. |
| ⭐ `curso-banner/` | El aviso que invita a tomar un curso relacionado con el tema. |
| ⭐ `cifra-animada/` | Un número que "cuenta" hasta su valor ($ 0 → $ 1.200.000). |
| ⭐ `estado-vacio/` | El mensaje cuando no hay datos ("Aún no tienes metas..."). |
| ⭐ `icon/` | Todos los íconos: `<app-icon nombre="...">`. |
| ⭐ `modal/` | La ventana emergente (`<app-modal>`), por ejemplo la de importar Excel. Se cierra con Escape. |
| `logo/` | El logo de FinanceUp en SVG. `logo-trazos.ts` lo genera un programa: **no se edita a mano**. |
| `toast-container/` | El lugar donde aparecen los avisos de éxito o error. Va en el layout. |
| `paginacion/` | Botones de página anterior y siguiente (tablas del admin). |
| `tabla-admin/` | La tabla del admin, con orden, filtros y celdas personalizables. |
| `row-menu/` | El menú de "tres puntos" de cada fila (editar, borrar...). |
| `paleta-comandos/` | El buscador rápido del admin. |
| `kpi/` | Tarjeta de una cifra con tendencia (sube o baja). |
| `distribucion/` | Barras horizontales finas, una por categoría. |
| `grafico-barras/` | Gráfico de barras sencillo. |
| ⚠️ `ui/modal/` | **Otro** modal con el mismo selector `<app-modal>`. No se usa: el que vale es `components/modal/`. |
| ⚠️ `ui/estado/` | Mensaje de vacío o error. No se usa: se usa `estado-vacio/`. |
| ⚠️ `ui/campo/` | Envoltura de un campo de formulario. No se usa. |
| ⚠️ `ui/tarjeta/` | Contenedor tipo tarjeta. No se usa. |

### `shared/graficas/`: las gráficas
| Archivo | Qué dibuja |
|---|---|
| ⭐ `comun.ts` | Colores y funciones comunes de **todas** las gráficas. Para cambiar los colores de las gráficas, empieza aquí. |
| ⭐ `barra-partes.ts` | Una barra dividida en partes, como el gasto por categoría. Más de 6 categorías se agrupan en "Otros". |
| ⭐ `columnas.*` | Columnas por mes, como ingresos vs gastos. |
| ⭐ `grafica-linea.*` | Una línea en el tiempo, como el portafolio. Muestra datos al pasar el cursor. |
| ⭐ `horizonte.ts` | Mini columnas junto a una cifra, que dicen "hacia dónde va". |
| ⭐ `medidor.ts` | Medidor de avance en 24 tramos, como el % de una meta. |

### `shared/services/`: services que **no** hablan de un tema del MID
| Archivo | Qué hace |
|---|---|
| ⭐ `toast.ts` | Muestra los avisos flotantes: `toastService.success('...')` o `.error('...')`. |
| `actividad-admin.ts` | La bitácora de lo que hace el admin. |
| `admin-busqueda.ts` | Pasa el texto del buscador global del admin a la pantalla abierta. |

### `shared/utils/`: funciones sueltas (no son componentes)
| Archivo | Qué hace |
|---|---|
| `exportar.ts` | `exportarExcel()` y `exportarCsv()`: descargan una lista como archivo (los usa el **admin**). `descargarArchivo()` descarga un archivo ya armado (lo usa el Libro mayor). |
| `fechas.ts` | Leer y mostrar fechas (`formatearFecha`...). |
| `lista.ts` | Paginar una lista y quitar tildes para buscar. |
| `cuota.ts` | Calcula la cuota mensual de un crédito (Alianzas). |
| `politica.ts` | La versión vigente de la política de datos y la edad mínima (18). |

### `shared/movimiento/`, `directivas/` y `fancy/`: animaciones
| Archivo | Qué hace |
|---|---|
| ⭐ `movimiento/segmento-deslizante.directive.ts` | La "pastilla" que se desliza en los filtros (Todo / Ingresos / Gastos). |
| `movimiento/al-entrar.directive.ts` | Marca cuándo un bloque aparece en pantalla, para animarlo. |
| `movimiento/movimiento.service.ts` | Decide si hay animaciones. Las apaga si el usuario las pausó o si su sistema pide "movimiento reducido". |
| ⭐ `directivas/tarjeta-foco.ts` | La luz suave que sigue al mouse sobre las tarjetas. |
| `fancy/*` | **Efectos de texto decorativos** de la página de inicio y las bandas: letras que cambian, texto que se escribe solo, resaltador, cinta que corre... `texto-partido.ts` es la base que parte el texto en letras. Ninguno guarda datos. |

> **Por qué tantas animaciones respetan el "movimiento reducido":** hay personas a las que el
> movimiento en pantalla les da mareo. Es un tema de **accesibilidad**, y es un buen punto a favor en la sustentación.

---

## 7. Quiero cambiar…

| Qué | Dónde |
|---|---|
| El verde de toda la app | `src/styles.css` → `--verde-*`, `--primario` |
| El color o tamaño de la letra en toda la app | `src/styles.css` → `--neutro-900` (texto), `--texto-base` (17px)... |
| El color o tamaño de un texto de una sola pantalla | El `.css` de esa pantalla. Para saber la clase: clic derecho → **Inspeccionar** |
| Los botones `<app-boton>` ("Guardar meta"...) | `shared/components/ui/boton/boton.css` |
| El tamaño de un solo `<app-boton>` | En su `.html`: `tamano="sm"`, `"md"` o `"lg"` |
| El botón verde claro de la banda | `src/styles.css` → `.boton-lima` |
| El botón con borde de la banda ("Importar", "Exportar") | `src/styles.css` → `.boton-fantasma` |
| Los botones de lápiz y basura de la tabla | `finanzas-pagina.css` → `.boton-icono` |
| Los botones del modal de importar | `libro-mayor/libro-mayor.css` → `.btn-primario`, `.btn-secundario` |
| La banda verde de arriba | `shared/components/banda-seccion/` |
| Los colores de las gráficas | `shared/graficas/comun.ts` |
| Los avisos de éxito o error | `shared/services/toast.ts` (y su diseño en `components/toast-container/`) |
| Un mensaje de error del MID | En el **MID** (`services/finanzas/errores.go`), no en el cliente |
| La dirección del MID | `services/api.ts` → `API_URL` |
| Exportar o importar Excel | `libro-mayor/libro-mayor.ts` → `exportar()` y `validarImportacion()` |
| La plantilla de Excel | `public/plantilla-control-finanzas.xlsx` |
| Una ruta (URL) | `app.routes.ts` |

---

## 8. Cosas que un jurado puede notar (y cómo responder)

- **"¿Por qué hay dos `app-modal`?"** → `ui/modal` y `ui/estado`, `ui/campo` y `ui/tarjeta` quedaron de un rediseño y **no se usan**. Se pueden borrar. Dilo con honestidad: *"es código sin uso que identificamos para limpiar"*.
- **"¿El MID genera el Excel?"** → No. El archivo `.xlsx` **se arma y se lee en el navegador** con la librería `xlsx`. Al importar, el cliente envía las filas en JSON al MID, y el MID **las vuelve a validar** (nunca se confía solo en el cliente).
- **"¿Qué fecha tienen los movimientos importados?"** → La plantilla no tiene columna de fecha, así que se usa la de hoy. **Ojo:** se calcula en hora UTC, entonces si se importa después de las 7 p. m. en Colombia queda con la fecha de **mañana**. Es un error conocido y pendiente.
- **"¿Por qué signals y no variables normales?"** → Porque la pantalla se actualiza sola cuando cambia el dato, sin tener que avisarle a mano.
- **"¿Dónde está la seguridad?"** → El token lo pega `token.interceptor.ts`; los guards no dejan entrar sin sesión. Pero la seguridad **de verdad** está en el MID, porque el cliente se puede modificar desde el navegador (F12).
