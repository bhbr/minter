
import { vertex } from '@bhbr/affr2'

export type ScreenEvent = MouseEvent | TouchEvent
// this includes PointerEvent (subclass of MouseEvent)
export type ScreenEventPointer = 'mouse' | 'finger' | 'pen' | 'unknown'
export type ScreenEventType = 'down' | 'move' | 'up' | 'cancel' | 'unknown'

export type ScreenEventDescription = {
	pointer: ScreenEventPointer
	kind: ScreenEventType
	location: vertex
	timeStamp: number
}