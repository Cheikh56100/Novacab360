import React from 'react';
import { Clock3, ExternalLink, ShieldCheck } from 'lucide-react';

/**
 * Ancien écran de saisie Process retiré : les collaborateurs saisissent et
 * valident désormais leurs semaines dans NOVACAB Temps, source unique.
 * Ce composant reste disponible pour les anciens points d'entrée, en lecture seule.
 */
export default function ClientTimeTrackingPanel() {
  return <section className="client-time-workspace">
    <div className="client-time-heading">
      <div><span className="eyebrow">SOURCE UNIQUE DES TEMPS</span><h2>Temps passé par dossier</h2>
        <p>La saisie, les absences et la validation hebdomadaire sont désormais centralisées dans NOVACAB Temps.</p>
      </div>
      <a className="secondary-button" href="/temps/"><Clock3 size={15}/> Ouvrir NOVACAB Temps <ExternalLink size={14}/></a>
    </div>
    <div className="client-time-summary"><article><ShieldCheck size={18}/><span><strong>Validation personnelle</strong><small>Chaque collaborateur valide sa propre semaine, sans visa manager.</small></span></article></div>
  </section>;
}
