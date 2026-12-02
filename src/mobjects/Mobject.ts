
import { remove, clear } from '@bhbr/betray'
import { log } from '../functions/logging.js'
import { copy } from '@bhbr/copycat'
//import { addPointerDown, addPointerMove, addPointerUp } from '../events/screen_events/functions.js'
import { ScreenSensor } from '../events/screen_events/ScreenSensor.js'
import { screenEventVertex } from '../events/screen_events/functions.js'
import { ScreenEvent } from '../events/screen_events/types.js'
import { EventHandler } from '../events/Sensor.js'
import { vertex, vertexAdd, vertexSubtract, Transform } from '@bhbr/affr2'
import { BetterObject } from '@bhbr/better-things'
import { Color } from '../views/Color.js'
import { Dependency } from './Dependency.js'
import { Frame } from '../views/Frame.js'
import { View } from '../views/View.js'
import { Motor } from './Motor.js'
import { getPaper } from '../paper/getPaper.js'
import { UpdateCall, UpdateCalls } from './UpdateCall.js'
import { Linkable } from '../linkables/Linkable.js'

export class Mobject extends BetterObject {

	/*
	A mobject (math object) has a view with an underlying state and logic for drawing (View), animation (Motor) and user interaction (Sensor).
	*/

	//////////////////////////////////////////////////////////
	//                                                      //
	//                    INITIALIZATION                    //
	//                                                      //
	//////////////////////////////////////////////////////////

	/*
	Subclasses dot NOT get their own explicit constructor. The state is completely set by fullDefaults(). Any additional actions are performed afterwards in setup().
	
	Subclasses may also have quite a different setup than their superclass, and would otherwise have to undo a lot of the superclass's constructor setup. (E. g. a Circle's anchor should not be set, instead its midpoint should. A Circle's anchor acts like a computed property.)
	
	It also allows to control the setting of default state variables.
	*/

	constructor(args: object = {}) {
		/*
		A mobject is initialized by providing a dictionary (object) of parameters (args).
		*/
		super(args)
		this.setup()
		this.update()
		this.view.redraw()
	}

	defaults(): object {
		return {
			// hierarchy
			_parent: null,
			children: [], // i. e. submobjects

			view: new View(),
			motor: new Motor(),
			screenSensor: new ScreenSensor(),
			preventDefault: true,
			divComment: null,

			draggingEnabled: false,

			// dependencies
			dependencies: []
		}
	}

	mutabilities(): object {
		return {
			view: 'on_init',
			children: 'on_update' // never?
		}
	}

	setup() {
		this.view.mobject = this
		this.view.setup()
		this.motor.mobject = this
		this.screenSensor.mobject = this
		this.screenSensor.setup()
		this.setupDraggingMethods()

		// put into sensor setup?
		// addPointerDown(this.view.div, this.screenSensor.capturedOnPointerDown.bind(this.screenSensor))
		// addPointerMove(this.view.div, this.screenSensor.capturedOnPointerMove.bind(this.screenSensor))
		// addPointerUp(this.view.div, this.screenSensor.capturedOnPointerUp.bind(this.screenSensor))
		
	}

	setupDraggingMethods() {
		this.screenSensor.eventMethods['drag'] = {
			onPointerDown: this.startDragging.bind(this),
			onPointerMove: this.dragging.bind(this),
			onPointerUp: this.endDragging.bind(this),
			onTouchDown: this.startDragging.bind(this),
			onTouchMove: this.dragging.bind(this),
			onTouchUp: this.endDragging.bind(this),
			onPenDown: this.startDragging.bind(this),
			onPenMove: this.dragging.bind(this),
			onPenUp: this.endDragging.bind(this),
			onMouseDown: this.startDragging.bind(this),
			onMouseMove: this.dragging.bind(this),
			onMouseUp: this.endDragging.bind(this)
		}
	}


