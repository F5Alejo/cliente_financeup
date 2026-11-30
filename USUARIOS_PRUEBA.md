# Usuarios de prueba

Vienen en `CRUD_FINANCEUP/sql/03_insertar_datos.sql` y se crean cuando el script de arranque
arma la base por primera vez. Todos tienen la misma clave: **`Financeup2026*`**

| Correo | Rol en la base | Entra como |
|---|---|---|
| financeup.F4@gmail.com (se llama "Administrador") | Administrador | Panel de administración (`/admin`) |
| fabio.zorro@email.com | Usuario | Usuario normal |
| sharith.bermudez@email.com | Usuario | Usuario normal |
| johan.barreto@email.com | Asesor | Usuario normal (la app solo distingue admin y usuario) |
| fabian.barreto@email.com | Gerente | Usuario normal |

## Cómo entrar

1. Prende todo con `bash iniciar-linux.sh` (Linux/macOS) o `iniciar-windows.ps1` (Windows).
2. Abre http://localhost:4200, pulsa **Iniciar sesión** y escribe el correo y la clave.
3. Con `CODIGOS_POR_CORREO=true` en `MID_FINANCEUP/.env` (y `SMTP_USUARIO` / `SMTP_CLAVE`
   llenos) **todos los roles, también el admin, reciben un código al correo** para entrar.
   El código del admin llega a la bandeja de `financeup.F4@gmail.com`, que comparte el equipo.
   Los otros usuarios de prueba tienen correos inventados: para probar con código,
   crea tu propia cuenta en **Registrarse** con un correo real.

También puedes crear tu propia cuenta en **Registrarse**.

Si te equivocas 5 veces con la clave, la cuenta se bloquea 15 minutos.
"Olvidé mi contraseña" sí manda un código: mientras no haya Gmail, el MID lo escribe en
`logs/api_mid.log` (busca `[CORREO - SOLO DESARROLLO]`).
