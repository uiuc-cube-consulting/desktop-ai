// Pure grouping logic for the sidebar: semester -> project -> chats.
import type { Access } from '@/lib/access';

export interface SidebarFilter {
  query: string;
  mineOnly: boolean;
  semesterId: string | null;
}

export interface SidebarProject {
  id: string;
  name: string;
  semesterId: string;
  semesterName: string;
  semesterStartsOn: string;
  isCurrent: boolean;
}

export interface SidebarChat {
  id: string;
  title: string;
  project_id: string | null;
  owner_id: string;
  updated_at: string;
}

export interface ProjectGroup {
  project: SidebarProject;
  chats: SidebarChat[];
}

export interface SemesterGroup {
  semesterId: string;
  semesterName: string;
  isCurrent: boolean;
  projects: ProjectGroup[];
}

export interface SidebarModel {
  mine: SemesterGroup[];
  crossProject: SidebarChat[];
  browse: SemesterGroup[];
}

function groupBySemester(groups: ProjectGroup[]): SemesterGroup[] {
  const map = new Map<string, SemesterGroup & { startsOn: string }>();
  for (const g of groups) {
    const p = g.project;
    let s = map.get(p.semesterId);
    if (!s) {
      s = {
        semesterId: p.semesterId,
        semesterName: p.semesterName,
        isCurrent: p.isCurrent,
        startsOn: p.semesterStartsOn,
        projects: [],
      };
      map.set(p.semesterId, s);
    }
    s.projects.push(g);
  }
  // Current semester first, then newest first.
  return [...map.values()]
    .sort(
      (a, b) => Number(b.isCurrent) - Number(a.isCurrent) || b.startsOn.localeCompare(a.startsOn),
    )
    .map(({ startsOn: _s, ...rest }) => ({
      ...rest,
      projects: rest.projects.sort((a, b) => a.project.name.localeCompare(b.project.name)),
    }));
}

/**
 * - mine: projects I'm a member of (all semesters), with every visible chat in them
 * - crossProject: exec cross-project chats
 * - browse: (leads/execs) every other project I can read
 */
export function buildSidebar(opts: {
  projects: SidebarProject[];
  chats: SidebarChat[];
  memberProjectIds: Set<string>;
  access: Pick<Access, 'canBrowseAll'>;
}): SidebarModel {
  const chatsByProject = new Map<string, SidebarChat[]>();
  const crossProject: SidebarChat[] = [];
  for (const c of opts.chats) {
    if (c.project_id === null) crossProject.push(c);
    else chatsByProject.set(c.project_id, [...(chatsByProject.get(c.project_id) ?? []), c]);
  }
  const groups = opts.projects.map((project) => ({
    project,
    chats: (chatsByProject.get(project.id) ?? []).sort((a, b) =>
      b.updated_at.localeCompare(a.updated_at),
    ),
  }));
  return {
    mine: groupBySemester(groups.filter((g) => opts.memberProjectIds.has(g.project.id))),
    crossProject,
    browse: opts.access.canBrowseAll
      ? groupBySemester(groups.filter((g) => !opts.memberProjectIds.has(g.project.id)))
      : [],
  };
}

function matchesFilter(c: SidebarChat, q: string, mineOnly: boolean, userId: string): boolean {
  if (mineOnly && c.owner_id !== userId) return false;
  if (q && !c.title.toLowerCase().includes(q)) return false;
  return true;
}

function filterGroups(
  groups: SemesterGroup[],
  filter: SidebarFilter,
  userId: string,
): SemesterGroup[] {
  const q = filter.query.trim().toLowerCase();
  const hasTextFilter = q !== '' || filter.mineOnly;
  return groups
    .filter((s) => filter.semesterId === null || s.semesterId === filter.semesterId)
    .map((s) => ({
      ...s,
      projects: s.projects
        .map((g) => ({
          ...g,
          chats: hasTextFilter
            ? g.chats.filter((c) => matchesFilter(c, q, filter.mineOnly, userId))
            : g.chats,
        }))
        .filter((g) => !hasTextFilter || g.chats.length > 0),
    }))
    .filter((s) => s.projects.length > 0);
}

export function filterSidebar(
  model: SidebarModel,
  filter: SidebarFilter,
  userId: string,
): SidebarModel {
  const active = filter.query.trim() !== '' || filter.mineOnly || filter.semesterId !== null;
  if (!active) return model;
  const q = filter.query.trim().toLowerCase();
  return {
    mine: filterGroups(model.mine, filter, userId),
    crossProject: model.crossProject.filter((c) => matchesFilter(c, q, filter.mineOnly, userId)),
    browse: filterGroups(model.browse, filter, userId),
  };
}

/** Deduplicated semester list in current-first order (mirrors buildSidebar sort). */
export function allSemesters(
  model: SidebarModel,
): Array<{ id: string; name: string; isCurrent: boolean }> {
  const seen = new Set<string>();
  const result: Array<{ id: string; name: string; isCurrent: boolean }> = [];
  for (const groups of [model.mine, model.browse]) {
    for (const s of groups) {
      if (!seen.has(s.semesterId)) {
        seen.add(s.semesterId);
        result.push({ id: s.semesterId, name: s.semesterName, isCurrent: s.isCurrent });
      }
    }
  }
  return result;
}
