# ============================================================
# FinanceUp: prende todo en este equipo (Windows 10/11)
#   base de datos -> 5 CRUD -> MID -> cliente Angular
#
# Uso (en PowerShell, desde la carpeta cliente_financeup):
#   powershell -ExecutionPolicy Bypass -File .\iniciar-windows.ps1
#
# La primera vez:
#   - descarga los repos CRUD_FINANCEUP y MID_FINANCEUP al lado de este
#   - crea los archivos .env (pide el usuario y la clave de PostgreSQL)
#   - crea la base "financeup" con las tablas y los datos de prueba
#   - instala las dependencias del cliente (npm install)
# Las veces siguientes solo prende los servicios. Nunca borra la base.
#
# Enter en esta ventana apaga todo. Los registros quedan en la carpeta logs\.
# ============================================================

$ErrorActionPreference = 'Stop'

$RaizCliente = $PSScriptRoot
$Raiz = Split-Path $RaizCliente -Parent
$Crud = Join-Path $Raiz 'CRUD_FINANCEUP'
$Mid = Join-Path $Raiz 'MID_FINANCEUP'
$Front = Join-Path $RaizCliente 'frontend_proyecto'
$Logs = Join-Path $RaizCliente 'logs'
$Rama = if ($env:FINANCEUP_RAMA) { $env:FINANCEUP_RAMA } else { 'dev' }

$RepoCrud = 'https://github.com/F5Alejo/CRUD_FINANCEUP.git'
$RepoMid = 'https://github.com/J-ohan/MID_FINANCEUP.git'

$Servicios = [ordered]@{ auth = 8081; finanzas = 8082; educacion = 8083; negocio = 8084; soporte = 8085 }
$Procesos = @()

function Paso($texto) { Write-Host "`n==> $texto" -ForegroundColor Green }
function Aviso($texto) { Write-Host "[AVISO] $texto" -ForegroundColor Yellow }
function Falla($texto) { Write-Host "[ERROR] $texto" -ForegroundColor Red; Read-Host 'Enter para cerrar'; exit 1 }

# ------------------------------------------------------------
# 1. Programas necesarios
# ------------------------------------------------------------
Paso 'Revisando programas (git, go, node, npm, psql)'

# psql no siempre queda en el PATH: se busca en la carpeta de PostgreSQL
if (-not (Get-Command psql -ErrorAction SilentlyContinue)) {
    $bin = Get-ChildItem 'C:\Program Files\PostgreSQL\*\bin\psql.exe' -ErrorAction SilentlyContinue |
        Sort-Object FullName -Descending | Select-Object -First 1
    if ($bin) { $env:Path = "$($bin.DirectoryName);$env:Path" }
}
foreach ($programa in 'git', 'go', 'node', 'npm', 'psql') {
    if (-not (Get-Command $programa -ErrorAction SilentlyContinue)) {
        Falla "Falta '$programa'. Instalalo y vuelve a correr el script."
    }
}
Write-Host 'Todo instalado.'

# ------------------------------------------------------------
# 2. Repos del backend (al lado de cliente_financeup)
# ------------------------------------------------------------
Paso "Revisando los repos del backend (rama $Rama)"
if (-not (Test-Path "$Crud\.git")) { git clone -b $Rama $RepoCrud $Crud }
if (-not (Test-Path "$Mid\.git")) { git clone -b $Rama $RepoMid $Mid }
Write-Host "CRUD: $Crud"
Write-Host "MID:  $Mid"

# ------------------------------------------------------------
# 3. Archivos .env (no se suben a git)
# ------------------------------------------------------------
Paso 'Revisando los archivos .env'
$utf8 = New-Object System.Text.UTF8Encoding $false   # sin BOM, para que Go lo lea bien

