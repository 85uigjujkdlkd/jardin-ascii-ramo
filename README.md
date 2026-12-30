# Jardín ASCII — Ramo de Tulipanes

Experiencia interactiva en **Astro + Three.js + GLSL** que renderiza un ramo 3D procedural de 15 tulipanes (90 pétalos) en arte ASCII a color en tiempo real:

- **Rotación vinculada al scroll (`0° → 360°`)**: recorrido `sticky` de `300svh` con interpolación suave (*lerp* exponencial) en ambos sentidos del desplazamiento.
- **Caída continua de pétalos**: sistema instanciado (`THREE.InstancedMesh`) que cae y oscila de manera independiente al estado del scroll.
- **Shader ASCII a color en GPU**: atlas dinámico de 12 caracteres ordenados por densidad luminosa (` .,:;-=+*#%@`), supersampling de 4 muestras por celda y conversión fílmica lineal → sRGB.
- **Rendimiento, responsividad y accesibilidad**: `Math.min(devicePixelRatio, 2)`, pausa automática fuera de pantalla con `IntersectionObserver`, protección contra saltos de altura en móviles (`100svh`), soporte a `prefers-reduced-motion: reduce` y limpieza completa para `ClientRouter` de Astro.

## Desarrollo local

```bash
npm install
npm run dev
```

## Producción

```bash
npm run build
npm start
```
