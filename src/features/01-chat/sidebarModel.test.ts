import { describe, expect, it } from 'vitest';
import { allSemesters, buildSidebar, filterSidebar, type SidebarProject } from './sidebarModel';

const proj = (id: string, sem: string, isCurrent: boolean, startsOn: string): SidebarProject => ({
  id,
  name: id,
  semesterId: sem,
  semesterName: sem,
  semesterStartsOn: startsOn,
  isCurrent,
});
const chat = (id: string, project_id: string | null, updated_at = '2026-10-01') => ({
  id,
  title: id,
  project_id,
  owner_id: 'u',
  updated_at,
});

describe('buildSidebar', () => {
  const projects = [
    proj('acme', 'F26', true, '2026-08-24'),
    proj('bright', 'F26', true, '2026-08-24'),
    proj('cafe', 'S26', false, '2026-01-12'),
  ];
  const chats = [
    chat('c1', 'acme', '2026-10-01'),
    chat('c2', 'acme', '2026-10-05'),
    chat('c3', 'bright'),
    chat('x', null),
  ];

  it('consultant: only own projects, no browse', () => {
    const m = buildSidebar({
      projects,
      chats,
      memberProjectIds: new Set(['acme']),
      access: { canBrowseAll: false },
    });
    expect(m.mine).toHaveLength(1);
    expect(m.mine[0]!.projects[0]!.chats.map((c) => c.id)).toEqual(['c2', 'c1']);
    expect(m.browse).toEqual([]);
  });

  it('lead: browse holds other projects, current semester first', () => {
    const m = buildSidebar({
      projects,
      chats,
      memberProjectIds: new Set(['acme']),
      access: { canBrowseAll: true },
    });
    expect(m.browse.map((s) => s.semesterName)).toEqual(['F26', 'S26']);
    expect(m.browse[0]!.projects.map((p) => p.project.id)).toEqual(['bright']);
  });

  it('cross-project chats are separated', () => {
    const m = buildSidebar({
      projects,
      chats,
      memberProjectIds: new Set(),
      access: { canBrowseAll: true },
    });
    expect(m.crossProject.map((c) => c.id)).toEqual(['x']);
  });
});

describe('filterSidebar', () => {
  const userId = 'u1';
  const other = 'u2';
  const model = buildSidebar({
    projects: [
      proj('acme', 'F26', true, '2026-08-24'),
      proj('bright', 'F26', true, '2026-08-24'),
      proj('cafe', 'S26', false, '2026-01-12'),
    ],
    chats: [
      {
        id: 'c1',
        title: 'Survey analysis',
        project_id: 'acme',
        owner_id: userId,
        updated_at: '2026-10-01',
      },
      {
        id: 'c2',
        title: 'Market sizing',
        project_id: 'acme',
        owner_id: other,
        updated_at: '2026-10-02',
      },
      {
        id: 'c3',
        title: 'Survey prep',
        project_id: 'bright',
        owner_id: userId,
        updated_at: '2026-10-01',
      },
      {
        id: 'c4',
        title: 'Old chat',
        project_id: 'cafe',
        owner_id: userId,
        updated_at: '2026-06-01',
      },
      { id: 'x', title: 'Cross', project_id: null, owner_id: userId, updated_at: '2026-10-01' },
    ],
    memberProjectIds: new Set(['acme', 'bright', 'cafe']),
    access: { canBrowseAll: false },
  });

  it('no filter returns the same model reference', () => {
    const result = filterSidebar(model, { query: '', mineOnly: false, semesterId: null }, userId);
    expect(result).toBe(model);
  });

  it('title filter is case-insensitive and partial', () => {
    const result = filterSidebar(
      model,
      { query: 'survey', mineOnly: false, semesterId: null },
      userId,
    );
    const acme = result.mine[0]!.projects.find((g) => g.project.id === 'acme');
    expect(acme!.chats.map((c) => c.id)).toEqual(['c1']);
    const bright = result.mine[0]!.projects.find((g) => g.project.id === 'bright');
    expect(bright!.chats.map((c) => c.id)).toEqual(['c3']);
  });

  it('mine-only hides other users chats', () => {
    const result = filterSidebar(model, { query: '', mineOnly: true, semesterId: null }, userId);
    const acme = result.mine[0]!.projects.find((g) => g.project.id === 'acme');
    expect(acme!.chats.map((c) => c.id)).toEqual(['c1']);
  });

  it('projects with no matching chats are hidden', () => {
    const result = filterSidebar(
      model,
      { query: 'survey', mineOnly: false, semesterId: null },
      userId,
    );
    const cafe = result.mine.flatMap((s) => s.projects).find((g) => g.project.id === 'cafe');
    expect(cafe).toBeUndefined();
  });

  it('semester filter restricts to that semester only', () => {
    const result = filterSidebar(model, { query: '', mineOnly: false, semesterId: 'S26' }, userId);
    expect(result.mine).toHaveLength(1);
    expect(result.mine[0]!.semesterId).toBe('S26');
  });

  it('cross-project chats respect query and mine-only', () => {
    const result = filterSidebar(
      model,
      { query: 'cross', mineOnly: false, semesterId: null },
      userId,
    );
    expect(result.crossProject.map((c) => c.id)).toEqual(['x']);
    const noMatch = filterSidebar(
      model,
      { query: 'zzz', mineOnly: false, semesterId: null },
      userId,
    );
    expect(noMatch.crossProject).toHaveLength(0);
  });
});

describe('filterSidebar on browse', () => {
  it('filters the projects a user can browse but is not on', () => {
    const model = buildSidebar({
      projects: [proj('acme', 'F26', true, '2026-08-24'), proj('cafe', 'S26', false, '2026-01-12')],
      chats: [
        {
          id: 'b1',
          title: 'Cafe menu',
          project_id: 'cafe',
          owner_id: 'u2',
          updated_at: '2026-04-01',
        },
        {
          id: 'b2',
          title: 'Staffing',
          project_id: 'cafe',
          owner_id: 'u2',
          updated_at: '2026-04-02',
        },
      ],
      memberProjectIds: new Set(['acme']),
      access: { canBrowseAll: true },
    });
    const result = filterSidebar(model, { query: 'menu', mineOnly: false, semesterId: null }, 'u1');
    expect(
      result.browse.flatMap((s) => s.projects.flatMap((g) => g.chats.map((c) => c.id))),
    ).toEqual(['b1']);
  });
});

describe('allSemesters', () => {
  it('returns deduplicated semesters in current-first order', () => {
    const model = buildSidebar({
      projects: [proj('acme', 'F26', true, '2026-08-24'), proj('cafe', 'S26', false, '2026-01-12')],
      chats: [],
      memberProjectIds: new Set(['acme']),
      access: { canBrowseAll: true },
    });
    const sems = allSemesters(model);
    expect(sems[0]!.isCurrent).toBe(true);
    expect(sems.map((s) => s.id)).toContain('S26');
  });
});
