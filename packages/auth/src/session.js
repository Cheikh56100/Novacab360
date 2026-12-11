/**
 * Initialise la session Supabase et abonne l'application aux changements.
 * Les décisions métier (invitation, accès en attente, changement de mot de passe)
 * restent dans chaque application via onSession.
 */
export function watchSupabaseSession(supabase, { onSession, onReady } = {}) {
  if (!supabase?.auth) {
    onReady?.();
    return () => {};
  }

  let active = true;
  // Même ordre que les applications historiques : lancer getSession, puis s'abonner.
  const initialSession = Promise.resolve(supabase.auth.getSession());
  const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
    if (active) onSession?.(session ?? null, event);
  });

  initialSession
    .then(({ data }) => {
      if (active) onSession?.(data?.session ?? null, 'INITIAL_SESSION');
    })
    .catch(() => {})
    .finally(() => {
      if (active) onReady?.();
    });

  return () => {
    active = false;
    listener?.subscription?.unsubscribe?.();
  };
}
