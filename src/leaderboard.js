import { MAX_SHARE_CODE_LENGTH } from './core.js';

export const SHAREABLE_RUNS = 12;
const REPLAY_STORAGE_LIMIT = 1_000_000;

// Replay codes are public, so anyone can repost one. Credit only the comment that
// has held it longest. Edit time is used because an old comment can be edited to
// contain somebody else's newer replay.
export function creditReplays(entries) {
  const owners = new Map();
  for (const entry of entries) {
    const owner = owners.get(entry.replay);
    const lead = owner ? Date.parse(entry.updatedAt) - Date.parse(owner.updatedAt) || entry.id - owner.id : -1;
    if (lead < 0) owners.set(entry.replay, entry);
  }
  return entries.filter(entry => owners.get(entry.replay) === entry);
}

// Replays can be large. Keep them only for the newest listed runs, within a fixed
// budget, so the archive cannot crowd the active save out of localStorage.
export function trimReplays(history) {
  let used = 0;
  return history.map((run, i) => {
    if (typeof run?.code !== 'string') return run;
    if (i < SHAREABLE_RUNS && run.code.length <= MAX_SHARE_CODE_LENGTH && used + run.code.length <= REPLAY_STORAGE_LIMIT) {
      used += run.code.length;
      return run;
    }
    const { code, ...rest } = run;
    return rest;
  });
}
