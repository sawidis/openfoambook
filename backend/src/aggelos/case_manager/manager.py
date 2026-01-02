"""OpenFOAM case manager for discovering and managing cases."""

import shutil
from dataclasses import dataclass, field
from pathlib import Path
from typing import Optional


@dataclass
class FileInfo:
    """Information about a file in a case."""
    name: str
    path: str  # Relative path from case root
    full_path: str
    is_dictionary: bool = True
    category: str = "other"  # 0, constant, system, other


@dataclass
class CaseInfo:
    """Information about an OpenFOAM case."""
    id: str
    name: str
    path: str
    files: list[FileInfo] = field(default_factory=list)
    has_zero: bool = False
    has_constant: bool = False
    has_system: bool = False


class CaseManager:
    """Manages OpenFOAM case directories."""

    # Standard OpenFOAM case directories
    CASE_DIRS = {"0", "constant", "system"}

    # Files that are typically not dictionaries
    NON_DICT_PATTERNS = {
        "Allrun", "Allclean", "Allrun.pre", "Allrun.post",
        ".foam", ".OpenFOAM"
    }

    def __init__(self, base_path: str):
        """Initialize case manager.

        Args:
            base_path: Base directory containing cases.
        """
        self.base_path = Path(base_path).resolve()
        self._cases: dict[str, CaseInfo] = {}

    def scan(self) -> list[CaseInfo]:
        """Scan base path for OpenFOAM cases."""
        self._cases.clear()

        if not self.base_path.exists():
            return []

        # Check if base_path itself is a case
        if self._is_case(self.base_path):
            case = self._scan_case(self.base_path)
            self._cases[case.id] = case
            return [case]

        # Otherwise, scan subdirectories
        for path in self.base_path.iterdir():
            if path.is_dir() and self._is_case(path):
                case = self._scan_case(path)
                self._cases[case.id] = case

        return list(self._cases.values())

    def get_case(self, case_id: str) -> Optional[CaseInfo]:
        """Get case by ID."""
        return self._cases.get(case_id)

    def get_cases(self) -> list[CaseInfo]:
        """Get all discovered cases."""
        return list(self._cases.values())

    def copy_case(
        self,
        source_id: str,
        dest_name: str,
        dest_path: Optional[str] = None
    ) -> CaseInfo:
        """Copy a case to create a new one.

        Args:
            source_id: ID of the source case.
            dest_name: Name for the new case.
            dest_path: Optional destination path (defaults to base_path).

        Returns:
            The new case info.

        Raises:
            ValueError: If source case not found.
        """
        source = self._cases.get(source_id)
        if not source:
            raise ValueError(f"Source case '{source_id}' not found")

        dest_dir = Path(dest_path) if dest_path else self.base_path
        dest_case_path = dest_dir / dest_name

        if dest_case_path.exists():
            raise ValueError(f"Destination '{dest_case_path}' already exists")

        # Copy the case directory
        shutil.copytree(source.path, dest_case_path)

        # Scan and register the new case
        new_case = self._scan_case(dest_case_path)
        self._cases[new_case.id] = new_case

        return new_case

    def _is_case(self, path: Path) -> bool:
        """Check if a directory is an OpenFOAM case."""
        if not path.is_dir():
            return False

        # Must have at least system directory with controlDict
        system_dir = path / "system"
        if not system_dir.is_dir():
            return False

        control_dict = system_dir / "controlDict"
        return control_dict.exists()

    def _scan_case(self, path: Path) -> CaseInfo:
        """Scan a case directory and return its info."""
        case_id = path.name
        case = CaseInfo(
            id=case_id,
            name=case_id,
            path=str(path),
        )

        # Scan standard directories
        for dir_name in ["0", "constant", "system"]:
            dir_path = path / dir_name
            if dir_path.is_dir():
                if dir_name == "0":
                    case.has_zero = True
                elif dir_name == "constant":
                    case.has_constant = True
                elif dir_name == "system":
                    case.has_system = True

                for file_path in dir_path.iterdir():
                    if file_path.is_file():
                        file_info = self._scan_file(file_path, path, dir_name)
                        case.files.append(file_info)

        # Scan for scripts and other files in root
        for file_path in path.iterdir():
            if file_path.is_file():
                file_info = self._scan_file(file_path, path, "root")
                case.files.append(file_info)

        return case

    def _scan_file(self, file_path: Path, case_path: Path, category: str) -> FileInfo:
        """Scan a file and return its info."""
        rel_path = file_path.relative_to(case_path)
        is_dict = self._is_dictionary(file_path)

        return FileInfo(
            name=file_path.name,
            path=str(rel_path),
            full_path=str(file_path),
            is_dictionary=is_dict,
            category=category,
        )

    def _is_dictionary(self, path: Path) -> bool:
        """Check if a file is likely an OpenFOAM dictionary."""
        name = path.name

        # Check against known non-dictionary patterns
        if name in self.NON_DICT_PATTERNS:
            return False

        # Check for common non-dict extensions
        if path.suffix in {".sh", ".py", ".log", ".txt", ".md", ".csv"}:
            return False

        # Try to detect FoamFile header
        try:
            with open(path, "r") as f:
                content = f.read(500)
                return "FoamFile" in content
        except (IOError, UnicodeDecodeError):
            return False
