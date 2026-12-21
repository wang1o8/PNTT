<script setup lang="ts">
import {onMounted, ref} from 'vue'
import {mountGame} from './game/scene'
import {ui, w, save, notify, maxHP, orders} from './core/state'
import {Area} from './Area'
import {Character} from './Character'
import {Skill} from './Skill'
import {unlock, sound} from './game/audio'
import Icon from './ui/Icon.vue'
import VictoryPanel from './ui/VictoryPanel.vue'
import ConflictBanner from './ui/ConflictBanner.vue'
import {travel, open, start, init, brew, ascend, recruitOne, download, restore, reloadSafely} from './ui/actions'

const has = ref(false)
const loaded = ref(false)
const menus = [
  ['map', 'Đại bản đồ', 'M'],
  ['party', 'Đồng hành', 'B'],
  ['gacha', 'Chiêu mộ', 'G'],
  ['bag', 'Túi đồ', 'I'],
  ['options', '☰', 'Esc'],
]
const titles: Record<string, string> = {
  map: 'Đại bản đồ',
  gacha: 'Thiên Cơ Các',
  dao: 'Đào Chi',
  joined: 'Kết duyên đồng hành',
  party: 'Đồng hành',
  bag: 'Hành trang',
  brew: 'Đan phòng',
  level: 'Đột phá thành công',
  report: 'Thiên hạ phong vân',
  help: 'Bước đầu hành đạo',
  options: 'Tùy chỉnh',
  lost: 'Trọng thương',
  victory: 'Chinh phục Trúc Lâm',
}

function close() {
  if (!['lost', 'start'].includes(ui.screen)) open('')
}

function key(e: KeyboardEvent) {
  if (!ui.started || e.repeat || ui.screen === 'lost' || ui.conflict) return
  if (e.key === 'Escape') {
    ui.screen ? close() : open('options')
    return
  }
  if (ui.screen) return
  const m = menus.find((a) => a[2] === e.key.toUpperCase())
  if (m) open(m[0])
  if (+e.key >= 1 && +e.key <= 5) order(+e.key - 1)
}

function order(i: number) {
  ui.signal++
  ui.order = i
  sound()
}

function toggleFarm() {
  w.farm = !w.farm
  void save()
  notify(w.farm ? 'Đang farm tại Trúc Lâm' : 'Đã dừng farm')
}

function finishVictoryToHome() {
  if (ui.victory?.firstClear) w.farm = true
  travel('Home')
}

onMounted(async () => {
  mountGame()
  has.value = await init()
  loaded.value = true
  window.addEventListener('keydown', key)
  window.addEventListener('pointerdown', unlock)
  if (location.protocol === 'file:') ui.offline = true
  else navigator.serviceWorker?.ready.then(() => (ui.offline = true))
})
</script>

