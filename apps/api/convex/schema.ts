import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'

/**
 * A runner's hair and facial hair, as `CharacterSpriteProps` in
 * apps/web/src/utils/createRunnerFrames.ts has them: kept in step with it,
 * or a look with a new style won't save.
 */
export const hairValidator = v.union(
	v.literal('long'),
	v.literal('medium'),
	v.literal('medium-short'),
	v.literal('short'),
	v.literal('ponytail'),
	v.literal('bun'),
	v.literal('curly'),
	v.literal('mohawk'),
	v.literal('afro'),
	v.literal('mullet'),
)
export const facialHairValidator = v.union(
	v.literal('beard'),
	v.literal('stubble'),
	v.literal('long'),
	v.literal('moustache'),
)

/** Whose head goes by a run game score: a club member's, or a look's. */
export const runIconValidator = v.union(
	v.object({ member: v.string() }),
	v.object({ look: v.any() }),
)

export const liveStatusValidator = v.union(
	v.literal('setup'),
	v.literal('live'),
	v.literal('finished'),
)

/** As `TrackPoint` in libs/shared/live/projection.ts. */
export const trackPointValidator = v.object({
	lat: v.number(),
	lng: v.number(),
	t: v.number(),
	d: v.number(),
})

/** As `LiveParticipant` in libs/shared/live/projection.ts. */
export const liveParticipantValidator = v.object({
	kind: v.union(v.literal('member'), v.literal('guest')),
	id: v.string(),
	joinedAt: v.optional(v.number()),
	leftAt: v.optional(v.number()),
	/** Put on the event's attendees by joining it live, so undoing takes them off. */
	addedToEvent: v.optional(v.boolean()),
})