	//////////////////////////////////////////////////////////
	//                                                      //
	//                    VIEW AND STYLE                    //
	//                                                      //
	//////////////////////////////////////////////////////////

	view: View
	divComment: string | null

	//////////// Aliases ////////////

	get anchor(): vertex { return this.view?.anchor ?? [0, 0] }
	set anchor(newValue: vertex) {
		if (!this.view) { return }
		this.view.anchor = newValue
	}

	get transform(): Transform { return this.view?.transform ?? Transform.identity() }
	set transform(newValue: Transform) {
		if (!this.view) { return }
		this.view.transform = newValue
	}

	get transformAngle(): number { return this.view?.transform.angle ?? 0 }
	set transformAngle(newValue: number) {
		if (!this.view) { return }
		this.view.transform.angle = newValue
	}

	get frame(): Frame { return this.view.frame }
	set frame(newValue: Frame) { this.view.frame = newValue }
	get frameWidth(): number { return this.frame.width }
	set frameWidth(newValue: number) { this.frame.width = newValue }
	get frameHeight(): number { return this.frame.height ?? 0 }
	set frameHeight(newValue: number) { this.frame.height = newValue }
	frameCenter(): vertex { return this.frame.center() }

	get visible(): boolean { return this.view.visible }
	set visible(newValue: boolean) { this.view.visible = newValue }
	get opacity(): number { return this.view.opacity }
	set opacity(newValue: number) { this.view.opacity = newValue }
	get backgroundColor(): Color { return this.view.backgroundColor }
	set backgroundColor(newValue: Color) { this.view.backgroundColor = newValue }
	get borderColor(): Color { return this.view.borderColor }
	set borderColor(newValue: Color) { this.view.borderColor = newValue }
	get borderWidth(): number { return this.view.borderWidth }
	set borderWidth(newValue: number) { this.view.borderWidth = newValue }
	get drawBorder(): boolean { return this.view.drawBorder }
	set drawBorder(newValue: boolean) { this.view.drawBorder = newValue }
	get drawShadow(): boolean { return this.view.drawShadow }
	set drawShadow(newValue: boolean) { this.view.drawShadow = newValue }
	get borderRadius(): number { return this.view.borderRadius }
	set borderRadius(newValue: number) { this.view.borderRadius = newValue }

	redraw() { this.view.redraw() }

	//////////// Showing and hiding ////////////

	hideShadow() { this.view.hideShadow() }
	showShadow() { this.view.showShadow() }

	showDependents() {
		for (let depmob of this.allDependents()) {
			depmob.view.show()
		}
	}

	hideDependents() {
		for (let depmob of this.allDependents()) {
			depmob.view.hide()
		}
	}

	show() { this.view.show() }
	hide() { this.view.hide() }

	//////////////////////////////////////////////////////////
	//                                                      //
	//                       ANIMATION                      //
	//                                                      //
	//////////////////////////////////////////////////////////

	motor: Motor

	animate(args: object = {}, seconds: number, showShadow: boolean = false, completionHandler: Function = () => {}) {
		this.motor.animate(args, seconds, showShadow, completionHandler)
	}


	//////////////////////////////////////////////////////////
	//                                                      //
	//                       HIERARCHY                      //
	//                                                      //
	//////////////////////////////////////////////////////////


	protected _parent?: Mobject // == superMobject
	children: Array<Mobject> // ==  submobjects == submobs

	/*
	Actually we want to hide some more housekeeping code
	behind setting this.parent bc parent and child
	reference each other, and probably the views need
	to be updated.
	*/
	get parent(): Mobject { return this._parent }
	set parent(newValue: Mobject) {
		try {
			// there might already be a parent
			this.parent.remove(this)
		} catch { }
		this._parent = newValue
		if (newValue === undefined || newValue == null) {
			return
		}
		newValue.add(this)
	}

