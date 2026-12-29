// The project library format: docs/redesign/contract/project.schema.json, schema version 1.
// This module and its siblings never import the schema 3 project code.

export type Selector =
  | {by: 'role'; role: string; value: string}
  | {by: 'label' | 'text' | 'placeholder' | 'test_id' | 'css' | 'xpath'; value: string};

export interface Element {
  id: string;
  name: string;
  /** Preferred first, then backups. */
  selectors: Selector[];
}

export interface Page {
  id: string;
  name: string;
  /** null when the page has many addresses, such as a product page. */
  path: string | null;
  version: number;
  elements: Element[];
  /** Earlier versions, oldest first. */
  history?: PageVersion[];
}

/** UTC time a version was saved, such as 2026-12-28T10:15:00Z. */
export type SavedAt = string;

export type PageVersion = Omit<Page, 'id' | 'history'> & {savedAt: SavedAt};

export type Value =
  | {literal: string}
  | {var: string}
  | {generated: string}
  | {input: string}
  | {column: string}
  | {template: string};

export interface Rule {
  subject: 'environment';
  is: 'equal' | 'not';
  value: string;
}

export type Step = (
  | {action: 'open'; page: string; path?: Value}
  | {action: 'click'; element: string}
  | {action: 'fill'; element: string; value: Value}
  | {action: 'flow'; flow: string; args: Record<string, Value>}
  | {action: 'check'; check: 'element_visible'; element: string}
  | {action: 'check'; check: 'text_visible' | 'url_contains'; value: Value}
  | {action: 'rule'; when: Rule; steps: Step[]}
  /** An imported step that could not be converted, with its original text (SPEC X7). Never exported as a ready test. */
  | {action: 'gap'; source: string}
) & {note?: string};

export interface FlowInput {
  id: string;
  default?: string;
}

export interface Flow {
  id: string;
  name: string;
  module: string;
  version: number;
  inputs: FlowInput[];
  steps: Step[];
  /** Earlier versions, oldest first. */
  history?: FlowVersion[];
}

export type FlowVersion = Omit<Flow, 'id' | 'history'> & {savedAt: SavedAt};

export type TestStatus = 'draft' | 'ready' | 'needs_update';

export interface Test {
  id: string;
  name: string;
  suite: string;
  status: TestStatus;
  version: number;
  tags: string[];
  dataTable?: string;
  steps: Step[];
  /** Archived tests are never exported and can be restored (SPEC L3). */
  archived?: boolean;
  /** Earlier versions of the content, oldest first. Suite and tags are not versioned. */
  history?: TestVersion[];
}

export type TestVersion = Pick<Test, 'name' | 'status' | 'version' | 'dataTable' | 'steps'> & {savedAt: SavedAt};

export type Variable =
  | {
      id: string;
      kind: 'env';
      /** Environment variable name per environment. No entry: same as the default. null: missing. */
      names: Record<string, string | null>;
    }
  | {id: string; kind: 'generated'; emailPrefix: string; emailDomain: string; passwordPrefix: string};

export interface DataTable {
  id: string;
  columns: string[];
  rows: string[][];
}

export interface Named {
  id: string;
  name: string;
}

export interface Project {
  schemaVersion: 1;
  project: {name: string; defaultEnvironment: string};
  environments: Named[];
  variables: Variable[];
  dataTables: DataTable[];
  pages: Page[];
  flows: Flow[];
  suites: Named[];
  tests: Test[];
}
