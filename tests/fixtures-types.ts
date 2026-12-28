import type {ProjectLibrary} from '../src/core/project';

export type StoredCatalog = ProjectLibrary & {
  authoring: {receipts: unknown[]; checkpoints: {id: string; serialized: string}[]};
};

interface ProjectManifest {
  environmentVariables: string[];
  project: {
    tests: {id: string; name: string; files: string[]; workflows: string[]}[];
    pages: {id: string}[];
  };
}

export function projectManifest(json: string): ProjectManifest {
  return JSON.parse(json) as ProjectManifest;
}
