import {useMemo, useState} from 'react';
import type {GenerationOptions, GenerationProfile} from '../core/generation-profile';
import {serializePage, type PageModel} from '../core/model';
import type {RuntimePolicy} from '../core/runtime';
import type {useGeneration} from './generation';
import type {useRuntime} from './runtime';
import {download, save} from './downloads';
import {handleAsync} from './handle-async';
import {messageOf} from './messages';
import {artifactHashes, generate, generateIntegrationSnippet, generatePackage, generationManifest} from '../core/python';
import {pythonPackageZip} from '../core/python-package';

export function createPreview(model: PageModel, policy: RuntimePolicy, profile: GenerationProfile) {
  let code = '';
  let error = '';
  try {code = generate(model, policy, profile);}
  catch (cause) {error = messageOf(cause);}

  // Keep single-file previews independent of package-only validation until a package is requested.
  let files: Record<string, string> | undefined;
  function packageFiles() {
    return files ??= generatePackage(model, policy, profile);
  }
  return {code, error, packageFiles};
}

export function PreviewPanel({model, runtime, generation, frameworkOptions, optionsError, setError}: {
  model: PageModel | null;
  runtime: ReturnType<typeof useRuntime>;
  generation: ReturnType<typeof useGeneration>;
  frameworkOptions?: GenerationOptions;
  optionsError: string;
  setError: (message: string) => void;
}) {
  const [file, setFile] = useState('');
  const [compareProfile, setCompareProfile] = useState('');
  const [artifactCheck, setArtifactCheck] = useState<{source: string; pythonMinor: number; message: string}>();
  const {policy} = runtime;
  const {profile, profiles} = generation;
  const preview = useMemo(() => model && createPreview(model, policy, profile), [model, policy, profile]);
  const comparisonProfile = profiles.find(item => item.id === compareProfile);
  const comparison = useMemo(() => {
    if (!model || !comparisonProfile) return '';
    try {return generate(model, policy, comparisonProfile);}
    catch (cause) {return messageOf(cause);}
  }, [model, policy, comparisonProfile]);

  if (!model || !preview) return null;
  let {code} = preview;
  let generationError = preview.error || optionsError;
  let files: Record<string, string> = {};
  if (file && !preview.error) {
    try {files = preview.packageFiles();}
    catch (cause) {
      code = '';
      generationError = messageOf(cause);
    }
  }

  const selectedFile = files[file];
  return <>
    <h2>Python preview</h2>
    {generationError && <p className="error">{generationError}</p>}
    <select aria-label="Python output file" value={selectedFile === undefined ? 'single' : file} onFocus={() => {
      if (!file) setFile('single');
    }} onChange={event => setFile(event.target.value)}>
      <option value="single">Single Python file</option>
      {Object.keys(files).map(path => <option key={path} value={path}>{path}</option>)}
    </select>
    <textarea aria-label="Python source preview" readOnly value={selectedFile ?? code}/>
    <label>Compare profile
      <select value={compareProfile} onChange={event => setCompareProfile(event.target.value)}>
        <option value="">None</option>
        {generation.profiles.map(profile => <option key={profile.id} value={profile.id}>{profile.name}</option>)}
      </select>
    </label>
    {comparison && <textarea aria-label="Comparison Python source" readOnly value={comparison}/>}
    {runtime.status && <button disabled={!code} onClick={handleAsync(async () => {
      const source = selectedFile ?? code;
      const pythonMinor = frameworkOptions?.pythonMinor ?? 13;
      try {
        const targeted = !!runtime.status?.pythonSyntaxTargets?.includes(pythonMinor);
        await runtime.sourceOperation('source-analyze', targeted ? {source, pythonMinor} : {source});
        setArtifactCheck({source, pythonMinor, message: targeted ? 'The companion accepted Python 3.' + pythonMinor + ' syntax.' :
          'The companion parsed the preview with its default grammar. Upgrade the companion for target-specific checks.'});
      } catch (cause) {
        setArtifactCheck({source, pythonMinor, message: messageOf(cause)});
      }
    })}>Check preview syntax</button>}
    {artifactCheck?.source === (selectedFile ?? code) && artifactCheck.pythonMinor === frameworkOptions?.pythonMinor &&
      <p role="status">{artifactCheck.message}</p>}
    <div className="actions">
      <button disabled={!code} onClick={() => save(model.className.trim() + '.py', code)}>Export Python</button>
      {selectedFile !== undefined && <button onClick={() => save(file.slice(file.lastIndexOf('/') + 1), selectedFile)}>Export preview file</button>}
      <button disabled={!code} onClick={handleAsync(() => navigator.clipboard.writeText(selectedFile ?? code)
        .catch(cause => setError(messageOf(cause))))}>Copy Python</button>
      <button onClick={() => {
        try {save('page-model.json', serializePage(model), 'application/json');}
        catch (cause) {setError(messageOf(cause));}
      }}>Export JSON</button>
      <button disabled={!code} onClick={() => {
        try {
          download('generated-python.zip', pythonPackageZip(preview.packageFiles()));
        } catch (cause) {
          setError(messageOf(cause));
        }
      }}>Export Python package</button>
      <button disabled={!code} onClick={() => {
        try {save('integration.py', generateIntegrationSnippet(model, runtime.policy, generation.profile));}
        catch (cause) {setError(messageOf(cause));}
      }}>Export integration snippet</button>
      <button disabled={!code} onClick={handleAsync(async () => {
        try {
          const artifacts = preview.packageFiles();
          const manifest = generationManifest(model, runtime.policy, generation.profile, Object.keys(artifacts));
          save('generation-manifest.json', JSON.stringify({...manifest, sha256: await artifactHashes(artifacts)}, null, 2),
            'application/json');
        } catch (cause) {
          setError(messageOf(cause));
        }
      })}>Export generation manifest</button>
    </div>
  </>;
}
