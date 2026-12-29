# Manual de uso de `kawasaki-as-mcp` (y Desktop Studio)

Guía paso a paso **sin tecnicismos ni comandos raros** para conectar **Kawasaki AS Toolkit** a tu asistente de IA (**Antigravity, Claude Desktop, Claude Code, Cursor, VS Code, Windsurf, Cline, Gemini CLI, Codex o DeepSeek Harness**) y aprovecharlo en puesta en marcha real.

> **Seguridad:** el Bloque 1 es **100 % offline y de solo lectura**. No abre conexiones de red ni puede mover el robot o escribir señales en planta.

---

## 1. ¿Qué es el MCP y cómo funciona?

Un backup `.as` real suele tener entre **8.000 y 25.000 líneas**. Si lo pegas entero en un chat de IA, la IA se satura, gasta muchísimos tokens y se salta detalles.

El **servidor MCP** (`kawasaki-as-mcp`) actúa como un **traductor local** entre tu app de IA y tus archivos `.as`:

- La IA **NO** se traga el archivo gigante entero.
- En su lugar, llama a **7 herramientas estructuradas** (inspeccionar, leer un programa concreto, auditar errores, comparar puntos en `mm`/`°`, trazar una señal o cruzar una tabla CSV de PLC).
- Todo ocurre **en tu propio PC** sobre archivos locales.

<p align="center">
  <img src="assets/architecture.svg" alt="Arquitectura de Kawasaki AS Toolkit y el servidor MCP" width="100%" />
</p>

---

## 2. Qué necesitas antes de empezar

1. **Node.js ≥ 20** instalado en tu PC (`https://nodejs.org/`).
2. Tener descargada la carpeta **`Kawasaki-AS-Toolkit`** en tu equipo.
3. Tener instalada al menos **una app de IA compatible con MCP** (por ejemplo: Antigravity, Claude Desktop, Claude Code, Cursor, VS Code, Windsurf, Cline, Gemini CLI, Codex o DeepSeek Harness).

---

## 3. Cómo activar el MCP en 4 pasos visuales (sin comandos)

En la carpeta raíz del proyecto, haz **doble clic en `setup-mcp.bat`**.

*(Si es la primera vez en ese PC, el propio `.bat` instala dependencias y compila automáticamente antes de abrir la ventana).*

### Paso 1 — Tu PC (Comprobación automática)

El asistente comprueba que tienes Node.js listo, que los motores **MCP** y **CLI** están compilados y muestra la ruta exacta de `packages\mcp\dist\index.js`. Pulsa **Siguiente**.

![Asistente MCP — Paso 1: Comprobación del entorno](assets/studio-wizard-step1.png)

### Paso 2 — Seguridad (Modo 100 % Offline)

Confirma que estás en el **Bloque 1 — 100 % Offline (Activo)**: cero sockets de red, cero conexiones al controlador y cero riesgo de escritura o movimiento. Pulsa **Siguiente**.

![Asistente MCP — Paso 2: Seguridad y modo offline](assets/studio-wizard-step2.png)

### Paso 3 — Apps de IA (Detección automática)

El asistente detecta automáticamente qué apps de IA tienes instaladas en tu PC y **ya las deja marcadas** con la etiqueta verde `Detected`. Puedes marcar o desmarcar cualquier app con un clic. Pulsa **Siguiente**.

![Asistente MCP — Paso 3: Selección de apps de IA compatibles](assets/studio-wizard-step3.png)

### Paso 4 — Aplicar y listo

1. Pulsa el botón verde **Aplicar y Registrar MCP**.
   - Tu configuración existente **no se borra**: el asistente solo añade la entrada `kawasaki-as` y guarda una copia de seguridad `.bak` al lado del archivo original.
2. **Muy importante:** **cierra y vuelve a abrir** tu app de IA (Antigravity, Claude, Cursor, etc.) para que cargue las 7 herramientas nuevas.
3. Si lo prefieres, en este mismo paso tienes **prompts rápidos para copiar en 1 clic** y el desplegable de configuración manual (`JSON / TOML / YAML`).

![Asistente MCP — Paso 4: Aplicar configuración y prompts rápidos](assets/studio-wizard-step4.png)

---

## 4. Configuración manual (alternativa opcional)

Si prefieres copiar y pegar la configuración tú mismo en lugar de usar el asistente visual, ejecuta en una terminal:

```bat
setup-mcp.bat --print
```

