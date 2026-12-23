# Planet Kecil Tya — Master Design System

## Aesthetic Direction
- **Identity**: Cozy Storybook 3D Diorama — tactile matte hand-painted 3D miniature world floating in a dreamy pastel cosmos, paired with quiet, warm frosted-pearl UI pills that keep the planet and Tya as the undisputed hero.
- **Reference Calibration**: Inspired by the matte watercolor-clay indie 3D charm of cozy virtual desktop companions, adapted into a full spherical living miniature planet ecosystem with Tya's signature fluffy curly black hair with warm chestnut-brown accents and pastel layered capelet dress.

## Color Tokens
- `--bg-cosmos`: `#121024` (Deep velvety night-cosmos canvas fallback)
- `--surface-glass`: `rgba(26, 22, 46, 0.62)` (Frosted pearl-indigo HUD surface, `backdrop-filter: blur(14px) saturate(155%)`)
- `--surface-glass-hover`: `rgba(38, 33, 66, 0.78)`
- `--border-glass`: `rgba(255, 244, 238, 0.22)`
- `--text-primary`: `#FFF9F5` (Warm ivory cream, >11:1 contrast on glass)
- `--text-secondary`: `#E5D9F2` (Soft lavender-cream, >7:1 contrast)
- `--accent-rose`: `#FF8FB1` (Sweet pastel berry-rose primary CTA & hearts)
- `--accent-peach`: `#FFB997` (Warm coral-peach blush & highlights)
- `--accent-meadow`: `#7EE0B5` (Fresh sprout green for planting actions)
- `--accent-sky`: `#8FD3FE` (Clear droplet blue for watering & weather)
- `--accent-amber`: `#FFD479` (Warm sun/starlight gold)

## Typography
- **Display & Headings**: `'Fredoka', system-ui, sans-serif` (Weights 500, 600 — rounded, friendly storybook warmth)
- **Body & Chat**: `'Plus Jakarta Sans', system-ui, sans-serif` (Weights 400, 500, 600 — crisp Indonesian legibility)

## Motion & Performance Rules
- **UI Micro-interactions**: 140–240ms, `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, press feedback `transform: scale(0.96)`.
- **Playful Entrances & Speech Bubbles**: GSAP `back.out(1.45)`, 280–380ms, `transform` and `opacity` (`autoAlpha`) only.
- **3D 60fps Budget**: `InstancedMesh` for swaying meadow grass, shared procedural painterly canvas textures (`SRGBColorSpace`), capped `devicePixelRatio <= 2`, clamped frame delta `<= 1/30s`, `prefers-reduced-motion` respected.
- **Layout Restraint**: Zero dashboard clutter. Compact top status pill, top-right planet/atmosphere controls, bottom floating care dock + chat input, and 3D-tracked speech bubble above Tya. All touch targets `>= 44x44px`.
