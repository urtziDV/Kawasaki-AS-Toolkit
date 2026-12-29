<div align="center">

<img src="docs/assets/hero-banner.jpg" alt="Kawasaki AS Toolkit v0.1.0" width="100%" />

# Kawasaki AS Toolkit

**CLI y servidor MCP 100 % offline para backups `.as` de robots Kawasaki AS — split/merge sin pérdida para Git, diff geométrico (`mm` / `deg`), linter estático y cruce de señales PLC ↔ Robot.**

[English](README.md) · **Español**

<p>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/Version-v0.1.0-009999?style=for-the-badge" alt="Versión v0.1.0" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-10B981?style=for-the-badge" alt="Licencia MIT" /></a>
  <img src="https://img.shields.io/badge/Controllers-E--Series_%7C_F--Series-0F766E?style=for-the-badge" alt="Controladores Serie E y Serie F" />
  <img src="https://img.shields.io/badge/Languages-English_%7C_Español-3B82F6?style=for-the-badge" alt="Inglés y Español" />
</p>

<p>
  <a href="https://github.com/urtziDV/Kawasaki-AS-Toolkit/actions/workflows/ci.yml"><img src="https://github.com/urtziDV/Kawasaki-AS-Toolkit/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <img src="https://img.shields.io/badge/TypeScript-5.8+-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.8+" />
  <img src="https://img.shields.io/badge/Node.js-20+_%7C_22+-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 20+ / 22+" />
  <img src="https://img.shields.io/badge/Protocol-MCP_(stdio)-8B5CF6?style=flat-square" alt="MCP stdio" />
  <img src="https://img.shields.io/badge/Mode-100%25_Offline-0EA5E9?style=flat-square" alt="100% Offline" />
  <img src="https://img.shields.io/badge/Core-Zero_Dependencies-14B8A6?style=flat-square" alt="Sin dependencias en el core" />
</p>

<p>
  <a href="#capturas-y-salida-del-cli">Capturas</a> ·
  <a href="#arquitectura">Arquitectura</a> ·
  <a href="#clientes-ia-e-ides-compatibles">Clientes IA</a> ·
  <a href="#inicio-rápido">Inicio rápido</a> ·
  <a href="#herramientas-mcp">Herramientas MCP</a> ·
  <a href="#reglas-de-auditoría-as001as011">Auditoría</a> ·
  <a href="#seguridad-y-modelo-offline">Seguridad</a> ·
  <a href="#stack-técnico">Stack</a> ·
  <a href="#roadmap">Roadmap</a> ·
  <a href="#mapa-de-documentación">Docs</a>
</p>

</div>

---

> **Gratis, open-source y 100 % offline (`MIT`).** Sin sockets de red, sin telemetría y sin riesgo de escritura en planta en el Bloque 1. Lleva control de versiones Git, diffs de puesta en marcha, auditoría estática, cruce de E/S PLC e IA (MCP) a tus backups `.as` de **Kawasaki AS**.

### Complemento para VS Code

