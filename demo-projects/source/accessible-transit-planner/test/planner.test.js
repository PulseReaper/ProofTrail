const test = require('node:test')
const assert = require('node:assert/strict')
const { planJourney, formatMinute } = require('../src/planner')

const stops = [
  { name: 'Central', accessible: true },
  { name: 'Museum', accessible: false, travelFromPrevious: 7 },
  { name: 'Library', accessible: true, travelFromPrevious: 5 },
]

test('calculates total duration and every arrival', () => {
  const result = planJourney(stops)
  assert.equal(result.durationMinutes, 12)
  assert.deepEqual(result.arrivals.map((stop) => stop.minute), [480, 487, 492])
})

test('accessibility filter skips inaccessible stops', () => {
  const result = planJourney(stops, { accessibleOnly: true })
  assert.deepEqual(result.arrivals.map((stop) => stop.name), ['Central', 'Library'])
  assert.equal(result.durationMinutes, 5)
})

test('rejects an inaccessible route and invalid departure', () => {
  assert.throws(() => planJourney(stops.slice(0, 2), { accessibleOnly: true }), /No accessible journey/)
  assert.throws(() => planJourney(stops, { departureMinute: 1440 }), /minute of the day/)
})

test('does not mutate input and formats times', () => {
  const snapshot = structuredClone(stops)
  planJourney(stops)
  assert.deepEqual(stops, snapshot)
  assert.equal(formatMinute(492), '08:12')
})
