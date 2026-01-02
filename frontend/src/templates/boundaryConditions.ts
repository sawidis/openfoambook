/**
 * Templates for boundary conditions (0/ files)
 */

import type { Template, TemplateCategory } from './types';

// Helper to format vector
const vec = (v: number[]) => `(${v.join(' ')})`;

// Detect field type from filename
export function getFieldType(filename: string): 'vector' | 'scalar' {
  const vectorFields = ['U'];
  const name = filename.replace(/^.*\//, '');
  return vectorFields.includes(name) ? 'vector' : 'scalar';
}

// Common boundary condition templates
const boundaryTemplates: Template[] = [
  {
    id: 'fixedValue',
    label: 'Fixed Value',
    description: 'Constant value at boundary',
    category: 'boundary',
    targetBlock: 'boundaryField',
    fields: [
      { key: 'patch', label: 'Patch Name', type: 'string', default: 'inlet' },
      { key: 'valueType', label: 'Value Type', type: 'select', default: 'vector', options: ['scalar', 'vector'] },
      { key: 'scalarValue', label: 'Scalar Value', type: 'number', default: 0 },
      { key: 'vectorValue', label: 'Vector Value', type: 'vector', default: [0, 0, 0] },
    ],
    generate: (v) => {
      const value = v.valueType === 'vector'
        ? `uniform ${vec(v.vectorValue as number[])}`
        : `uniform ${v.scalarValue}`;
      return `${v.patch}
{
    type            fixedValue;
    value           ${value};
}`;
    },
  },
  {
    id: 'zeroGradient',
    label: 'Zero Gradient',
    description: 'Zero normal gradient at boundary',
    category: 'boundary',
    targetBlock: 'boundaryField',
    fields: [
      { key: 'patch', label: 'Patch Name', type: 'string', default: 'outlet' },
    ],
    generate: (v) => `${v.patch}
{
    type            zeroGradient;
}`,
  },
  {
    id: 'inletOutlet',
    label: 'Inlet/Outlet',
    description: 'Switches based on flow direction',
    category: 'boundary',
    targetBlock: 'boundaryField',
    fields: [
      { key: 'patch', label: 'Patch Name', type: 'string', default: 'opening' },
      { key: 'valueType', label: 'Value Type', type: 'select', default: 'vector', options: ['scalar', 'vector'] },
      { key: 'scalarValue', label: 'Inlet Scalar Value', type: 'number', default: 0 },
      { key: 'vectorValue', label: 'Inlet Vector Value', type: 'vector', default: [0, 0, 0] },
    ],
    generate: (v) => {
      const inletValue = v.valueType === 'vector'
        ? `uniform ${vec(v.vectorValue as number[])}`
        : `uniform ${v.scalarValue}`;
      return `${v.patch}
{
    type            inletOutlet;
    inletValue      ${inletValue};
    value           ${inletValue};
}`;
    },
  },
  {
    id: 'fixedFluxPressure',
    label: 'Fixed Flux Pressure',
    description: 'Pressure boundary with fixed flux (for walls)',
    category: 'boundary',
    targetBlock: 'boundaryField',
    fields: [
      { key: 'patch', label: 'Patch Name', type: 'string', default: 'wall' },
      { key: 'value', label: 'Initial Value', type: 'number', default: 0 },
    ],
    generate: (v) => `${v.patch}
{
    type            fixedFluxPressure;
    value           uniform ${v.value};
}`,
  },
  {
    id: 'noSlip',
    label: 'No Slip',
    description: 'Zero velocity wall boundary',
    category: 'boundary',
    targetBlock: 'boundaryField',
    fields: [
      { key: 'patch', label: 'Patch Name', type: 'string', default: 'wall' },
    ],
    generate: (v) => `${v.patch}
{
    type            noSlip;
}`,
  },
  {
    id: 'slip',
    label: 'Slip',
    description: 'Zero shear wall (free-slip)',
    category: 'boundary',
    targetBlock: 'boundaryField',
    fields: [
      { key: 'patch', label: 'Patch Name', type: 'string', default: 'symmetryPlane' },
    ],
    generate: (v) => `${v.patch}
{
    type            slip;
}`,
  },
  {
    id: 'symmetry',
    label: 'Symmetry',
    description: 'Symmetry plane boundary',
    category: 'boundary',
    targetBlock: 'boundaryField',
    fields: [
      { key: 'patch', label: 'Patch Name', type: 'string', default: 'symmetry' },
    ],
    generate: (v) => `${v.patch}
{
    type            symmetry;
}`,
  },
  {
    id: 'empty',
    label: 'Empty',
    description: '2D case boundary (front/back)',
    category: 'boundary',
    targetBlock: 'boundaryField',
    fields: [
      { key: 'patch', label: 'Patch Name', type: 'string', default: 'frontAndBack' },
    ],
    generate: (v) => `${v.patch}
{
    type            empty;
}`,
  },
  {
    id: 'calculated',
    label: 'Calculated',
    description: 'Derived from other fields',
    category: 'boundary',
    targetBlock: 'boundaryField',
    fields: [
      { key: 'patch', label: 'Patch Name', type: 'string', default: 'wall' },
      { key: 'value', label: 'Initial Value', type: 'number', default: 0 },
    ],
    generate: (v) => `${v.patch}
{
    type            calculated;
    value           uniform ${v.value};
}`,
  },
  {
    id: 'turbulentIntensityKineticEnergyInlet',
    label: 'Turbulent k Inlet',
    description: 'k from turbulence intensity',
    category: 'boundary',
    targetBlock: 'boundaryField',
    fields: [
      { key: 'patch', label: 'Patch Name', type: 'string', default: 'inlet' },
      { key: 'intensity', label: 'Turbulence Intensity', type: 'number', default: 0.05, description: 'Typically 0.01-0.10' },
      { key: 'value', label: 'Initial k Value', type: 'number', default: 1 },
    ],
    generate: (v) => `${v.patch}
{
    type            turbulentIntensityKineticEnergyInlet;
    intensity       ${v.intensity};
    value           uniform ${v.value};
}`,
  },
  {
    id: 'turbulentMixingLengthFrequencyInlet',
    label: 'Turbulent omega Inlet',
    description: 'omega from mixing length',
    category: 'boundary',
    targetBlock: 'boundaryField',
    fields: [
      { key: 'patch', label: 'Patch Name', type: 'string', default: 'inlet' },
      { key: 'mixingLength', label: 'Mixing Length', type: 'number', default: 0.01, description: 'Characteristic length scale' },
      { key: 'value', label: 'Initial omega Value', type: 'number', default: 100 },
    ],
    generate: (v) => `${v.patch}
{
    type            turbulentMixingLengthFrequencyInlet;
    mixingLength    ${v.mixingLength};
    value           uniform ${v.value};
}`,
  },
];

export const boundaryConditionCategories: TemplateCategory[] = [
  {
    id: 'boundary',
    label: 'Boundary Conditions',
    templates: boundaryTemplates,
  },
];
