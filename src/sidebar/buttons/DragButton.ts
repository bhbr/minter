
import { ToggleButton } from './ToggleButton.js'
import { ImageView } from '../../views/ImageView.js'

export class DragButton extends ToggleButton {

	defaults(): object {
		return {
			messageKey: 'drag',
			iconLocation: '../../minter/assets',
			iconSize: 30
		}
	}


}