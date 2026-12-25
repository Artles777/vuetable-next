<script setup lang="ts">
defineProps<{ home: boolean }>();

const stars = Array.from({ length: 28 }, (_, index) => ({
  left: `${(index * 37 + 7) % 100}%`,
  top: `${(index * 53 + 11) % 100}%`,
  size: `${index % 5 === 0 ? 3 : 2}px`,
  duration: `${12 + index % 17}s`,
  delay: `${-index * 1.7}s`,
}));
</script>

<template>
  <div :class="{ 'is-home': home }" class="site-backdrop" aria-hidden="true">
    <div class="site-starfield">
      <i :key="index" v-for="(star, index) in stars"
         :style="{ left: star.left, top: star.top, width: star.size, height: star.size,
                   '--star-duration': star.duration, '--star-delay': star.delay }" class="site-star"></i>
    </div>
    <div class="site-orbital-globe">
      <div class="site-orbital-axis ds-motion-orbit">
        <span :key="orbit" v-for="orbit in 5" :style="{ '--orbit-angle': `${(orbit - 1) * 36}deg` }"
              class="site-orbit"></span>
        <svg class="site-globe-grid" viewBox="0 0 600 600" fill="none" focusable="false">
          <circle cx="300" cy="300" r="245" />
          <ellipse cx="300" cy="300" rx="245" ry="150" />
          <ellipse cx="300" cy="300" rx="145" ry="245" />
          <path d="M55 300h490M300 55v490" />
        </svg>
      </div>
    </div>
    <svg class="site-constellations ds-motion-drift" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" fill="none" focusable="false">
      <path d="m40 270 120-80 140 70-35 140-145-30Zm120-80 105 210M780 570l120-100 150 55 80 130-180 60-50-245M950 715l100-190" />
      <path class="site-table-grid" d="M50 600h260m-260 40h260m-260 40h260M90 560v160m65-160v160m65-160v160m65-160v160M940 130h180m-180 35h180m-180 35h180M975 95v140m55-140v140m55-140v140" />
    </svg>
  </div>
</template>
