// Wireframe 09 (version history): E4 and E5. Compare two versions by changed steps, and restore one as a new draft.
import {useState} from 'react';
import {compareVersions, countText, versionSummary, type Project, type Test, type TestVersion} from '../core/library';
import type {Library} from './store';
import {act, changedText, Status} from './ui';

export function HistoryView({library, project, test}: {library: Library; project: Project; test: Test}) {
  const savedAt = library.open?.changes[`test:${test.id}`] ?? library.open?.savedAt ?? '';
  const current: TestVersion = {name: test.name, status: test.status, version: test.version, steps: test.steps, savedAt,
    ...(test.dataTable === undefined ? {} : {dataTable: test.dataTable})};
  const versions = [...(test.history ?? []), current];
  const [againstNumber, setAgainst] = useState<number | null>(null);
  const against = versions.find((version) => version.version === againstNumber && version !== current) ?? versions.at(-2);
  const changes = against ? compareVersions(project, against, current) : [];
  const suite = project.suites.find((item) => item.id === test.suite);
  const phrase = {draft: 'a draft', ready: 'ready', needs_update: 'needing an update'} as const;
  const describe = (version: TestVersion) => `version ${version.version}${version === current ? ' (current)' : ''}, ${phrase[version.status]}`;

  const restore = (version: number) => act(async () => {
    if (await library.edit({type: 'restore-test-version', id: test.id, version},
      `Restored version ${version} as version ${test.version + 1}, a draft. Version ${test.version} stays in the history.`)) location.hash = `#tests/${test.id}`;
  });

  return <>
    <div className="page-head">
      <div>
        <p className="muted" style={{margin: 0}}>{suite?.name ?? test.suite} suite, <a href={`#tests/${test.id}`}>{test.name}</a></p>
        <h1>Version history</h1>
      </div>
    </div>
    <div className="layout" style={{gridTemplateColumns: 'minmax(0, 1fr) 300px'}}>
      <div className="stack" style={{minWidth: 0}}>
        <section className="card" aria-labelledby="compare-title">
          {!against
            ? <><h2 id="compare-title">Only one version</h2><p className="muted">The first edit to a ready test keeps the ready version here and starts a new draft.</p></>
            : <>
              <h2 id="compare-title">{changes.length ? `${countText(changes.length, 'change')} since version ${against.version}` : `No changes to the steps since version ${against.version}`}</h2>
              <p className="muted">Comparing {describe(current)}, with {describe(against)}.</p>
              {changes.map((change, index) => <div key={index} style={{marginTop: 20}}>
                <h3>{change.title}</h3>
                <div className="compare">
                  <div className="before"><p className="muted">Version {against.version}</p>{change.before.length ? change.before.map((line, at) => <p key={at}>{line}</p>) : <p className="muted">Nothing</p>}</div>
                  <div className="after"><p className="muted">Version {current.version}</p>{change.after.length ? change.after.map((line, at) => <p key={at}>{line}</p>) : <p className="muted">Nothing</p>}</div>
                </div>
              </div>)}
            </>}
          <p className="muted" style={{marginTop: 20}}>Every version uses the current pages and flows, so an older version runs with today{'\u2019'}s elements and flow steps.</p>
        </section>
        <section className="card row">
          {test.status !== 'ready' && !test.archived && <button className="primary" onClick={act(() => library.edit({type: 'set-test-status', id: test.id, status: 'ready'},
            `Version ${test.version} is ready and will be exported.`))}>Mark version {test.version} as ready</button>}
          <a className="button" href={`#tests/${test.id}`}>Keep editing</a>
          {against && !test.archived && <button onClick={restore(against.version)}>Go back to version {against.version}</button>}
        </section>
      </div>
      <section className="card" aria-labelledby="versions-title">
        <h2 id="versions-title">Versions</h2>
        <ol className="versions">
          {[...versions].reverse().map((version) => {
            const index = versions.indexOf(version);
            const isCurrent = version === current;
            return <li key={version.version} aria-current={version === against ? 'true' : undefined}>
              <h3>Version {version.version}{isCurrent ? ' (current)' : ''}</h3>
              <p style={{margin: 0}}><Status status={version.status} /></p>
              <p className="muted">{versionSummary(project, versions[index - 1], version)}, {changedText(version.savedAt).replace(/^[A-Z]/, (letter) => letter.toLowerCase())}</p>
              {!isCurrent && <div className="row">
                {version !== against && <button onClick={() => setAgainst(version.version)}>Compare</button>}
                {!test.archived && <button onClick={restore(version.version)}>Restore</button>}
              </div>}
            </li>;
          })}
        </ol>
      </section>
    </div>
  </>;
}
