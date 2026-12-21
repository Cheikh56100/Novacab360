import React from 'react';
import ProceduresPage from './ProceduresPage';

/** Passerelle métier EBICS autonome ; conserve le moteur de suivi bancaire existant. */
export default function EbicsPage({ workspace, session, initialClientId = '' }) {
  return <ProceduresPage workspace={workspace} session={session} initialClientId={initialClientId} mode="ebics" />;
}
