
import { vertex } from '@bhbr/affr2'
import { isTouchDevice } from '../../constants.js'
import { getPaper } from '../../paper/getPaper.js'
import { Mobject } from '../../mobjects/Mobject.js'
import { ScreenEvent, ScreenEventPointer, ScreenEventType, ScreenEventDescription } from './types.js'
import { isInstanceOf } from '@bhbr/upper-class'
import { log } from '../../functions/logging.js'

export function screenEventVertex(e: ScreenEvent): vertex {
/*
subtract the sidebar's width if necessary
i. e. if running in the browser (minter.html)
instead of in the app (paper.html)
*/
	var sidebarWidth: number = 0
	let sidebarDiv = document.querySelector('#sidebar_id') as HTMLDivElement
	if (sidebarDiv !== null) {
		// we are in the browser
		sidebarWidth = sidebarDiv.clientWidth
	}
	let t: MouseEvent | Touch = null // NB: NOT TouchEvent
	if (e instanceof MouseEvent) { t = e }
	else {
		t = e.changedTouches[0]
	}
	return [t.pageX - sidebarWidth, t.pageY]
}

export function screenEventType(e: ScreenEvent): ScreenEventType {
	if (e.type == 'pointerdown' || e.type == 'mousedown' || e.type == 'touchstart') { return 'down' }
	if (e.type == 'pointermove' || e.type == 'mousemove' || e.type == 'touchmove') { return 'move' }
	if (e.type == 'pointerup' || e.type == 'mouseup' || e.type == 'touchend') { return 'up' }
	if (e.type == 'pointercancel' || e.type == 'touchcancel') { return 'cancel' }
	return 'unknown'
}

export function screenEventPointer(e: ScreenEvent): ScreenEventPointer {
	if (isTouchDevice) {
		if (isInstanceOf(e, 'TouchEvent')) {
			let changedTouches = (e as any).changedTouches as any
			let touch = changedTouches.item(0) as any
			let touchType = touch.touchType as any
			switch (touchType) {
			case 'direct':
				return 'finger'
			case 'stylus':
				return 'pen'
			default:
				return 'unknown'
			}
		} else if (e instanceof PointerEvent) {
			switch (e.pointerType) {
			case 'mouse':
				return 'mouse'
			case 'touch':
				return 'finger'
			case 'pen':
				return 'pen'
			default:
				return 'unknown'
			}
		} else if (e instanceof MouseEvent) {
			return 'mouse'
		} else {
			return 'unknown'
		}
	} else {
		return (window as any).emulatedPointer
	}
}

export function screenEventDescription(e: ScreenEvent): ScreenEventDescription {
	/*
	Pointer and kind, together with isTouchDevice and emulatedPointer, determine
	*/
	return {
		pointer: screenEventPointer(e),
		kind: screenEventType(e),
		location: screenEventVertex(e),
		timeStamp: e.timeStamp
	}
}

function pointerEventNameForConstructor(pointer: ScreenEventPointer, type: ScreenEventType): string {
	switch (pointer + type) {
	case 'mousedown':
		return 'mousedown'
	case 'mousemove':
		return 'mousemove'
	case 'mouseup':
		return 'mouseup'
	case 'fingerdown':
		return 'touchstart'
	case 'fingermove':
		return 'touchmove'
	case 'fingerup':
		return 'touchend'
	case 'pendown':
		return 'touchstart'
	case 'penmove':
		return 'touchmove'
	case 'penup':
		return 'touchend'
	default:
		return 'unknown'
	}
}

