import npcs from '../data/npcs.json';
export const NPCS_DATA = npcs as { id: string; lines?: Record<string, { zh: string; vi: string }> }[];
