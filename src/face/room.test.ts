import { afterEach, expect, it } from 'vitest'
import { checkPin, enrolled, forget, leaveRoom, roomSize, verifier } from './room'

// Synthetic vectors for policy tests only.
const sample = (x = 0) => { const v = new Float32Array(128); v[0] = x; return v }
function register(name = '甲', x = 0) {
  const read = verifier(name, '1234')
  expect(read(sample(x))).not.toBe(true)
  expect(read(sample(x))).not.toBe(true)
  expect(read(sample(x))).toBe(true)
}
afterEach(leaveRoom)

it('requires consecutive evidence after each loss and rejects invalid frames', () => {
  register()
  const read = verifier('甲')
  for (const bad of ['stale', 'multiple', sample(1), sample(NaN), new Float32Array(0)] as const) {
    expect(read(sample())).not.toBe(true)
    expect(read(sample())).toBe(true)
    expect(read(bad)).not.toBe(true)
  }
})
it('tolerates brief tracking loss and small pose changes only after unlocking', () => {
  register()
  const read = verifier('甲')
  expect(read('missing')).not.toBe('retry')
  expect(read(sample(.39))).not.toBe(true)
  expect(read(sample(.23))).not.toBe(true)
  expect(read(sample(.23))).toBe(true)
  expect(read('missing')).toBe('retry')
  expect(read(sample(.39))).toBe(true)
  expect(read(sample(.46))).not.toBe(true)
  expect(read(sample(.39))).not.toBe(true)
  expect(read(sample())).not.toBe(true)
  expect(read(sample())).toBe(true)
  expect(read(sample(.39))).not.toBe(true)
})
it('rejects duplicate enrollment, other players, and close calls', () => {
  register()
  const duplicate = verifier('乙', '1111')
  for (let i = 0; i < 4; i++) expect(duplicate(sample())).not.toBe(true)
  expect(enrolled('乙')).toBe(false)
  register('乙', .7)
  const read = verifier('乙')
  for (const x of [0, 0, .35, .35, .37, .37]) expect(read(sample(x))).not.toBe(true)
})
it('scopes fallback and templates to this room', () => {
  register()
  register('乙', 1)
  expect(checkPin('甲','1234')).toBe(true)
  expect(checkPin('甲','1111')).toBe(false)
  forget('乙')
  expect(roomSize()).toBe(1)
  leaveRoom()
  expect(roomSize()).toBe(0)
  expect(checkPin('甲','1234')).toBe(false)
  const read = verifier('甲')
  expect(read(sample())).not.toBe(true)
  expect(read(sample())).not.toBe(true)
})
