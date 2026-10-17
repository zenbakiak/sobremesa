# Sobremesa

**Recetario vivo de la cocina regiomontana.** Un repositorio digital, comunitario y de código abierto para
preservar la cocina tradicional de Nuevo León: recetas con sus historias, poemas, memorias, fotos, audios y videos.

Un proyecto del **Laboratorio Social LabNL** que une cocina tradicional, tecnología, diseño, escritura, fotografía y video.

- 🔎 Búsqueda híbrida (texto + semántica) y filtros combinables: "sopas vegetarianas de Cuaresma", "¿qué hago con pollo, papa y espinaca?"
- 🏷️ Taxonomía editable: tipo de platillo, comida, cocina, región (con subregiones de NL), dieta, método, temporada, ocasión, ingredientes
- 📄 Importa recetas desde PDF, Word, Markdown o texto, con unidades, cantidades y tiempos normalizados
- ✍️ Flujo editorial: borrador → revisión → publicada
- 🏠 Autohospedable: un binario, o `docker compose up`

```
apps/web    Next.js: sitio público + "Mi cocina"
server      PocketBase extendido en Go: API, auth, BD, archivos, búsqueda
worker      TypeScript: embeddings locales e importación de documentos
packages/shared  Tipos y parser de recetas compartidos
apps/mobile Fase 2 (Expo)
docs        Arquitectura, API, modelo de datos, despliegue, ADRs
```

## Empezar

```bash
cp .env.example .env
make setup && make dev-server     # en otra terminal: make dev-worker y make dev-web
```

Guías: [presentación (para no técnicos)](docs/presentacion.md) · [desarrollo](docs/desarrollo.md) · [despliegue](docs/despliegue.md) · [arquitectura](docs/arquitectura.md) · [API](docs/api.md).

## Autor

**JC Mercado**: arquitectura y desarrollo de la base de código.

- GitHub: [@zenbakiak](https://github.com/zenbakiak)
- X/Twitter: [@zenbakiak](https://x.com/zenbakiak)
- LinkedIn: [jcmalpizar](https://www.linkedin.com/in/jcmalpizar)
- Correo: [zenbakiak@icloud.com](mailto:zenbakiak@icloud.com)

## Licencia

Copyright (C) 2026 JC Mercado.

Código bajo [AGPL-3.0](LICENSE). Puedes usarlo, estudiarlo, modificarlo y distribuirlo. Si ofreces una versión
modificada como servicio en red, debes publicar su código.