	ancestors(): Array<Mobject> {
		let ret: Array<Mobject> = []
		let p = this.parent
		if (p === undefined || p === null) {
			return ret
		}
		while (p != null) {
			ret.push(p)
			p = p.parent
		}
		return ret
	}

	descendsFrom(mob: Mobject): boolean {
		return this.ancestors().includes(mob)
	}

	isDescendentFrom(mob: Mobject): boolean {
		return mob.descendsFrom(this)
	}

	//////////// Aliases ////////////
	get superMobject(): this { return this.parent as this }
	set superMobject(newValue: this) { this.parent = newValue }
	get submobjects(): Array<Mobject> { return this.children }
	set submobjects(newValue: Array<Mobject>) { this.update({ children: newValue }) }
	get submobs(): Array<Mobject> { return this.submobjects }
	set submobs(newValue: Array<Mobject>) { this.update({ submobs: newValue }) }

	add(submob: Mobject) {
		// Set this as the submob's parent
		if (submob.parent != this) {
			if (submob.parent !== null && submob.parent !== undefined) {
				submob.parent.remove(submob)
			}
			submob.parent = this
			submob.parent.frame = this.frame
		}
		// Add submob to the children
		if (this.children === undefined || this.children === null) {
			throw `Please add submob ${submob.constructor.name} to ${this.constructor.name} later, in setup()`
		} else if (!this.children.includes(submob)) {
			this.children.push(submob)
		}
		// Add its view to this view and redraw
		this.view.add(submob.view)
		submob.view.redraw()
	}

	insertRelativeTo(newChild: Mobject, child: Mobject, shift: number) {
		if (newChild.parent == this) {
			this.remove(newChild)
		}
		let i = this.children.indexOf(child)
		if (i == -1) {
			console.error(`${this.constructor.name} does not have ${child.constructor.name} as a child`)
			return
		}
		if (i + shift >= this.children.length) {
			this.add(newChild)
			return
		}
		let shiftedChild = this.children[i + shift]
		this.children.splice(i + shift, 0, newChild)
		this.view.insertBehind(newChild.view, shiftedChild.view)
	}

	insertBehind(newChild: Mobject, child: Mobject) {
		this.insertRelativeTo(newChild, child, 0)
	}

	insertBefore(newChild: Mobject, child: Mobject) {
		this.insertRelativeTo(newChild, child, 1)
	}

	remove(child: Mobject) {
	// Remove from the array of children (with an imported helper method)
		remove(this.children, child)
		child.parent = null
		child.view.div.remove()
	}

	removeAllChildren() {
		while (this.children.length > 0) {
			let child = this.children.pop()
			child.parent = null
			child.view.div.remove()
		}
	}

	moveToTop(newChild: Mobject) {
	/*
	Put this submob in front of every other sibling,
	so that it will obstruct them and catch screen events
	*/
		if (newChild.parent === this) {
			this.remove(newChild)
		}
		this.add(newChild)
	}

	moveToBack(newChild: Mobject) {
		if (newChild.parent !== this) { this.add(newChild) }
		if (this.children.length < 2) { return }
		this.insertBehind(newChild, this.children[0])
	}


	//////////////////////////////////////////////////////////
	//                                                      //
	//                     DEPENDENCIES                     //
	//                                                      //
	//////////////////////////////////////////////////////////

	dependencies: Array<Dependency>

	dependents(): Array<Mobject> {
	// All mobjects that depend directly on this
		let dep: Array<Mobject> = []
		for (let d of this.dependencies) {
			dep.push(d.target)
		}
		return dep
	}

	allDependents(): Array<Mobject> {
	// All mobjects that depend either directly or indirectly on this
		let dep: Array<Mobject> = this.dependents()
		for (let mob of dep) {
			dep.push(...mob.allDependents())
		}
		return dep
	}

	dependsOn(otherMobject: Mobject): boolean {
		return otherMobject.allDependents().includes(this)
	}