export default defineSchema({
	runners: defineTable({
		parkrunId: v.string(),
		name: v.string(),
		totalRuns: v.number(),
		totalJuniorRuns: v.optional(v.number()),
		lastUpdated: v.number(),
	}).index('by_parkrunId', ['parkrunId']),

	runResults: defineTable({
		parkrunId: v.string(),
		event: v.string(), // eventId, e.g. "haga"
		eventNumber: v.number(),
		position: v.number(),
		time: v.string(),
		ageGrade: v.string(),
		date: v.string(), // YYYY-MM-DD
		fetchedAt: v.number(),
	})
		.index('by_parkrunId', ['parkrunId'])
		.index('by_unique_result', ['parkrunId', 'event', 'eventNumber']),

	events: defineTable({
		eventId: v.string(), // e.g. "haga"
		name: v.string(), // e.g. "Haga"
		url: v.string(), // e.g. "https://www.parkrun.se/haga/results/"
		country: v.string(), // e.g. "SE"
	}).index('by_eventId', ['eventId']),

	// --- Admin tables ---

	adminUsers: defineTable({
		username: v.string(),
		passwordHash: v.string(),
		salt: v.string(),
		isSuperAdmin: v.optional(v.boolean()),
		createdAt: v.number(),
		createdBy: v.optional(v.string()),
		lastLogin: v.optional(v.number()),
		lastActivity: v.optional(v.number()),
	}).index('by_username', ['username']),

	sessions: defineTable({
		userId: v.id('adminUsers'),
		token: v.string(),
		expiresAt: v.number(),
	}).index('by_token', ['token']),

	races: defineTable({
		date: v.string(), // YYYY-MM-DD
		name: v.string(),
		website: v.optional(v.string()),
		// A free-text address, e.g. "Kristinebergs idrottsplats,
		// Nordenflychtsvägen 46, 112 51 Stockholm". Calendar apps geocode it
		// themselves; see libs/shared/calendar/ics.ts.
		location: v.optional(v.string()),
		type: v.optional(v.string()),
		time: v.optional(v.string()), // HH:MM, in the club's timezone
		// Turns `date` into the first of a series; the repeats are worked out on
		// read rather than stored. See libs/shared/calendar/recurrence.ts.
		recurrence: v.optional(
			v.object({
				freq: v.union(
					v.literal('weekly'),
					v.literal('monthly'),
					v.literal('yearly'),
				),
				interval: v.optional(v.number()),
				until: v.optional(v.string()), // YYYY-MM-DD, inclusive
			}),
		),
		attendees: v.array(
			v.object({
				runnerId: v.string(), // RunnerName key from runners.ts
				position: v.optional(v.number()),
				time: v.optional(v.string()), // hh:mm:ss format
				distance: v.optional(v.number()),
				laps: v.optional(v.number()),
				class: v.optional(v.string()), // groups results in place of laps / distance
				scanned: v.optional(v.boolean()),
			}),
		),
		guests: v.optional(
			v.array(
				v.object({
					guestId: v.id('guests'),
					position: v.optional(v.number()),
					time: v.optional(v.string()), // hh:mm:ss format
					distance: v.optional(v.number()),
					laps: v.optional(v.number()),
					class: v.optional(v.string()),
				}),
			),
		),
		majorEvent: v.optional(v.boolean()),
		public: v.boolean(),
		createdAt: v.number(),
		modifiedAt: v.number(),
		modifiedBy: v.string(),
	}).index('by_date', ['date']),

	// --- Live events (an event followed on a map as it happens; see live.ts) ---

	/**
	 * One per event that's followed live. Kept apart from `races` so the live
	 * data, rewritten every few seconds while it runs, never touches the
	 * snapshot every visitor downloads.
	 */
	liveEvents: defineTable({
		raceId: v.id('races'),
		status: liveStatusValidator,
		/** The event's real distance; the GPX line is stretched to fit it. */
		distanceKm: v.optional(v.number()),
		/** Seconds per km, projected from until there's a real kilometre's pace. */
		plannedPace: v.optional(v.number()),
		/** The GPX line's own length in metres, so clients can scale without it. */
		routeLength: v.optional(v.number()),
		/** Bumped with each new route, so clients know to fetch it again. */
		routeVersion: v.optional(v.number()),
		startedAt: v.optional(v.number()),
		finishedAt: v.optional(v.number()),
		/** One entry per stint: someone who leaves and rejoins has two. */
		participants: v.array(liveParticipantValidator),
		/** A point every 250 m or 3 minutes, enough for pace and the replay. */
		track: v.array(trackPointValidator),
		/** The newest position, if it's not one of the kept ones. */
		latest: v.optional(trackPointValidator),
		createdAt: v.number(),
		updatedAt: v.number(),
		modifiedBy: v.string(),
	})
		.index('by_raceId', ['raceId'])
		.index('by_status', ['status'])
		.index('by_status_finishedAt', ['status', 'finishedAt']),

	/** A live event's route, apart so a poll every minute doesn't drag it along. */
	liveRoutes: defineTable({
		liveEventId: v.id('liveEvents'),
		/** [[lat, lng], ...], thinned to a few thousand points. */
		points: v.array(v.array(v.number())),
		/**
		 * Height above sea level in metres, every `step` route metres from the
		 * start, looked up once the route's uploaded (see liveElevation.ts).
		 */
		elevation: v.optional(
			v.object({ step: v.number(), values: v.array(v.number()) }),
		),
	}).index('by_liveEventId', ['liveEventId']),

	// --- Volunteer tracking ---

	volunteers: defineTable({
		date: v.string(), // YYYY-MM-DD
		event: v.string(), // e.g. "haga"
		eventNumber: v.number(),
		parkrunId: v.string(),
		roles: v.array(v.string()),
		fetchedAt: v.number(),
	})
		.index('by_unique_volunteer', ['parkrunId', 'event', 'eventNumber'])
		.index('by_event_number', ['event', 'eventNumber']),

	// --- Admin event logs ---

	adminEventLogs: defineTable({
		userId: v.id('adminUsers'),
		username: v.string(),
		action: v.string(), // e.g. "created_event", "edited_event", "deleted_event", etc.
		detail: v.optional(v.string()), // human-readable detail, e.g. "Created event 'Haga parkrun'"
		targetType: v.optional(v.string()), // "event" | "user" | "scan"
		targetId: v.optional(v.string()), // ID of the affected record
		timestamp: v.number(),
	})
		.index('by_timestamp', ['timestamp'])
		.index('by_username', ['username'])
		.index('by_action', ['action']),

	// --- Course map data ---

	courses: defineTable({
		eventId: v.string(),
		coordinates: v.array(v.array(v.number())), // [[lon, lat, alt], ...]
		points: v.array(
			v.object({ name: v.string(), coordinates: v.array(v.number()) }),
		), // [{ name: "Start", coordinates: [lon, lat, alt] }, ...]
		createdAt: v.number(),
		updatedAt: v.number(),
	}).index('by_eventId', ['eventId']),

	// --- Guest runners ---

	guests: defineTable({
		name: v.string(),
		extra: v.optional(v.string()),
		parkrunId: v.optional(v.string()),
		avatar: v.union(
			v.object({}),
			v.object({
				topType: v.union(
					v.literal('vest'),
					v.literal('tshirt'),
					v.literal('longsleeve'),
				),
				bottomType: v.union(
					v.literal('short-shorts'),
					v.literal('shorts'),
					v.literal('trousers'),
				),
				skin: v.union(
					v.literal('light'),
					v.literal('medium-light'),
					v.literal('medium'),
					v.literal('medium-dark'),
					v.literal('dark'),
				),
				topColor: v.string(),
				bottomColor: v.string(),
				showColor: v.string(),
				sockColor: v.optional(v.string()),
				shoeColor: v.string(),
				head: v.object({
					hair: v.optional(hairValidator),
					hairColor: v.optional(v.string()),
					accessory: v.optional(
						v.union(
							v.literal('cap'),
							v.literal('headband'),
							v.literal('glasses'),
						),
					),
					accessoryColor: v.optional(v.string()),
					facialHair: v.optional(facialHairValidator),
					facialHairColor: v.optional(v.string()),
					topColorForNeck: v.optional(v.boolean()),
				}),
			}),
		),
		createdAt: v.number(),
		modifiedAt: v.number(),
	}).index('by_parkrunId', ['parkrunId']),

	guestResults: defineTable({
		guestId: v.id('guests'),
		event: v.string(), // eventId, e.g. "haga"
		eventNumber: v.number(),
		position: v.number(),
		time: v.string(),
		date: v.string(), // YYYY-MM-DD
		createdAt: v.number(),
	})
		.index('by_guestId', ['guestId'])
		.index('by_unique_result', ['guestId', 'event', 'eventNumber']),

	// A guest's volunteering at a parkrun, added by hand in the admin pages.
	// Roles are the Swedish names parkrun reports, the same as `volunteers`.
	guestVolunteers: defineTable({
		guestId: v.id('guests'),
		event: v.string(), // eventId, e.g. "haga"
		eventNumber: v.number(),
		roles: v.array(v.string()),
		date: v.string(), // YYYY-MM-DD
		createdAt: v.number(),
	})
		.index('by_guestId', ['guestId'])
		.index('by_unique_volunteer', ['guestId', 'event', 'eventNumber']),

	// --- Largest clubs in Sweden (weekly league-table snapshots) ---

	largestClubs: defineTable({
		week: v.string(), // YYYY-MM-DD — the Saturday this snapshot represents
		clubId: v.optional(v.string()), // parkrun club id, e.g. "50310"
		name: v.string(),
		members: v.number(), // "Antal deltagare"
		events: v.number(), // "Antal starter"
		fetchedAt: v.number(),
	})
		.index('by_week', ['week'])
		.index('by_name', ['name'])
		.index('by_unique_snapshot', ['name', 'week']),

	// --- Custom racers (created by visitors, live in the header for a week) ---

	customRacers: defineTable({
		name: v.string(),
		avatar: v.object({
			topType: v.union(
				v.literal('vest'),
				v.literal('tshirt'),
				v.literal('longsleeve'),
			),
			bottomType: v.union(
				v.literal('short-shorts'),
				v.literal('shorts'),
				v.literal('trousers'),
			),
			skin: v.union(
				v.literal('light'),
				v.literal('medium-light'),
				v.literal('medium'),
				v.literal('medium-dark'),
				v.literal('dark'),
			),
			topColor: v.string(),
			bottomColor: v.string(),
			showColor: v.string(),
			sockColor: v.optional(v.string()),
			shoeColor: v.string(),
			head: v.object({
				hair: v.optional(hairValidator),
				hairColor: v.optional(v.string()),
				accessory: v.optional(
					v.union(
						v.literal('cap'),
						v.literal('headband'),
						v.literal('glasses'),
					),
				),
				accessoryColor: v.optional(v.string()),
				facialHair: v.optional(facialHairValidator),
				facialHairColor: v.optional(v.string()),
				topColorForNeck: v.optional(v.boolean()),
			}),
		}),
		/** 0 = slowest, 1 = fastest. Mapped onto the header's speed range at render. */
		speed: v.number(),
		/** Random per-browser id, so a visitor can see (and be linked to) their own racers. */
		secretId: v.string(),
		ip: v.string(),
		/**
		 * `active` runs in the header; `hidden` is a shadow ban — still visible to
		 * its creator, invisible to everyone else; `pending` awaits admin approval,
		 * which is off unless the `customRacerApproval` app-data key says otherwise.
		 */
		status: v.union(
			v.literal('active'),
			v.literal('pending'),
			v.literal('hidden'),
		),
		/** Why it was auto-hidden, e.g. "matched blocked term". Admin-only. */
		flagReason: v.optional(v.string()),
		/** True once an admin has renamed it, so we don't re-run the auto-block. */
		editedByAdmin: v.optional(v.boolean()),
		createdAt: v.number(),
		expiresAt: v.number(),
	})
		.index('by_secretId', ['secretId'])
		.index('by_ip', ['ip'])
		.index('by_expiresAt', ['expiresAt'])
		.index('by_createdAt', ['createdAt']),

	// --- Carved pumpkins (carved by visitors, out in the header at Halloween) ---

	pumpkins: defineTable({
		name: v.string(),
		/** Whoever carved it, as they typed it. */
		carver: v.string(),
		/** The pixels of `pumpkin-base.png` carved out, each as `y * width + x`. */
		carved: v.array(v.number()),
		ip: v.string(),
		/**
		 * `active` can turn up in the header; `hidden` never does, for anyone but
		 * whoever carved it, in the tab they carved it in.
		 */
		status: v.union(v.literal('active'), v.literal('hidden')),
		/** Why it was auto-hidden, e.g. "matched blocked term". Admin-only. */
		flagReason: v.optional(v.string()),
		createdAt: v.number(),
	})
		.index('by_ip', ['ip'])
		.index('by_status', ['status', 'createdAt']),

	// --- The Scoopies (the club's awards, voted for on /scoopies) ---

	/** One visitor's ballot: a member for each category they voted in. */
	scoopieBallots: defineTable({
		/** Which year's Scoopies, `SCOOPIES_YEAR` when it was cast. */
		year: v.number(),
		votes: v.array(
			v.object({
				/** A `SCOOPIE_CATEGORIES` id. */
				category: v.string(),
				/**
				 * A member's key, as `@shared/members` names them, or for a
				 * guests' award a `guests` id.
				 */
				nominee: v.string(),
				/** Why, in the voter's words. Never shown publicly. */
				reason: v.optional(v.string()),
			}),
		),
		ip: v.string(),
		/**
		 * `hidden` if a reason matched a blocked term: its votes still count,
		 * but its reasons are left out of the results.
		 */
		status: v.union(v.literal('active'), v.literal('hidden')),
		flagReason: v.optional(v.string()),
		createdAt: v.number(),
	}).index('by_ip', ['ip']),

	// --- Web push notifications ---

	/**
	 * One row per device that has opted in. There are no accounts on the site,
	 * so a subscription is the identity: the endpoint URL the push service gave
	 * the browser, plus the two keys needed to encrypt a message only that
	 * browser can open.
	 */
	pushSubscriptions: defineTable({
		/** The push service URL. Unique per browser install, and the row's identity. */
		endpoint: v.string(),
		/** The subscription's public key, for encrypting the payload. */
		p256dh: v.string(),
		/** The subscription's auth secret, mixed into the same encryption. */
		auth: v.string(),
		/** Only to tell an iPhone from a laptop when looking at the table. */
		userAgent: v.optional(v.string()),
		/** Who subscribed, for rate limiting an unauthenticated public write. */
		ip: v.optional(v.string()),
		createdAt: v.number(),
		lastSeenAt: v.number(),
		/**
		 * Consecutive send failures. A push service reports a dead subscription
		 * outright (404/410) and it's deleted; this counts the softer failures,
		 * so one that never recovers is eventually dropped too.
		 */
		failureCount: v.number(),
	})
		.index('by_endpoint', ['endpoint'])
		.index('by_ip', ['ip']),

	/**
	 * Which notifications have already gone out.
	 *
	 * Results arrive by two routes and the admin page can upload the same
	 * Saturday twice, so "have we said this already?" can't be inferred from the
	 * data — it has to be written down. Every send claims its key here first,
	 * and a claim that's already taken is silently dropped.
	 */
	sentNotifications: defineTable({
		dedupeKey: v.string(),
		/** The NotificationKind, so the table reads back meaningfully. */
		kind: v.string(),
		sentAt: v.number(),
		/**
		 * The words that actually went out. Kept so the admin page can show what
		 * was said rather than making somebody decode a dedupe key. Absent on
		 * seeded rows, which were never sent.
		 */
		title: v.optional(v.string()),
		body: v.optional(v.string()),
		/**
		 * How many devices took it. Written once the send finishes, so a row with
		 * no count is either still in flight or was never sent at all.
		 */
		sentCount: v.optional(v.number()),
		/**
		 * A key claimed without a push of its own: written by `seedHistory` on
		 * first deploy, and by a results summary for each fact it folds in. These
		 * are bookkeeping, not history, and the admin page leaves them out.
		 */
		seeded: v.optional(v.boolean()),
	})
		.index('by_dedupeKey', ['dedupeKey'])
		// Seeded first so the history can be read straight off the index: the
		// bookkeeping rows sort into their own range and never crowd out the real
		// ones, however many of them there are.
		.index('by_seeded_sentAt', ['seeded', 'sentAt']),

	/**
	 * A results day waiting to be summarised.
	 *
	 * The admin page uploads a Saturday one athlete at a time, so the summary
	 * can't be written on the first request — it waits until the uploads stop.
	 * Each ingest re-arms the day with a fresh token; the summariser that fires
	 * only proceeds if its token is still the one written here, so a re-armed
	 * day's earlier summariser finds itself stale and stands down.
	 */
	pendingResultSummaries: defineTable({
		date: v.string(),
		token: v.string(),
		dueAt: v.number(),
	}).index('by_date', ['date']),

	/**
	 * Notifications written by hand in the admin area, either to go out now or at
	 * a chosen time.
	 *
	 * Separate from `sentNotifications` because the two answer different
	 * questions: this is the queue — what is due, and what can still be called
	 * off — while that one is the record of what went out. A custom notification
	 * appears in both, here until it fires and there afterwards.
	 */
	customNotifications: defineTable({
		title: v.string(),
		body: v.string(),
		/** Where tapping it lands. The homepage unless something better is given. */
		url: v.string(),
		/** When it should go out; now, for an immediate send. */
		sendAt: v.number(),
		status: v.union(
			v.literal('scheduled'),
			v.literal('sent'),
			v.literal('cancelled'),
		),
		createdBy: v.string(),
		createdAt: v.number(),
		/**
		 * The Convex job that will send it, so a scheduled one can be called off.
		 * Convex owns the timing — there's no polling here.
		 */
		jobId: v.optional(v.id('_scheduled_functions')),
		sentAt: v.optional(v.number()),
		sentCount: v.optional(v.number()),
	})
		.index('by_status', ['status'])
		.index('by_createdAt', ['createdAt']),

	// --- The run game's online high scores (apps/run-game) ---

	/**
	 * A Ticket: one for each Run (of Endless) and each Practice (of one
	 * course) as it starts, so a score can only be sent for a go that really
	 * started, long enough ago to have got it (see runScores.ts).
	 */
	runTickets: defineTable({
		/** Which table: `endless`, or a course's id. */
		table: v.string(),
		startedAt: v.number(),
		ip: v.string(),
		/** The score it went on the table with, if it has. An Endless run's goes up as it goes on. */
		scoreId: v.optional(v.id('runScores')),
	})
		.index('by_startedAt', ['startedAt'])
		.index('by_ip', ['ip', 'startedAt']),

	/**
	 * A player of the run game, as the tables show them: the name their
	 * scores go under, and whose head goes by them. Changed once here, it's
	 * changed on every table they're on.
	 */
	runProfiles: defineTable({
		/**
		 * The player, a random id their browser keeps: never sent back out, only
		 * used to find their profile, and to point their scores out to them.
		 */
		playerId: v.string(),
		name: v.string(),
		/** Whose head goes by their scores: a club member's, or a look's (a custom runner's or a guest's). */
		icon: runIconValidator,
		/** Where it was last saved from. */
		ip: v.string(),
		/** `hidden` for a name that trips the profanity filter: none of their scores shown. */
		status: v.union(v.literal('active'), v.literal('hidden')),
		flagReason: v.optional(v.string()),
		updatedAt: v.number(),
	})
		.index('by_player', ['playerId'])
		.index('by_ip', ['ip', 'updatedAt']),

	/** A player's best on a table: one each, kept to their best, under their profile. */
	runScores: defineTable({
		table: v.string(),
		score: v.number(),
		/**
		 * Whose it is: their name and head come from their profile. Missing
		 * only from scores sent before there were profiles, until
		 * `runScores:migrateToProfiles` has moved them onto one.
		 */
		profileId: v.optional(v.id('runProfiles')),
		/**
		 * Before there were profiles, each score kept its own copy of these:
		 * kept only until it's moved onto a profile, then cleared.
		 */
		name: v.optional(v.string()),
		icon: v.optional(runIconValidator),
		playerId: v.optional(v.string()),
		/** The day, as YYYY-MM-DD, as the player had it. */
		date: v.string(),
		/** On a course, how far round they got, and whether they finished. */
		metres: v.optional(v.number()),
		finished: v.optional(v.boolean()),
		/** In Endless, how many courses they got round. */
		courses: v.optional(v.number()),
		ip: v.string(),
		/** Its profile's, kept here too so a table can be listed without it. */
		status: v.union(v.literal('active'), v.literal('hidden')),
		flagReason: v.optional(v.string()),
		updatedAt: v.number(),
	})
		.index('by_table', ['table', 'status', 'score'])
		.index('by_profile', ['profileId', 'table'])
		// Scores from before there were profiles, by their old copy of the player.
		.index('by_player', ['playerId', 'table'])
		.index('by_ip', ['ip', 'updatedAt']),

	// --- App-level key/value store ---

	appData: defineTable({
		key: v.string(),
		value: v.string(),
	}).index('by_key', ['key']),
})