if (-not (Test-Path "$Crud\.env")) {
    $usuarioDb = Read-Host 'Usuario de PostgreSQL [postgres]'
    if (-not $usuarioDb) { $usuarioDb = 'postgres' }
    $claveSegura = Read-Host 'Clave de PostgreSQL' -AsSecureString
    $claveDb = [System.Net.NetworkCredential]::new('', $claveSegura).Password
    [IO.File]::WriteAllText("$Crud\.env", "DB_USER=$usuarioDb`nDB_PASSWORD=$claveDb`n", $utf8)
    Write-Host "Creado $Crud\.env"
}
if (-not (Test-Path "$Mid\.env")) {
    $letras = [char[]]'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
    $secreto = -join (1..48 | ForEach-Object { $letras | Get-Random })
    # CODIGOS_POR_CORREO=false: nadie necesita el codigo al correo hasta llenar SMTP_USUARIO y SMTP_CLAVE
    [IO.File]::WriteAllText("$Mid\.env", "JWT_SECRETO=$secreto`nCODIGOS_POR_CORREO=false`nSMTP_USUARIO=`nSMTP_CLAVE=`nGOOGLE_CLIENT_ID=`n", $utf8)
    Write-Host "Creado $Mid\.env (con una clave JWT nueva)"
}

# Datos de conexion para psql, sacados del .env de los CRUD
$valores = @{}
Get-Content "$Crud\.env" | Where-Object { $_ -match '^\s*([A-Z_]+)=(.*)$' } | ForEach-Object { $valores[$Matches[1]] = $Matches[2].Trim().Trim('"', "'") }
$env:PGUSER = if ($valores['DB_USER']) { $valores['DB_USER'] } else { 'postgres' }
$env:PGPASSWORD = $valores['DB_PASSWORD']
$env:PGHOST = 'localhost'
$env:PGPORT = '5432'
$env:PGCLIENTENCODING = 'UTF8'

# ------------------------------------------------------------
# 4. Base de datos (solo se crea si no existe)
# ------------------------------------------------------------
Paso 'Revisando la base de datos financeup'
$ErrorActionPreference = 'Continue'   # psql escribe avisos en stderr que no son errores

psql -d postgres -Atc 'select 1' *> $null
if ($LASTEXITCODE -ne 0) {
    Falla "No pude entrar a PostgreSQL con el usuario '$env:PGUSER'. Esta prendido? La clave de $Crud\.env es correcta?"
}

$existe = psql -d postgres -Atc "select 1 from pg_database where datname='financeup'"
if ($existe -eq '1') {
    Write-Host 'La base ya existe: no se toca.'
} else {
    Write-Host 'Creando la base y cargando los datos de prueba...'
    psql -d postgres -v ON_ERROR_STOP=1 -qc "CREATE DATABASE financeup WITH ENCODING = 'UTF8' TEMPLATE = template0"
    if ($LASTEXITCODE -ne 0) { Falla 'No se pudo crear la base financeup.' }
    psql -d postgres -qc "ALTER DATABASE financeup SET timezone = 'UTC'"
    foreach ($archivo in '02_crear_tablas.sql', '03_insertar_datos.sql', '04_version_politica.sql') {
        Write-Host "  $archivo"
        psql -d financeup -v ON_ERROR_STOP=1 -q -f "$Crud\sql\$archivo" | Out-Null
        if ($LASTEXITCODE -ne 0) { Falla "Fallo $archivo" }
    }
    Write-Host 'Base lista.'
}

# Scripts que se agregaron despues: no borran nada y se pueden correr varias veces
# (16_borrar_cuentas_sin_confirmar.sql NO esta aqui porque borra datos: se corre a mano)
foreach ($archivo in @('05_permisos.sql', '06_codigos_correo.sql', '07_admin_correo_proyecto.sql', '08_nombres_categorias.sql', '09_correos_minuscula.sql', '10_imagenes_cursos.sql', '11_foto_productos.sql', '12_quiz_lecciones.sql', '13_textos_educacion.sql', '14_textos_alianzas.sql', '15_registro_pendiente.sql', '17_versiones_politica.sql', '23_leccion_video_lectura.sql', '24_videos_lecciones.sql')) {
    psql -d financeup -v ON_ERROR_STOP=1 -q -f "$Crud\sql\$archivo" *> $null
    if ($LASTEXITCODE -ne 0) { Aviso "No se pudo aplicar $archivo. Correlo a mano: psql -d financeup -f $Crud\sql\$archivo" }
}

