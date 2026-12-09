import { NavbarConfig } from '@sage-bionetworks/synapse-portal-framework/components/navbar/Navbar'
import {
  DIGITWIN_TRIALS_PATH,
  MODEL_EVALUATION_PATH,
  MODELS_EXPLORE_PATH,
} from './resources'

export const navbarConfig: NavbarConfig = {
  routes: [
    { name: 'Home', path: '/' },
    { name: 'Model Discovery', path: MODELS_EXPLORE_PATH },
    { name: 'Model Evaluation', path: MODEL_EVALUATION_PATH },
    { name: 'Digitwin Trials', path: DIGITWIN_TRIALS_PATH },
  ],
  isPortalsDropdownEnabled: false,
  layout: 'with-sticky-search',
  hideSearchBox: true,
}
