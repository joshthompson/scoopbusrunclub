/**
 * What the game's running on, as the dev server says at /run/dev/versions
 * (see `vite-dev-versions.ts`), for the debug menu (see `DebugMenu`).
 */
export type Versions = {
	scoopjs: {
		/** The version the page is served, if it could be told. */
		serving?: string
		/** Linked in from its own repo (a `link:`), not from npm: its commit. */
		linked?: { dir: string; commit?: string }
		/** The version in node_modules now. */
		installed?: string
		/** What package.json asks for. */
		wanted?: string
	}
	solid?: string
	vite: string
	node: string
	git?: { branch: string; commit: string; changed: number }
	/** When the dev server started, an ISO time. */
	serverStarted: string
}

/** A line of the menu: its label, what it says, and whether it's a warning. */
export type VersionLine = [label: string, value: string, warn?: boolean]

/** The dev server's answer, or why there isn't one. */
export async function fetchVersions(): Promise<Versions | string> {
	try {
		const res = await fetch(`${import.meta.env.BASE_URL}dev/versions`)
		if (!res.ok) return `dev server said ${res.status}`
		return await res.json()
	} catch (error) {
		return String(error)
	}
}

/** "14:02, 3 h ago": when `at` was, roughly. */
function when(at: Date) {
	const minutes = Math.round((Date.now() - at.getTime()) / 60_000)
	const ago =
		minutes < 1
			? 'just now'
			: minutes < 90
				? `${minutes} min ago`
				: minutes < 48 * 60
					? `${Math.round(minutes / 60)} h ago`
					: `${Math.round(minutes / 60 / 24)} days ago`
	const time = at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
	const day =
		at.toDateString() === new Date().toDateString()
			? ''
			: `${at.toLocaleDateString([], { day: 'numeric', month: 'short' })} `
	return `${day}${time}, ${ago}`
}

/** The browser and its version, from its user agent: "Chrome 158". */
function browser() {
	const ua = navigator.userAgent
	const named = ua.match(/(Edg|OPR|FxiOS|CriOS|Firefox|Chrome)\/(\d+)/)
	if (named) {
		const names: Record<string, string> = {
			Edg: 'Edge',
			OPR: 'Opera',
			FxiOS: 'Firefox',
			CriOS: 'Chrome',
		}
		return `${names[named[1]] ?? named[1]} ${named[2]}`
	}
	const safari = ua.match(/Version\/([\d.]+).*Safari/)
	return safari ? `Safari ${safari[1]}` : ua
}

/** The menu's lines about versions, from the dev server's answer. */
export function versionLines(versions: Versions | string | undefined) {
	const lines: VersionLine[] = []
	if (versions === undefined) lines.push(['ScoopJS', '…'])
	else if (typeof versions === 'string')
		lines.push(['Versions', `not known: ${versions}`, true])
	else {
		const { scoopjs, git } = versions
		const serving = scoopjs.serving ?? '?'
		lines.push([
			'ScoopJS',
			scoopjs.linked
				? `${serving} · linked from ${scoopjs.linked.dir.replace(/^\/Users\/[^/]+/, '~')}${scoopjs.linked.commit ? ` @ ${scoopjs.linked.commit}` : ''}`
				: `${serving}${scoopjs.wanted ? ` · wants ${scoopjs.wanted}` : ''}`,
		])
		// The dev server's still serving the copy it started with.
		if (
			!scoopjs.linked &&
			scoopjs.installed &&
			scoopjs.serving &&
			scoopjs.installed !== scoopjs.serving
		)
			lines.push([
				'',
				`${scoopjs.installed} is installed: restart the dev server`,
				true,
			])
		if (git)
			lines.push([
				'Commit',
				`${git.commit} on ${git.branch}${git.changed ? ` · ${git.changed} changed` : ' · clean'}`,
			])
		lines.push([
			'Tools',
			`Solid ${versions.solid ?? '?'} · Vite ${versions.vite} · Node ${versions.node.replace(/^v/, '')}`,
		])
		lines.push([
			'Dev server',
			`started ${when(new Date(versions.serverStarted))}`,
		])
	}
	lines.push(['Page', `loaded ${when(new Date(performance.timeOrigin))}`])
	lines.push(['Browser', `${browser()} · ${window.devicePixelRatio}× screen`])
	return lines
}
