/**
 * A finished live event in brief, for showing with the event's results: how
 * far each runner went and which stretches, in real kilometres.
 */

import {
	type LiveModel,
	type LiveParticipant,
	distanceAt,
	realKm,
} from './projection'

/** One stretch someone ran, in real km from the start. */
export interface LiveStint {
	fromKm: number
	toKm: number
}

export interface LiveRunnerSummary {
	kind: 'member' | 'guest'
	id: string
	/** Real km run, every stint added up. */
	km: number
	stints: LiveStint[]
	/** Ran it all, start to finish, without a break. */
	isWholeWay: boolean
}

export interface LiveRunSummary {
	startedAt: number
	finishedAt: number
	distanceKm: number
	/** Furthest first. */
	runners: LiveRunnerSummary[]
}

/** To the nearest 100 m, as everywhere else they're shown. */
const tenth = (km: number) => Math.round(km * 10) / 10

/** A finished event's summary, or nothing if it hasn't finished. */
export function summariseRun(
	model: LiveModel,
	participants: LiveParticipant[],
): LiveRunSummary | undefined {
	const { startedAt, finishedAt } = model
	if (
		model.status !== 'finished' ||
		startedAt === undefined ||
		finishedAt === undefined
	) {
		return undefined
	}
	const kmAt = (t: number) => realKm(model, distanceAt(model, t))
	const total = tenth(kmAt(finishedAt))
	const byRunner = new Map<string, LiveRunnerSummary>()
	for (const p of participants) {
		const key = `${p.kind}:${p.id}`
		const fromKm = p.joinedAt === undefined ? 0 : tenth(kmAt(p.joinedAt))
		const toKm = p.leftAt === undefined ? total : tenth(kmAt(p.leftAt))
		if (toKm <= fromKm) continue
		let runner = byRunner.get(key)
		if (!runner) {
			runner = { kind: p.kind, id: p.id, km: 0, stints: [], isWholeWay: false }
			byRunner.set(key, runner)
		}
		runner.stints.push({ fromKm, toKm })
	}
	const runners = [...byRunner.values()]
	for (const r of runners) {
		r.stints.sort((a, b) => a.fromKm - b.fromKm)
		r.km = tenth(r.stints.reduce((sum, s) => sum + s.toKm - s.fromKm, 0))
		r.isWholeWay =
			r.stints.length === 1 &&
			r.stints[0].fromKm === 0 &&
			r.stints[0].toKm === total
	}
	runners.sort((a, b) => b.km - a.km)
	return { startedAt, finishedAt, distanceKm: model.distanceKm, runners }
}
