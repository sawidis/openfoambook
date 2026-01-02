/**
 * Type definitions for Aggelos OpenFOAM Dashboard
 */

export interface FileInfo {
  name: string;
  path: string;
  is_dictionary: boolean;
  category: string;
}

export interface CaseInfo {
  id: string;
  name: string;
  path: string;
  has_zero: boolean;
  has_constant: boolean;
  has_system: boolean;
  files: FileInfo[];
}

export interface FileContent {
  path: string;
  content: Record<string, unknown>;
  raw: string;
}

export interface ParameterVariation {
  file_path: string;
  key_path: string;
  values?: unknown[];
  range_start?: number;
  range_end?: number;
  range_steps?: number;
}

export interface CaseDefinition {
  case_id: string;
  parameters: Record<string, unknown>;
  notes: string;
}

export interface StudyDefinition {
  name: string;
  template_case: string;
  output_dir: string;
  parameters: ParameterVariation[];
  combination: 'full' | 'zip';
  cases: CaseDefinition[];
}

export interface StudyPreview {
  case_count: number;
  cases: CaseDefinition[];
}

export interface StudyResult {
  name: string;
  template_case: string;
  output_dir: string;
  generated_cases: string[];
}