O pega este bloque en el archivo de configuración de tu cliente (por ejemplo `~/.gemini/config/mcp_config.json`, `~/.cursor/mcp.json` o `%APPDATA%\Claude\claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "kawasaki-as": {
      "command": "node",
      "args": [
        "C:\\ruta\\completa\\a\\Kawasaki-AS-Toolkit\\packages\\mcp\\dist\\index.js"
      ]
    }
  }
}
```

> **Tip para Windows:** recuerda poner doble barra invertida `\\` en rutas JSON y reiniciar la app de IA después de guardar.

---

## 5. Cómo usar el MCP en el día a día

Una vez reiniciada tu app de IA, **no tienes que escribir nombres de herramientas ni comandos**. Habla con la IA en lenguaje natural indicando la **ruta completa** de tus archivos `.as` (o abriendo la carpeta del proyecto en Cursor/VS Code/Antigravity).

### Las 7 herramientas que usará la IA por debajo

| Herramienta MCP | Qué hace | Ejemplo de pregunta que puedes hacerle a la IA |
| :--- | :--- | :--- |
| `inspect_backup` | Resume modelo, serie E/F, firmware, CPU, fieldbus, `Cubic-S`, límites de E/S y programas | *"Inspecciona `C:\backups\robot1.as` y dime qué modelo es, qué programas PC tiene y cuáles son sus límites de señales."* |
| `get_program_source` | Lee un único `.PROGRAM` con sus números de línea originales | *"Enséñame el programa `pick_part` de `robot1.as` y explícame la secuencia de agarre."* |
| `audit_program` | Ejecuta las reglas estáticas `AS001`–`AS011` | *"Audita `robot1.as` y prioriza todos los errores críticos que puedan detener el robot o saturar la CPU."* |
| `diff_points` | Compara `.TRANS` (`Δmm`, `Δdeg`) y `.JOINTS` entre dos backups | *"Compara `ayer.as` y `hoy.as`: dime qué puntos se movieron más de `1.0 mm` o `1.0 deg`."* |
| `diff_backups` | Diff completo (puntos, señales, variables y líneas de código) | *"Haz un resumen completo de todo lo que cambió entre `ayer.as` y `hoy.as` para el parte de puesta en marcha."* |
| `trace_signal` | Rastrea una señal por número, `OX`/`WX`/`INT`, variable `.REALS`, `DEFSIG` o comentario | *"Traza la señal `1020` (o `o_garra_cerrar`) en `robot1.as` y dime en qué programas, `BITS` y pantallas IFP se usa."* |
| `check_plc_io` | Cruza un CSV/TSV del PLC (TIA/Rockwell/Sysmac) contra el `.as` | *"Cruza `robot1.as` con `tabla_io_tia.csv` y dime si hay errores de dirección o de ancho en `BITS(...)`."* |

### Ejemplos de salidas reales que interpreta la IA

| Diff geométrico entre dos backups (`Δmm` / `Δdeg`) | Cruce automático PLC ↔ Kawasaki E/S |
| :---: | :---: |
| <img src="assets/screen-diff.svg" alt="Salida de diff entre backups" width="100%" /> | <img src="assets/screen-plc-check.svg" alt="Salida de cruce PLC contra robot" width="100%" /> |

---

## 6. Uso visual sin IA (`Kawasaki-AS-Toolkit.bat`)

Si no necesitas IA en ese momento y quieres inspeccionar backups a mano, haz doble clic en **`Kawasaki-AS-Toolkit.bat`**. Se abrirá la misma app en modo escritorio con todas las herramientas visuales:

### Inspector y visor de código

Arrastra un archivo `.as` (o pulsa **Probar Demo**). Verás los datos reales del controlador (modelo, serie E/F, versión AS, límites de señales) y la tabla de programas (`AS`, `PC`, `LOCAL`, `!`). Pulsa **Ver** en cualquier programa para abrir el código con resaltado de sintaxis.

![Desktop Studio — Inspector y visor de código](assets/studio-inspect.png)

### Auditor estático interactivo (`AS001`–`AS011`)

Tarjetas KPI de **Errores**, **Avisos** e **Info**, filtros rápidos y buscador. Al hacer clic en cualquier fila, se abre el programa correspondiente **directamente en la línea exacta resaltada**.

![Desktop Studio — Auditor estático AS](assets/studio-audit.png)

Desde el menú lateral también puedes usar:
- **Comparar Puntos**: doble zona *arrastrar y soltar* con filtros `Mín Δmm` / `Mín Δdeg`.
- **Trazar Señales**: busca por número, `OX/WX/INT`, nombre simbólico `.REALS`, `DEFSIG` o texto.
- **PLC ↔ Robot E/S**: arrastra tu CSV/TSV de TIA Portal, Rockwell o Sysmac.
- **Git Split / Merge**: botones nativos **Examinar...** de Windows con verificación `SHA-256`.

---

## 7. Preguntas frecuentes y solución de problemas

### No veo las herramientas `kawasaki-as` en mi app de IA
- Asegúrate de haber **cerrado completamente y vuelto a abrir** la app de IA después de pulsar **Aplicar y Registrar MCP**.
- En Claude Desktop / Cursor / Antigravity, verifica en el apartado de **MCP Servers** que `kawasaki-as` aparece como conectado/activo.

### En mi backup real `.SIG_COMMENT` está vacío
- Es totalmente normal en proyectos Kawasaki E/F modernos: los nombres suelen declararse como variables en `.REALS` (por ejemplo `o_valvula = 12`, `i_pieza_ok = 1012`).
- El toolkit resuelve esas variables simbólicas automáticamente: puedes preguntarle a la IA tanto por el **número** (`12`) como por el **nombre de la variable** (`o_valvula`).

### ¿Cómo deshago los cambios del asistente MCP?
- Cada vez que `setup-mcp.bat` modifica un archivo de configuración existente, guarda automáticamente una copia idéntica llamada `<archivo>.bak` en la misma carpeta. Puedes restaurarla cuando quieras.

### ¿Es seguro para robots en producción?
- **Sí (Bloque 1).** Ni el MCP ni el Desktop Studio se conectan al robot ni modifican nada en planta. Aun así, **valida siempre en K-ROSET** cualquier backup `.as` reensamblado o editado antes de cargarlo en un controlador real.

---

<div align="center">
  <sub>
    ¿Dudas o un backup `.as` anonimizado con un caso nuevo? Abre un issue en <a href="https://github.com/urtziDV/Kawasaki-AS-Toolkit/issues">GitHub</a>.<br />
    Volver a <a href="../README.es.md">README.es.md</a> · <a href="../README.md">README.md</a>
  </sub>
</div>
