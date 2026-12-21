<script setup lang="ts">
import Icon from './Icon.vue'
import {formatReward, type KillReward} from '../core/rewards'

defineProps<{
  reward: KillReward | null
}>()

defineEmits<{
  home: []
  rematch: []
}>()
</script>

<template>
  <Icon :n="6" />
  <p v-if="reward">{{ formatReward(reward) }}</p>
  <p v-if="reward?.firstClear">
    Đã mở tự động farm tại Trúc Lâm.<br />
    <small>Tái đấu Lang Vương chỉ rơi thưởng quái thường (+12 tu vi · +1 Linh thảo).</small>
  </p>
  <p v-else>
    Tái đấu hoàn tất · Không lặp thưởng chinh phục.
  </p>
  <button class="gold" @click="$emit('home')">
    {{ reward?.firstClear ? 'Bật AFK và về động phủ' : 'Về động phủ' }}
  </button>
  <button v-if="!reward?.firstClear" @click="$emit('rematch')">Tái đấu</button>
</template>
