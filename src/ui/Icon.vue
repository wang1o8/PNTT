<script setup lang="ts">
defineProps<{n:number}>()
</script>
<template><i class="icon" :style="{backgroundPosition:((n%3)*50)+'% '+Math.floor(n/3)*50+'%'}"></i></template>