Para editar código Kawasaki AS dentro de VS Code (resaltado de sintaxis, snippets, auto-formateador, salto a definición de programas/`GOTO` y árbol lateral de programas), recomendamos **[dRamosCode/kawasaki-as-vscode-extension](https://github.com/dRamosCode/kawasaki-as-vscode-extension)**. `kawasaki-as-toolkit` **no duplica** la extensión de editor: la complementa con ingeniería de backups, Git split/merge, diff de puesta en marcha, auditoría estática, verificación PLC I/O y flujos IA/MCP.

---

## Desktop Studio y Asistente MCP de 4 pasos

Capturas reales de la app visual sin comandos (`Kawasaki-AS-Toolkit.bat` y `setup-mcp.bat`). Tienes el manual paso a paso completo con imágenes aquí: **[docs/manual-mcp.es.md](docs/manual-mcp.es.md)**.

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/studio-wizard-step1.png" alt="Asistente MCP Paso 1: Comprobación del entorno" width="100%" /><br />
      <sub><b>Paso 1 — Tu PC:</b> Verifica automáticamente Node.js, motores MCP/CLI y demos.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/studio-wizard-step3.png" alt="Asistente MCP Paso 3: Apps de IA" width="100%" /><br />
      <sub><b>Paso 3 — Apps de IA:</b> Autodetecta 10 clientes MCP y guarda copia <code>.bak</code> antes de modificar nada.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/studio-inspect.png" alt="Desktop Studio Inspector y Visor de Código" width="100%" /><br />
      <sub><b>Inspector y Visor:</b> Arrastra un <code>.as</code>, consulta specs reales y abre cualquier programa coloreado.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/studio-audit.png" alt="Desktop Studio Auditor Estático AS" width="100%" /><br />
      <sub><b>Auditor Interactivo:</b> Filtra <code>AS001</code>–<code>AS011</code> y pulsa cualquier fila para saltar a la línea exacta.</sub>
    </td>
  </tr>
</table>

## Capturas y salida del CLI

Salidas reales generadas directamente desde el CLI compilado `kawasaki-as` contra los fixtures sintéticos de serie E y serie F (`node scripts/generate-assets.mjs`):

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/screen-inspect-trace.svg" alt="Salida de kawasaki-as inspect y trace" width="100%" /><br />
      <sub><b>Inspect y traza de señales:</b> Metadatos, inventario de secciones, programas PC y traza de la señal <code>1020</code> dentro de <code>BITS(1017, 8)</code>.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/screen-diff.svg" alt="Salida de kawasaki-as diff" width="100%" /><br />
      <sub><b>Diff de puesta en marcha:</b> Desplazamiento euclídeo <code>Δmm</code> y angular <code>Δdeg</code> en <code>.TRANS</code>, deltas en <code>.JOINTS</code>, señales, variables y hunks.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/screen-audit.svg" alt="Salida de kawasaki-as audit" width="100%" /><br />
      <sub><b>Auditor estático AS (<code>AS001</code>–<code>AS011</code>):</b> Detecta <code>CALL</code>/<code>GOTO</code> rotos, bucles PC sin <code>TWAIT</code>, escritura en entradas, <code>BITS</code> solapados y fallos de frame.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/screen-plc-check.svg" alt="Salida de kawasaki-as check-plc" width="100%" /><br />
      <sub><b>Cruce PLC ↔ Kawasaki I/O:</b> Detecta errores de dirección, desajustes de ancho <code>BITS</code>, señales sin uso y discrepancias de comentario.</sub>
    </td>
  </tr>
</table>

---

## Arquitectura

<p align="center">
  <img src="docs/assets/architecture.svg" alt="Diagrama de arquitectura de Kawasaki AS Toolkit" width="100%" />
</p>

### Flujo Git sin pérdida (`split` → commit → `merge`)

```text
celda_git/
├── manifest.json            # Orden exacto de secciones, fin de línea CRLF/LF, huecos y SHA-256
├── system/                  # .ROBOTDATA1., .AUXDATA, .SYSDATA
├── signals/                 # .SIG_COMMENT
├── programs/                # Un archivo .as por cada .PROGRAM (ej. main.as, autostart.pc.as)
├── locations/               # trans.as, joints.as
├── variables/               # reals.as, strings.as, integers.as
└── interface_panel/         # .INTER_PANEL_D, .INTER_PANEL_TITLE, .INTER_PANEL_COLOR_D
```

1. Exporta el backup `.as` del robot o K-ROSET y ejecuta `kawasaki-as split backup.as -o ./celda_git --verify`.
2. Haz commit de `./celda_git` en Git para revisar cambios limpios por programa, tabla de puntos o señales.
3. Ejecuta `kawasaki-as merge ./celda_git -o ./backup_salida.as` para reconstruir un `.as` fiel: se restauran automáticamente los saltos de línea originales (`CRLF`/`LF`) aunque el editor o `core.autocrlf` los hayan tocado.

---

## Clientes IA e IDEs compatibles

Conecta `kawasaki-as-mcp` por **stdio** a cualquier cliente compatible con MCP:

**Antigravity** · **Claude Desktop** · **Claude Code** · **Cursor** · **VS Code** · **Windsurf** · **Cline** · **Codex** · **Gemini CLI**

```json
{
  "mcpServers": {
    "kawasaki-as": {
      "command": "node",
      "args": [
        "/ruta/absoluta/a/Kawasaki-AS-Toolkit/packages/mcp/dist/index.js"
      ]
    }
  }
}
```

<details>
<summary><b>Ejemplos de prompts para puesta en marcha</b></summary>

- *"Inspecciona `day1.as` y dime qué programas PC en segundo plano hay, cuántos movimientos tiene cada uno y qué límites de E/S están configurados."*
- *"Audita `f_series_buggy.as` y prioriza los `error` que puedan detener el robot o saturar la CPU."*
- *"Compara `day1.as` y `day2.as`: ¿qué puntos se movieron más de `1.0 mm` o `1.0 deg` entre turnos?"*
- *"Traza la señal `1020` e indica cada programa, rango `BITS(...)` y botón IFP donde aparece."*
- *"Cruza `day1.as` con `plc_io_tia.csv` y lístame los errores de dirección y de ancho de `BITS`."*

</details>

---

## Inicio rápido (¡sin comandos!)

Requiere **Node.js >= 20**. En Windows, solo tienes que hacer **doble clic**:

- **`Kawasaki-AS-Toolkit.bat`** — Abre la app visual **Desktop Studio** en español/inglés (Inspeccionar código, Comparar puntos `Δmm`/`Δdeg`, Auditor estático, Trazar señales, Cruce PLC ↔ Robot y Git Split/Merge con arrastrar y soltar y demos integradas).
- **`setup-mcp.bat`** — Abre directamente el **Asistente Visual MCP de 4 pasos** (detecta automáticamente Antigravity, Claude Desktop, Claude Code, Cursor, VS Code, Windsurf, Cline, Gemini CLI, Codex y DeepSeek Harness, fusiona sin borrar nada y guarda copia `.bak`).

La primera vez instala dependencias y compila automáticamente. Si prefieres terminal:

```bash
git clone https://github.com/urtziDV/Kawasaki-AS-Toolkit.git
cd Kawasaki-AS-Toolkit
npm install
npm run build
npm test
npm run studio
```

### Comandos CLI (`kawasaki-as`)

Ejecútalo con `node packages/cli/dist/index.js` (o enlázalo globalmente con `npm link -w @kawasaki-as/cli`). Todos los comandos admiten `--json`.

```bash
# Resumen del backup (metadatos, secciones y programas)
node packages/cli/dist/index.js inspect fixtures/e_series_day1.as

# Dividir un backup .as a estructura Git verificando SHA-256 ida y vuelta
node packages/cli/dist/index.js split fixtures/e_series_day1.as -o ./celda_git --verify

# Reensamblar en un único archivo .as listo para K-ROSET o controlador
node packages/cli/dist/index.js merge ./celda_git -o ./restaurado.as

# Diff de puesta en marcha filtrando micro-ajustes (< 1 mm / < 1 deg)
node packages/cli/dist/index.js diff fixtures/e_series_day1.as fixtures/e_series_day2.as --min-mm 1.0 --min-deg 1.0

# Auditoría estática AS (devuelve exit code 1 si hay errores)
node packages/cli/dist/index.js audit fixtures/f_series_buggy.as

# Trazar señal por número, token OX/WX/INT o texto del comentario
node packages/cli/dist/index.js trace fixtures/e_series_day1.as 1020
node packages/cli/dist/index.js trace fixtures/e_series_day1.as "Gripper"

# Cruzar tabla CSV/TSV del PLC (TIA Portal / Rockwell / Sysmac / genérico)
node packages/cli/dist/index.js check-plc fixtures/e_series_day1.as fixtures/plc_io_tia.csv
```

---

## Herramientas MCP

`kawasaki-as-mcp` expone **7 herramientas estructuradas** para que la IA analice backups de más de 20.000 líneas sin saturar su contexto:

| Herramienta | Parámetros | Función |
| :--- | :--- | :--- |
| `inspect_backup` | `filePath` | Metadatos del controlador, fin de línea, secciones, resumen de programas y contadores |
| `get_program_source` | `filePath`, `programName` | Extrae un único `.PROGRAM` con los números de línea originales del backup |
| `trace_signal` | `filePath`, `query` | Traza señales por número, `OX`/`WX`/`INT`, rangos `BITS()`, referencias IFP o comentario |
| `audit_program` | `filePath`, `programName?`, `minSeverity?`, `maxOutputs?`, `maxInputs?`, `maxInternals?` | Ejecuta las reglas estáticas `AS001`–`AS011` con filtros opcionales |
| `diff_points` | `oldFilePath`, `newFilePath`, `minMm?`, `minDeg?` | Diff geométrico de `.TRANS` (`Δmm`/`Δdeg`) y poses `.JOINTS` |
| `diff_backups` | `oldFilePath`, `newFilePath`, `minMm?`, `minDeg?`, `include*` | Diff completo incluyendo señales, variables y hunks de `.PROGRAM` |
| `check_plc_io` | `backupPath`, `plcCsvPath?`, `plcCsvContent?` | Cruza CSV/TSV de PLC (`,` / `;` / `\t`) contra señales AS y rangos `BITS` |

---

## Reglas de auditoría (`AS001`–`AS011`)

| Regla | Severidad | Descripción |
| :--- | :---: | :--- |
| `AS001` | `error` | `CALL` o `PCEXECUTE` a un programa inexistente en el backup |
| `AS002` | `error` | Etiqueta `GOTO` inexistente dentro del mismo programa |
| `AS003` | `error` | Bucle en programa PC / `autostart` (`WHILE`, `DO..UNTIL`, `GOTO` hacia atrás) sin `TWAIT`/`SWAIT`/`WAIT` |
| `AS004` | `error` | Señal o rango `BITS(inicio, ancho)` fuera de los límites del controlador |
| `AS005` | `error` | Escritura (`SIGNAL`, `PULSE`, `RESET`, `BITS()=`) sobre una entrada externa (`1001..1999`) |
| `AS006` | `warning` | Rangos `BITS(inicio, ancho)` solapados con diferentes intervalos |
| `AS007` | `info` | Señal usada en código sin comentario en `.SIG_COMMENT` |
| `AS008` | `warning` | Punto, pose o variable declarada en `.TRANS`/`.JOINTS`/`.REALS`/`.STRINGS` sin referenciar |
| `AS009` | `error` | Instrucción de movimiento hacia un punto no definido |
| `AS010` | `warning` | Falta de `TOOL`/`BASE` explícito antes del primer movimiento, o múltiples cambios en el mismo programa |
| `AS011` | `info` | `.PROGRAM` nunca llamado desde `CALL`, `PCEXECUTE` ni IFP |

---

## Seguridad y modelo offline

| Capa | Modo | Riesgo en planta | Detalle |
| :--- | :--- | :---: | :--- |
| **Bloque 1 — Actual (`v0.1.0`)** | **100 % Offline** | Ninguno | Solo lee archivos `.as` y CSV/TSV locales. Sin sockets TCP, sin escrituras en controlador ni comandos de movimiento. |
| **Bloque 2 — Planificado** | **Online solo lectura estricto** | Allowlist de lectura | Cliente TCP/IP opcional para serie E/F permitiendo únicamente `STATUS`, `WHERE`, `PCSTATUS`, `IO`, `ERR` y lectura de variables; bloqueo duro de `EXECUTE`, `SIGNAL`, `DO`, `LOAD`, `DELETE` y movimiento. |

> Valida siempre cualquier `.as` modificado o reensamblado en **K-ROSET** o simulación offline y sigue los procedimientos de seguridad de planta antes de cargarlo en un controlador real. Consulta [SECURITY.md](SECURITY.md).

---

## Stack técnico

| Paquete / Herramienta | Stack | Notas |
| :--- | :--- | :--- |
| `@kawasaki-as/core` | TypeScript 5.8+ (ESM) | Cero dependencias de runtime — reutilizable entre CLI, MCP y futuros paquetes |
| `@kawasaki-as/cli` | TypeScript + Commander | Salida legible y `--json`, códigos de salida pensados para CI |
| `@kawasaki-as/mcp` | TypeScript + `@modelcontextprotocol/sdk` + Zod | Servidor JSON-RPC limpio sobre `stdio` |
| Tests y CI | Vitest + GitHub Actions | Pruebas unitarias e integración en Node.js 20 y 22 |
| Capturas visuales | Script Node SVG | Regenerables con `node scripts/generate-assets.mjs` |

---

## Roadmap

| Bloque | Estado | Alcance |
| :--- | :---: | :--- |
| **Bloque 1 — CLI y MCP offline** | **Implementado (`v0.1.0`)** | Parser `.as` sin pérdida, Git split/merge, diff de puesta en marcha, linter (`AS001`–`AS011`), trazador de señales, cruce PLC I/O, CLI y servidor MCP |
| **Bloque 2 — Diagnóstico online read-only** | Planificado | Cliente TCP/IP serie E/F con lista blanca estricta de solo lectura y servidor TCP mock para tests |
| **Bloque 3 — Base de alarmas** | Planificado | Fichas comunitarias de resolución de alarmas Kawasaki E/W/D/P consultables desde MCP |

---

## Mapa de documentación

| Ruta | Descripción |
| :--- | :--- |
| [README.md](README.md) | Documentación principal en inglés |
| [docs/manual-mcp.es.md](docs/manual-mcp.es.md) | **Manual ilustrado paso a paso de uso del MCP y Desktop Studio** |
| [CHANGELOG.md](CHANGELOG.md) | Historial de versiones y cambios |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Arquitectura del monorepo, `manifest.json` sin pérdida y puntos de extensión |
| [SECURITY.md](SECURITY.md) | Garantías offline-first, política del futuro Bloque 2 y reporte de vulnerabilidades |
| [scripts/generate-assets.mjs](scripts/generate-assets.mjs) | Generador reproducible de capturas SVG y diagrama de arquitectura |
| [LICENSE](LICENSE) | Licencia MIT |

### Contribuir con backups reales

El parser y el splitter se validan actualmente con fixtures sintéticos de serie E (`CRLF`) y F (`LF`) en `fixtures/`. Son muy bienvenidos PRs o issues con backups `.as` **anonimizados** de controladores reales E/F o K-ROSET para pulir peculiaridades reales (especialmente `.INTER_PANEL_D`, arrays y cabeceras específicas).

---

<div align="center">
  <sub>
    Publicado bajo <a href="LICENSE">Licencia MIT</a> · Diseñado para la comunidad de Robótica Kawasaki y automatización industrial.<br />
    Kawasaki y K-ROSET son marcas registradas de Kawasaki Heavy Industries, Ltd. Este proyecto es una herramienta independiente open-source sin afiliación ni autorización de Kawasaki Heavy Industries, Ltd.
  </sub>
</div>
