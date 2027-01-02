<template>
  <div
    ref="root"
    class="flex flex-col bg-surface-secondary text-content-primary"
    :class="props.contained ? 'relative h-full min-h-0 overflow-hidden' : 'min-h-dvh'"
    :data-mobile="isMobile || undefined"
    data-app-shell
  >
    <a
      :href="`#${mainId}`"
      class="sr-only z-50 rounded-md bg-surface-primary text-sm font-medium text-accent shadow-lg focus:not-sr-only focus:px-3 focus:py-2 focus:left-2 focus:top-2 focus:outline-none focus:ring-2 focus:ring-stroke-focus"
      :class="props.contained ? 'focus:absolute' : 'focus:fixed'"
      data-app-shell-skip
      @click.prevent="focusMain"
    >{{ t.skip }}</a>

    <header
      v-uncover-focus
      class="z-30 flex shrink-0 items-center gap-2 border-b border-stroke-light bg-surface-primary px-2 sm:px-3"
      :class="props.contained ? '' : 'sticky top-0'"
      :style="{ height: props.headerHeight }"
      data-app-shell-header
    >
      <button
        v-if="hasSidebar"
        v-tap-guard
        type="button"
        :aria-label="toggleLabel"
        :title="toggleLabel"
        :aria-expanded="isMobile ? drawerOpen : !collapsed"
        :aria-controls="sidebarId"
        class="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-content-secondary transition-colors hover:bg-surface-tertiary hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        data-app-shell-toggle
        @click="toggle"
      >
        <ChptIcon :size="22" color="current" aria-hidden="true">{{ isMobile ? 'menu' : collapsed ? 'left_panel_open' : 'left_panel_close' }}</ChptIcon>
      </button>
      <slot name="header" :collapsed="collapsed" :is-mobile="isMobile" :toggle="toggle"></slot>
    </header>

    <div class="flex min-h-0 flex-1">
      <!-- 桌面：常駐側欄（可收合成圖示列）；收合時不裁切，讓 ChptMenu 的子選單浮出來 -->
      <div
        v-if="hasSidebar && !isMobile"
        :id="sidebarId"
        class="z-20 shrink-0 border-r border-stroke-light bg-surface-primary transition-[width] duration-200 motion-reduce:transition-none"
        :class="[props.contained ? 'relative' : 'sticky self-start', collapsed ? 'overflow-visible' : 'overflow-y-auto overflow-x-hidden']"
        :style="desktopSidebarStyle"
        data-app-shell-sidebar
      >
        <slot name="sidebar" :collapsed="collapsed" :is-mobile="false" :close="closeDrawer"></slot>
      </div>

      <!-- 內嵌（contained）時頁面本身已經有 <main>，這裡改用一般區塊，避免兩個主要地標 -->
      <component
        :is="props.contained ? 'div' : 'main'"
        :id="mainId"
        tabindex="-1"
        class="min-w-0 flex-1 focus:outline-none"
        :class="props.contained ? 'overflow-y-auto' : ''"
        data-app-shell-main
      >
        <slot></slot>
      </component>
    </div>

    <footer v-if="$slots.footer" class="shrink-0 border-t border-stroke-light bg-surface-primary" data-app-shell-footer>
      <slot name="footer"></slot>
    </footer>

    <!-- 手機：側欄變抽屜 -->
    <Teleport :to="teleportTo" :disabled="props.contained">
      <div v-if="hasSidebar && isMobile && drawerOpen" v-top-layer="!props.contained" v-tap-guard v-above-keyboard class="inset-0 z-modal" :class="props.contained ? 'absolute' : 'fixed'" data-app-shell-drawer>
        <div class="inset-0 bg-black/40" :class="props.contained ? 'absolute' : 'fixed'" aria-hidden="true" @click="closeDrawer"></div>
        <div
          :id="sidebarId"
          ref="drawer"
          role="dialog"
          aria-modal="true"
          :aria-label="props.sidebarLabel || t.menu"
          tabindex="-1"
          class="absolute inset-y-0 left-0 flex w-[min(18rem,85%)] flex-col bg-surface-primary shadow-2xl focus:outline-none"
          data-app-shell-sidebar
          @click="onDrawerClick"
        >
          <div class="flex shrink-0 items-center justify-end border-b border-stroke-light px-2" :style="{ height: props.headerHeight }">
            <button
              type="button"
              :aria-label="t.closeMenu"
              :title="t.closeMenu"
              class="inline-flex size-9 items-center justify-center rounded-md text-content-secondary hover:bg-surface-tertiary hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
              data-app-shell-close
              @click="closeDrawer"
            >
              <ChptIcon :size="22" color="current" aria-hidden="true">close</ChptIcon>
            </button>
          </div>
          <div class="min-h-0 flex-1 overflow-y-auto" data-overlay-body>
            <slot name="sidebar" :collapsed="false" :is-mobile="true" :close="closeDrawer"></slot>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, useSlots, useTemplateRef, watch } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { vTapGuard } from '../shared/tapGuard'
