# Fuentes

Versionadas en el repo y cargadas con `next/font/local` (`app/layout.tsx`) para que `next build` no dependa de la red.
Todas son SIL OFL 1.1; la licencia de cada familia va en su carpeta (`OFL.txt`).

Origen: [google/fonts](https://github.com/google/fonts/tree/main/ofl) (`ofl/<familia>/`), instanciadas y recortadas
igual que las servía Google Fonts (mismos ejes y métricas), con el rango `latin` de Google (todo el español) más las
marcas combinantes (U+0300-036F) y U+0102, que el archivo `latin` de Google también traía; sin hinting. Sin `latin-ext`
para no inflar el preload: esos caracteres se ven con la fuente de respaldo.

| Carpeta             | Archivo fuente                              | Ajuste                                                                                                      |
| ------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `playfair/`         | `Playfair[opsz,wdth,wght].ttf` y su itálica | `wdth=100`; conserva `opsz` (300–900 de peso)                                                               |
| `playfair-display/` | `PlayfairDisplay[wght].ttf` y su itálica    | Sin cambios, solo empacada a woff2: el nombre "Playfair Display" es reservado (OFL) y no se puede modificar |
| `source-serif-4/`   | `SourceSerif4[opsz,wght].ttf` y su itálica  | `opsz=14`, el tamaño óptico que fijaba Google                                                               |
| `poppins/`          | `Poppins-{Regular,SemiBold,Bold}.ttf`       | —                                                                                                           |
| `reenie-beanie/`    | `ReenieBeanie.ttf`                          | —                                                                                                           |

Para regenerarlas (fontTools con brotli):

```sh
python3 -m fontTools.varLib.instancer -o tmp.ttf 'Playfair[opsz,wdth,wght].ttf' wdth=100   # o opsz=14 en Source Serif 4
pyftsubset tmp.ttf --unicodes='U+0000-00FF,U+0102,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0300-036F,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD' \
  --layout-features='*' --no-hinting --flavor=woff2 --output-file=Playfair.woff2
python3 -m fontTools.ttLib.woff2 compress -o PlayfairDisplay.woff2 'PlayfairDisplay[wght].ttf'
```

`playfair/Playfair-BoldItalic.ttf` es para la imagen para compartir (`lib/share-image/`): Satori (`next/og`) no lee
woff2 ni fuentes variables, así que es una instancia estática de `Playfair-Italic.woff2` con el `opsz` de los títulos y
el peso del hero:

```sh
python3 -m fontTools.ttLib.woff2 decompress -o tmp.ttf Playfair-Italic.woff2
python3 -m fontTools.varLib.instancer -o Playfair-BoldItalic.ttf tmp.ttf opsz=12 wght=700
```
