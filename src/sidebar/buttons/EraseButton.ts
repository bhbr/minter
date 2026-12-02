
import { SidebarButton } from './SidebarButton.js'
import { Color } from '../../views/Color.js'
import { ScreenEvent } from '../../events/screen_events/types.js'
import { ImageView } from '../../views/ImageView.js'
import { log } from '../../functions/logging.js'

export class EraseButton extends SidebarButton {
	
	defaults(): object {
		return {
			baseColor: Color.red().darken(0.3),
			messageKey: 'erase',
			iconLocation: '../../minter/assets',
			selectMessages: [
				{ 'erase': true },
				{ 'restart': false }
			],
			deselectMessages: [
				{ 'erase': false },
				{ 'restart': true }
			],
			iconSize: 30
		}
	}

	setup() {
		super.setup()
		this.innerCircle.update({
			fillColor: Color.red().darken(0.5)
		})
		this.label.update({
			backgroundColor: this.innerCircle.fillColor
		})
	}

	commonButtonTap() {
		if (this.selectedIndex == 1) {
			this.commonMereButtonUp()
		}
	}

}