import { useOverlay } from '../shared/useOverlay'
import { vAboveKeyboard } from '../shared/visibleArea'
import { readStoredString, writeStoredString } from '../shared/safeStorage'
import { useLocale } from '../shared/config'
import { vUncoverFocus } from '../shared/uncoverFocus'
import { useOverlayTarget } from '../shared/overlayTarget'
import { vTopLayer } from '../shared/topLayer'

/**
 * ChptAppShell（CHPT 主題） - 應用程式版面骨架
 *
 * 頁首 + 側欄 + 主內容的標準後台版面：
 * - 桌面：側欄常駐，可收合成只剩圖示的窄列（搭配 ChptMenu 的 collapsed）；收合狀態可記住（persistKey）
 * - 窄螢幕（寬度小於 breakpoint）：側欄變成從左邊滑出的抽屜（模態對話框：焦點困在裡面、Esc / 點遮罩關閉、
 *   關閉後焦點回到選單鈕）；點抽屜裡的連結自動關閉
 * - 「跳到主要內容」連結：鍵盤 Tab 第一下出現，略過頁首與側欄（WCAG 2.4.1）
 * - 寬度量的是元件本身（ResizeObserver），所以放在文件示範框裡（contained）也能正確切換
 *
 * 側欄插槽拿得到 collapsed / isMobile / close：
 * ```vue
 * <ChptAppShell persist-key="mes-shell">
 *   <template #header>…</template>
 *   <template #sidebar="{ collapsed }"><ChptMenu :items="menu" :collapsed="collapsed" /></template>
 *   <RouterView />
 * </ChptAppShell>
 * ```
 */

interface ChptAppShellProps {
  /** 側欄收合（v-model:collapsed；桌面才有效） */
  collapsed?: boolean
  /** 記住收合狀態的 localStorage 鍵；不給不記 */
  persistKey?: string
  /** 小於這個寬度（px）時側欄變抽屜 */
  breakpoint?: number
  /** 側欄寬度 */
  sidebarWidth?: string
  /** 收合後的寬度 */
  collapsedWidth?: string
  /** 頁首高度 */
  headerHeight?: string
  /** 抽屜（窄螢幕側欄）的名稱，預設「主選單」 */
  sidebarLabel?: string
  /** 放在固定大小的容器裡（文件示範、內嵌預覽）：自己捲動、抽屜不蓋整個視窗 */
  contained?: boolean
  /** 點抽屜裡的連結後自動關閉 */
  closeOnNavigate?: boolean
  /** 主內容的 id（跳到主要內容的目標） */
  mainId?: string
}

const props = withDefaults(defineProps<ChptAppShellProps>(), {
  collapsed: undefined,
  persistKey: '',
  breakpoint: 1024,
  sidebarWidth: '15rem',
  collapsedWidth: '4rem',
  headerHeight: '3.5rem',
  sidebarLabel: '',
  contained: false,
  closeOnNavigate: true,
  mainId: '',
})

