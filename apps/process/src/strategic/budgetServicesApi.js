import { supabase } from '../supabase';
import { createBudgetServicesRepository } from '@novacab/budgets/budgetServicesRepository';

const repository = createBudgetServicesRepository(() => supabase);
export { BUDGET_SERVICE_CODES } from '@novacab/budgets/budgetServicesRepository';
export const listBudgetServices = (...args) => repository.listBudgetServices(...args);
export const setBudgetService = (...args) => repository.setBudgetService(...args);
export const getAnnualBudgetServices = (...args) => repository.getAnnualBudgetServices(...args);
