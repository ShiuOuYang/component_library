import { getCurrentInstance, type Component } from 'vue'

/**
 * useRouterLink — 站內連結用什麼標籤：有 vue-router 時是 RouterLink，沒有時是一般的 <a>
 *
 * ```vue
 * <component :is="link.tag" v-bind="link.to(item.path)">…</component>
 * ```
 * 用 app.use(router) 註冊好的那一個，不從 vue-router 引入：專案沒有安裝時，打包會過不了。
 * 在 setup 裡取一次就好，resolveComponent() 放進 computed 會一直警告。
 */
export function useRouterLink(): {
  tag: Component | 'a'
  /** 要交給標籤的屬性；沒有 router 又不是網址（給的是路由物件）時沒有地方可以去，是 null */
  to: (target: string | object) => { to: string | object } | { href: string } | null
} {
  const RouterLink = getCurrentInstance()?.appContext.components.RouterLink
  return {
    tag: RouterLink ?? 'a',
    to(target) {
      if (RouterLink) return { to: target }
      return typeof target === 'string' ? { href: target } : null
    },
  }
}
