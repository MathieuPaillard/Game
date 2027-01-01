import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LiveMessage } from '../game/views'
import { createLive, sseReader } from './live'

describe('lire un flux SSE', () => {
  it('rend les messages entiers, même coupés n’importe où', () => {
    const text = 'data: {"a":1}\n\n: un commentaire\n\nevent: x\ndata: un\ndata: deux\n\ndata: pas fini'
    for (let size = 1; size <= text.length; size++) {
      const read = sseReader()
      const found: string[] = []
      for (let at = 0; at < text.length; at += size) found.push(...read(text.slice(at, at + size)))
      expect(found).toEqual(['{"a":1}', 'un\ndeux'])
    }
  })
})

describe('la connexion en direct', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  const message: LiveMessage = { now: 1, game: 2, guild: null }

  /** Un faux serveur : chaque connexion ouverte donne de quoi y écrire. */
  function fake() {
    const streams: ReadableStreamDefaultController<Uint8Array>[] = []
    const received: LiveMessage[] = []
    const live = createLive({
      open: async (signal) =>
        new ReadableStream<Uint8Array>({
          start(controller) {
            streams.push(controller)
            signal.addEventListener('abort', () => controller.error(new Error('coupée')))
          },
        }),
      onMessage: (one) => received.push(one),
    })
    const say = async () => {
      streams.at(-1)!.enqueue(new TextEncoder().encode(`data: ${JSON.stringify(message)}\n\n`))
      await vi.advanceTimersByTimeAsync(1)
    }
    return { live, streams, received, say }
  }

  it('reçoit les messages, et se rouvre quand le serveur la ferme', async () => {
    const { live, streams, received, say } = fake()
    live.start()
    live.start()
    await vi.advanceTimersByTimeAsync(1)
    expect(streams).toHaveLength(1)
    expect(live.connected()).toBe(false)
    await say()
    expect(received).toEqual([message])
    expect(live.connected()).toBe(true)

    streams[0].close()
    await vi.advanceTimersByTimeAsync(1)
    expect(live.connected()).toBe(false)
    await vi.advanceTimersByTimeAsync(2000)
    expect(streams).toHaveLength(2)
  })

  it('tient pour morte une connexion muette', async () => {
    const { live, streams, say } = fake()
    live.start()
    await vi.advanceTimersByTimeAsync(1)
    await say()
    await vi.advanceTimersByTimeAsync(29_000)
    expect(live.connected()).toBe(true)
    await vi.advanceTimersByTimeAsync(2000)
    expect(live.connected()).toBe(false)
    await vi.advanceTimersByTimeAsync(2000)
    expect(streams).toHaveLength(2)
  })

  it('une fois arrêtée, ne se rouvre pas d’elle-même', async () => {
    const { live, streams, say } = fake()
    live.start()
    await vi.advanceTimersByTimeAsync(1)
    await say()
    live.stop()
    await vi.advanceTimersByTimeAsync(120_000)
    expect(live.connected()).toBe(false)
    expect(streams).toHaveLength(1)
    live.start()
    await vi.advanceTimersByTimeAsync(1)
    expect(streams).toHaveLength(2)
  })
})
