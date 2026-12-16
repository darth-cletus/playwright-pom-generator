import type {DocumentAssertion} from './cross-document';
import {pdfVariables} from './pdf-profile';
import type {TestDownload} from './pytest';
import {xlsxVariables} from './xlsx-profile';

type ArtifactProfile = Omit<TestDownload, 'maxBytes' | 'sha256Variable'>;
export type RuntimeArtifact = ArtifactProfile & {id: string; name: string; source: string; maxBytes: number};
export type ArtifactConsumer = {id: string; after: string} & (
  | {kind: 'validate'; artifact: string; sha256Variable?: string}
  | {kind: 'compare'; comparison: Omit<DocumentAssertion, 'id'>}
);
export interface RuntimeArtifacts {artifacts: RuntimeArtifact[]; consumers: ArtifactConsumer[]}

export function artifactValueReferences(artifact: RuntimeArtifact, sha256Variable?: string) {
  const values: {kind: 'environment'; name: string; override?: 'pdf' | 'xlsx'}[] = [];
  if (sha256Variable) values.push({kind: 'environment', name: sha256Variable});
  if (artifact.pdf) for (const name of pdfVariables(artifact.pdf)) values.push({kind: 'environment', name, override: 'pdf'});
  if (artifact.xlsx) for (const name of xlsxVariables(artifact.xlsx)) values.push({kind: 'environment', name, override: 'xlsx'});
  return values;
}