export function triggerEvent(target: Mobject, pointer: ScreenEventPointer, type: ScreenEventType, location: vertex) {
	var e: Event
	let options = {
		view: window,
		clientX: location[0],
		clientY: location[1]
	}

	var touch: Touch

	if (isTouchDevice) {
		switch (pointer + type) {
		case 'mousedown':
			e = new MouseEvent('mousedown', options)
			break
		case 'mousemove':
			e = new MouseEvent('mousemove', options)
			break
		case 'mouseup':
			options['pointerType'] = 'mouse'
			e = new PointerEvent('pointerup', options)
			break
		case 'fingerdown':
			touch = new Touch({
				identifier: Date.now(),
				target: target.view.div,
				clientX: location[0],
				clientY: location[1],
				force: 0.75,
				touchType: 'direct'
			})
			e = new TouchEvent('touchstart', {
				bubbles: true,
				cancelable: true,
				touches: [touch],
				targetTouches: [touch],
				changedTouches: [touch]
			})
			break
		case 'fingermove':
			touch = new Touch({
				identifier: Date.now(),
				target: target.view.div,
				clientX: location[0],
				clientY: location[1],
				force: 0.75,
				touchType: 'direct'
			})
			e = new TouchEvent('touchmove', {
				bubbles: true,
				cancelable: true,
				touches: [touch],
				targetTouches: [touch],
				changedTouches: [touch]
			})
			break
		case 'fingerup':
			options['pointerType'] = 'touch'
			e = new PointerEvent('pointerup', options)
			break
		case 'pendown':
			touch = new Touch({
				identifier: Date.now(),
				target: target.view.div,
				clientX: location[0],
				clientY: location[1],
				force: 0.75,
				touchType: 'stylus'
			})
			e = new TouchEvent('touchstart', {
				bubbles: true,
				cancelable: true,
				touches: [touch],
				targetTouches: [touch],
				changedTouches: [touch]
			})
			break
		case 'penmove':
			touch = new Touch({
				identifier: Date.now(),
				target: target.view.div,
				clientX: location[0],
				clientY: location[1],
				force: 0.75,
				touchType: 'stylus'
			})
			e = new TouchEvent('touchmove', {
				bubbles: true,
				cancelable: true,
				touches: [touch],
				targetTouches: [touch],
				changedTouches: [touch]
			})
			break
		case 'penup':
			options['pointerType'] = 'pen'
			e = new PointerEvent('pointerup', options)
			break
		default:
			return 'unknown'
		}
	} else {
		let name = pointerEventNameForConstructor(pointer, type)
		if (type == 'up') {
			options['type'] = 'pointerup'
			options['pointerType'] = 'mouse'
			e = new PointerEvent(name, options)
		} else {
			e = new MouseEvent(name, options)
		}
	}

	target.view.div.dispatchEvent(e)
}





/*
The following functions handle adding and removing event listeners,
including the confusion between touch, mouse and pointer events.
*/

export function addPointerDown(element: HTMLElement | SVGElement, method: (Event) => void) {
	element.addEventListener('touchstart', method, { capture: true })
	element.addEventListener('mousedown', method, { capture: true })
}

export function removePointerDown(element: HTMLElement | SVGElement, method: (Event) => void) {
	element.removeEventListener('touchstart', method, { capture: true })
	element.removeEventListener('mousedown', method, { capture: true })
}

export function addPointerMove(element: HTMLElement | SVGElement, method: (Event) => void) {
	element.addEventListener('touchmove', method, { capture: true })
	element.addEventListener('mousemove', method, { capture: true })
}

export function removePointerMove(element: HTMLElement | SVGElement, method: (Event) => void) {
	element.removeEventListener('touchmove', method, { capture: true })
	element.removeEventListener('mousemove', method, { capture: true })
}

export function addPointerUp(element: HTMLElement | SVGElement, method: (Event) => void) {
	element.addEventListener('touchend', method, { capture: true })
	element.addEventListener('mouseup', method, { capture: true })
	element.addEventListener('pointerup', method, { capture: true })
}

export function removePointerUp(element: HTMLElement | SVGElement, method: (Event) => void) {
	element.removeEventListener('touchend', method, { capture: true })
	element.removeEventListener('mouseup', method, { capture: true })
	element.removeEventListener('pointerup', method, { capture: true })
}