	addDependency(outputName: string | null, target: Mobject, inputName: string | null, kind: 'value' | 'action' = 'value', refresh: boolean = true) {
		if (this.dependsOn(target)) {
			throw 'Circular dependency!'
		}
		let dep = new Dependency({
			source: this,
			outputName: outputName,
			target: target,
			inputName: inputName,
			kind: kind
		})
		this.dependencies.push(dep)
		if (refresh) {
			let dict = {}
			if (typeof this[outputName] === 'function') {
				dict[inputName] = this[outputName]()
			} else {
				dict[inputName] = this[outputName]
			}
			target.update(dict)
		}
	}

	removeDependency(dep: Dependency) {
		remove(this.dependencies, dep)
	}

	removeAllDependents() {
		clear(this.dependencies)
	}

	getDependency(outputName: string | null, target: Mobject, inputName: string | null): Dependency | null {
		for (let dep of this.dependencies) {
			if (dep.outputName == outputName && dep.target == target && dep.inputName == inputName) {
				return dep
			}
		}
		return null
	}

	removeDependencyBetween(outputName: string | null, target: Mobject, inputName: string | null) {
		let dep = this.getDependency(outputName, target, inputName)
		if (dep) { this.removeDependency(dep) }
	}

	addDependent(target: Mobject) {
	/*
	No properties given. Simply, if this mobject updates,
	update the target mobject as well.
	*/
		this.addDependency(null, target, null)
	}

	//////////// Update methods ////////////

	synchronizeUpdateArguments(args: object = {}): object {
		let syncedArgs: object = copy(args)
		let a = args['anchor']
		if (a !== undefined) {
			let t = args['transform'] ?? this.view?.frame.transform ?? Transform.identity()
			t.anchor = a
			syncedArgs['transform'] = t
			delete syncedArgs['anchor']
		}
		return syncedArgs
	}

	update(args: object = {}, redraw: boolean = true) {
		super.update(args)

		// TODO: move to CindyCanvas
		if (this.view != null) {
			this.view.div.setAttribute('screen-event-handler', this.eventHandler)
			if (this.eventHandler == 'below') {
				this.view.div.style['pointer-events'] = 'none'
			} else {
				this.view.div.style['pointer-events'] = 'auto'
			}
		}
	
		if (this.divComment !== null) {
			this.view.div.setAttribute('comment', this.divComment)
		}

		this.updateDependents()
		if (redraw) { this.view.redraw() }

	}

	batchUpdate(batchArgs: Record<string, Array<any>>, redraw: boolean = true) {
		var length: number = undefined
		for (let value of Object.values(batchArgs)) {
			if (length === undefined) {
				length = value.length
				continue
			}
			if (value.length != length) {
				throw 'Argument arrays in batch update must have the same length'
			}
		}
		for (let i = 0; i < length; i++) {
			var args = {}
			for (let key of Object.keys(batchArgs)) {
				args[key] = batchArgs[key][i]
			}
			this.update(args, redraw)
		}
	}

	getUpdateCalls(onlyValues: boolean = false): UpdateCalls {
		let ret = new UpdateCalls()
		for (let dep of this.dependencies) {
			if (onlyValues && dep.kind == 'action') { continue }
			let dict = {}
			if (typeof this[dep.outputName] == 'function') {
				dict[dep.inputName] = this[dep.outputName].bind(this)
			} else {
				dict[dep.inputName] = this[dep.outputName]
			}
			let updateCall = new UpdateCall(dep.target, dict)
			ret.includeCall(updateCall)
			ret.includeCalls(dep.target.getUpdateCalls())
		}
		return ret
	}

	updateDependents(onlyValues: boolean = false) {
		let calls = this.getUpdateCalls(onlyValues)
		calls.call()
	}


	//////////////////////////////////////////////////////////
	//                                                      //
	//                     INTERACTIVITY                    //
	//                                                      //
	//////////////////////////////////////////////////////////