const emit = defineEmits<{
  (e: 'update:collapsed', collapsed: boolean): void
  /** 抽屜開關（窄螢幕） */
  (e: 'drawer', open: boolean): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.appShell)
const slots = useSlots()
const hasSidebar = computed(() => !!slots.sidebar)

const uid = useId()
const sidebarId = `${uid}-sidebar`
const mainId = computed(() => props.mainId || `${uid}-main`)

// ---- 收合（桌面） ----
function readPersisted(): boolean | null {
  if (!props.persistKey) return null
  const v = readStoredString(props.persistKey)
  return v === '1' ? true : v === '0' ? false : null
}
const innerCollapsed = ref(readPersisted() ?? false)
const collapsed = computed(() => props.collapsed ?? innerCollapsed.value)
function setCollapsed(v: boolean): void {
  innerCollapsed.value = v
  if (props.persistKey) writeStoredString(props.persistKey, v ? '1' : '0')
  emit('update:collapsed', v)
}
onMounted(() => {
  // 受控模式下也要把記住的狀態告訴父層
  const stored = readPersisted()
  if (stored !== null && props.collapsed !== undefined && stored !== props.collapsed) emit('update:collapsed', stored)
})

const desktopSidebarStyle = computed(() => {
  const style: Record<string, string> = { width: collapsed.value ? props.collapsedWidth : props.sidebarWidth }
  if (!props.contained) {
    style.top = props.headerHeight
    style.height = `calc(100dvh - ${props.headerHeight})`
  }
  return style
})

// ---- 寬度 → 手機 / 桌面 ----
const root = useTemplateRef<HTMLElement>('root')
const initialWidth = !props.contained && typeof window !== 'undefined' ? window.innerWidth : Infinity
const isMobile = ref(initialWidth < props.breakpoint)
let ro: ResizeObserver | null = null
function measure(): void {
  // 量不到（還沒排版、被隱藏）時：滿版用視窗寬度，內嵌的維持原狀
  const w = root.value?.clientWidth || (props.contained ? 0 : window.innerWidth)
  if (w) isMobile.value = w < props.breakpoint
}
onMounted(() => {
  measure()
  if (typeof ResizeObserver !== 'undefined' && root.value) {
    ro = new ResizeObserver(measure)
    ro.observe(root.value)
  }
})
onBeforeUnmount(() => ro?.disconnect())
watch(() => props.breakpoint, measure)

// ---- 抽屜（手機） ----
const drawerOpen = ref(false)
const teleportTo = useOverlayTarget()
const drawer = useTemplateRef<HTMLElement>('drawer')
function openDrawer(): void {
  if (drawerOpen.value) return
  drawerOpen.value = true
  emit('drawer', true)
}
function closeDrawer(): void {
  if (!drawerOpen.value) return
  drawerOpen.value = false
  emit('drawer', false)
}
// 變寬回到桌面時收起抽屜（不然切回手機時它還開著）
watch(isMobile, (mobile) => {
  if (!mobile) closeDrawer()
})
useOverlay(() => drawerOpen.value && isMobile.value, drawer, {
  onEscape: closeDrawer,
  lockScroll: !props.contained,
})

function onDrawerClick(event: MouseEvent): void {
  if (!props.closeOnNavigate) return
  const link = (event.target as HTMLElement).closest('a[href]')
  if (link && !event.defaultPrevented) closeDrawer()
}

function toggle(): void {
  if (isMobile.value) {
    if (drawerOpen.value) closeDrawer()
    else openDrawer()
  } else setCollapsed(!collapsed.value)
}

const toggleLabel = computed(() => (isMobile.value ? (drawerOpen.value ? t.value.closeMenu : t.value.openMenu) : collapsed.value ? t.value.expand : t.value.collapse))

// ---- 跳到主要內容 ----
function focusMain(): void {
  const main = root.value?.querySelector<HTMLElement>('[data-app-shell-main]')
  if (!main) return
  main.focus({ preventScroll: true })
  main.scrollIntoView?.({ block: 'start' })
}

defineExpose({ toggle, openDrawer, closeDrawer, isMobile, collapsed })
</script>
