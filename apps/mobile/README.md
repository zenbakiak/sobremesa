# Sobremesa móvil (fase 2)

Aún no hay código: la app se construye cuando la web y la API estén validadas en el piloto. Ver
[arquitectura §15](../../docs/arquitectura.md#15-aplicación-móvil-fase-2).

## Decisiones ya tomadas

- **Expo / React Native** con el SDK `pocketbase`. La sesión se guarda en `AsyncAuthStore` (AsyncStorage):

  ```ts
  import AsyncStorage from "@react-native-async-storage/async-storage";
  import PocketBase, { AsyncAuthStore } from "pocketbase";

  const store = new AsyncAuthStore({
    save: (s) => AsyncStorage.setItem("pb_auth", s),
    initial: AsyncStorage.getItem("pb_auth"),
  });
  export const pb = new PocketBase(process.env.EXPO_PUBLIC_PB_URL, store);
  ```

- `@sobremesa/shared` (tipos y parser) se reutiliza sin cambios.
- La misma API y las mismas reglas: no hay backend móvil.

## Alcance inicial propuesto

1. Explorar y buscar (usa `/api/sobremesa/search`).
2. Ver receta con notas y reproducir audios.
3. "Mi cocina": crear o editar receta, **grabar un audio** o tomar una foto como nota (`notes.media`).
4. Modo cocina: pantalla siempre encendida y pasos grandes.
5. Recetas guardadas disponibles offline.

Para crear el proyecto: `pnpm create expo-app apps/mobile` y agrega `"@sobremesa/shared": "workspace:*"`.
