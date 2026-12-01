import { CHANNEL_NAME } from './storageKeys'

export const TAB_ID = `${Date.now()}-${Math.random().toString(36).slice(2)}`

export const channel
  = typeof BroadcastChannel !== 'undefined'
    ? new BroadcastChannel(CHANNEL_NAME)
    : null

export function postBroadcast(payload) {
  channel?.postMessage({ ...payload, tabId: TAB_ID })
}

export function broadcastReload() {
  postBroadcast({ type: 'reload' })
}

export function subscribeBroadcast(handler) {
  if (!channel)
    return () => {}
  const listener = (event) => {
    const message = event.data
    if (!message || message.tabId === TAB_ID)
      return
    handler(message)
  }
  channel.addEventListener('message', listener)
  return () => channel.removeEventListener('message', listener)
}
