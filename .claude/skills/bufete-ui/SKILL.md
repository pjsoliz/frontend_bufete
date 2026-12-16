---
name: bufete-ui
description: Sistema de diseño del Bufete Genesis (estilo Apple, paleta institucional azul Oxford y dorado bronce, tema oscuro) y cómo pulir pantallas sin rediseñarlas. Úsala al crear o mejorar la apariencia de cualquier pantalla, tarjeta, tabla, formulario o estado vacío del frontend.
---

# Pulir la interfaz sin cambiar su identidad

El objetivo es que cada pantalla se vea más cuidada y coherente, **no** distinta. La base visual ya está decidida.

## No cambiar
- Paleta: `--color-primario` (azul Oxford #1B2A4A), `--color-secundario` (azul pizarra), `--color-acento-dorado` (bronce mate, solo para acentos puntuales), estados `--color-exito|advertencia|peligro|info` con sus `-bg` y `-border`.
- Tipografía del sistema Apple (`--font-family-system`); serif (`--font-family-serif`) solo para citas o títulos solemnes.
- Estética: superficies claras, sombras suaves multicapa, translucidez sutil, bordes finos. Nada de degradados llamativos, neones ni estilos de plantilla genérica.

## Usar siempre tokens, nunca valores sueltos
| Necesidad | Tokens |
|---|---|
| Color | `--color-*` (no hex en componentes) |
| Espacio | `--spacing-2xs … --spacing-2xl` (rejilla de 4/8 px) |
| Radio | `--radius-xs … --radius-xl`, `--radius-pill` |
| Sombra | `--sombra-subtle … --sombra-xl`, `--sombra-modal` |
| Texto | `--font-size-*`, `--tracking-*`, `--leading-*` |
| Movimiento | `--transition-fast|normal`, `--ease-spring` |
| Vidrio | `--blur-card|chrome|modal` |
Antes de crear una clase, revisa si ya existe en `src/styles.css` (`.btn*`, `.card*`, `.badge*`, `.form-*`, `.input-*`, `.table*`). Reutiliza; si algo se repite en 3 pantallas, súbelo a `styles.css`.

## Checklist de pulido por pantalla
1. Jerarquía: un solo título claro, subtítulo en `--color-texto-secundario`, una acción principal (`.btn-primary`) por vista.
2. Espaciado consistente entre secciones y dentro de tarjetas; alinear a la rejilla.
3. Estados completos: cargando (esqueleto o indicador), vacío (icono + texto + acción), error (mensaje humano + reintentar).
4. Tablas: cabecera fija o clara, filas con hover sutil, acciones agrupadas, `.table-responsive` en móvil.
5. Formularios: etiqueta visible, ayuda breve, error bajo el campo, botón deshabilitado mientras envía.
6. Responsive: probar 375 px, 768 px y escritorio.
7. Tema oscuro: verificar contraste con `[data-theme="dark"]`; no fijar colores que rompan el tema.
8. Accesibilidad: foco visible, `aria-label` en botones de solo icono, contraste AA, objetivos táctiles ≥ 40 px.
9. Movimiento: transiciones cortas con los tokens; respetar `prefers-reduced-motion`.

## Cómo trabajar
- Cambios visuales pequeños y por pantalla; enseña el antes y el después (captura) al usuario antes de extenderlos al resto.
- Si `frontend-design` sugiere algo que contradice esta skill, manda esta skill.
