import { createSharedTasksRepository } from '@novacab/tasks';
import { supabase } from './supabase';

const repository = createSharedTasksRepository(supabase, { source: 'process' });
export const { fetchSharedTasks, saveSharedTask, updateSharedTaskStatus, archiveSharedTask, writeSharedTaskEvent } = repository;
