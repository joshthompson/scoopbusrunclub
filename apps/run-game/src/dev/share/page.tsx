/**
 * The share image (`public/og-image.png`, the picture a link to the game
 * shows in a chat or a post), live: 1200 × 630, the size every site asks
 * for. The title screen without its menu: the menus' own scene, Haga going
 * by with a few of the club running from the Scoop Bus, and the logo,
 * stacked a word a line, with its tagline.
 *
 * Kept clear of what sites crop off: the logo and tagline sit inside the
 * middle 630 px square, all that a square thumbnail (WhatsApp's, a Slack unfurl's
 * on a phone) keeps, and inside 2:1 (X's 1200 × 600). Only scenery runs to
 * the edges.
 *
 * `scripts/draw-share-image.ts` screenshots it into `public/`. Who's out
 * running is five picked at random, as on the menus: another go, another
 * five.
 */
import type { JSX } from 'solid-js'
import { render } from 'solid-js/web'
import '../../reset.css'
import '../../styles.css'
import { Logo, OUTLINED_FLAT } from '../../ui/Menu'
import { MenuBackdrop } from '../../ui/MenuBackdrop'

const WIDTH = 1200
const HEIGHT = 630
/** The menus' scene is the game's view, 960 × 540: this far down the image, so the sky's above it, the path near the bottom. */
const SCENE_TOP = HEIGHT - 540

const styles = {
	frame: {
		position: 'relative',
		width: `${WIDTH}px`,
		height: `${HEIGHT}px`,
		overflow: 'hidden',
		// The scene's sky, over the whole picture rather than just its view, so
		// there's no seam where the view starts.
		background:
			'linear-gradient(to bottom, var(--sky-blue-top), var(--sky-blue-bottom))',
	},
	scene: {
		position: 'absolute',
		left: 0,
		top: `${SCENE_TOP}px`,
		width: `${WIDTH}px`,
		height: '540px',
		overflow: 'hidden',
	},
	title: {
		position: 'absolute',
		left: 0,
		right: 0,
		top: '34px',
		display: 'flex',
		'flex-direction': 'column',
		'align-items': 'center',
	},
	tagline: {
		...OUTLINED_FLAT,
		'margin-top': '14px',
		'font-family': 'var(--font-pixel)',
		'font-size': '26px',
		'white-space': 'nowrap',
	},
} satisfies Record<string, JSX.CSSProperties>

function ShareImage() {
	return (
		<div style={styles.frame}>
			<div style={styles.scene} class="share-scene">
				<MenuBackdrop />
			</div>
			<div style={styles.title} class="share-title">
				<Logo size={96} />
				<div style={styles.tagline}>Run for your life. Don’t get scooped.</div>
			</div>
		</div>
	)
}

// The logo a word a line, and still: its letters bounce in turn on the
// title screen, and a picture would catch some of them up. And the scene's
// own sky taken off, for the picture's, and its haze over the top, there
// for the menus to stand out from, with no menu here: its first and last.
const still = document.createElement('style')
still.textContent = `
	.share-title h1 { display: flex; flex-direction: column; align-items: center; line-height: 0.92; }
	.share-title h1 span { animation: none !important; }
	.share-scene > div > div:first-child,
	.share-scene > div > div:last-child { background: none !important; }
`
document.head.append(still)

const root = document.getElementById('root')
if (root) render(() => <ShareImage />, root)
