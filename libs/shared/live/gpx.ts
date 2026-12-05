import type { LatLng } from './route'

/**
 * The line out of a GPX file: its track points, or failing those its route
 * points. Read with a regex rather than an XML parser so it works the same in
 * the browser and in Node's tests; GPX keeps each point's position in two
 * attributes, in either order, which is all this needs.
 */
export function parseGpx(xml: string): LatLng[] {
	for (const tag of ['trkpt', 'rtept']) {
		const points: LatLng[] = []
		const re = new RegExp(`<${tag}\\b([^>]*)>`, 'g')
		for (const match of xml.matchAll(re)) {
			const attrs = match[1]
			const lat = /\blat\s*=\s*["']([-+\d.eE]+)["']/.exec(attrs)?.[1]
			const lon = /\blon\s*=\s*["']([-+\d.eE]+)["']/.exec(attrs)?.[1]
			if (lat === undefined || lon === undefined) continue
			const point: LatLng = [Number(lat), Number(lon)]
			if (Number.isFinite(point[0]) && Number.isFinite(point[1])) {
				points.push(point)
			}
		}
		if (points.length > 0) return points
	}
	return []
}