# ------------------------------------------------------------
# 5. Dependencias del cliente
# ------------------------------------------------------------
if (-not (Test-Path "$Front\node_modules")) {
    Paso 'Instalando dependencias del cliente (npm install, tarda unos minutos)'
    Push-Location $Front; npm install; Pop-Location
}

# ------------------------------------------------------------
# 6. Prender los servicios
# ------------------------------------------------------------
New-Item -ItemType Directory -Force $Logs | Out-Null

# Se prueban las dos direcciones de "localhost": Go escucha en 127.0.0.1 (IPv4),
# pero Angular (Node) escucha solo en ::1 (IPv6) en Windows.
function PuertoResponde($puerto) {
    foreach ($direccion in '127.0.0.1', '::1') {
        $familia = if ($direccion -eq '::1') { 'InterNetworkV6' } else { 'InterNetwork' }
        $cliente = New-Object System.Net.Sockets.TcpClient ([System.Net.Sockets.AddressFamily]::$familia)
        try {
            if ($cliente.ConnectAsync($direccion, $puerto).Wait(300) -and $cliente.Connected) { return $true }
        } catch { } finally { $cliente.Close() }
    }
    return $false
}

# Espera a que un puerto responda (la primera vez Go compila y tarda)
function EsperarPuerto($nombre, $puerto) {
    for ($i = 0; $i -lt 180; $i++) {
        if (PuertoResponde $puerto) { Write-Host "  $nombre listo en el puerto $puerto"; return }
        Start-Sleep -Seconds 1
    }
    Aviso "$nombre no respondio en el puerto $puerto. Revisa $Logs\$nombre.log"
}

# Cada servicio corre en una ventana de cmd minimizada que guarda su registro
function Prender($nombre, $carpeta, $comando) {
    $log = Join-Path $Logs "$nombre.log"
    Start-Process cmd.exe -ArgumentList '/c', "$comando > `"$log`" 2>&1" -WorkingDirectory $carpeta -WindowStyle Minimized -PassThru
}

Paso 'Prendiendo los 5 CRUD'
foreach ($s in $Servicios.GetEnumerator()) {
    $nombre = "crud_$($s.Key)"
    if (PuertoResponde $s.Value) { Aviso "El puerto $($s.Value) ya esta en uso: dejo el $nombre que ya esta corriendo."; continue }
    $Procesos += Prender $nombre "$Crud\$nombre" 'go run .'
}
foreach ($s in $Servicios.GetEnumerator()) { EsperarPuerto "crud_$($s.Key)" $s.Value }

Paso 'Prendiendo el MID (puerto 8080)'
if (PuertoResponde 8080) {
    Aviso 'El puerto 8080 ya esta en uso: dejo el MID que ya esta corriendo.'
} else {
    $Procesos += Prender 'api_mid' "$Mid\api_mid" 'go run . < nul'
    EsperarPuerto 'api_mid' 8080
}

Paso 'Prendiendo el cliente (puerto 4200)'
$Procesos += Prender 'cliente' $Front 'npx ng serve --port 4200'
EsperarPuerto 'cliente' 4200

Write-Host @"

============================================================
 FinanceUp esta corriendo
   Pagina:  http://localhost:4200
   MID:     http://localhost:8080/v1/estado
   Usuarios de prueba: USUARIOS_PRUEBA.md
   Registros: $Logs
============================================================
"@
Read-Host 'Enter para apagar todo'

Paso 'Apagando los servicios'
foreach ($p in $Procesos) {
    # /T apaga tambien los hijos (el programa que compila go run, node, etc.)
    taskkill /PID $p.Id /T /F *> $null
}
Write-Host 'Listo.'
