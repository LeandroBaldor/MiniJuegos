# MiniJuegos

La sección de **Juegos** de [Escritorio Personal](https://github.com/LeandroBaldor/escritorio-personal), sola: sin cuenta, sin sincronización y sin las otras secciones. Los récords se guardan en el navegador.

Juegos: ¡Cuidado, bloques!, Trepaluna, ¡El piso es de lava!, SkynetBall, Ciudad Tiburón, Invasión y Gravity Swap.

## Desarrollo

Requiere Node.js 22.

```bash
npm install
npm run dev
```

Verificación:

```bash
npm run lint
npm test -- --run
npm run build
npx playwright install chromium
npm run test:e2e
```

## Joystick en los minijuegos

Todos los juegos se pueden jugar con un joystick (USB o Bluetooth, de cualquier marca). `src/features/games/joystick.ts` lo lee y lo traduce a las teclas de cada juego; qué hace cada botón está en `joystickProfiles.ts` y el cartel de ayuda y la configuración de botones en `JoystickHub.tsx`. Un juego nuevo solo tiene que agregar su perfil y llamar a `useJoystick(estado, JOY.perfil)`.

## GitHub Pages

El workflow valida y despliega `main` bajo `/MiniJuegos/`. En GitHub, abrí **Settings → Pages** y elegí **GitHub Actions** como fuente. Si el repositorio usa otro nombre, modificá `base` en `vite.config.ts`.
