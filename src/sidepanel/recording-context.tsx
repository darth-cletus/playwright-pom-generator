import {useState} from 'react';
import type {Project, ProjectLibrary} from '../core/project';
import type {useWorkflow} from './workflow';
import type {useCaptureCheckpoint} from './capture-checkpoint';

export function RecordingContext({recorder, library, project, review, capture, testName, continueCapture}: {
  recorder: ReturnType<typeof useWorkflow>; library?: ProjectLibrary; project?: Project;
  review: () => void; capture: ReturnType<typeof useCaptureCheckpoint>; testName?: string;
  continueCapture: () => void;
}) {
  const active = ['connecting', 'recording', 'paused'].includes(recorder.phase);
  const owner = library?.projects.find(item => item.id === recorder.owner);
  const elsewhere = !!recorder.owner && recorder.owner !== project?.id;
  const canReview = recorder.workflow.steps.length > 0 || recorder.phase === 'stopped' || recorder.phase === 'interrupted';
  const status = recorder.testCapture ? 'Test recording' : recorder.owner ? 'Project recording' : 'Workflow recording';
  const progress = capture.progress?.id === recorder.testCapture?.id ? capture.progress : undefined;
  const [confirmRecovery, setConfirmRecovery] = useState(false);
  const remaining = recorder.workflow.steps.length - (progress?.acknowledged ?? 0);
  return <section className="recording-context" aria-label="Recording context">
    <div role="status">
      {recorder.owner || recorder.phase !== 'idle' ? <>
        <strong>{status} {recorder.phase} · {recorder.workflow.steps.length} steps</strong>
        {recorder.owner && <small>{owner?.name ?? 'Unavailable project'}{elsewhere && ' · different from active project'}</small>}
      </> : <strong>Recording idle</strong>}
    </div>
    {testName && <small>{testName}</small>}
    {recorder.testCapture && <small role="status">{progress?.acknowledged ?? 0} steps checkpointed
      {remaining > 0 && (' · ' + remaining + ' awaiting checkpoint')}
      {progress?.pending && ' · saving checkpoint'}</small>}
    {progress?.error && <div role="alert">{progress.error} <button onClick={capture.retry}>Retry capture checkpoint</button>
      {recorder.phase === 'stopped' && <>
        <button onClick={() => setConfirmRecovery(true)}>Recover last saved capture</button>
        {confirmRecovery && <button onClick={() => {review(); recorder.clear(); setConfirmRecovery(false);}}>
          Confirm recovery from saved actions
        </button>}
      </>}
    </div>}
    {recorder.testCapture && recorder.skipped > 0 && <small>{recorder.skipped} interactions skipped because the target was unavailable.</small>}
    {recorder.owner && recorder.message && <small>{recorder.message}</small>}
    <div className="shell-actions">
      {recorder.owner && <>
        {recorder.phase === 'recording' && <button onClick={() => recorder.send('pause')}>Pause project recording</button>}
        {recorder.phase === 'paused' && <button onClick={() => recorder.send('resume')}>Resume project recording</button>}
        {recorder.testCapture && recorder.phase === 'interrupted' && <button disabled={recorder.advancing}
          onClick={continueCapture}>Continue test recording in original tab</button>}
        {(active || recorder.phase === 'interrupted') && <button onClick={() => recorder.send('stop')}>Stop project recording</button>}
        {recorder.phase === 'recording' && !recorder.popupAttached && <button disabled={recorder.advancing}
          onClick={() => void recorder.attachPopup()}>Attach newly opened popup</button>}
        {recorder.popupAttached && <button disabled={recorder.advancing}
          onClick={() => void recorder.closePopup()}>Close recorded popup and return</button>}
        {!active && !recorder.testCapture && <button onClick={recorder.clear}>Discard project recording</button>}
      </>}
      {recorder.testCapture ? <button onClick={review}>Return to recording test</button>
        : canReview && <button onClick={review}>Open recording review</button>}
    </div>
  </section>;
}
