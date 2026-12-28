import {useEffect, useRef, useState} from 'react';
import {projectsApplication} from '../infrastructure/projects';
import type {ApplicationError, ProjectCommand} from '../application/projects';
import type {ProjectLibrary} from '../core/project';

type Workspace = Awaited<ReturnType<typeof projectsApplication.workspace>>;
type Snapshot = Extract<Workspace, {ok: true}>['value'];
type Feedback = {message: string; error?: ApplicationError};
export type ExecuteProject = (command: ProjectCommand, message: string) => Promise<ProjectLibrary | undefined>;

export function useProjectWorkspace() {
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [feedback, setFeedback] = useState<Feedback>();
  const [pending, setPending] = useState<ProjectCommand['kind']>();
  const [loading, setLoading] = useState(true);
  const mounted = useRef(false);
  const request = useRef(0);
  const executing = useRef(false);

  async function refresh() {
    const ticket = ++request.current;
    const result = await projectsApplication.workspace();
    if (!mounted.current || ticket !== request.current) return;
    setLoading(false);
    if (result.ok) {
      setSnapshot(previous => {
        if (previous && previous.library.revision > result.value.library.revision) return previous;
        // Draft-only changes preserve project object identity for existing review forms.
        return previous?.library.revision === result.value.library.revision
          ? {...result.value, library: previous.library} : result.value;
      });
      setFeedback(previous => previous?.error && ['read-failed', 'unsupported-schema', 'recovery-required'].includes(previous.error.code)
        ? undefined : previous);
    } else {
      const catalog = await projectsApplication.catalog();
      if (!mounted.current || ticket !== request.current) return;
      if (catalog.ok) setSnapshot(previous => previous?.library.revision === catalog.value.revision
        ? {...previous, drafts: {committed: [], recoverable: [], unreadable: []}}
        : {library: catalog.value, drafts: {committed: [], recoverable: [], unreadable: []}});
      setFeedback({message: result.error.message, error: result.error});
    }
  }

  useEffect(() => {
    mounted.current = true;
    const unsubscribe = projectsApplication.subscribe(() => void refresh());
    void refresh();
    return () => {
      mounted.current = false;
      // eslint-disable-next-line react-hooks/exhaustive-deps -- Invalidate the latest request on unmount, including requests started after setup.
      request.current++;
      unsubscribe();
    };
  }, []);

  const execute: ExecuteProject = async (command, message) => {
    if (!snapshot || executing.current) return;
    executing.current = true;
    setPending(command.kind);
    setFeedback(undefined);
    try {
      const result = await projectsApplication.execute({...command, expectedRevision: snapshot.library.revision});
      if (!mounted.current) return;
      if (result.ok) {
        setSnapshot(previous => !previous || previous.library.revision >= result.value.revision ? previous
          : {...previous, library: result.value});
        setFeedback({message});
        void refresh();
        return result.value;
      }
      setFeedback({message: result.error.message, error: result.error});
      if (['revision-conflict', 'persistence-failed', 'missing-project'].includes(result.error.code)) void refresh();
    } finally {
      executing.current = false;
      if (mounted.current) setPending(undefined);
    }
  };
  return {snapshot, feedback, loading, pending, execute, refresh, setStatus: (message: string) => setFeedback({message})};
}
