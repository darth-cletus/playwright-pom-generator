import {useEffect, useRef, useState} from 'react';
import type {CaptureOwner, CapturePage} from '../core/test-capture';
import type {RecordedStep} from '../core/workflow';
import {projectsApplication} from '../infrastructure/projects';
import type {useWorkflow} from './workflow';

export interface CaptureProgress {
  id: string;
  acknowledged: number;
  pending: boolean;
  error?: string;
  terminal: boolean;
  pages?: CapturePage[];
}
type Snapshot = {steps: RecordedStep[]; terminal: boolean; pages?: CapturePage[]};
type Queue = Snapshot & {owner: CaptureOwner; acknowledged: number; unacknowledged?: Snapshot;
  writing: boolean; finished: boolean; failed: boolean; timer?: ReturnType<typeof setTimeout>};

export function useCaptureCheckpoint(recorder: ReturnType<typeof useWorkflow>, owner?: CaptureOwner) {
  const current = useRef<Queue | undefined>(undefined);
  const [progress, update] = useState<CaptureProgress>();
  function report(queue: Queue, error?: string) {
    if (current.current === queue) update({id: queue.owner.id, acknowledged: queue.acknowledged,
      pending: queue.writing, terminal: queue.finished, pages: queue.pages, error});
  }
  function schedule(queue: Queue, immediate = false) {
    if (queue.writing || queue.finished || queue.failed) return;
    if (queue.timer && !immediate) return;
    if (queue.timer) clearTimeout(queue.timer);
    queue.timer = setTimeout(() => {
      queue.timer = undefined;
      void persist(queue);
    }, immediate ? 0 : 400);
  }
  async function persist(queue: Queue) {
    if (current.current !== queue) return;
    const {owner} = queue;
    const {steps, terminal, pages} = queue.unacknowledged ?? queue;
    queue.writing = true;
    report(queue);
    const result = await projectsApplication.checkpointCapture(owner, steps, terminal, pages);
    if (current.current !== queue) return;
    queue.writing = false;
    if (!result.ok) {
      queue.failed = true;
      queue.unacknowledged = {steps, terminal, pages};
      report(queue, result.error.message);
      return;
    }
    queue.owner = {...owner, version: result.value.version};
    queue.unacknowledged = undefined;
    queue.acknowledged = steps.length;
    queue.finished = terminal;
    report(queue);
    if (!terminal && (steps !== queue.steps || pages !== queue.pages || queue.terminal)) schedule(queue, queue.terminal);
  }

  useEffect(() => {
    if (!owner) {
      if (current.current?.timer) clearTimeout(current.current.timer);
      current.current = undefined;
      update(undefined);
      return;
    }
    if (current.current?.owner.id !== owner.id) {
      if (current.current?.timer) clearTimeout(current.current.timer);
      current.current = {owner, steps: [], acknowledged: 0, terminal: false, writing: false, finished: false, failed: false};
    }
    const queue = current.current;
    const changed = queue.steps !== recorder.workflow.steps;
    queue.steps = recorder.workflow.steps;
    queue.terminal = recorder.phase === 'stopped';
    if (changed || queue.terminal || recorder.phase === 'paused') schedule(queue, queue.terminal || recorder.phase === 'paused');
  // eslint-disable-next-line react-hooks/exhaustive-deps -- Only new steps or phase changes should schedule writes to the current queue.
  }, [owner, recorder.workflow.steps, recorder.phase]);

  useEffect(() => () => {
    if (current.current?.timer) clearTimeout(current.current.timer);
    current.current = undefined;
  }, []);

  return {progress, setPages: (update: (pages: CapturePage[]) => CapturePage[]) => {
    const queue = current.current;
    if (!queue || queue.terminal || queue.finished || queue.failed) return;
    queue.pages = update(queue.pages ?? []);
    report(queue);
    schedule(queue, true);
  }, retry: () => {
    if (!current.current?.failed) return;
    current.current.failed = false;
    schedule(current.current, true);
  }};
}
