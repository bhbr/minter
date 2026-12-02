
import { Color } from './views/Color.js'
import { vertex } from '@bhbr/affr2'

export const SIDEBAR_WIDTH: number = 100
export const SHOW_HTML_CONSOLE: boolean = true

export const DRAW_BORDERS: boolean = false
export const VIEW_DEBUGGING_OFFSET: vertex = [0, 0]

export const MAX_TAP_DELAY: number = 250
export const MERE_TAP_DELAY: number = 250
export const LONG_PRESS_DURATION: number = 1000

export const TAU: number = 2 * Math.PI
export const PI: number = TAU / 2
export const DEGREES: number = TAU / 360

export const COLOR_PALETTE: object = {
	'white': Color.white(),
	'red': Color.red(),
	'orange': Color.orange(),
	'yellow': Color.yellow(),
	'green': Color.green(),
	'blue': Color.blue(),
	'indigo': Color.indigo(),
	'purple': Color.purple()
}

export const isTouchDevice: boolean = (window.navigator.maxTouchPoints > 0)
export const separateSidebar: boolean = (document.querySelector('#paper_id') === null || document.querySelector('#sidebar_id') === null)

let w = window as any
if (!isTouchDevice) {
	w.emulatedPointer =  'pen' // is a ScreenEventPointer = 'mouse' | 'finger' | 'pen'
} else {
	w.emulatedPointer = null
}
