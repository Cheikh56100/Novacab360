import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';

// Même pile de feuilles, dans le même ordre, que NOVACAB Process (identique à Compta).
// Les couleurs viennent uniquement du socle partagé : aucune couleur propre à Temps.
import '../../../packages/ui/src/novacab-app/distribution.css';
import '../../../packages/ui/src/novacab-app/base.css';
import '../../../packages/ui/src/novacab-app/tokens.css';
import './styles.css';
import '../../../packages/ui/src/novacab-app/design-system.css';
import '../../../packages/ui/src/novacab-app/brand.css';
import '../../../packages/ui/src/novacab-app/layout.css';
import '../../../packages/ui/src/novacab-original-brand.css';
import '../../../packages/ui/src/novacab-form-system.css';
import '../../../packages/ui/src/novacab-light-theme.css';
import '../../../packages/ui/src/novacab-navigation.css';
import '../../../packages/ui/src/novacab-comfort.css';
import '../../../packages/ui/src/novacab-shell.js';
import '../../../packages/ui/src/novacab-brand-system.css';
import '../../../packages/ui/src/novacab-clarte-nova.css';
import '../../../packages/ui/src/novacab-clarte-nova.js';

createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);
