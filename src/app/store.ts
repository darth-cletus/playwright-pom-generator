// State of the test library page: which project is open, and the one way views change it.
import {useCallback, useEffect, useRef, useState} from 'react';
import {libraryKey, projectKeyPrefix, type EditOptions, type LibraryCommand, type LibraryError, type LibraryResult, type OpenProject, type ProjectLibrary, type ProjectSummary} from '../application/library';
import type {Project} from '../core/library';

export interface Notice {
  tone: 'success' | 'warning' | 'error';
  text: string;
  items?: string[];
}

export type EditOutcome = LibraryResult<{project: OpenProject; warnings: string[]}>;

export interface Library {
  projects: ProjectSummary[] | null;
  open: OpenProject | null;
  notice: Notice | null;
  notify(notice: Notice | null): void;
  select(key: string): Promise<void>;
  create(settings: {name: string; environment: {id: string; name: string}; baseUrlVariable: string}): Promise<boolean>;
  importBackup(text: string): Promise<boolean>;
  remove(key: string): Promise<boolean>;
  backup(): Promise<string | null>;
  /** Save a change to the open project. Shows the result; resolves true when it was saved. */
  edit(command: LibraryCommand, success?: string, options?: Omit<EditOptions, 'expectedRevision'>): Promise<boolean>;
}

/** The message for a failed change, with what it would affect when the library says so. */
export function errorNotice(error: LibraryError, project?: Project): Notice {
  const items = [...(error.problems ?? [])];
  if (error.usage && project) {
    const names = new Map(project.flows.map((flow) => [flow.id, flow.name]));
    const tests = new Map(project.tests.map((test) => [test.id, test.name]));
    items.push(...error.usage.flows.map((id) => `Flow: ${names.get(id) ?? id}`), ...error.usage.tests.map((id) => `Test: ${tests.get(id) ?? id}`));
  }
  return {tone: 'error', text: error.message, items};
}

function projectInAddress(): string | null {
  return new URLSearchParams(location.search).get('project');
}

function rememberProject(key: string | null): void {
  const url = new URL(location.href);
  if (key) url.searchParams.set('project', key);
  else url.searchParams.delete('project');
  history.replaceState(null, '', url);
}

export function useLibrary(app: ProjectLibrary): Library {
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [open, setOpen] = useState<OpenProject | null>(null);
  const [notice, notify] = useState<Notice | null>(null);
  const openRef = useRef<OpenProject | null>(null);
  openRef.current = open;

  const show = useCallback((project: OpenProject | null) => {
    setOpen(project);
    rememberProject(project?.key ?? null);
  }, []);

  const refreshList = useCallback(async (): Promise<ProjectSummary[]> => {
    const listed = await app.listProjects();
    if (!listed.ok) {
      notify(errorNotice(listed.error));
      return [];
    }
    setProjects(listed.value);
    return listed.value;
  }, [app]);

  const select = useCallback(async (key: string) => {
    const opened = await app.openProject(key);
    if (opened.ok) show(opened.value);
    else notify(errorNotice(opened.error));
  }, [app, show]);

  useEffect(() => {
    let live = true;
    void (async () => {
      const listed = await refreshList();
      if (!live) return;
      const wanted = projectInAddress();
      const latest = [...listed].sort((x, y) => y.updatedAt.localeCompare(x.updatedAt))[0];
      const key = listed.find((entry) => entry.key === wanted)?.key ?? latest?.key;
      if (key) await select(key);
    })();
    return () => {
      live = false;
    };
  }, [refreshList, select]);

  // Changes saved in another tab arrive here, so every tab shows the latest project.
  useEffect(() => app.subscribe((keys) => {
    if (keys.includes(libraryKey)) {
      void refreshList().then((listed) => {
        const current = openRef.current;
        if (current && !listed.some((entry) => entry.key === current.key)) {
          show(null);
          notify({tone: 'warning', text: 'This project was deleted in another tab.'});
        }
      });
    }
    const current = openRef.current;
    if (current && keys.includes(projectKeyPrefix + current.key)) {
      void app.openProject(current.key).then((opened) => {
        if (opened.ok && opened.value.revision !== openRef.current?.revision) setOpen(opened.value);
      });
    }
  }), [app, refreshList, show]);

  const create = useCallback<Library['create']>(async (settings) => {
    const created = await app.createProject(settings);
    if (!created.ok) {
      notify(errorNotice(created.error));
      return false;
    }
    await refreshList();
    show(created.value);
    notify({tone: 'success', text: `Created ${settings.name}.`});
    return true;
  }, [app, refreshList, show]);

  const importBackup = useCallback<Library['importBackup']>(async (text) => {
    const imported = await app.importBackup(text);
    if (!imported.ok) {
      notify({...errorNotice(imported.error), text: `The backup was not imported. ${imported.error.message}`});
      return false;
    }
    await refreshList();
    show(imported.value.project);
    const {problems, warnings} = imported.value;
    const name = imported.value.project.project.project.name;
    notify(problems.length || warnings.length
      ? {tone: 'warning', text: `Imported ${name}. Check these before exporting:`, items: [...problems, ...warnings]}
      : {tone: 'success', text: `Imported ${name}.`});
    return true;
  }, [app, refreshList, show]);

  const remove = useCallback<Library['remove']>(async (key) => {
    const removed = await app.deleteProject(key);
    if (!removed.ok) {
      notify(errorNotice(removed.error));
      return false;
    }
    const listed = await refreshList();
    show(null);
    if (listed[0]) await select(listed[0].key);
    notify({tone: 'success', text: 'Project deleted.'});
    return true;
  }, [app, refreshList, select, show]);

  const backup = useCallback<Library['backup']>(async () => {
    const current = openRef.current;
    if (!current) return null;
    const text = await app.backup(current.key);
    if (text.ok) return text.value;
    notify(errorNotice(text.error));
    return null;
  }, [app]);

  const edit = useCallback<Library['edit']>(async (command, success, options = {}) => {
    const current = openRef.current;
    if (!current) return false;
    const result = await app.edit(current.key, command, {...options, expectedRevision: current.revision});
    if (result.ok) {
      setOpen(result.value.project);
      openRef.current = result.value.project;
      const {warnings} = result.value;
      if (warnings.length) notify({tone: 'warning', text: success ? `${success} Note:` : 'Saved. Note:', items: warnings});
      else if (success) notify({tone: 'success', text: success});
      return true;
    }
    if (result.error.code === 'revision-conflict') {
      const reopened = await app.openProject(current.key);
      if (reopened.ok) setOpen(reopened.value);
      notify({tone: 'warning', text: 'This project changed in another tab, so your change was not saved. The latest version is shown: make the change again.'});
      return false;
    }
    notify(errorNotice(result.error, current.project));
    return false;
  }, [app]);

  return {projects, open, notice, notify, select, create, importBackup, remove, backup, edit};
}
