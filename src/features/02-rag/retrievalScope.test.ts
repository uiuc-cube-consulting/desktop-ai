import { describe, expect, it } from 'vitest';
import { retrievalScope } from './retrievalScope';

describe('retrievalScope', () => {
  it('project chat -> that project only, plus its Drive folder', () => {
    expect(retrievalScope({ project_id: 'p1' }, { id: 'p1', drive_folder_id: 'f1' })).toEqual({
      projectIds: ['p1'],
      driveFolderIds: ['f1'],
    });
  });

  it('project without a Drive folder -> no Drive search', () => {
    expect(
      retrievalScope({ project_id: 'p1' }, { id: 'p1', drive_folder_id: null }).driveFolderIds,
    ).toEqual([]);
  });

  it('exec cross-project chat -> all projects (RLS-limited), no Drive', () => {
    expect(retrievalScope({ project_id: null }, null)).toEqual({
      projectIds: null,
      driveFolderIds: [],
    });
  });

  it('PM/SC browsing does not widen scope: still only the chat project', () => {
    // Scope is derived from the chat alone, not from what the user can read.
    expect(
      retrievalScope({ project_id: 'p2' }, { id: 'p2', drive_folder_id: null }).projectIds,
    ).toEqual(['p2']);
  });

  it('refuses a mismatched project', () => {
    expect(() =>
      retrievalScope({ project_id: 'p1' }, { id: 'p2', drive_folder_id: null }),
    ).toThrow();
  });
});
