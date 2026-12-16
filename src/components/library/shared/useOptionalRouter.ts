import { computed, getCurrentInstance, shallowReactive, type ComponentCustomProperties, type Ref } from 'vue'

type Route = {
  path: string
  hash: string
  query: Record<string, string | null | (string | null)[]>
}

// app.use(router) 會擴充 Vue 的全域屬性型別。未安裝套件時只需描述組件庫用到的方法，
// 讓複製原始碼的專案也能通過型別檢查。
interface RouterLike {
  currentRoute: Readonly<Ref<Route>>
  push(to: string | Route): unknown
  replace(to: Route): unknown
  resolve(to: string): { href: string }
  back(): void
  beforeEach(guard: (to: Route, from: Route) => boolean | Promise<boolean>): () => void
}

export type Router = ComponentCustomProperties extends { $router: infer R } ? R : RouterLike

/** 和 useRoute 一樣，即使呼叫端解構出 route，換頁時仍能讀到最新的 path、query 等欄位。 */
function liveRoute(router: Router) {
  const current = router.currentRoute
  const route = {} as Router['currentRoute']['value']
  for (const key of Object.keys(current.value)) {
    Object.defineProperty(route, key, { enumerable: true, get: () => Reflect.get(current.value, key) })
  }
  return shallowReactive(route)
}

/** 從目前應用程式取得已註冊的 router，讓沒有安裝 vue-router 的專案也能匯入組件庫。 */
export function useOptionalRouter() {
  const globals = getCurrentInstance()?.appContext.config.globalProperties
  const router: Router | null = globals?.$router ?? null
  const route = router ? liveRoute(router) : null
  return {
    router,
    route,
    hasRouter: computed(() => router !== null),
    currentPath: computed(() => route?.path ?? ''),
  }
}

export default useOptionalRouter