<template>
  <div class="frame" @contextmenu.prevent>
    <div id="field"></div>

    <section class="title" v-if="!ui.started">
      <div class="titleText">
        <div class="kicker">◆　 THANH KHÊ KÝ 　◆</div>
        <h1>Vân Hành</h1>
        <p>Một kiếm giữa mây ngàn</p>
        <button class="gold large" :disabled="!loaded || !ui.ready || (!!ui.error && !ui.conflict) || !!ui.conflict" @click="start()">
          {{ !loaded || !ui.ready ? 'Đang vào thế giới…' : has ? 'Tiếp tục hành trình' : 'Bắt đầu hành trình' }}　→
        </button>
      </div>
      <footer>CHƯƠNG I　 /　 TRÚC LÂM　 ·　 0.4</footer>
    </section>

    <template v-else>
      <header>
        <div class="status pane">
          <div class="crest">雲</div>
          <div class="bars">
            <b>Vân Du</b><small>{{ w.level ? 'Trúc Cơ' : 'Luyện Khí' }}</small>
            <div class="bar">
              <i :style="{width: (ui.hp / maxHP()) * 100 + '%'}"></i><span>{{ ui.hp }} / {{ maxHP() }}</span>
            </div>
            <div class="bar mp">
              <i :style="{width: ui.mp + '%'}"></i><span>{{ Math.floor(ui.mp) }} / 100</span>
            </div>
          </div>
        </div>
        <div class="place pane">
          <b>{{ ui.boss ? 'Xích Giác Lang Vương' : Area[w.area].name }}</b>
          <div class="bar" v-if="ui.boss">
            <i :style="{width: (ui.boss / ui.bossMax) * 100 + '%'}"></i><span>{{ ui.boss }}</span>
          </div>
          <small v-else>
            {{ w.area === 'Forest' ? ui.goal : w.area === 'Town' && w.team.length ? 'Mở đại bản đồ để tới Trúc Lâm' : ui.goal }}
          </small>
        </div>
        <nav>
          <button v-for="[id, name, hotkey] in menus" :key="id" :title="name + ' · ' + hotkey" @click="open(id)">
            {{ name }}<kbd>{{ hotkey }}</kbd>
          </button>
        </nav>
      </header>

      <div class="hot" v-if="ui.near">
        <button @click="ui.interact = 'yes'"><kbd>F</kbd> {{ ui.near }}</button>
      </div>

      <div class="bottom">
        <div class="stats pane">
          <span>✧　{{ w.qi }} tu vi</span>
          <span>{{ w.grass }} thảo　{{ w.flower }} hoa</span>
          <button v-if="w.win" :title="w.area === 'Forest' ? 'Trong rừng đang đánh trực tiếp sẽ không cộng farm nền' : 'Farm nền hoạt động khi rời rừng hoặc đóng game'" @click="toggleFarm">
            {{ w.farm ? '■ Dừng AFK' : '▷ Bật AFK' }}
          </button>
        </div>
        <div class="skills">
          <button v-for="(k, i) in Object.values(Skill)" :key="k.name" :title="k.name + ' · ' + k.cost + ' linh lực'" @click="ui.cast = i">
            <Icon :n="k.icon" /><strong v-if="ui.cd[i] > 0">{{ ui.cd[i].toFixed(1) }}</strong><kbd>{{ k.key }}</kbd>
          </button>
        </div>
        <div class="commands pane" v-if="w.team.length">
          <small>LỆNH　·　{{ orders[ui.order] }}</small>
          <div>
            <button v-for="(o, i) in orders" :key="o" :title="o" :class="{active: i === ui.order}" @click="order(i)">{{ i + 1 }}</button>
          </div>
        </div>
        <button v-else @click="open('help')">?　Hướng dẫn</button>
      </div>

      <div class="veil" v-if="ui.screen && !ui.conflict" @click.self="close">
        <section class="panel">
          <button class="close" v-if="ui.screen !== 'lost'" @click="close">×</button>
          <div class="kicker">✧　VÂN HÀNH　✧</div>
          <h2>{{ titles[ui.screen] }}</h2>

          <template v-if="ui.screen === 'help'">
            <p>Hãy tìm dược sư Đào Chi ở sân trấn hoặc dùng tín vật chiêu mộ đồng hành. Ngự kiếm đến Trúc Lâm, hạ Lang Vương rồi về động phủ luyện đan.</p>
            <p>
              <b>W A S D</b>　Di chuyển　·　<b>F</b>　Tương tác khi đến gần<br />
              <b>Giữ chuột trái</b>　Đánh theo hướng trỏ　·　<b>Space</b>　Né<br />
              <b>Q</b>　Kiếm khí　·　<b>E</b>　Lôi ấn　·　<b>R</b>　Vạn kiếm<br />
              <b>1–5</b>　Lệnh đội　·　<b>M</b>　Đại bản đồ　·　<b>Esc</b>　Menu
            </p>
            <button class="gold" @click="close">Lên đường</button>
          </template>

          <template v-if="ui.screen === 'map'">
            <div class="places">
              <button v-for="(a, id) in Area" :key="id" @click="travel(id)" :disabled="w.area === id && id !== 'Forest'">
                <img :src="'./' + a.image + '.png'" />
                <b>{{ a.name }}</b>
                <small>
                  {{
                    id === 'Forest'
                      ? w.win
                        ? 'Tái đấu · +12 tu vi, +1 thảo'
                        : 'Yêu thú · Boss'
                      : id === 'Town'
                        ? 'Dược sư · Chiêu mộ'
                        : 'Luyện đan · Đột phá'
                  }}
                </small>
              </button>
            </div>
            <p>Ngự kiếm tới địa điểm đã chọn. Rời trận sẽ đặt lại kẻ địch.</p>
          </template>

          <template v-if="ui.screen === 'dao'">
            <p>“Ta biết đường xuyên rừng trúc. Nếu đạo hữu chịu dẫn đường, ta sẽ dùng pháp trượng trợ chiến.”</p>
            <button class="gold" @click="recruitOne('Dao')">Mời Đào Chi đồng hành</button>
          </template>

          <template v-if="ui.screen === 'gacha'">
            <Icon :n="6" />
            <p>Đạo hữu hữu duyên sẽ đáp lời thỉnh cầu.<br />Linh Nguyệt 50%　·　Phong Vũ 50%</p>
            <button class="gold" :disabled="!w.ticket" @click="recruitOne(Math.random() < 0.5 ? 'Phong' : 'Linh')">
              {{ w.ticket ? 'Dùng 1 tín vật' : 'Đã dùng tín vật đầu tiên' }}
            </button>
          </template>

          <template v-if="ui.screen === 'joined'">
            <div class="seal">缘</div>
            <h3>{{ ui.selected }}</h3>
            <p>Đã gia nhập đội. Mở Đồng hành để giao nhiệm vụ.</p>
            <button class="gold" @click="close">Cùng hành tẩu</button>
          </template>

          <template v-if="ui.screen === 'party'">
            <p v-if="!w.team.length">Gặp Đào Chi ở trấn hoặc dùng tín vật trong Thiên Cơ Các.</p>
            <div class="line" v-for="id in w.team" :key="id">
              <b>{{ Character[id].name }}</b>
              <span>{{ w.worker === id ? 'Hái thuốc · ' + (90 - w.trip) + 's' : 'Đang theo đội' }}</span>
              <button :disabled="(!!w.worker && w.worker !== id) || w.area === 'Forest'" @click="w.worker = w.worker ? '' : id; w.trip = 0; ui.nonce++; save()">
                {{ w.worker === id ? 'Gọi về' : 'Phái đi' }}
              </button>
            </div>
            <p>Giao việc ở trấn hoặc động phủ. Mỗi 90 giây thu 2 thảo và 1 hoa. Gọi về sẽ hủy chuyến đang làm.</p>
            <small>1 Tập kích · 2 Hộ chủ · 3 Thủ vị · 4 Rút lui · 5 Tuyệt kỹ</small>
          </template>

          <template v-if="['bag', 'brew'].includes(ui.screen)">
            <p>Thanh Phong kiếm　·　{{ w.level ? 'Trúc Cơ' : 'Luyện Khí' }}　·　{{ w.qi }} tu vi</p>
            <div class="line">
              <span>Linh thảo × {{ w.grass }}</span>
              <span>Vân hoa × {{ w.flower }}</span>
              <span>Yêu hạch × {{ w.core }}</span>
            </div>
            <div class="line">
              <Icon :n="8" />
              <b>Tụ Linh Đan × {{ w.pills }}</b>
              <button :disabled="!w.pills || !!w.boost" @click="w.pills--; w.boost = 3600; save()">
                {{ w.boost ? 'Hồi lực +20%' : 'Dùng đan' }}
              </button>
            </div>
            <template v-if="ui.screen === 'brew'">
              <p>Đan phương　·　2 Linh thảo + 1 Vân hoa　·　12 giây</p>
              <button @click="brew" :disabled="!!w.forge || w.grass < 2 || !w.flower">
                {{ w.forge ? 'Luyện đan · ' + w.forge + 's' : 'Nhóm lửa luyện đan' }}
              </button>
              <button class="gold" :disabled="!!w.level || !w.pills || w.qi < 100 || !w.core" @click="ascend">
                {{ w.level ? 'Đã Trúc Cơ' : 'Đột phá Trúc Cơ' }}
              </button>
              <p>Đột phá cần 100 tu vi, 1 Tụ Linh Đan và 1 yêu hạch.</p>
            </template>
            <button v-else class="gold" @click="w.area === 'Home' ? open('brew') : travel('Home')">
              {{ w.area === 'Home' ? 'Mở lò luyện đan' : 'Về động phủ' }}
            </button>
          </template>

          <template v-if="ui.screen === 'options'">
            <p>{{ ui.offline ? 'Sẵn sàng ngoại tuyến' : 'Chưa xác nhận bộ nhớ ngoại tuyến' }}　·　Tích lũy tối đa {{ w.limit }} giờ</p>
            <p><small>AFK chỉ cộng farm nền khi rời rừng, tạm dừng hoặc đóng game; trong rừng chỉ tính thưởng chiến đấu trực tiếp.</small></p>
            <div class="options">
              <button @click="ui.muted = !ui.muted">Âm thanh · {{ ui.muted ? 'Tắt' : 'Bật' }}</button>
              <button @click="ui.reduced = !ui.reduced">Giảm chuyển động · {{ ui.reduced ? 'Bật' : 'Tắt' }}</button>
              <button @click="download">Xuất bản lưu</button>
              <label>Nhập bản lưu<input type="file" accept=".json" hidden @change="restore" /></label>
              <button @click="open('help')">Hướng dẫn</button>
              <button @click="save(); close()">Lưu và trở lại</button>
            </div>
          </template>

          <VictoryPanel v-if="ui.screen === 'victory'" :reward="ui.victory" @home="finishVictoryToHome" @rematch="travel('Forest')" />

          <template v-if="ui.screen === 'lost'">
            <p>Quan sát vòng đỏ, dùng thân pháp để tránh cú vồ.</p>
            <button @click="travel('Town')">Về trấn</button>
            <button class="gold" @click="travel('Forest')">Thử lại</button>
          </template>

          <template v-if="ui.screen === 'level'">
            <Icon :n="3" />
            <h3>Trúc Cơ</h3>
            <p>Sinh lực +60　·　Sát thương +8</p>
            <button @click="travel('Forest')">Trở lại Trúc Lâm</button>
          </template>

          <template v-if="ui.screen === 'report'">
            <p style="white-space: pre-line">{{ ui.report }}</p>
            <button class="gold" @click="close">Tiếp tục</button>
          </template>
        </section>
      </div>
    </template>

    <ConflictBanner v-if="ui.conflict" :message="ui.conflict" @reload="reloadSafely" />
    <div v-if="(ui.notice || ui.error) && !ui.conflict" class="notice pane">{{ ui.error || ui.notice }}</div>
  </div>
</template>
