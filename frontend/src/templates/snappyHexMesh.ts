/**
 * Templates for snappyHexMeshDict
 */

import type { Template, TemplateCategory } from './types';

// Helper to format vector
const vec = (v: number[]) => `(${v.join(' ')})`;

// Geometry templates
const geometryTemplates: Template[] = [
  {
    id: 'box',
    label: 'Box',
    description: 'Axis-aligned bounding box',
    category: 'geometry',
    targetBlock: 'geometry',
    fields: [
      { key: 'name', label: 'Name', type: 'string', default: 'box1' },
      { key: 'min', label: 'Min Point', type: 'vector', default: [0, 0, 0] },
      { key: 'max', label: 'Max Point', type: 'vector', default: [1, 1, 1] },
    ],
    generate: (v) => `${v.name}
{
    type searchableBox;
    min ${vec(v.min as number[])};
    max ${vec(v.max as number[])};
}`,
  },
  {
    id: 'sphere',
    label: 'Sphere',
    description: 'Spherical region',
    category: 'geometry',
    targetBlock: 'geometry',
    fields: [
      { key: 'name', label: 'Name', type: 'string', default: 'sphere1' },
      { key: 'centre', label: 'Centre', type: 'vector', default: [0, 0, 0] },
      { key: 'radius', label: 'Radius', type: 'number', default: 1 },
    ],
    generate: (v) => `${v.name}
{
    type searchableSphere;
    centre ${vec(v.centre as number[])};
    radius ${v.radius};
}`,
  },
  {
    id: 'cylinder',
    label: 'Cylinder',
    description: 'Cylindrical region',
    category: 'geometry',
    targetBlock: 'geometry',
    fields: [
      { key: 'name', label: 'Name', type: 'string', default: 'cylinder1' },
      { key: 'point1', label: 'Point 1 (axis start)', type: 'vector', default: [0, 0, 0] },
      { key: 'point2', label: 'Point 2 (axis end)', type: 'vector', default: [0, 1, 0] },
      { key: 'radius', label: 'Radius', type: 'number', default: 0.5 },
    ],
    generate: (v) => `${v.name}
{
    type searchableCylinder;
    point1 ${vec(v.point1 as number[])};
    point2 ${vec(v.point2 as number[])};
    radius ${v.radius};
}`,
  },
  {
    id: 'plane',
    label: 'Plane',
    description: 'Infinite plane',
    category: 'geometry',
    targetBlock: 'geometry',
    fields: [
      { key: 'name', label: 'Name', type: 'string', default: 'plane1' },
      { key: 'basePoint', label: 'Base Point', type: 'vector', default: [0, 0, 0] },
      { key: 'normal', label: 'Normal Vector', type: 'vector', default: [0, 0, 1] },
    ],
    generate: (v) => `${v.name}
{
    type searchablePlane;
    planeType pointAndNormal;
    pointAndNormalDict
    {
        point ${vec(v.basePoint as number[])};
        normal ${vec(v.normal as number[])};
    }
}`,
  },
  {
    id: 'triSurfaceMesh',
    label: 'STL/OBJ File',
    description: 'Import geometry from STL or OBJ file',
    category: 'geometry',
    targetBlock: 'geometry',
    fields: [
      { key: 'name', label: 'Name', type: 'string', default: 'surface1' },
      { key: 'file', label: 'File Name', type: 'string', default: 'geometry.stl', description: 'File in constant/triSurface/' },
    ],
    generate: (v) => `${v.name}
{
    type triSurfaceMesh;
    file "${v.file}";
}`,
  },
  {
    id: 'searchableBox',
    label: 'Refinement Box',
    description: 'Named box for volume refinement',
    category: 'geometry',
    targetBlock: 'geometry',
    fields: [
      { key: 'name', label: 'Name', type: 'string', default: 'refinementBox1' },
      { key: 'min', label: 'Min Point', type: 'vector', default: [-1, -1, -1] },
      { key: 'max', label: 'Max Point', type: 'vector', default: [1, 1, 1] },
    ],
    generate: (v) => `${v.name}
{
    type searchableBox;
    min ${vec(v.min as number[])};
    max ${vec(v.max as number[])};
}`,
  },
];

// Refinement templates
const refinementTemplates: Template[] = [
  {
    id: 'surfaceRefinement',
    label: 'Surface Refinement',
    description: 'Refine mesh near a geometry surface',
    category: 'refinement',
    targetBlock: 'refinementSurfaces',
    fields: [
      { key: 'name', label: 'Geometry Name', type: 'string', default: 'surface1', description: 'Must match a geometry name' },
      { key: 'minLevel', label: 'Min Level', type: 'number', default: 2 },
      { key: 'maxLevel', label: 'Max Level', type: 'number', default: 4 },
    ],
    generate: (v) => `${v.name}
{
    level (${v.minLevel} ${v.maxLevel});
}`,
  },
  {
    id: 'regionRefinement',
    label: 'Region Refinement',
    description: 'Refine mesh inside a volume region',
    category: 'refinement',
    targetBlock: 'refinementRegions',
    fields: [
      { key: 'name', label: 'Region Name', type: 'string', default: 'refinementBox1', description: 'Must match a geometry name' },
      { key: 'mode', label: 'Mode', type: 'select', default: 'inside', options: ['inside', 'outside', 'distance'] },
      { key: 'levels', label: 'Refinement Level', type: 'number', default: 3 },
    ],
    generate: (v) => `${v.name}
{
    mode ${v.mode};
    levels ((1e15 ${v.levels}));
}`,
  },
  {
    id: 'featureEdge',
    label: 'Feature Edge',
    description: 'Refine along sharp edges from eMesh file',
    category: 'refinement',
    targetBlock: 'features',
    fields: [
      { key: 'file', label: 'eMesh File', type: 'string', default: 'geometry.eMesh', description: 'File in constant/triSurface/' },
      { key: 'level', label: 'Refinement Level', type: 'number', default: 3 },
    ],
    generate: (v) => `{
    file "${v.file}";
    level ${v.level};
}`,
  },
];

// Layer templates
const layerTemplates: Template[] = [
  {
    id: 'surfaceLayers',
    label: 'Surface Layers',
    description: 'Add boundary layers to a patch',
    category: 'layers',
    targetBlock: 'addLayersControls.layers',
    fields: [
      { key: 'patch', label: 'Patch Name', type: 'string', default: 'wall' },
      { key: 'nSurfaceLayers', label: 'Number of Layers', type: 'number', default: 3 },
    ],
    generate: (v) => `"${v.patch}"
{
    nSurfaceLayers ${v.nSurfaceLayers};
}`,
  },
];

export const snappyHexMeshCategories: TemplateCategory[] = [
  {
    id: 'geometry',
    label: 'Geometry',
    templates: geometryTemplates,
  },
  {
    id: 'refinement',
    label: 'Refinement',
    templates: refinementTemplates,
  },
  {
    id: 'layers',
    label: 'Layers',
    templates: layerTemplates,
  },
];
