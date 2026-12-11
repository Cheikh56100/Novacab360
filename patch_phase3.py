from pathlib import Path
p=Path('/mnt/data/novacab_phase3/packages/tax-notices/src/index.js')
s=p.read_text()
s += '''

const noticeIdentity = notice => [
  notice?.taxe, notice?.annee, notice?.reference, notice?.numeroAvis,
  notice?.commune, notice?.nic, notice?.role,
].map(value => text(value).toLowerCase()).join('|');

/** Compare two imported snapshots. Only source-provided fields are compared. */
export function compareTaxNoticeSnapshots(previousDossiers = [], currentDossiers = []) {
  const previous = new Map((previousDossiers || []).map(row => [text(row.siren), row]));
  const current = new Map((currentDossiers || []).map(row => [text(row.siren), row]));
  const newDossiers = [...current.keys()].filter(siren => !previous.has(siren));
  const disappearedDossiers = [...previous.keys()].filter(siren => !current.has(siren));
  const newAvis = [];
  const modifiedAvis = [];
  const disappearedAvis = [];
  const unchangedAvis = [];
  const dossierSirens = [...new Set([...previous.keys(), ...current.keys()])];

  for (const siren of dossierSirens) {
    const before = previous.get(siren);
    const after = current.get(siren);
    const beforeAvis = Array.isArray(before?.avis) ? before.avis : [];
    const afterAvis = Array.isArray(after?.avis) ? after.avis : [];
    const index = new Map();
    for (const avis of beforeAvis) {
      const key = noticeIdentity(avis);
      if (!key.replace(/\\|/g, '')) continue;
      const list = index.get(key) || [];
      list.push(avis);
      index.set(key, list);
    }
    const consumed = new Set();
    for (const avis of afterAvis) {
      const key = noticeIdentity(avis);
      const candidates = index.get(key) || [];
      const match = candidates.find(item => !consumed.has(item));
      if (!match) { newAvis.push({ siren, dossier: after?.nom || siren, avis }); continue; }
      consumed.add(match);
      const fields = ['montant', 'montantAPayer', 'etatPaiement', 'libellePaiement', 'montantAnneePrecedente', 'variation', 'anomalies'];
      const changes = fields.filter(field => JSON.stringify(match?.[field] ?? null) !== JSON.stringify(avis?.[field] ?? null));
      if (changes.length) modifiedAvis.push({ siren, dossier: after?.nom || siren, before: match, after: avis, fields: changes });
      else unchangedAvis.push({ siren, avis });
    }
    for (const avis of beforeAvis) {
      if (!consumed.has(avis) && !afterAvis.some(item => item === avis)) {
        const key = noticeIdentity(avis);
        const matches = (index.get(key) || []).filter(item => item === avis);
        if (matches.length && !afterAvis.some(item => noticeIdentity(item) === key)) disappearedAvis.push({ siren, dossier: before?.nom || siren, avis });
        else if (matches.length && matches.every(item => !consumed.has(item))) disappearedAvis.push({ siren, dossier: before?.nom || siren, avis });
      }
    }
  }
  return { newDossiers, disappearedDossiers, newAvis, modifiedAvis, disappearedAvis, unchangedAvis,
    counts: { newDossiers: newDossiers.length, disappearedDossiers: disappearedDossiers.length, newAvis: newAvis.length, modifiedAvis: modifiedAvis.length, disappearedAvis: disappearedAvis.length, unchangedAvis: unchangedAvis.length } };
}
'''
p.write_text(s)

