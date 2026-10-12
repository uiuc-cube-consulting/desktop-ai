// Pure grouping logic for the sidebar: semester -> project -> chats.
import type { Access } from '@/lib/access';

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
