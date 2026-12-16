self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const data = event.notification.data || {}
  const route =
    typeof data.route === 'string' && data.route.startsWith('/') ? data.route : '/alerts/overview'
  const url = new URL(`#${route}`, self.registration.scope).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clients) => {
      const client = clients.find((entry) => entry.url.startsWith(self.registration.scope))
      if (client) {
        const focused = await client.focus()
        if (typeof focused.navigate === 'function') await focused.navigate(url)
        return
      }
      await self.clients.openWindow(url)
    }),
  )
})
