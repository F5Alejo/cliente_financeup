# Guía rápida de Finanzas (cliente)

Cada archivo tiene arriba una línea `GUÍA:` que dice para qué sirve.

## Cada pantalla tiene 3 archivos
| Archivo | Para qué |
|---|---|
| `.ts` | Lógica (qué pasa al hacer clic) |
| `.html` | Lo que se ve |
| `.css` | Colores y tamaños de **esa** pantalla |

## Carpetas
| Carpeta / archivo | Qué es |
|---|---|
| `finanzas/` | Panel (`/finanzas`) |
| `libro-mayor/` | Movimientos + importar/exportar Excel |
| `libro-mayor/formulario-movimiento/` | Formulario agregar/editar movimiento |
| `metas/` | Metas de ahorro |
| `inversiones/` | Inversiones |
| `finanzas-menu/` | Submenú Panel · Libro mayor · Metas · Inversiones |
| `finanzas-pagina.css` | Estilos comunes de las 3 páginas |
| `src/app/services/finanzas.ts`, `metas.ts`, `inversiones.ts` | Hablan con el MID |
| `src/app/services/api.ts` | Dirección del MID y mensajes de error |
| `src/app/shared/` | Piezas reutilizables (botón, modal, gráficas) |
| `src/styles.css` | Colores y tamaños de toda la app |

## Quiero cambiar…
| Qué | Dónde |
|---|---|
| Color verde de toda la app | `src/styles.css` → `--verde-*`, `--primario` |
| Botones `<app-boton>` (ej. "Guardar meta", "Guardar inversión") | `src/app/shared/components/ui/boton/boton.css` |
| Botón verde claro de la banda (abre/cierra el formulario) | `src/styles.css` → `.boton-lima` |
| Botón con borde de la banda ("Excel", "Importar", "Exportar") | `src/styles.css` → `.boton-fantasma` |
| Botones de lápiz / basura de la tabla | `finanzas-pagina.css` → `.boton-icono` |
| Botones del modal de importar ("Validar", "Cancelar") | `libro-mayor/libro-mayor.css` → `.btn-primario`, `.btn-secundario` |
| Tamaño de un solo `<app-boton>` | En su `.html`: `tamano="sm"`, `"md"` o `"lg"` |
| Banda verde de arriba | `src/app/shared/components/banda-seccion/` |
| Gráficas | `src/app/shared/graficas/` |
| Avisos de éxito/error | `src/app/shared/services/toast.ts` |
| Exportar / importar Excel | `libro-mayor/libro-mayor.ts` → `exportar()` y `validarImportacion()` |
| Plantilla de Excel | `public/plantilla-control-finanzas.xlsx` |

Cambiar un archivo de `styles.css` o de `shared/` cambia **todas** las páginas que lo usan.
