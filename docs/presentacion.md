# Sobremesa por dentro

**Cómo está construido el recetario vivo de la cocina regiomontana, y por qué.**

Autor: **JC Mercado** · [GitHub](https://github.com/zenbakiak) · [X/Twitter](https://x.com/zenbakiak) ·
[LinkedIn](https://www.linkedin.com/in/jcmalpizar) · [zenbakiak@icloud.com](mailto:zenbakiak@icloud.com)

Documento de presentación para personas no técnicas: equipos creativos, curaduría, diseño y coordinación de LabNL.
Cada sección funciona como una diapositiva: una idea, un diagrama cuando ayuda y el porqué en lenguaje claro.
El detalle técnico completo está en [arquitectura.md](arquitectura.md) y en las decisiones de [adr/](adr/).

> Los diagramas están en Mermaid y GitHub los muestra como imagen. En otros editores se ven como texto; se pueden
> exportar en <https://mermaid.live>.

---

## 1. Qué es Sobremesa

Un recetario digital, comunitario y de código abierto para **preservar la cocina de Nuevo León**: recetas con sus
ingredientes y pasos, y también las **memorias, poemas, fotos, audios y videos** que las acompañan.

Tres ideas guían todo lo técnico:

| Principio | Qué significa en la práctica |
|---|---|
| **Bien común** | Cualquiera puede usarlo, estudiarlo y montarlo en su propio servidor (licencia AGPL-3.0) |
| **Barato de sostener** | Corre completo en un servidor de unos US$5 al mes, o en una Raspberry Pi |
| **Sin depender de nadie** | Ningún servicio de pago es obligatorio, ni siquiera la inteligencia artificial |

---

## 2. El sistema en una imagen

Piensa en un restaurante: hay un **comedor** (lo que ve el público), una **cocina** (donde se prepara y se guarda
todo) y un **ayudante** que hace tareas pesadas en la trastienda.

```mermaid
flowchart LR
    P["👩‍🍳 Personas<br/>navegador o celular"]
    subgraph Comedor["Comedor · sitio web"]
        WEB["Páginas públicas<br/>+ Mi cocina"]
    end
    subgraph Cocina["Cocina · servidor"]
        API["Reglas, cuentas<br/>y búsqueda"]
        DB[("Base de datos<br/>+ archivos")]
    end
    subgraph Trastienda["Trastienda · ayudante"]
        WRK["Entiende el significado<br/>e importa documentos"]
    end
    P --> WEB --> API --- DB
    WRK <--> API
```

| Pieza | En el repositorio | Qué hace |
|---|---|---|
| Comedor | `apps/web` | El sitio: recetas, notas, buscador, editor "Mi cocina" y revisión |
| Cocina | `server` | Guarda los datos, decide quién puede hacer qué, busca y calcula la nutrición |
| Trastienda | `worker` | Convierte textos en "huellas de significado" e importa PDF, Word y texto |
| Recetario compartido | `packages/shared` | Piezas que usan web y trastienda: cómo leer "2 tazas de harina" |

---

## 3. Las decisiones técnicas, en resumen

| Necesidad | Elegimos | En una frase |
|---|---|---|
| Servidor completo sin construirlo desde cero | **PocketBase** | Cuentas, datos, archivos y panel de administración en un solo programa |
| Lenguaje del servidor | **Go** | Rápido, seguro y produce un solo archivo fácil de instalar |
| Base de datos | **SQLite** | Un archivo, cero mantenimiento, suficiente para un recetario |
| Buscar por texto | **SQLite FTS5** | Encuentra "machacado" aunque escribas "MACHACADO" o sin acentos |
| Buscar por significado | **Vectores locales** guardados en SQLite y comparados en Go | Encuentra "dulce de leche de cabra" al buscar "postre tradicional" |
| Sitio web | **Next.js + React (TypeScript)** | Páginas rápidas que Google y WhatsApp entienden bien |
| Inteligencia artificial | **Opcional**, solo al importar documentos | Bajo costo; el sistema funciona completo sin ella |
| Nutrición | **Datos públicos de USDA**, cálculo en el servidor | Gratis, reproducible y sin IA |
| Licencia | **AGPL-3.0** | Nadie puede cerrar el proyecto al ofrecerlo como servicio |

Las siguientes secciones explican cada una.

---

## 4. PocketBase: la cocina ya equipada

Construir un servidor desde cero es como construir una cocina: instalaciones, refrigeración, gas, permisos…
**PocketBase es una cocina ya equipada que cabe en una caja**: un solo programa que trae todo lo básico.

| Lo que Sobremesa necesita | PocketBase ya lo trae |
|---|---|
| Cuentas y contraseñas, entrar con Google | ✅ |
| Guardar recetas, notas e ingredientes | ✅ base de datos con API automática |
| Decidir quién ve y quién edita | ✅ "reglas de acceso" por colección |
| Subir fotos, audios, videos y PDF | ✅ con miniaturas automáticas, en disco o en la nube |
| Actualizar las páginas en vivo | ✅ tiempo real |
| Panel para administrar | ✅ en `/_/` |
| Respaldos | ✅ |

**Alternativas evaluadas** ([ADR-0001](adr/0001-pocketbase-como-backend.md)):

| | PocketBase | Firebase | Supabase | Hacerlo a mano |
|---|---|---|---|---|
| ¿Una comunidad lo puede instalar en su servidor? | ✅ un archivo | ❌ solo en Google | ⚠️ ~10 servicios que operar | ✅ |
| Costo mensual típico | ~US$5 | por uso | ~US$25 | ~US$5–10 |
| Tiempo para tener cuentas, archivos y panel | listo | listo | listo | semanas |

**El precio que pagamos:** funciona en un solo servidor y todavía no llega a su versión 1.0, así que cada
actualización se revisa con cuidado. Para un recetario —muchas lecturas, pocas escrituras— es de sobra.

---

## 5. Go: el lenguaje del servidor

PocketBase se puede extender de dos formas: con pequeños scripts en JavaScript o usándolo como pieza de un programa
en **Go**. Elegimos Go ([ADR-0002](adr/0002-pocketbase-extendido-en-go.md)).

**Por qué, en términos simples:**

- **Velocidad.** Buscar por significado obliga a comparar la consulta con *todas* las recetas. En Go toma
  milisegundos; con scripts sería entre 50 y 100 veces más lento.
- **Un solo archivo.** El resultado es un programa llamado `sobremesa`. Instalarlo es copiar ese archivo.
- **Reglas con red de seguridad.** El flujo editorial, los permisos y la nutrición están en Go y tienen pruebas
  automáticas: si alguien rompe una regla, la prueba lo detecta antes de publicar.

**¿Y TypeScript?** Se usa donde rinde más: el sitio web, el ayudante (worker), las piezas compartidas y la futura app
móvil. Son dos lenguajes, cada uno en su lugar.

---

## 6. SQLite: la base de datos en un archivo

La mayoría de las bases de datos son un servicio aparte que hay que instalar, vigilar y actualizar. **SQLite es un
archivo** (`pb_data/data.db`) que vive junto al programa. Respaldar Sobremesa es copiar una carpeta.

| | SQLite | Base de datos tradicional (Postgres, MySQL) |
|---|---|---|
| Instalación | Ninguna, viene incluida | Un servicio más que operar |
| Respaldo | Copiar una carpeta | Herramientas especiales |
| Escrituras simultáneas | Una a la vez (se forman en fila) | Muchas a la vez |
| ¿Alcanza para un recetario? | Sí: cientos de escrituras y miles de lecturas por segundo | Sí, pero sobra |

Lo único que se forma en fila son las escrituras, y en un recetario se escribe poco y se lee mucho.

---

## 7. La búsqueda: por palabras y por significado

El buscador combina dos formas de encontrar recetas, como dos personas que te ayudan a buscar en un archivero:

1. **La que busca palabras** (SQLite **FTS5**): encuentra "glorias" en el título o los ingredientes, sin importar
   acentos ni mayúsculas. El título pesa 5 veces más que el resto.
2. **La que entiende el significado** (**vectores**): sabe que "postre tradicional con leche de cabra" se parece a
   "Glorias de Linares", aunque no comparta palabras.

Al final se juntan las dos listas con una técnica llamada **RRF** (*Reciprocal Rank Fusion*): una receta que aparece
arriba en ambas listas gana.

```mermaid
flowchart LR
    Q["🔎 'postre de nuez'"] --> T["Por palabras<br/>SQLite FTS5"]
    Q --> W["Ayudante: convierte la frase<br/>en una huella de significado"]
    W --> V["Por significado<br/>compara huellas en Go"]
    T --> F["Mezcla las dos listas<br/>RRF"]
    V --> F
    F --> X["Filtros: publicadas,<br/>clasificaciones, ingredientes"]
    X --> R["📋 Resultados"]
```

### ¿Qué es un vector? Una huella de significado

El ayudante lee el texto de cada receta y lo convierte en una lista de **384 números**: su huella. Textos que
significan algo parecido tienen huellas parecidas, aunque usen palabras distintas o estén en otro idioma.

- El modelo que crea las huellas (`paraphrase-multilingual-MiniLM-L12-v2`) **corre en nuestro servidor**: no se paga
  por consulta y ningún texto sale a servicios externos.
- Las huellas se **guardan en SQLite** (colección `recipe_index`) y el servidor las mantiene **en memoria** para
  compararlas en milisegundos ([ADR-0003](adr/0003-busqueda-hibrida-sin-servicio-vectorial.md)).

### ¿Y sqlite-vec?

[sqlite-vec](https://github.com/asg017/sqlite-vec) es una extensión que agrega búsqueda por vectores *dentro* de
SQLite. **Hoy no la necesitamos**: comparar en memoria es más simple y, con decenas de miles de recetas, toma
milisegundos. Es la **ruta de crecimiento planeada**: cuando el recetario se acerque a las 100 mil recetas, las
huellas pasan a sqlite-vec sin cambiar el resto del sistema.

| | Hoy: huellas en SQLite + comparación en Go | Mañana (≈100 mil recetas): sqlite-vec |
|---|---|---|
| Piezas extra | Ninguna | Una extensión de SQLite |
| Velocidad con 10 mil recetas | Milisegundos | Milisegundos |
| Memoria | ≈1.5 KB por receta | Menor |

**Si el ayudante se cae**, el buscador sigue funcionando solo por palabras. Nadie se queda sin resultados.

### Los filtros

- **Dentro de una misma clasificación basta con uno**: "Nuevo León *o* Área metropolitana".
- **Entre clasificaciones deben cumplirse todas**: "(sopa *o* guiso) *y* Cuaresma".
- **Ingredientes: todos**: "¿qué preparo con pollo *y* papa?".

---

## 8. Mapa de la información (diagrama entidad-relación)

Cómo se relacionan los datos. Cada caja es una **colección** (como una hoja de cálculo) y cada línea, una relación.

```mermaid
erDiagram
    users ||--o{ recipes : "escribe"
    users ||--o{ notes : "escribe"
    users ||--o{ imports : "sube"
    taxonomies ||--o{ terms : "agrupa"
    terms |o--o{ terms : "es parte de (regiones)"
    terms |o--o{ ingredients : "categoría"
    recipes }o--o{ terms : "clasificada como"
    recipes }o--o{ ingredients : "usa"
    recipes |o--o{ recipes : "variante de"
    recipes |o--o{ notes : "tiene notas"
    notes }o--o{ terms : "clasificada como"
    notes ||--o{ media : "incluye"
    recipes ||--|| recipe_index : "huella de significado"
    imports |o--o| recipes : "crea borrador"

    users {
        text name
        select role "reader, author, editor, admin"
        text bio
        file avatar
    }
    taxonomies {
        text key "dish_type, season, region…"
        json name "es / en"
        bool multiple
    }
    terms {
        text key "soup, cuaresma_mx…"
        json name "es / en"
        relation parent
        json meta
        bool active
    }
    ingredients {
        text key
        json name
        json aliases "otros nombres"
        json nutrients "por 100 g (USDA)"
        json units "gramos por taza, pieza…"
    }
    recipes {
        text title
        text slug "único"
        json ingredient_lines
        text instructions "Markdown"
        select difficulty
        file cover
        file gallery
        json nutrition "calculada"
        select status "draft, in_review, published, archived"
    }
    notes {
        text title
        text slug "único"
        select kind "story, poem, memory"
        text body "Markdown"
        file cover
        json embeds "YouTube, Instagram, TikTok…"
        select status
    }
    media {
        file file "foto, audio, video, PDF"
        text title
        text description
        json tags
    }
    imports {
        file file
        select status "pending, processing, done, failed"
        bool used_llm
    }
    recipe_index {
        text text
        text hash
        json vector "384 números"
    }
```

**Cómo leerlo:**

- Una **receta** pertenece a una persona, se clasifica con varios **valores** (sopa, Cuaresma, Nuevo León…) y usa
  varios **ingredientes** del catálogo.
- Una **nota** (memoria, poema, historia) puede vivir sola o pertenecer a **una** receta; una receta puede tener
  muchas notas. Cada foto, audio, video o PDF de una nota es un **medio** con su propio título y descripción.
- La **taxonomía es información, no código**: agregar una clasificación nueva ("Fiestas patronales") se hace desde
  `/admin/taxonomia`, sin programar.
- `recipe_index` guarda la huella de significado de cada receta.

### Las estadísticas, aparte

Impresiones, vistas y corazones se guardan en colecciones internas, separadas del contenido, para que contar una
visita nunca modifique una receta.

```mermaid
erDiagram
    stats ||--o{ stats_daily : "desglose por día"
    stats ||--o{ likes : "quién dio corazón"
    stats {
        text target "recipes/id, notes/id, media/id, foto de galería"
        number impressions
        number views
        number likes
    }
    stats_daily {
        text target
        text day "hora de Monterrey"
        number impressions
        number views
        number likes
    }
    likes {
        text target
        text liker "usuario o visitante anónimo (cifrado)"
    }
```

- **Impresión**: la tarjeta apareció en una lista. **Vista**: alguien abrió la página o el archivo.
- Cada persona cuenta **una vez al día**; los robots no cuentan.
- Los totales son públicos; el desglose diario solo lo ven la autora o el autor, editores y admins.

---

## 9. Quién puede hacer qué

```mermaid
stateDiagram-v2
    [*] --> Borrador: la autora crea
    Borrador --> EnRevisión: la autora envía
    EnRevisión --> Borrador: devuelve con nota
    EnRevisión --> Publicada: un editor publica
    Publicada --> Archivada
    Archivada --> Borrador: se reabre
```

| Acción | Visitante | Autor/a | Editor/a | Admin |
|---|:-:|:-:|:-:|:-:|
| Ver recetas y notas publicadas, dar corazones | ✅ | ✅ | ✅ | ✅ |
| Crear recetas, notas e importar documentos | — | ✅ | ✅ | ✅ |
| Enviar a revisión | — | lo propio | ✅ | ✅ |
| Publicar | — | — | ✅ | ✅ |
| Editar catálogo de ingredientes | — | — | ✅ | ✅ |
| Editar taxonomía y cambiar roles | — | — | — | ✅ |

**Una regla de oro:** los permisos viven en el servidor. El sitio web solo esconde botones; quien realmente dice
"no" es la cocina. Así nadie puede saltarse la revisión aunque manipule su navegador.

---

## 10. Inteligencia artificial: solo cuando hace falta

```mermaid
flowchart LR
    D["📄 PDF, Word, texto"] --> P["Lector propio<br/>reglas fijas, gratis"]
    P -->|entendió| B["Borrador listo"]
    P -->|no está seguro| L["IA opcional<br/>una sola consulta"]
    L --> B
```

- Primero, un **lector propio** entiende "2 tazas de harina, cernida": cantidad, unidad e ingrediente.
- Solo si el documento está muy desordenado se hace **una consulta** a una IA (Claude, o Ollama en el propio servidor).
  Cuesta alrededor de **US$0.008** por documento y puede desactivarse por completo
  ([ADR-0004](adr/0004-llm-opcional-solo-en-importacion.md)).
- La IA **nunca** interviene al leer, buscar ni moderar.

---

## 11. Nutrición sin adivinar

- Cada ingrediente del catálogo tiene sus valores por 100 g tomados de **USDA FoodData Central**, de dominio público,
  con la referencia de origen (`fdc_id`) ([ADR-0007](adr/0007-nutricion-determinista-usda.md)).
- Al guardar una receta, el servidor suma sus ingredientes y llena la tabla. Lo que no puede convertir lo **reporta**
  en lugar de inventarlo.
- La autora puede ajustar la tabla a mano. Si un editor corrige un ingrediente, las recetas que lo usan se recalculan
  solas.

Las tablas mexicanas (SMAE) tienen derechos de autor que impiden redistribuirlas con una licencia libre; por eso USDA.

---

## 12. Notas multimedia y videos incrustados

Las notas aceptan enlaces de **YouTube, Vimeo, Instagram, TikTok, Facebook, Spotify, SoundCloud y X**.

- La persona pega el enlace; el servidor reconoce la plataforma y **construye él mismo** la dirección del reproductor.
  Cualquier otro sitio se rechaza: así nadie puede incrustar una página maliciosa.
- No se consulta a las plataformas al guardar: funciona aunque estén lentas o caídas.
- Fotos, audios, videos y PDF se suben hasta 200 MB cada uno, con título, descripción y etiquetas.

---

## 13. Dónde vive y cuánto cuesta

```mermaid
flowchart TB
    U["Personas"] --> CF["Cloudflare<br/>dominio, candado HTTPS, caché"]
    CF --> PX["Caddy · recepción"]
    subgraph S["Un servidor · 2 núcleos · 4 GB · ~US$5/mes"]
        PX --> WEBc["Sitio web"]
        PX --> SRVc["Servidor sobremesa"]
        SRVc <--> WRKc["Ayudante"]
        SRVc --- DATA[("pb_data<br/>base de datos + archivos")]
    end
    SRVc -.-> NUBE[("Opcional: archivos y respaldos<br/>en la nube compatible con S3")]
```

- **Instalación completa:** `docker compose up` levanta las tres piezas.
- **Instalación mínima:** solo el archivo `sobremesa`. Funciona con buscador por palabras y el panel de administración.
- **Archivos:** en el disco del servidor o en cualquier almacenamiento compatible con S3 (AWS, Cloudflare R2, Google
  Cloud, MinIO) ([ADR-0006](adr/0006-almacenamiento-s3-compatible.md)).
- **Al actualizar**, el servidor aplica solo los cambios de estructura pendientes ("migraciones") al arrancar.

---

## 14. Licencia: por qué AGPL-3.0

Sobremesa es un **bien común** ([ADR-0005](adr/0005-licencia-agpl.md)):

- ✅ Cualquiera puede usarlo, estudiarlo, modificarlo y montarlo en su servidor.
- ✅ Una comunidad, escuela o restaurante puede tener su propio recetario.
- ⚠️ Quien ofrezca una versión modificada como servicio en internet **debe publicar sus cambios**.

Así el proyecto no se puede "cerrar" y vender como producto privado.

---

## 15. Límites conocidos y cómo crecer

| Hoy | Cuándo importa | Siguiente paso |
|---|---|---|
| Un solo servidor (SQLite) | Muchísimas escrituras simultáneas | Servidor más grande, caché de páginas públicas |
| Huellas comparadas en memoria | ≈100 mil recetas | Migrar a **sqlite-vec** |
| PocketBase antes de su 1.0 | En cada actualización | Leer los cambios y correr las pruebas antes de subir |
| Corazones anónimos | Si alguien automatiza corazones falsos | Límites de solicitudes desde el panel |
| App móvil | Fase 2 | Expo/React Native sobre la misma API |

---

## 16. Glosario

| Término | En palabras simples |
|---|---|
| **API** | La ventanilla por la que el sitio web y la app piden y envían información al servidor |
| **Backend / servidor** | La "cocina": donde se guardan los datos y se aplican las reglas |
| **Frontend / sitio web** | El "comedor": lo que ven y usan las personas |
| **Base de datos** | El archivero donde se guarda todo de forma ordenada |
| **Colección** | Un cajón del archivero; parecida a una hoja de cálculo (recetas, notas…) |
| **Migración** | Instrucciones para reorganizar el archivero cuando cambia su estructura |
| **Vector / embedding** | Huella de significado: números que representan de qué trata un texto |
| **FTS5** | El índice de palabras de SQLite, como el índice alfabético al final de un libro |
| **RRF** | La forma de mezclar dos listas de resultados premiando lo que aparece arriba en ambas |
| **Taxonomía** | El sistema de clasificación: tipo de platillo, temporada, región… |
| **Slug** | La parte legible de una dirección web: `/recetas/glorias-de-linares` |
| **Open source** | Código abierto: cualquiera puede ver cómo está hecho y mejorarlo |
| **Docker** | Una forma de empaquetar el sistema para instalarlo igual en cualquier servidor |
| **ADR** | Registro de una decisión técnica: qué se decidió, por qué y qué costo tiene |

---

**Más detalle:** [arquitectura.md](arquitectura.md) · [modelo-de-datos.md](modelo-de-datos.md) · [api.md](api.md) ·
[despliegue.md](despliegue.md) · [decisiones (ADRs)](adr/)

---

*Sobremesa: arquitectura, desarrollo y documentación por **JC Mercado** ([@zenbakiak](https://github.com/zenbakiak)),
para el Laboratorio Social LabNL.*
