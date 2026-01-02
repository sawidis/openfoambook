"""API routes for parameter studies."""

from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from ..study import StudyGenerator, StudyDefinition, ParameterVariation


router = APIRouter(prefix="/studies", tags=["studies"])

_generator = StudyGenerator()


class ParameterVariationRequest(BaseModel):
    """Request model for a parameter variation."""
    file_path: str
    key_path: str
    values: list[Any] | None = None
    range_start: float | None = None
    range_end: float | None = None
    range_steps: int | None = None


class CaseDefinitionRequest(BaseModel):
    """Request model for a custom case definition."""
    case_id: str
    parameters: dict[str, Any]
    notes: str = ""


class CreateStudyRequest(BaseModel):
    """Request model for creating a study."""
    name: str
    template_case: str
    output_dir: str
    parameters: list[ParameterVariationRequest] = []
    combination: str = "full"
    cases: list[CaseDefinitionRequest] = []


class StudyResponse(BaseModel):
    """Response model for a study."""
    name: str
    template_case: str
    output_dir: str
    generated_cases: list[str]


class PreviewResponse(BaseModel):
    """Response model for study preview."""
    case_count: int
    cases: list[dict[str, Any]]


@router.post("/preview")
async def preview_study(request: CreateStudyRequest) -> PreviewResponse:
    """Preview what cases would be generated without creating them."""
    study = _request_to_study(request)

    # Generate case definitions without actually creating files
    if study.cases:
        cases = study.cases
    else:
        cases = _generator._generate_case_definitions(study)

    preview_cases = []
    for case_def in cases:
        preview_cases.append({
            "case_id": case_def.case_id,
            "parameters": case_def.parameters,
            "notes": case_def.notes,
        })

    return PreviewResponse(
        case_count=len(preview_cases),
        cases=preview_cases,
    )


@router.post("")
async def create_study(request: CreateStudyRequest) -> StudyResponse:
    """Create a parameter study."""
    study = _request_to_study(request)

    try:
        generated = _generator.generate(study)
        return StudyResponse(
            name=study.name,
            template_case=study.template_case,
            output_dir=study.output_dir,
            generated_cases=generated,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to generate study: {e}")


def _request_to_study(request: CreateStudyRequest) -> StudyDefinition:
    """Convert a request model to a StudyDefinition."""
    params = []
    for p in request.parameters:
        params.append(ParameterVariation(
            file_path=p.file_path,
            key_path=p.key_path,
            values=p.values or [],
            range_start=p.range_start,
            range_end=p.range_end,
            range_steps=p.range_steps,
        ))

    from ..study.generator import CaseDefinition
    cases = []
    for c in request.cases:
        cases.append(CaseDefinition(
            case_id=c.case_id,
            parameters=c.parameters,
            notes=c.notes,
        ))

    return StudyDefinition(
        name=request.name,
        template_case=request.template_case,
        output_dir=request.output_dir,
        parameters=params,
        combination=request.combination,
        cases=cases,
    )
