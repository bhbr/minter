
import { Sensor, EventHandler } from '../Sensor.js'
import { Mobject } from '../../mobjects/Mobject.js'
import { screenEventPointer, screenEventType, screenEventVertex, screenEventDescription, addPointerDown, addPointerMove, addPointerUp } from './functions.js'
import { ScreenEvent, ScreenEventPointer, ScreenEventType } from './types.js'
import { vertex, Transform } from '@bhbr/affr2'
import { isTouchDevice, MAX_TAP_DELAY, MERE_TAP_DELAY, LONG_PRESS_DURATION } from '../../constants.js'
import { log, logString } from '../../functions/logging.js'
import { getPaper } from '../../paper/getPaper.js'
import { getSidebar } from '../../sidebar/getSidebar.js'
import { isInstanceOf } from '@bhbr/upper-class'

export class ScreenSensor extends Sensor {
	
	eventPointer?: ScreenEventPointer
	eventStartLocation?: vertex
	eventHistory: Array<ScreenEvent>

	resetPointerTimeoutID?: number
	deleteHistoryTimeoutID?: number
	longPressTimeoutID?: number
	mereTapTimeoutID?: number

	defaults(): object {
		return {
			eventDevice: null,
			eventStartLocation: null,
			eventHistory: [],
			resetPointerTimeoutID: null,
			deleteHistoryTimeoutID: null,
			longPressTimeoutID: null,
			mereTapTimeoutID: null
		}
	}

	mutabilities(): object {
		return { }
	}

	setup() {
		addPointerDown(this.mobject.view.div, this.capturedOnPointerDown.bind(this))
		addPointerMove(this.mobject.view.div, this.capturedOnPointerMove.bind(this))
		addPointerUp(this.mobject.view.div, this.capturedOnPointerUp.bind(this))

		this.setupScreenMethods()
	}

	setupScreenMethods() {
		this.eventMethods['default'] = {
			onPointerDown: this.onPointerDown.bind(this),
			onPointerMove: this.onPointerMove.bind(this),
			onPointerUp: this.onPointerUp.bind(this),
			onTap: this.onTap.bind(this),
			onMereTap: this.onMereTap.bind(this),
			onDoubleTap: this.onDoubleTap.bind(this),
			onLongPress: this.onLongPress.bind(this),
			onTouchDown: this.onTouchDown.bind(this),
			onTouchMove: this.onTouchMove.bind(this),
			onTouchUp: this.onTouchUp.bind(this),
			onTouchTap: this.onTouchTap.bind(this),
			onMereTouchTap: this.onMereTouchTap.bind(this),
			onDoubleTouchTap: this.onDoubleTouchTap.bind(this),
			onLongTouchDown: this.onLongTouchDown.bind(this),
			onPenDown: this.onPenDown.bind(this),
			onPenMove: this.onPenMove.bind(this),
			onPenUp: this.onPenUp.bind(this),
			onPenTap: this.onPenTap.bind(this),
			onMerePenTap: this.onMerePenTap.bind(this),
			onDoublePenTap: this.onDoublePenTap.bind(this),
			onLongPenDown: this.onLongPenDown.bind(this),
			onMouseDown: this.onMouseDown.bind(this),
			onMouseMove: this.onMouseMove.bind(this),
			onMouseUp: this.onMouseUp.bind(this),
			onMouseClick: this.onMouseClick.bind(this),
			onMereMouseClick: this.onMereMouseClick.bind(this),
			onDoubleMouseClick: this.onDoubleMouseClick.bind(this),
			onLongMouseDown: this.onLongMouseDown.bind(this)
		}
	}
	/*
	Finding the event target

	Depending on the eventHandler:

	- 'below': mobject is transparent (via CSS), the sibling mobject
	          underneath or the parent should handle the event
	          Example: TwoPointCircle in a Construction
	- 'auto':  don't interfere with event propagation at all
	          Example: CindyCanvas

	Otherwise the event is captured by the topmost view (paper or sidebar),
	the automatic propagation is stopped and the event is passed onto the
	eventTarget as determined by the declared eventHandlers in the
	chain of possible event targets.
	The event target is the lowest mobject willing to handle it and that
	is not underneath a mobject that wants its parent to handle it.

	- 'parent': the parent should handle it
	- 'self':   handle it if no child wants to handle it and if no parent wants
	           its parent to handle it
	*/

