import { NavbarConfig } from '@sage-bionetworks/synapse-portal-framework/components/navbar/Navbar'
import {
  DIGITWIN_TRIALS_PATH,
  MODEL_COMPLIANCE_PATH,
  MODEL_EVALUATION_PATH,
  MODELS_EXPLORE_PATH,
} from './resources'

export const navbarConfig: NavbarConfig = {
  routes: [
    { name: 'Home', path: '/' },
    { name: 'Model Discovery', path: MODELS_EXPLORE_PATH },
    { name: 'Model Evaluation', path: MODEL_EVALUATION_PATH },
    { name: 'Model Compliance', path: MODEL_COMPLIANCE_PATH },
    { name: 'DigiTwin Trials', path: DIGITWIN_TRIALS_PATH },
  ],
  isPortalsDropdownEnabled: false,
  layout: 'with-sticky-search',
  hideSearchBox: true,
}
