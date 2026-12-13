function planJourney(stops, { accessibleOnly = false, departureMinute = 480 } = {}) {
  if (!Array.isArray(stops) || stops.length < 2) {
    throw new Error('A journey needs at least two stops')
  }
  if (!Number.isInteger(departureMinute) || departureMinute < 0 || departureMinute > 1439) {
    throw new Error('departureMinute must be a minute of the day')
  }
  const selected = accessibleOnly ? stops.filter((stop) => stop.accessible) : stops
  if (selected.length < 2) {
    throw new Error('No accessible journey connects two stops')
  }
  let currentMinute = departureMinute
  const arrivals = [{ name: selected[0].name, minute: currentMinute }]
  for (let index = 1; index < selected.length; index += 1) {
    const travel = selected[index].travelFromPrevious
    if (!Number.isInteger(travel) || travel <= 0) {
      throw new Error('travelFromPrevious must be a positive integer')
    }
    currentMinute += travel
    arrivals.push({ name: selected[index].name, minute: currentMinute })
  }
  return { departureMinute, arrivalMinute: currentMinute, durationMinutes: currentMinute - departureMinute, arrivals }
}

function formatMinute(minute) {
  return `${String(Math.floor(minute / 60) % 24).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
}

module.exports = { planJourney, formatMinute }
