import { supabase } from '../supabase';
import { createTransitionDelegationsApi } from '@novacab/workflows';

const api = createTransitionDelegationsApi(supabase);
export const { listTransferDelegations, createTransferDelegation, revokeTransferDelegation } = api;
