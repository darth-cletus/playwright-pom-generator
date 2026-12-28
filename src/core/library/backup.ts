// JSON backup of a whole project, history and archived tests included (SPEC X6).
import {parseProjectText} from './parse';
import type {Project} from './types';
import {validate} from './validate';

export type RestoreResult =
  | {ok: true; project: Project; problems: string[]; warnings: string[]}
  | {ok: false; errors: string[]};

/** The backup file's text. Restoring it gives back an equal project. */
export function backupText(project: Project): string {
  return `${JSON.stringify(project, null, 2)}\n`;
}

/**
 * Read a backup. A file that does not match the schema is refused. Reference problems that would stop
 * an export are returned with the project, so a backup always restores and the problems can be fixed.
 */
export function restoreBackup(text: string): RestoreResult {
  const parsed = parseProjectText(text);
  if (!parsed.ok) return parsed;
  const {errors, warnings} = validate(parsed.project);
  return {ok: true, project: parsed.project, problems: errors, warnings};
}
