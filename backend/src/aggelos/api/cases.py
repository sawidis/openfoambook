"""API routes for case management."""

from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from ..case_manager import CaseManager, CaseInfo, FileInfo
from ..parser import SimpleParser, DictDocument, ParserError


router = APIRouter(prefix="/cases", tags=["cases"])

# Global instances (will be properly initialized via dependency injection later)
_case_manager: CaseManager | None = None
_parser = SimpleParser()


class CaseResponse(BaseModel):
    """Response model for a case."""
    id: str
    name: str
    path: str
    has_zero: bool
    has_constant: bool
    has_system: bool
    files: list[dict]


class FileContentResponse(BaseModel):
    """Response model for file content."""
    path: str
    content: dict[str, Any]
    raw: str


class UpdateFileRequest(BaseModel):
    """Request model for updating a file."""
    key_path: str
    value: str


class CreateCaseRequest(BaseModel):
    """Request model for creating a new case."""
    template_id: str
    name: str
    dest_path: str | None = None


def get_case_manager() -> CaseManager:
    """Get or create the case manager."""
    global _case_manager
    if _case_manager is None:
        raise HTTPException(status_code=500, detail="Case manager not initialized")
    return _case_manager


def init_case_manager(base_path: str) -> None:
    """Initialize the case manager with a base path."""
    global _case_manager
    _case_manager = CaseManager(base_path)
    _case_manager.scan()


@router.get("")
async def list_cases() -> list[CaseResponse]:
    """List all available cases."""
    manager = get_case_manager()
    cases = manager.get_cases()
    return [
        CaseResponse(
            id=c.id,
            name=c.name,
            path=c.path,
            has_zero=c.has_zero,
            has_constant=c.has_constant,
            has_system=c.has_system,
            files=[
                {
                    "name": f.name,
                    "path": f.path,
                    "is_dictionary": f.is_dictionary,
                    "category": f.category,
                }
                for f in c.files
            ],
        )
        for c in cases
    ]


@router.get("/{case_id}")
async def get_case(case_id: str) -> CaseResponse:
    """Get a specific case by ID."""
    manager = get_case_manager()
    case = manager.get_case(case_id)
    if not case:
        raise HTTPException(status_code=404, detail=f"Case '{case_id}' not found")

    return CaseResponse(
        id=case.id,
        name=case.name,
        path=case.path,
        has_zero=case.has_zero,
        has_constant=case.has_constant,
        has_system=case.has_system,
        files=[
            {
                "name": f.name,
                "path": f.path,
                "is_dictionary": f.is_dictionary,
                "category": f.category,
            }
            for f in case.files
        ],
    )


@router.get("/{case_id}/files/{file_path:path}")
async def get_file(case_id: str, file_path: str) -> FileContentResponse:
    """Get parsed content of a dictionary file."""
    manager = get_case_manager()
    case = manager.get_case(case_id)
    if not case:
        raise HTTPException(status_code=404, detail=f"Case '{case_id}' not found")

    full_path = Path(case.path) / file_path
    if not full_path.exists():
        raise HTTPException(status_code=404, detail=f"File '{file_path}' not found")

    try:
        doc = _parser.parse(full_path)
        return FileContentResponse(
            path=file_path,
            content=_doc_to_dict(doc),
            raw=doc.raw_content or "",
        )
    except ParserError as e:
        raise HTTPException(status_code=422, detail=f"Parse error: {e}")


@router.put("/{case_id}/files/{file_path:path}")
async def update_file(
    case_id: str,
    file_path: str,
    request: UpdateFileRequest
) -> FileContentResponse:
    """Update a value in a dictionary file."""
    manager = get_case_manager()
    case = manager.get_case(case_id)
    if not case:
        raise HTTPException(status_code=404, detail=f"Case '{case_id}' not found")

    full_path = Path(case.path) / file_path
    if not full_path.exists():
        raise HTTPException(status_code=404, detail=f"File '{file_path}' not found")

    try:
        doc = _parser.parse(full_path)

        from ..parser import DictValue
        new_value = DictValue(raw=request.value)

        if not doc.set_value(request.key_path, new_value):
            raise HTTPException(
                status_code=400,
                detail=f"Failed to set value at '{request.key_path}'"
            )

        _parser.write(doc, full_path)

        # Re-read to return updated content
        doc = _parser.parse(full_path)
        return FileContentResponse(
            path=file_path,
            content=_doc_to_dict(doc),
            raw=doc.raw_content or "",
        )
    except ParserError as e:
        raise HTTPException(status_code=422, detail=f"Parse error: {e}")


@router.post("")
async def create_case(request: CreateCaseRequest) -> CaseResponse:
    """Create a new case from a template."""
    manager = get_case_manager()

    try:
        new_case = manager.copy_case(
            source_id=request.template_id,
            dest_name=request.name,
            dest_path=request.dest_path,
        )
        return CaseResponse(
            id=new_case.id,
            name=new_case.name,
            path=new_case.path,
            has_zero=new_case.has_zero,
            has_constant=new_case.has_constant,
            has_system=new_case.has_system,
            files=[
                {
                    "name": f.name,
                    "path": f.path,
                    "is_dictionary": f.is_dictionary,
                    "category": f.category,
                }
                for f in new_case.files
            ],
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/rescan")
async def rescan_cases() -> list[CaseResponse]:
    """Rescan the base directory for cases."""
    manager = get_case_manager()
    cases = manager.scan()
    return [
        CaseResponse(
            id=c.id,
            name=c.name,
            path=c.path,
            has_zero=c.has_zero,
            has_constant=c.has_constant,
            has_system=c.has_system,
            files=[
                {
                    "name": f.name,
                    "path": f.path,
                    "is_dictionary": f.is_dictionary,
                    "category": f.category,
                }
                for f in c.files
            ],
        )
        for c in cases
    ]


def _doc_to_dict(doc: DictDocument) -> dict[str, Any]:
    """Convert a DictDocument to a dictionary for JSON response."""
    result: dict[str, Any] = {}

    if doc.header:
        result["_header"] = {
            "version": doc.header.version,
            "format": doc.header.format,
            "class": doc.header.class_,
            "object": doc.header.object_,
            "location": doc.header.location,
        }

    result.update(_block_to_dict(doc.root))
    return result


def _block_to_dict(block) -> dict[str, Any]:
    """Convert a DictBlock to a dictionary."""
    from ..parser import DictBlock

    result: dict[str, Any] = {}

    # Add entries
    for entry in block.entries:
        value = entry.value.parsed if entry.value.parsed is not None else entry.value.raw
        result[entry.key] = value

    # Add sub-blocks
    for sub in block.blocks:
        result[sub.name] = _block_to_dict(sub)

    return result
