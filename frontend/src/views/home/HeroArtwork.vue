<script setup lang="ts">
import agenticOrbit from '@/assets/illustrations/agentic-orbit.webp'

defineProps<{ active: boolean }>()

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

function moveArtwork(event: PointerEvent) {
  const scene = event.currentTarget as HTMLElement
  if (event.pointerType !== 'mouse' || reducedMotion.matches) return

  const bounds = scene.getBoundingClientRect()
  const x = (event.clientX - bounds.left) / bounds.width - 0.5
  const y = (event.clientY - bounds.top) / bounds.height - 0.5
  scene.style.setProperty('--art-x', `${x * 22}px`)
  scene.style.setProperty('--art-y', `${y * 18}px`)
}

function resetArtwork(event: PointerEvent) {
  const scene = event.currentTarget as HTMLElement
  scene.style.removeProperty('--art-x')
  scene.style.removeProperty('--art-y')
}
</script>

<template>
  <div class="hero-artwork" :class="{ 'is-active': active }" aria-hidden="true"
       @pointermove.passive="moveArtwork" @pointerleave="resetArtwork">
    <div class="art-orbit orbit-outer"><span class="orbit-light"/></div>
    <div class="art-orbit orbit-inner"><span class="orbit-light"/></div>
    <div class="art-parallax">
      <img class="art-crystal" :src="agenticOrbit" alt="" width="1026" height="873"
           fetchpriority="high" draggable="false"/>
    </div>
  </div>
</template>

<style scoped>
.hero-artwork {
  position: relative;
  isolation: isolate;
  display: grid;
  place-items: center;
  min-width: 0;
  aspect-ratio: 1.15;
  user-select: none;
}

.hero-artwork::before {
  position: absolute;
  z-index: -1;
  inset: -14% -13%;
  content: '';
  pointer-events: none;
  background:
    radial-gradient(ellipse 41% 49% at 58% 49%, #c7beff88, transparent),
    radial-gradient(ellipse 34% 36% at 34% 62%, #c0edfcaa, transparent);
}

.art-parallax {
  width: 92%;
  transform: translate3d(var(--art-x, 0px), var(--art-y, 0px), 0);
  transition: transform 360ms cubic-bezier(.2, .65, .3, 1);
}

.art-crystal {
  display: block;
  width: 100%;
  height: auto;
  filter: drop-shadow(0 26px 36px #6a56bd32);
  animation: crystal-float 8s ease-in-out infinite;
}

.art-orbit {
  position: absolute;
  z-index: -1;
  border: 1px solid #7975cf3d;
  border-radius: 50%;
  pointer-events: none;
}

.orbit-outer {
  inset: 16% -1%;
  transform: rotate(-26deg);
}

.orbit-inner {
  inset: 21% 4%;
  transform: rotate(22deg);
  border-color: #598cbf31;
}

.orbit-light {
  position: absolute;
  top: 0;
  left: 0;
  width: 9px;
  height: 9px;
  border: 2px solid #fff;
  border-radius: 50%;
  background: #a690fa;
  box-shadow: 0 0 13px 3px #9678f8a8;
  offset-path: ellipse(50% 50% at 50% 50%);
  offset-distance: 88%;
  animation: travel-orbit 12s linear infinite;
  animation-delay: -2s;
}

.orbit-inner .orbit-light {
  width: 7px;
  height: 7px;
  background: #51bddc;
  box-shadow: 0 0 12px 3px #55c8e29e;
  offset-distance: 12%;
  animation-duration: 16s;
  animation-delay: -8s;
  animation-direction: reverse;
}

.hero-artwork:not(.is-active) :is(.art-crystal, .orbit-light) {
  animation-play-state: paused;
}

@keyframes crystal-float {
  0%, 100% { transform: translateY(0) rotate(-1deg); }
  50% { transform: translateY(-12px) rotate(1deg); }
}

@keyframes travel-orbit {
  from { offset-distance: 0%; }
  to { offset-distance: 100%; }
}

@media (prefers-reduced-motion: reduce) {
  .art-parallax {
    transform: none;
    transition: none;
  }

  .art-crystal,
  .orbit-light {
    animation: none;
  }
}
</style>
