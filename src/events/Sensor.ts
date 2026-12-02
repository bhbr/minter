
import { BetterObject } from '@bhbr/better-things'
import { Mobject } from '../mobjects/Mobject.js'

export type EventHandler = 'auto' | 'below' | 'self' | 'parent'
/*	
	'auto': don't interfere with event capturing, e.g. for CindyJS canvas
	
	'below': pass to mobject underneath (done via a CSS property), e. g. for the interior of a constructed circle
	
	'self': you are at the right address
	
	'parent': i. e. this disables the interactivity of the mobjects and of all its submobs
	
General rule: the event is handled by the lowest submob that can handle it and that is not underneath a mobject that wants its parent to handle it. If the event policies end in a loop, no one handles it
*/



export class Sensor extends BetterObject {
	
	mobject?: Mobject
	eventTarget?: Mobject
	eventStartTime: number
	eventHandler: EventHandler
	savedEventHandler?: EventHandler // for temporarily disabling a mobject

	mode: string
	eventMethods: Record<string, Record<string, (ScreenEvent) => void>>

	defaults(): object {
		return {
			mobject: null,
			eventTarget: null,
			eventStartTime: 0,
			eventHandler: 'parent',
			savedEventHandler: null,
			mode: 'default',
			eventMethods: {}
			
		}
	}

	/*
	Methods for temporarily disabling interactivity on a mobject
	(e. g. when dragging a CindyCanvas)
	*/
	disable() {
		if (this.isDisabled()) { return }
		this.savedEventHandler = this.eventHandler
		this.eventHandler = 'parent' // 'below'?
	}

	enable() {
		if (this.isEnabled()) { return }
		this.eventHandler = this.savedEventHandler
		this.savedEventHandler = null
	}

	isEnabled(): boolean {
		return (this.savedEventHandler === null)
	}

	isDisabled(): boolean {
		return !this.isEnabled()
	}

	callEventMethod(eventName: string, e: Event) {
		if (this.mode == 'blocked') { return }
		let methodDict = this.eventMethods[this.mode]
		if (!methodDict) { return }
		let method = methodDict[eventName]
		if (!method) { return }
		method(e)
	}

	setMode(newMode: string) {
		this.mode = newMode
	}

	resetMode() {
		this.setMode('default')
	}

	setup() {
		// implemented in subclasses
	}

	update(args: object = {}) {
		super.update(args)
		if (args['mobject'] !== undefined) {
			this.setup()
		}
	}

}