p=Path('/mnt/data/novacab_phase3/apps/process/src/tax-notices/SuiviAvisPage.jsx')
s=p.read_text()
s=s.replace("import { fingerprintTaxNoticeExport, matchTaxNoticeClients, parseTaxNoticeExport, summarizeTaxNotices } from '@novacab/tax-notices';", "import { compareTaxNoticeSnapshots, fingerprintTaxNoticeExport, matchTaxNoticeClients, parseTaxNoticeExport, summarizeTaxNotices } from '@novacab/tax-notices';")
s=s.replace("  const [lastImport, setLastImport] = useState(null);", "  const [lastImport, setLastImport] = useState(null);\n  const [importHistory, setImportHistory] = useState([]);\n  const [compareFrom, setCompareFrom] = useState('');\n  const [compareTo, setCompareTo] = useState('');\n  const [comparison, setComparison] = useState(null);\n  const [comparing, setComparing] = useState(false);")
s=s.replace("    if (!header) { setData(null); setLastImport(null); return null; }", "    if (!header) { setData(null); setLastImport(null); return null; }")
# Insert history query after header selection and before record fetch
needle="    const header = importId ? (headers || [])[0] : (headers || [])[0];\n    if (!header)"
replacement="    const header = importId ? (headers || [])[0] : (headers || [])[0];\n    const { data: historyRows, error: historyError } = await supabase.from('novacab_tax_notice_imports')\n      .select('id,campaign_year,source_generated_at,dossier_count,saved_count,ignored_count,created_at,created_by')\n      .eq('portefeuille_id', String(portefeuilleId)).order('created_at', { ascending: false }).limit(100);\n    if (historyError) throw historyError;\n    setImportHistory(historyRows || []);\n    if (!header)"
s=s.replace(needle,replacement)
# add comparison function before calendar
needle="  const calendar = useMemo(() => {"
insert="""  async function runComparison() {
    if (!compareFrom || !compareTo || compareFrom === compareTo) return;
    setComparing(true); setComparison(null); setError('');
    try {
      const ids = [compareFrom, compareTo];
      const { data: records, error: recordsError } = await supabase.from('novacab_tax_notice_records')
        .select('import_id,siren,data').eq('portefeuille_id', String(portefeuilleId)).in('import_id', ids);
      if (recordsError) throw recordsError;
      const byImport = new Map(ids.map(id => [id, []]));
      for (const record of records || []) byImport.get(record.import_id)?.push({ ...(record.data || {}), siren: record.siren });
      setComparison(compareTaxNoticeSnapshots(byImport.get(compareFrom) || [], byImport.get(compareTo) || []));
    } catch (e) { setError(e?.message || 'Comparaison des imports impossible.'); }
    finally { setComparing(false); }
  }

"""
s=s.replace(needle,insert+needle)
# replace imports section exact
start=s.index("      {activeTab === 'imports' && <section className=\"tax-notices-imports-panel\">")
end=s.index("\n      {lastImport &&", start)
new="""      {activeTab === 'imports' && <section className="tax-notices-imports-panel"><div className="tax-notices-section-heading"><div><span className="eyebrow">SOURCES ET TRAÇABILITÉ</span><h2>Historique des imports</h2><p>Chaque import est un instantané indépendant. Les données antérieures ne sont jamais remplacées.</p></div><button className="primary-button" onClick={() => inputRef.current?.click()} disabled={saving}><FileUp size={16}/> Importer un export</button></div>
        <div className="tax-notices-history-list">{importHistory.map(item => <article key={item.id} className={item.id === lastImport?.id ? 'current' : ''}><div><strong>Campagne {item.campaign_year || 'non précisée'}</strong><small>{new Date(item.created_at).toLocaleString('fr-FR')} · fichier source {item.source_generated_at ? new Date(item.source_generated_at).toLocaleDateString('fr-FR') : 'sans date'}</small></div><div><strong>{item.saved_count}</strong><small>dossiers conservés</small></div><div><strong>{item.ignored_count}</strong><small>ignorés selon droits</small></div><button className="secondary-button" onClick={async () => { try { await loadImport(item.id); setActiveTab('dossiers'); setSelectedSiren(null); } catch (e) { setError(e?.message || 'Chargement impossible.'); } }}>Consulter</button></article>)}{!importHistory.length && <p className="tax-notices-muted">Aucun import enregistré.</p>}</div>
        <div className="tax-notices-compare"><div className="tax-notices-section-heading"><div><span className="eyebrow">ANALYSE DES ÉVOLUTIONS</span><h3>Comparer deux imports</h3><p>Comparaison des dossiers par SIREN et des avis par taxe, année et référence disponible.</p></div></div><div className="tax-notices-compare-controls"><label>Import de référence<select value={compareFrom} onChange={event => setCompareFrom(event.target.value)}><option value="">Sélectionner…</option>{importHistory.map(item => <option key={item.id} value={item.id}>{item.campaign_year || '—'} · {new Date(item.created_at).toLocaleString('fr-FR')}</option>)}</select></label><label>Import à comparer<select value={compareTo} onChange={event => setCompareTo(event.target.value)}><option value="">Sélectionner…</option>{importHistory.map(item => <option key={item.id} value={item.id}>{item.campaign_year || '—'} · {new Date(item.created_at).toLocaleString('fr-FR')}</option>)}</select></label><button className="primary-button" onClick={runComparison} disabled={comparing || !compareFrom || !compareTo || compareFrom === compareTo}>{comparing ? 'Comparaison…' : 'Comparer'}</button></div>
        {comparison && <><div className="tax-notices-compare-kpis">{[['Nouveaux dossiers',comparison.counts.newDossiers],['Dossiers disparus',comparison.counts.disappearedDossiers],['Nouveaux avis',comparison.counts.newAvis],['Montants/statuts modifiés',comparison.counts.modifiedAvis],['Avis disparus',comparison.counts.disappearedAvis],['Avis inchangés',comparison.counts.unchangedAvis]].map(([label,value]) => <article key={label}><span>{label}</span><strong>{value}</strong></article>)}</div><div className="tax-notices-compare-results">{comparison.newAvis.length > 0 && <section><h4>Nouveaux avis</h4>{comparison.newAvis.map((item,index)=><p key={`n${index}`}>{item.dossier} · {item.avis.taxe || 'Taxe non précisée'} {item.avis.annee || ''} · {item.avis.reference || item.avis.numeroAvis || 'Référence non fournie'}</p>)}</section>}{comparison.modifiedAvis.length > 0 && <section><h4>Avis modifiés</h4>{comparison.modifiedAvis.map((item,index)=><p key={`m${index}`}>{item.dossier} · {item.avis?.taxe || item.after?.taxe || 'Taxe'} {item.after?.annee || ''} · {item.fields.join(', ')} · {euro(item.before?.montant)} → {euro(item.after?.montant)}</p>)}</section>}{comparison.disappearedAvis.length > 0 && <section><h4>Avis absents du nouvel import</h4>{comparison.disappearedAvis.map((item,index)=><p key={`d${index}`}>{item.dossier} · {item.avis.taxe || 'Taxe'} {item.avis.annee || ''} · {item.avis.reference || item.avis.numeroAvis || 'Référence non fournie'}</p>)}</section>}{comparison.newDossiers.length > 0 && <p><strong>Nouveaux dossiers :</strong> {comparison.newDossiers.join(', ')}</p>}{comparison.disappearedDossiers.length > 0 && <p><strong>Dossiers absents du nouvel import :</strong> {comparison.disappearedDossiers.join(', ')}</p>}{!comparison.newAvis.length && !comparison.modifiedAvis.length && !comparison.disappearedAvis.length && !comparison.newDossiers.length && !comparison.disappearedDossiers.length && <p>Aucune différence détectée sur les données comparables.</p>}</div><p className="tax-notices-footnote">« Disparu » signifie absent du nouvel export comparé, pas supprimé des données fiscales ni preuve d'une extinction de dette. Les avis sans référence distinctive peuvent être difficiles à identifier individuellement ; les différences sont calculées uniquement sur les champs source.</p></>}
        </div></section>}"""
s=s[:start]+new+s[end:]
p.write_text(s)
