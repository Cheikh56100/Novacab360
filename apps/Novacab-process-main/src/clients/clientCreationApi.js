import { createClientCreationRepository } from '../../../../packages/clients/src/clientCreationRepository.js';
import { supabase } from '../supabase';
import { DEFAULT_SETTINGS } from '../approvalSettings';

const repository = createClientCreationRepository({
  supabase,
  defaultSettings: DEFAULT_SETTINGS,
  includeBillingMode: true,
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
} = repository;
