/**
 * Template registry - maps file types to available templates
 */

import type { TemplateCategory } from './types';
import { snappyHexMeshCategories } from './snappyHexMesh';
import { boundaryConditionCategories } from './boundaryConditions';

export * from './types';
export { snappyHexMeshCategories } from './snappyHexMesh';
export { boundaryConditionCategories } from './boundaryConditions';

interface FileTypeConfig {
  match: (filePath: string, objectName?: string) => boolean;
  categories: TemplateCategory[];
}

const fileTypeConfigs: FileTypeConfig[] = [
  {
    // snappyHexMeshDict
    match: (filePath, objectName) =>
      filePath.includes('snappyHexMeshDict') ||
      objectName === 'snappyHexMeshDict',
    categories: snappyHexMeshCategories,
  },
  {
    // Boundary condition files (0/ folder)
    match: (filePath) => {
      // Match files in 0/ or 0.orig/ folders
      const pattern = /\/(0|0\.orig)\//;
      return pattern.test(filePath);
    },
    categories: boundaryConditionCategories,
  },
];

/**
 * Get template categories for a given file
 */
export function getTemplatesForFile(
  filePath: string,
  objectName?: string
): TemplateCategory[] {
  for (const config of fileTypeConfigs) {
    if (config.match(filePath, objectName)) {
      return config.categories;
    }
  }
  return [];
}

/**
 * Check if a file has templates available
 */
export function hasTemplates(filePath: string, objectName?: string): boolean {
  return getTemplatesForFile(filePath, objectName).length > 0;
}
