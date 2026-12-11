import { createSharedTasksRepository } from '@novacab/tasks';
import { supabase } from './supabase';

const repository = createSharedTasksRepository(supabase, { source: 'compta' });
export const { fetchSharedTasks, saveSharedTask, updateSharedTaskStatus, archiveSharedTask, writeSharedTaskEvent } = repository;
