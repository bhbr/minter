
import { SimpleButton } from './SimpleButton.js'
import { Playable } from './Playable.js'
import { Color } from '../views/Color.js'
import { ScreenEvent } from '../events/screen_events/types.js'
import { log } from '../functions/logging.js'

export class PlayButton extends SimpleButton {

	mobject: Playable

	defaults(): object {
		return {
			eventHandler: 'self',
			mobject: null,
			text: 'play',
			frameWidth: 40,
			frameHeight: 20,
			backgroundColor: Color.black(),
			color: Color.white()
		}
	}

	mutabilities(): object {
		return {
			screenEventHandler: 'never'
		}
	}

	action() {
		this.mobject.togglePlayState()
		this.toggleLabel()
	}

	toggleLabel() {
		this.update({
			text: (this.text == 'play') ? 'stop' : 'play'
		})
		
	}

}






















