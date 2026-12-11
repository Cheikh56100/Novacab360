import { supabase } from '../supabase';
import { DEFAULT_SETTINGS } from '../approvalSettings';
import { createClientCreationRepository } from '@novacab/clients/clientCreationRepository';

const api = createClientCreationRepository({
  supabase,
  defaultSettings: DEFAULT_SETTINGS,
  includeBillingMode: false,
});

export const {
  isMissingSchema,
  findExistingClientBySiren,
  listProspects,
  saveProspect,
  deleteProspect,
  listOpeningPortfolios,
  listOpeningTeam,
  requestClientOpening,
  createClientFromProspect,
  rejectClientOpening,
  loadApprovalSettings,
  saveApprovalSettings,
} = api;
