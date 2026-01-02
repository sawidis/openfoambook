# OpenFOAM Dashboard Design - "Aggelos"

**Date:** 2026-01-02
**Status:** Approved

## Overview

A web-based dashboard for managing OpenFOAM computational fluid dynamics cases. The dashboard reads OpenFOAM case folders, parses dictionary files, presents them in an editable browser interface, and enables parameter studies with test program matrix management.

## Technology Stack

| Component | Technology |
|-----------|------------|
| Backend | FastAPI (Python 3.11+) |
| Frontend | React 18 + TypeScript |
| UI Library | Material UI (MUI) |
| Backend Tooling | uv |
| Frontend Tooling | Vite |
| OpenFOAM Target | ESI OpenCFD (openfoam.com) |

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     React Frontend                          │
│  ┌─────────────┐ ┌─────────────┐ ┌────────────────────────┐│
│  │ Case Browser│ │Dict Editor  │ │ Parameter Study Builder││
│  └─────────────┘ └─────────────┘ └────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
                            │ REST API
┌─────────────────────────────────────────────────────────────┐
│                    FastAPI Backend                          │
│  ┌─────────────┐ ┌─────────────┐ ┌────────────────────────┐│
│  │ Case Manager│ │Dict Parser  │ │ Study Generator        ││
│  └─────────────┘ └─────────────┘ └────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
                            │
┌─────────────────────────────────────────────────────────────┐
│                    File System                              │
│  ┌─────────────┐ ┌─────────────┐ ┌────────────────────────┐│
│  │ Case Folders│ │ Schemas     │ │ Generated Studies      ││
│  │ (templates) │ │ (optional)  │ │ (output cases)         ││
│  └─────────────┘ └─────────────┘ └────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```

## Parser Design

The parser is isolated behind an abstract interface for easy replacement:

```
┌─────────────────────────────────────────────────────────────┐
│              ParserInterface (Abstract)                     │
│  - parse(file_path) -> DictDocument                         │
│  - write(doc: DictDocument, file_path)                      │
│  - validate(doc: DictDocument) -> List[Error]               │
└─────────────────────────────────────────────────────────────┘
                         ▲
                         │ implements
          ┌──────────────┼──────────────┐
          │              │              │
┌─────────────────┐ ┌─────────────┐ ┌─────────────────┐
│ SimpleParser    │ │ PyFoamParser│ │ FutureParser    │
│ (initial impl)  │ │ (wrapper)   │ │ (swap later)    │
└─────────────────┘ └─────────────┘ └─────────────────┘
```

### Data Model

```python
@dataclass
class DictEntry:
    key: str
    value: Union[str, int, float, list, 'DictBlock']
    comment: Optional[str]

@dataclass
class DictBlock:
    name: str
    entries: List[DictEntry]
```

### Optional Schema Overlays

For known dictionary types, YAML schemas provide enhanced UX:

```yaml
# schemas/transportProperties.yaml
fields:
  nu:
    type: float
    unit: m²/s
    range: [1e-9, 1e-3]
    description: Kinematic viscosity
```

## Case Manager

### Case Structure Detection

```
damBreak/
├── 0/              ← Initial conditions
│   ├── alpha.water
│   ├── p_rgh
│   └── U
├── constant/       ← Physical properties
│   ├── transportProperties
│   ├── turbulenceProperties
│   └── g
├── system/         ← Solver settings
│   ├── controlDict
│   ├── fvSchemes
│   ├── fvSolution
│   ├── blockMeshDict
│   └── setFieldsDict
└── Allrun          ← Scripts (optional)
```

### API Endpoints

```
GET  /api/cases                    # List available cases
GET  /api/cases/{id}               # Get case structure
GET  /api/cases/{id}/files/{path}  # Get parsed dictionary
PUT  /api/cases/{id}/files/{path}  # Update dictionary
POST /api/cases                    # Create case from template
```

## Parameter Study Builder

### Study Definition

```python
@dataclass
class ParameterVariation:
    file_path: str          # "constant/transportProperties"
    key_path: str           # "water.nu" (dot notation for nested)
    values: List[Any]       # [1e-06, 1e-05, 1e-04]
    # OR
    range: Tuple[float, float, int]  # (start, end, steps)

@dataclass
class StudyDefinition:
    template_case: str
    output_dir: str
    parameters: List[ParameterVariation]
    combination: str        # "full" (all combos) or "zip" (paired)
```

### Output Structure

Cases use serial numbering with optional custom IDs:

```
studies/viscosity_study/
├── case001/
├── case002/
├── REF_001/          # Custom ID for reference case
├── HV_001/           # Custom ID for high viscosity
└── study_matrix.csv  # Maps case ID → parameters
```

### Test Program Matrix

| Case ID | nu (water) | endTime | Notes |
|---------|------------|---------|-------|
| case001 | 1e-06 | 0.5 | Baseline |
| case002 | 1e-06 | 1.0 | Extended run |
| REF_001 | 5e-06 | 0.5 | Reference case |
| HV_001 | 1e-05 | 0.5 | High viscosity |

## Frontend Components

- **CaseBrowser**: Tree view of cases and their files
- **DictEditor**: Form-based editor for dictionary files
- **RawEditor**: Fallback text editor for complex syntax
- **StudyBuilder**: Define parameter variations, preview matrix, generate cases
- **StudyMatrix**: View/edit test program table (spreadsheet-like)

## Project Structure

```
aggelos/
├── backend/
│   ├── pyproject.toml          # uv managed
│   ├── src/
│   │   └── aggelos/
│   │       ├── __init__.py
│   │       ├── main.py         # FastAPI app
│   │       ├── api/
│   │       │   ├── cases.py
│   │       │   └── studies.py
│   │       ├── parser/
│   │       │   ├── interface.py
│   │       │   ├── simple.py
│   │       │   └── models.py
│   │       ├── case_manager/
│   │       │   └── manager.py
│   │       └── study/
│   │           └── generator.py
│   └── tests/
│       └── test_parser.py
├── frontend/
│   ├── package.json
│   ├── src/
│   │   ├── App.tsx
│   │   ├── components/
│   │   │   ├── CaseBrowser.tsx
│   │   │   ├── DictEditor.tsx
│   │   │   └── StudyBuilder.tsx
│   │   └── api/
│   │       └── client.ts
│   └── vite.config.ts
├── tutorials/                  # Test cases
│   ├── damBreak/
│   └── motorBike/
└── schemas/                    # Optional dictionary schemas
    └── transportProperties.yaml
```

## Test Cases

Development and testing will use:
- **damBreak** (interFoam) - Multiphase VOF tutorial
- **motorBike** (simpleFoam) - External aerodynamics with snappyHexMesh

## Deployment

Initially runs on local workstation (localhost). No authentication required.

## Future Phases

1. **Run Queue**: Track simulation status (running/completed/failed)
2. **Results Comparison**: Compare outputs across study cases
3. **SLURM Integration**: Submit jobs to HPC cluster
