// Filet de sécurité : une erreur d'affichage (donnée inattendue) n'efface pas tout l'écran ; elle est
// montrée avec un bouton pour réessayer, et les autres onglets restent utilisables.
import { Component, type ReactNode } from 'react';

export class FiletSecurite extends Component<{ children: ReactNode; retour?: () => void }, { erreur: Error | null }> {
  state = { erreur: null as Error | null };

  static getDerivedStateFromError(erreur: Error) {
    return { erreur };
  }

  render() {
    if (!this.state.erreur) return this.props.children;
    return (
      <div role="alert" className="space-y-3 rounded-xl border-2 border-rose-600 bg-rose-50 p-4 text-rose-900 dark:bg-rose-950 dark:text-rose-100">
        <p className="font-semibold">⛔ Affichage impossible : {this.state.erreur.message}</p>
        <p>Les données ne sont pas perdues. Prévenir le référent (sauvegarde, journal).</p>
        <button type="button" onClick={() => this.setState({ erreur: null })} className="h-12 rounded-xl bg-rose-700 px-4 font-semibold text-white">
          Réessayer
        </button>
        {this.props.retour && (
          <button type="button" onClick={this.props.retour} className="ml-3 h-12 rounded-xl bg-slate-200 px-4 font-semibold text-slate-900">
            ← Historique
          </button>
        )}
      </div>
    );
  }
}
