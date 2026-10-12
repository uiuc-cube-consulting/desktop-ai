import { describe, expect, it } from 'vitest';
import { computeAccess, defaultProjectForNewChat } from './access';

describe('computeAccess (UI mirror of RLS)', () => {
  it('consultant: own projects only, no notes, no browse', () => {
    const a = computeAccess({
      isExec: false,
      memberships: [{ projectId: 'p1', role: 'consultant', semesterIsCurrent: true }],
    });
    expect(a.canFileChatIn('p1')).toBe(true);
    expect(a.canFileChatIn('p2')).toBe(false);
    expect(a.canWriteNotes('p1')).toBe(false);
    expect(a.canBrowseAll).toBe(false);
    expect(a.canCreateCrossProjectChat).toBe(false);
  });

  it('current PM: browse all, write notes + file chats only on own projects', () => {
    const a = computeAccess({
      isExec: false,
      memberships: [{ projectId: 'p1', role: 'pm', semesterIsCurrent: true }],
    });
    expect(a.isLead).toBe(true);
    expect(a.canBrowseAll).toBe(true);
    expect(a.canWriteNotes('p1')).toBe(true);
    expect(a.canWriteNotes('p2')).toBe(false);
    expect(a.canFileChatIn('p2')).toBe(false);
    expect(a.canCreateCrossProjectChat).toBe(false);
  });

  it('past-semester-only SC is not a lead', () => {
    const a = computeAccess({
      isExec: false,
      memberships: [{ projectId: 'old', role: 'sc', semesterIsCurrent: false }],
    });
    expect(a.isLead).toBe(false);
    expect(a.canBrowseAll).toBe(false);
    expect(a.canWriteNotes('old')).toBe(true);
  });

  it('exec: everything', () => {
    const a = computeAccess({ isExec: true, memberships: [] });
    expect(a.canFileChatIn('any')).toBe(true);
    expect(a.canCreateCrossProjectChat).toBe(true);
    expect(a.canWriteNotes('any')).toBe(true);
  });
});

describe('defaultProjectForNewChat', () => {
  const m = (projectId: string, semesterIsCurrent = true) => ({
    projectId,
    role: 'consultant' as const,
    semesterIsCurrent,
  });
  it('single current project is auto-picked', () => {
    expect(defaultProjectForNewChat([m('p1'), m('old', false)])).toBe('p1');
  });
  it('several projects: most recent, else ask', () => {
    expect(defaultProjectForNewChat([m('p1'), m('p2')], ['p2'])).toBe('p2');
    expect(defaultProjectForNewChat([m('p1'), m('p2')])).toBeNull();
  });
});
