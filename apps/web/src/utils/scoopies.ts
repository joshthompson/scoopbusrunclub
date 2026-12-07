import type { ScoopieVote } from '@shared/scoopies'

const CONVEX_URL = (import.meta.env.VITE_CONVEX_URL as string) || ''

/** Kept in step with `MAX_BALLOTS_PER_DAY` in the API. */
const MAX_BALLOTS_PER_DAY = 10

export type SubmitBallotResult = { ok: true } | { ok: false; error: string }

/** Casts a Scoopies ballot. */
export async function submitScoopiesBallot(
	votes: ScoopieVote[],
): Promise<SubmitBallotResult> {
	try {
		const response = await fetch(`${CONVEX_URL}/api/scoopies`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ votes }),
		})
		const data = await response.json()
		if (!response.ok || data.error) {
			if (data.error === 'limit') {
				return {
					ok: false,
					error: `That's ${MAX_BALLOTS_PER_DAY} ballots from here today. The academy thanks you for your enthusiasm, come back tomorrow!`,
				}
			}
			return { ok: false, error: data.error ?? 'Something went wrong' }
		}
		return { ok: true }
	} catch {
		return { ok: false, error: 'Could not reach the server, try again' }
	}
}
