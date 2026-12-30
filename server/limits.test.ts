import { describe, expect, it } from 'vitest'
import { TooBusy, rateLimit, visitorKey, workQueue } from './limits.ts'

describe('les limites', () => {
  it('compte ce que fait chacun, puis oublie', () => {
    const limit = rateLimit(2, 1000)
    limit.count('a', 0)
    expect(limit.reached('a', 0)).toBe(false)
    limit.count('a', 500)
    expect(limit.reached('a', 999)).toBe(true)
    expect(limit.reached('b', 999)).toBe(false)
    expect(limit.reached('a', 1000)).toBe(false)
  })

  it('laisse passer quelques calculs, fait attendre les suivants, et refuse la foule', async () => {
    const run = workQueue(2, 3)
    let running = 0
    let most = 0
    const work = async () => {
      most = Math.max(most, ++running)
      await new Promise((resolve) => setTimeout(resolve, 1))
      running--
    }
    const results = await Promise.allSettled(Array.from({ length: 8 }, () => run(work)))
    expect(most).toBe(2)
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(5)
    expect(results.filter((result) => result.status === 'rejected' && result.reason instanceof TooBusy)).toHaveLength(3)
    // Un calcul qui échoue rend sa place.
    for (let i = 0; i < 3; i++) await expect(run(() => Promise.reject(new Error('raté')))).rejects.toThrow('raté')
    await run(work)
  })

  it('reconnaît un visiteur à son adresse, et tout un abonné en IPv6', () => {
    expect(visitorKey('203.0.113.7')).toBe('203.0.113.7')
    expect(visitorKey('::ffff:203.0.113.7')).toBe('203.0.113.7')
    expect(visitorKey('2001:db8:1:2:3:4:5:6')).toBe(visitorKey('2001:0db8:0001:0002::9'))
    expect(visitorKey('2001:db8:1:2::1')).not.toBe(visitorKey('2001:db8:1:3::1'))
    expect(visitorKey('::1')).toBe('0:0:0:0')
  })
})
