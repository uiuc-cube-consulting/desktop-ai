import { describe, expect, it } from 'vitest';
import { buildSidebar, type SidebarProject } from './sidebarModel';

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