	eventTargetMobject(e: ScreenEvent): Mobject | null {
	/*
	Find the lowest Mobject willing and allowed to handle the event
	General rule: the event is handled by the lowest submob that can handle it
	and that is not underneath a mobject that wants its parent to handle it.
	If the event policies end in a loop, no one handles it.
	*/
		var t: Element = e.target as Element
		if (t == this.mobject.view.div) {
			return this.mobject
		}
		let targetMobChain = this.eventTargetMobjectChain(e) // defined below
		var m: any
		while (targetMobChain.length > 0) {
			m = targetMobChain.pop()
			if (m === undefined) { return this.mobject }
			if (m.screenSensor.eventHandler == 'parent') {
				continue
			}
			if ((m.screenSensor.eventHandler == 'self' || m.screenSensor.eventHandler == 'auto')) {
				return m
			}
		}
		// if all of this fails, this mob must handle the event itself
		return this.mobject
	}

	eventTargetMobjectChain(e: ScreenEvent): Array<Mobject> {
	// Collect the chain of corresponding target mobjects (highest to lowest)
		let targetDivChain = this.eventTargetDivChain(e) // defined below
		let targetMobChain: Array<Mobject> = []
		for (var div of targetDivChain.values()) {
			try {
				let m: any = div['view'].mobject
				let mob: Mobject = m as Mobject
				// only consider targets above the first mobject
				// with 'parent'
				targetMobChain.push(mob)
			} catch {
				continue
			}
		}
		return targetMobChain
	}

	eventTargetDivChain(e: ScreenEvent): Array<Element> {
	// Collect the chain of target views (highest to lowest)
		var t: Element = e.target as Element
		if (t.tagName == 'path') { t = t.parentElement.parentElement }
		// the mob whose view contains the svg element containing the path
		if (t.tagName == 'svg') { t = t.parentElement } //.parentElement }
		// we hit an svg outside its path (but inside its bounding box),
		// so ignore the corresponding mob and pass the event on to its parent

		let targetDivChain: Array<Element> = [t]
		while (t != undefined && t != this.mobject.view.div) {
			t = t.parentElement
			targetDivChain.push(t)
		}
		return targetDivChain.reverse()
	}

	/*
	Captured event methods
	*/

	capturedOnPointerDown(e: ScreenEvent) {
		this.eventStartLocation = this.localEventVertex(e)
		if (this.eventStartTime == 0) {
			this.eventStartTime = e.timeStamp
		}
		let target = this.eventTargetMobject(e)
		this.eventTarget = target
		if (target == null) { return }
		if (target.screenSensor.eventHandler == 'auto') { return }
		e.stopPropagation()
		if (this.eventTarget.preventDefault) {
			e.preventDefault()
		}

		this.clearResetPointer()
		this.clearDeleteHistoryTimeout()
		this.decideEventAction(e)
	}

	capturedOnPointerMove(e: ScreenEvent) {
		//log(`${e.constructor.name} ${screenEventDescription(e)}`)
		let target = this.eventTarget
		if (target == null || this.eventPointer == null) { return }
		if (target.screenSensor.eventHandler == 'auto') { return }
		e.stopPropagation()
		if (this.eventTarget.preventDefault) {
			e.preventDefault()
		}
		switch (this.eventPointer) {
		case 'finger':
			target.screenSensor.callEventMethod('onTouchMove', e)
			break
		case 'pen':
			target.screenSensor.callEventMethod('onPenMove', e)
			break
		case 'mouse':
			target.screenSensor.callEventMethod('onMouseMove', e)
			break
		default:
			throw `Unknown pointer device ${this.eventPointer}`
		}
	}

	capturedOnPointerUp(e: ScreenEvent) {
		let target = this.eventTarget
		if (target.screenSensor.eventHandler == 'auto') { return }
		e.stopPropagation()
		if (this.eventTarget.preventDefault) {
			e.preventDefault()
		}

		this.decideEventAction(e)

		this.eventStartLocation = null
		if (this.deleteHistoryTimeoutID != null) { return }
		this.deleteHistoryTimeoutID = window.setTimeout(
			this.deleteEventHistory.bind(this), 1000
		)
	}

