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


class InsertContentRequest(BaseModel):
    """Request model for inserting content into a file."""
    target_block: str  # e.g., "geometry", "boundaryField"
    content: str  # The content to insert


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


@router.post("/{case_id}/files/{file_path:path}/insert")
async def insert_content(
    case_id: str,
    file_path: str,
    request: InsertContentRequest
) -> FileContentResponse:
    """Insert content into a specific block of a dictionary file."""
    manager = get_case_manager()
    case = manager.get_case(case_id)
    if not case:
        raise HTTPException(status_code=404, detail=f"Case '{case_id}' not found")

    full_path = Path(case.path) / file_path
    if not full_path.exists():
        raise HTTPException(status_code=404, detail=f"File '{file_path}' not found")

    try:
        # Read the file content
        content = full_path.read_text()

        # Find the target block and insert content
        updated_content = _insert_into_block(
            content,
            request.target_block,
            request.content
        )

        if updated_content is None:
            raise HTTPException(
                status_code=400,
                detail=f"Target block '{request.target_block}' not found"
            )

        # Write the updated content
        full_path.write_text(updated_content)

        # Re-read and return
        doc = _parser.parse(full_path)
        return FileContentResponse(
            path=file_path,
            content=_doc_to_dict(doc),
            raw=doc.raw_content or "",
        )
    except ParserError as e:
        raise HTTPException(status_code=422, detail=f"Parse error: {e}")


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


import re


def _insert_into_block(content: str, target_block: str, new_content: str) -> str | None:
    """Insert content into a specific block in the file.

    Finds the target block and inserts new_content just before its closing brace.
    Handles nested blocks like "addLayersControls.layers".
    """
    # Handle nested block paths (e.g., "addLayersControls.layers")
    block_parts = target_block.split(".")

    # Find the position to insert
    pos = 0
    for i, block_name in enumerate(block_parts):
        # Find the block start
        # Match block name followed by optional whitespace and opening brace
        pattern = rf'\b{re.escape(block_name)}\s*\{{'
        match = re.search(pattern, content[pos:])
        if not match:
            return None
        pos = pos + match.end()

    # Now pos is just after the opening brace of the target block
    # Find the matching closing brace
    brace_count = 1
    insert_pos = pos

    while insert_pos < len(content) and brace_count > 0:
        char = content[insert_pos]
        if char == '{':
            brace_count += 1
        elif char == '}':
            brace_count -= 1
            if brace_count == 0:
                break
        insert_pos += 1

    if brace_count != 0:
        return None

    # insert_pos is now at the closing brace
    # Find the indentation of the block content
    # Look backwards from insert_pos to find the last newline
    last_newline = content.rfind('\n', pos, insert_pos)
    if last_newline == -1:
        indent = "    "
    else:
        # Get the indentation of the line before the closing brace
        line_start = last_newline + 1
        indent_match = re.match(r'^(\s*)', content[line_start:insert_pos])
        base_indent = indent_match.group(1) if indent_match else ""
        # Add one level of indentation for the new content
        indent = base_indent + "    " if not base_indent else base_indent

    # Indent the new content
    indented_content = "\n".join(
        indent + line if line.strip() else line
        for line in new_content.split("\n")
    )

    # Insert before the closing brace with proper formatting
    before = content[:insert_pos].rstrip()
    after = content[insert_pos:]

    return f"{before}\n\n{indented_content}\n{after}"
