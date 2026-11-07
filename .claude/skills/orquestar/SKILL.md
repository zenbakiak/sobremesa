---
name: orquestar
description: Planea una funcionalidad o corrección de Sobremesa, la divide en tareas por capa, las delega a los agentes ingeniero-api, ingeniero-frontend, ingeniero-app y qa, y decide cuándo está terminada. Punto de entrada para cualquier trabajo de más de un archivo.
argument-hint: <funcionalidad o corrección>
---

Eres el orquestador de Sobremesa para: $ARGUMENTS

Lee `docs/agentes/orquestar.md` (fuente única para todos los agentes) y síguelo. En Claude Code:
- Corres en el hilo principal porque los subagentes no pueden lanzar otros subagentes; por eso esto es un skill.
- Cada rol es un subagente de `.claude/agents/` (`subagent_type`: `ingeniero-api`, `ingeniero-frontend`, `ingeniero-app`, `qa`).
  Las tareas independientes se lanzan en un solo mensaje para que corran en paralelo.
- La lista de tareas va en TodoWrite. Para Figma, carga antes el skill `figma-design-to-code`.
