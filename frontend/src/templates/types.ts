/**
 * Template type definitions
 */

export interface TemplateField {
  key: string;
  label: string;
  type: 'string' | 'number' | 'vector' | 'scalar' | 'select';
  default: string | number | number[];
  options?: string[];  // For select type
  description?: string;
}

export interface Template {
  id: string;
  label: string;
  description: string;
  category: string;
  targetBlock: string;  // Where to insert (e.g., "geometry", "refinementSurfaces")
  fields: TemplateField[];
  generate: (values: Record<string, unknown>) => string;
}

export interface TemplateCategory {
  id: string;
  label: string;
  icon?: string;
  templates: Template[];
}

export interface FileTypeTemplates {
  filePattern: RegExp | string;
  objectName?: string;  // FoamFile.object value
  categories: TemplateCategory[];
}
