import { v } from 'convex/values'
import { CLUB_MEMBERS } from '../../../libs/shared/members'
import {
	MAX_SCOOPIE_REASON_LENGTH,
	SCOOPIES_YEAR,
	SCOOPIE_CATEGORIES,
	type ScoopieVote,
	scoopieNominees,
} from '../../../libs/shared/scoopies'
import {
	type QueryCtx,
	internalMutation,
	internalQuery,
} from './_generated/server'
import { findBlockedTerm } from './profanity'

/**
 * Per IP, a day at a time. Generous, since a café's wifi is one IP for a
 * whole table at fika.
 */
export const MAX_BALLOTS_PER_DAY = 10
const DAY_MS = 24 * 60 * 60 * 1000

/**
 * `nominee` as it's stored, if it can be nominated in `category`: one of its
 * members, or for a guests' award a guest who's really there.
 */
async function validNominee(
	ctx: QueryCtx,
	category: (typeof SCOOPIE_CATEGORIES)[number],
	nominee: unknown,
): Promise<string | undefined> {
	if (typeof nominee !== 'string') return undefined
	if (!category.guests) {
		return scoopieNominees(category).find((key) => key === nominee)
	}
	const id = ctx.db.normalizeId('guests', nominee)
	return id && (await ctx.db.get(id)) ? id : undefined
}

/**
 * A ballot's votes, cleaned up: only real categories, each once, each for
 * somebody who can be nominated in it, with reasons trimmed. Anything else is
 * dropped rather than failing the whole ballot.
 */
async function cleanVotes(
	ctx: QueryCtx,
	votes: unknown[],
): Promise<ScoopieVote[]> {
	const seen = new Set<string>()
	const clean: ScoopieVote[] = []
	for (const raw of votes) {
		if (!raw || typeof raw !== 'object') continue
		const { category, nominee: who, reason } = raw as Record<string, unknown>
		const found = SCOOPIE_CATEGORIES.find((c) => c.id === category)
		if (!found || seen.has(found.id)) continue
		const nominee = await validNominee(ctx, found, who)
		if (!nominee) continue
		seen.add(found.id)
		const why =
			found.reason && typeof reason === 'string'
				? reason.trim().replace(/\s+/g, ' ').slice(0, MAX_SCOOPIE_REASON_LENGTH)
				: ''
		clean.push({
			category: found.id,
			nominee,
			...(why ? { reason: why } : {}),
		})
	}
	return clean
}

/** Called only by `POST /api/scoopies`, which supplies the IP. */
export const submit = internalMutation({
	args: { votes: v.array(v.any()), ip: v.string() },
	handler: async (ctx, args) => {
		const votes = await cleanVotes(ctx, args.votes)
		if (votes.length === 0) {
			return { error: 'Nominate somebody in at least one category first' }
		}

		const now = Date.now()
		if (args.ip) {
			const byIp = await ctx.db
				.query('scoopieBallots')
				.withIndex('by_ip', (q) => q.eq('ip', args.ip))
				.collect()
			if (
				byIp.filter((b) => b.createdAt > now - DAY_MS).length >=
				MAX_BALLOTS_PER_DAY
			) {
				return { error: 'limit', limit: MAX_BALLOTS_PER_DAY }
			}
		}

		let blockedTerm: string | null = null
		for (const vote of votes) {
			if (vote.reason) blockedTerm ??= findBlockedTerm(vote.reason)
		}
		const id = await ctx.db.insert('scoopieBallots', {
			year: SCOOPIES_YEAR,
			votes,
			ip: args.ip,
			status: blockedTerm ? 'hidden' : 'active',
			flagReason: blockedTerm
				? `matched blocked term '${blockedTerm}'`
				: undefined,
			createdAt: now,
		})
		return { id }
	},
})

/**
 * The count so far, for whoever's handing out the awards:
 * `CONVEX_DEPLOY_KEY= npx convex run scoopies:results --prod` from
 * `apps/api` for the live votes (the empty key stops `.env.local`'s dev key
 * winning over `--prod`). Internal, so nobody can peek before the ceremony.
 */
export const results = internalQuery({
	args: { year: v.optional(v.number()) },
	handler: async (ctx, args) => {
		const year = args.year ?? SCOOPIES_YEAR
		const ballots = (await ctx.db.query('scoopieBallots').collect()).filter(
			(b) => b.year === year,
		)
		// Guests by id, for naming them.
		const guestNames = new Map(
			(await ctx.db.query('guests').collect()).map((g) => [
				g._id as string,
				g.name.trim(),
			]),
		)
		const nameOf = (nominee: string) =>
			CLUB_MEMBERS[nominee as keyof typeof CLUB_MEMBERS]?.name ??
			guestNames.get(nominee) ??
			nominee
		return {
			year,
			ballots: ballots.length,
			categories: SCOOPIE_CATEGORIES.map((category) => {
				const tally = new Map<string, { votes: number; reasons: string[] }>()
				for (const ballot of ballots) {
					for (const vote of ballot.votes) {
						if (vote.category !== category.id) continue
						const entry = tally.get(vote.nominee) ?? { votes: 0, reasons: [] }
						entry.votes++
						if (vote.reason && ballot.status === 'active') {
							entry.reasons.push(vote.reason)
						}
						tally.set(vote.nominee, entry)
					}
				}
				return {
					category: category.title,
					nominees: [...tally.entries()]
						.map(([nominee, entry]) => ({ nominee: nameOf(nominee), ...entry }))
						.sort((a, b) => b.votes - a.votes),
				}
			}),
		}
	},
})
