// The project library: contract version 1 (docs/redesign/contract). Never import schema 3 modules here.
export type * from './types';
export {parseProject, parseProjectText, type ParseResult} from './parse';
export {
  byCodePoint, envVar, exportVersion, flowLoop, hasGap, ruleApplies, validate, valuesIn, variablesUsed, walk, type Validation,
} from './validate';
export {flowUsage, pageUsage, usage, type Usage} from './usage';
export {className, exportProject, note, type ExportReport, type ExportResult, type LeftOut} from './export';
export {backupText, restoreBackup, type RestoreResult} from './backup';
export {
  addComponent, addTest, deleteComponent, deleteTest, editFlow, editPage, editSettings, editTest, newProject, organizeTest,
  repeatedTestIds, restoreComponentVersion, restoreTestVersion, setTestArchived, setTestStatus, withDefaultEnvironment,
  type EditCode, type EditResult, type Settings,
} from './edits';
export {
  countText, elementText, idFromName, pageClass, selectorText, stepLines, stepText, usageText, valueText,
} from './describe';
export {exportZip, parseCsv, tableFromCsv, type TableResult} from './files';
export {
  flattenSteps, insertStep, moveStep, referencesOf, removeStep, replaceStep, samePath, stepAt, stepsBefore, unwrapRule, valuesOf, wrapInRule,
  type StepEntry, type StepPath,
} from './steps';
export {
  applyImport, planImport, readImport, seleniumSelector,
  type ImportAction, type ImportChoice, type ImportedTest, type ImportFormat, type ImportOptions, type ImportOutcome, type ImportPlan, type ImportRead,
  type ImportTarget, type PlannedElement, type PlannedPage, type PlannedTest,
} from './imports';
export {stepPreview, testPreview, type FilePreview, type StepPreview} from './preview';
export {compareVersions, versionSummary, type Change} from './compare';
export {
  addEvent, applyRecording, elementName, hasCheck, isRecording, isVariablePart, newRecording, normalizePath, pageName, pathPattern, recognizePage,
  looksSecret, recordingProject, recordingTestId, setStepValue, snapshotOf, undoStep,
  type LibrarySnapshot, type NewTest, type ProposedElement, type ProposedPage, type RecordedStep, type RecordedTarget, type RecorderEvent,
  type Recording, type RecordingNames,
} from './recording';