	decideEventAction(e: ScreenEvent) {
		let pointer = screenEventPointer(e)
		let type = screenEventType(e)
		this.eventPointer = this.eventPointer ?? (window as any).emulatedPointer ?? pointer
	
		if (pointer == 'pen' && type == 'down') {
			this.eventTarget.screenSensor.rawOnPenDown(e)
		} else if (pointer == 'pen' && type == 'up') {
			this.eventTarget.screenSensor.rawOnPenUp(e)
			this.resetPointer()
		} else if (pointer == 'finger' && type == 'down') {
			this.eventTarget.screenSensor.rawOnTouchDown(e)
		} else if (pointer == 'finger' && type == 'up') {
			this.eventTarget.screenSensor.rawOnTouchUp(e)
			this.resetPointer()
		} else if (pointer == 'mouse' && type == 'down') {
			this.eventTarget.screenSensor.rawOnMouseDown(e)
		} else if (pointer == 'mouse' && type == 'up') {
			this.eventTarget.screenSensor.rawOnMouseUp(e)
			this.resetPointer()
		}
		this.eventTarget.screenSensor.registerScreenEvent(e)

	}

	resetPointer() {
		this.eventPointer = null
		this.resetPointerTimeoutID = null
	}

	clearResetPointer() {
		window.clearTimeout(this.resetPointerTimeoutID)
		this.resetPointerTimeoutID = null
	}

	registerScreenEvent(e: ScreenEvent) {
		this.eventHistory.push(e)
	}

	rawOnTouchDown(e: ScreenEvent) {
		this.longPressTimeoutID = window.setTimeout(this.callEventMethod.bind(this, 'onLongTouchDown', e), LONG_PRESS_DURATION)
		this.callEventMethod('onTouchDown', e)
	}

	rawOnTouchUp(e: ScreenEvent) {
		if (this.eventHistory.length > 0) {
			let e1 = this.eventHistory[this.eventHistory.length - 1]
			if (e.timeStamp - e1.timeStamp < MAX_TAP_DELAY) {
				this.clearMereTapTimeout()
				this.callEventMethod('onTouchTap', e)
				this.mereTapTimeoutID = window.setTimeout(function() {
					this.mereTapTimeoutID = null
					if (this.eventHistory.length == 2) {
						this.callEventMethod('onMereTouchTap', e)
					}
				}.bind(this), MERE_TAP_DELAY)
				if (this.eventHistory.length == 3) {
					let e2 = this.eventHistory[this.eventHistory.length - 2]
					let e3 = this.eventHistory[this.eventHistory.length - 3]
					if (e1.timeStamp - e2.timeStamp < MAX_TAP_DELAY && e2.timeStamp - e3.timeStamp < MAX_TAP_DELAY) {
						this.callEventMethod('onDoubleTouchTap', e)
					}
				}
			}
		}
		this.clearLongPressTimeout()
		this.callEventMethod('onTouchUp', e)
	}

	rawOnPenDown(e: ScreenEvent) {
		this.longPressTimeoutID = window.setTimeout(this.callEventMethod.bind(this, 'onLongPenDown', e), LONG_PRESS_DURATION)
		this.callEventMethod('onPenDown', e)
	}

	rawOnPenUp(e: ScreenEvent) {
		let e1 = this.eventHistory[this.eventHistory.length - 1]
		if (e.timeStamp - e1.timeStamp < MAX_TAP_DELAY) {
			this.callEventMethod('onPenTap', e)
			this.mereTapTimeoutID = window.setTimeout(function() {
				this.mereTapTimeoutID = null
				if (this.eventHistory.length == 2) {
					this.callEventMethod('onMerePenTap', e)
				}
			}.bind(this), MERE_TAP_DELAY)
			if (this.eventHistory.length == 3) {
				let e2 = this.eventHistory[this.eventHistory.length - 2]
				let e3 = this.eventHistory[this.eventHistory.length - 3]
				if (e1.timeStamp - e2.timeStamp < MAX_TAP_DELAY && e2.timeStamp - e3.timeStamp < MAX_TAP_DELAY) {
					this.callEventMethod('onDoublePenTap', e)
				}
			}
		}
		this.clearLongPressTimeout()
		this.callEventMethod('onPenUp', e)
	}

	rawOnMouseDown(e: ScreenEvent) {
		this.longPressTimeoutID = window.setTimeout(this.callEventMethod.bind(this, 'onLongMouseDown', e), LONG_PRESS_DURATION)
		this.callEventMethod('onMouseDown', e)
	}

