export async function hasSoftwareAccess(supabase, member, slug) {
  if (!supabase || !member?.id) return false;
  const memberStatus = String(member.statut || 'actif').trim().toLowerCase();
  if (!['actif', 'active'].includes(memberStatus)) return false;
  const roles = [member.role, ...(Array.isArray(member.roles) ? member.roles : [])].map(v => String(v || '').toLowerCase().replace(/[ -]+/g, '_'));
  if (roles.includes('super_admin')) return true;
  if (!member?.portefeuille_id) return false;
  const { data: software, error: softwareError } = await supabase.from('novacab_platform_software').select('slug,is_active,lifecycle_status,launch_path').eq('slug', slug).maybeSingle();
  if (softwareError || !software?.is_active || software.lifecycle_status !== 'available' || !software.launch_path || !software.launch_path.startsWith('/') || software.launch_path.startsWith('//')) return false;
  const { data: cabinet, error: cabinetError } = await supabase.from('novacab_cabinet_software_access').select('is_enabled').eq('portefeuille_id', String(member.portefeuille_id)).eq('software_slug', slug).maybeSingle();
  if (cabinetError || cabinet?.is_enabled !== true) return false;
  const { data: individual, error: individualError } = await supabase.from('novacab_team_software_access').select('is_enabled').eq('team_id', String(member.id)).eq('software_slug', slug).maybeSingle();
  if (individualError) return false;
  return individual ? individual.is_enabled === true : true;
}
