import { evolve } from './models.js'

export const GA_TEACHING_SEEDS = [6, 9]
export const GA_TEACHING_RATES = [12, 30]
const trialKey = (seed, rate) => `${seed}:${rate}`

export function getGaTrial(trials, seed, rate) {
  return trials[trialKey(seed, rate)]
}

export function recordGaTrial(trials, { seed, rate, gen }) {
  if (gen !== 10 || !GA_TEACHING_SEEDS.includes(seed) || !GA_TEACHING_RATES.includes(rate)) return trials
  const key = trialKey(seed, rate)
  if (key in trials) return trials
  const { history } = evolve(gen, rate, seed)
  return { ...trials, [key]: { initial: history[0], final: history[gen] } }
}

export function runGaComparison(trials = {}) {
  return GA_TEACHING_SEEDS.reduce((results, seed) => GA_TEACHING_RATES.reduce(
    (current, rate) => recordGaTrial(current, { seed, rate, gen: 10 }), results), trials)
}

export function nextGaTrial(trials) {
  for (const seed of GA_TEACHING_SEEDS) {
    for (const rate of GA_TEACHING_RATES) {
      if (!getGaTrial(trials, seed, rate)) return { seed, rate }
    }
  }
  return null
}

export function gaComparisonWinner(trials, seed) {
  const a = getGaTrial(trials, seed, 12), b = getGaTrial(trials, seed, 30)
  if (!a || !b) return null
  return a.final === b.final ? 0 : a.final > b.final ? 12 : 30
}
