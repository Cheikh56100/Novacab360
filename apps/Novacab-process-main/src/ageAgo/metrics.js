import { buildAgoCollaboratorStats as sharedBuild, isAgoCompleted, summarizeAgoRows } from '../../../../packages/annual-filings/src/index.js';
import { getClientAssignments } from '../procedures/comprehensiveReport.js';

export { isAgoCompleted, summarizeAgoRows };
export function buildAgoCollaboratorStats(rows = [], collaborators = []) { return sharedBuild(rows, collaborators, getClientAssignments); }
