import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { logAdminEvent, validateSession } from './auth'

/**
 * Help Haga: the fundraiser for a new Haga Park selfie sign, on the
 * website's `/help-haga`. Swish payments aren't counted automatically, so an
 * admin sets the goal and the total by hand. Both are kept as one `appData`
 * row.
 */

const KEY = 'helpHaga'

/** What the page shows before anyone's saved anything, in kronor. */
const DEFAULT_TOTALS = { goal: 1750, raised: 0 }

/** Kronor, so a slip of the keyboard can't put a silly number on the page. */
const MAX_KRONOR = 10_000_000

type Totals = { goal: number; raised: number }

// biome-ignore lint/suspicious/noExplicitAny: Convex ctx typing
async function readTotals(ctx: { db: any }): Promise<Totals> {
	const row = await ctx.db
		.query('appData')
		// biome-ignore lint/suspicious/noExplicitAny: Convex query builder typing
		.withIndex('by_key', (q: any) => q.eq('key', KEY))
		.unique()
	if (!row) return DEFAULT_TOTALS
	try {
		const stored = JSON.parse(row.value)
		return {
			goal: Number(stored.goal) || DEFAULT_TOTALS.goal,
			raised: Number(stored.raised) || 0,
		}
	} catch {
		return DEFAULT_TOTALS
	}
}

/** The goal and how much has come in, for anyone. */
export const get = query({
	args: {},
	handler: (ctx) => readTotals(ctx),
})

/** Set both, for any logged-in admin. */
export const set = mutation({
	args: { token: v.string(), goal: v.number(), raised: v.number() },
	handler: async (ctx, args) => {
		const session = await validateSession(ctx, args.token, true)
		if (!session) return { error: 'Unauthorized' }

		const goal = Math.round(args.goal)
		const raised = Math.round(args.raised)
		if (!Number.isFinite(goal) || goal < 1 || goal > MAX_KRONOR) {
			return { error: 'The target must be a whole number of kronor above 0' }
		}
		if (!Number.isFinite(raised) || raised < 0 || raised > MAX_KRONOR) {
			return { error: 'The total must be a whole number of kronor, 0 or more' }
		}

		const before = await readTotals(ctx)
		const value = JSON.stringify({ goal, raised })
		const row = await ctx.db
			.query('appData')
			.withIndex('by_key', (q) => q.eq('key', KEY))
			.unique()
		if (row) {
			await ctx.db.patch(row._id, { value })
		} else {
			await ctx.db.insert('appData', { key: KEY, value })
		}

		await logAdminEvent(ctx, {
			userId: session.userId,
			username: session.username,
			action: 'edited_help_haga',
			detail: `Help Haga: ${before.raised} of ${before.goal} kr → ${raised} of ${goal} kr`,
			targetType: 'helpHaga',
		})

		return { ok: true, goal, raised }
	},
})