	rawOnMouseUp(e: ScreenEvent) {
		let e1 = this.eventHistory[this.eventHistory.length - 1]
		if (e.timeStamp - e1.timeStamp < MAX_TAP_DELAY) {
			this.callEventMethod('onMouseClick', e)
			this.mereTapTimeoutID = window.setTimeout(function() {
				this.mereTapTimeoutID = null
				if (this.eventHistory.length == 2) {
					this.callEventMethod('onMereMouseClick', e)
				}
			}.bind(this), MERE_TAP_DELAY)
			if (this.eventHistory.length == 3) {
				let e2 = this.eventHistory[this.eventHistory.length - 2]
				let e3 = this.eventHistory[this.eventHistory.length - 3]
				if (e1.timeStamp - e2.timeStamp < MAX_TAP_DELAY && e2.timeStamp - e3.timeStamp < MAX_TAP_DELAY) {
					this.callEventMethod('onDoubleMouseClick', e)
				}
			}
		}
		this.clearLongPressTimeout()
		this.callEventMethod('onMouseUp', e)
	}

	// Local coordinates for use in custom event methods

	localEventVertex(e: ScreenEvent): vertex {
	/*
	eventVertex(e) gives the coordinates in the topmost
	mobject's frame (paper or sidebar). This method here
	finds them in the mobject's local frame.
	*/
		let p: vertex = screenEventVertex(e)
		var rt: Transform
		try {
			rt = this.mobject.view.frame.relativeTransform(getPaper().frame)
		} catch {
			rt = this.mobject.view.frame.relativeTransform(getSidebar().frame)
		}
		let q = rt.inverse().appliedTo(p)
		return q
	}


	// Cleanup methods

	deleteEventHistory() {
		this.eventHistory = []
		this.eventTarget = null
		this.deleteHistoryTimeoutID = null
	}

	clearDeleteHistoryTimeout() {
		if (this.deleteHistoryTimeoutID) {
			window.clearTimeout(this.deleteHistoryTimeoutID)
			this.deleteHistoryTimeoutID = null
		}
	}

	clearMereTapTimeout() {
		if (this.mereTapTimeoutID) {
			window.clearTimeout(this.mereTapTimeoutID)
			this.mereTapTimeoutID = null
		}
	}

	clearLongPressTimeout() {
		if (this.longPressTimeoutID) {
			window.clearTimeout(this.longPressTimeoutID)
			this.longPressTimeoutID = null
		}
	}

	onPointerDown(e: ScreenEvent) { this.mobject.onPointerDown(e) }
	onPointerMove(e: ScreenEvent) { this.mobject.onPointerMove(e) }
	onPointerUp(e: ScreenEvent) { this.mobject.onPointerUp(e) }
	onTap(e: ScreenEvent) { this.mobject.onTap(e) }
	onMereTap(e: ScreenEvent) { this.mobject.onMereTap(e) }
	onDoubleTap(e: ScreenEvent) { this.mobject.onDoubleTap(e) }
	onLongPress(e: ScreenEvent) { this.mobject.onLongPress(e) }

	onTouchDown(e: ScreenEvent) { this.mobject.onTouchDown(e) }
	onTouchMove(e: ScreenEvent) { this.mobject.onTouchMove(e) }
	onTouchUp(e: ScreenEvent) { this.mobject.onTouchUp(e) }
	onTouchTap(e: ScreenEvent) { this.mobject.onTouchTap(e) }
	onMereTouchTap(e: ScreenEvent) { this.mobject.onMereTouchTap(e) }
	onDoubleTouchTap(e: ScreenEvent) { this.mobject.onDoubleTouchTap(e) }
	onLongTouchDown(e: ScreenEvent) { this.mobject.onLongTouchDown(e) }
	onPenDown(e: ScreenEvent) { this.mobject.onPenDown(e) }
	onPenMove(e: ScreenEvent) { this.mobject.onPenMove(e) }
	onPenUp(e: ScreenEvent) { this.mobject.onPenUp(e) }
	onPenTap(e: ScreenEvent) { this.mobject.onPenTap(e) }
	onMerePenTap(e: ScreenEvent) { this.mobject.onMerePenTap(e) }
	onDoublePenTap(e: ScreenEvent) { this.mobject.onDoublePenTap(e) }
	onLongPenDown(e: ScreenEvent) { this.mobject.onLongPenDown(e) }
	onMouseDown(e: ScreenEvent) { this.mobject.onMouseDown(e) }
	onMouseMove(e: ScreenEvent) { this.mobject.onMouseMove(e) }
	onMouseUp(e: ScreenEvent) { this.mobject.onMouseUp(e) }
	onMouseClick(e: ScreenEvent) { this.mobject.onMouseClick(e) }
	onMereMouseClick(e: ScreenEvent) { this.mobject.onMereMouseClick(e) }
	onDoubleMouseClick(e: ScreenEvent) { this.mobject.onDoubleMouseClick(e) }
	onLongMouseDown(e: ScreenEvent) { this.mobject.onLongMouseDown(e) }
	
}