	screenSensor: ScreenSensor
	preventDefault: boolean
	dragAnchorStart?: vertex

	disable() { this.screenSensor.disable() }
	enable() { this.screenSensor.enable() }

	disableSubmobs() {
		for (let submob of this.submobs) {
			submob.disable()
			submob.disableSubmobs()
		}
	}

	enableSubmobs() {
		for (let submob of this.submobs) {
			submob.enable()
			submob.enableSubmobs()
		}
	}

	get eventHandler(): EventHandler { return this.screenSensor.eventHandler }
	set eventHandler(newValue: EventHandler) { this.screenSensor.eventHandler = newValue }


	/*
	The following empty methods need to be declared here
	so we can manipulate and override them later.
	*/

	onPointerDown(e: ScreenEvent) { }
	onPointerMove(e: ScreenEvent) { }
	onPointerUp(e: ScreenEvent) { }
	onTap(e: ScreenEvent) { }
	onMereTap(e: ScreenEvent) { }
	onDoubleTap(e: ScreenEvent) { }
	onLongPress(e: ScreenEvent) { }

	onTouchDown(e: ScreenEvent) { this.onPointerDown(e) }
	onTouchMove(e: ScreenEvent) { this.onPointerMove(e) }
	onTouchUp(e: ScreenEvent) { this.onPointerUp(e) }
	onTouchTap(e: ScreenEvent) { this.onTap(e) }
	onMereTouchTap(e: ScreenEvent) { this.onMereTap(e) }
	onDoubleTouchTap(e: ScreenEvent) { this.onDoubleTap(e) }
	onLongTouchDown(e: ScreenEvent) { this.onLongPress(e) }
	onPenDown(e: ScreenEvent) { this.onPointerDown(e) }
	onPenMove(e: ScreenEvent) { this.onPointerMove(e) }
	onPenUp(e: ScreenEvent) { this.onPointerUp(e) }
	onPenTap(e: ScreenEvent) { this.onTap(e) }
	onMerePenTap(e: ScreenEvent) { this.onMereTap(e) }
	onDoublePenTap(e: ScreenEvent) { this.onDoubleTap(e) }
	onLongPenDown(e: ScreenEvent) { this.onLongPress(e) }
	onMouseDown(e: ScreenEvent) { this.onPointerDown(e) }
	onMouseMove(e: ScreenEvent) { this.onPointerMove(e) }
	onMouseUp(e: ScreenEvent) { this.onPointerUp(e) }
	onMouseClick(e: ScreenEvent) { this.onTap(e) }
	onMereMouseClick(e: ScreenEvent) { this.onMereTap(e) }
	onDoubleMouseClick(e: ScreenEvent) { this.onDoubleTap(e) }
	onLongMouseDown(e: ScreenEvent) { this.onLongPress(e) }

	onPointerOut(e: ScreenEvent) { }

	draggingEnabled: boolean

	setDragging(flag: boolean) {
		if (flag) {
			if (this.draggingEnabled) { return }
			this.screenSensor.setMode('drag')
		} else {
			if (!this.draggingEnabled) { return }
			this.screenSensor.resetMode()
		}
		this.draggingEnabled = flag
	}

	startDragging(e: ScreenEvent) {
		this.dragAnchorStart = vertexSubtract(this.view.frame.anchor, screenEventVertex(e))
		this.hideShadow()
		this.parent.update()
	}

	dragging(e: ScreenEvent) {
		if (this.dragAnchorStart == null) { return }
		this.update({
			anchor: vertexAdd(screenEventVertex(e), this.dragAnchorStart)
		})
		this.redraw() // fixes dragging bug
	}

	endDragging(e: ScreenEvent) {
		this.dragAnchorStart = null
		this.showShadow()
	}

	focus() {
		getPaper().focusOn(this)
	}

	blur() {
		getPaper().blurFocusedChild()
	}

}



























