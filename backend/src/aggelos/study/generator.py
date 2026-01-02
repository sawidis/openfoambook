"""Parameter study generator for creating case variations."""

import csv
import itertools
import shutil
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Optional

from ..parser import SimpleParser, DictValue


@dataclass
class ParameterVariation:
    """Definition of a parameter to vary in a study."""
    file_path: str  # Relative path, e.g., "constant/transportProperties"
    key_path: str   # Dot notation, e.g., "water.nu"
    values: list[Any] = field(default_factory=list)
    # Alternative: range specification
    range_start: Optional[float] = None
    range_end: Optional[float] = None
    range_steps: Optional[int] = None

    def get_values(self) -> list[Any]:
        """Get all values for this parameter."""
        if self.values:
            return self.values

        if self.range_start is not None and self.range_end is not None:
            steps = self.range_steps or 10
            step_size = (self.range_end - self.range_start) / (steps - 1)
            return [self.range_start + i * step_size for i in range(steps)]

        return []


@dataclass
class CaseDefinition:
    """Definition of a single case in a study."""
    case_id: str
    parameters: dict[str, Any] = field(default_factory=dict)  # key_path -> value
    notes: str = ""


@dataclass
class StudyDefinition:
    """Definition of a parameter study."""
    name: str
    template_case: str
    output_dir: str
    parameters: list[ParameterVariation] = field(default_factory=list)
    combination: str = "full"  # "full" for all combinations, "zip" for paired
    cases: list[CaseDefinition] = field(default_factory=list)  # Custom case definitions


class StudyGenerator:
    """Generates parameter study cases."""

    def __init__(self):
        self.parser = SimpleParser()

    def generate(self, study: StudyDefinition) -> list[str]:
        """Generate study cases.

        Args:
            study: The study definition.

        Returns:
            List of generated case paths.
        """
        template_path = Path(study.template_case)
        output_path = Path(study.output_dir)

        if not template_path.exists():
            raise ValueError(f"Template case '{template_path}' not found")

        output_path.mkdir(parents=True, exist_ok=True)

        # Get case definitions (either custom or auto-generated)
        cases = study.cases if study.cases else self._generate_case_definitions(study)

        generated = []
        matrix_rows = []

        for case_def in cases:
            case_path = output_path / case_def.case_id

            # Copy template
            if case_path.exists():
                shutil.rmtree(case_path)
            shutil.copytree(template_path, case_path)

            # Apply parameter modifications
            for key_path, value in case_def.parameters.items():
                self._apply_parameter(case_path, key_path, value)

            generated.append(str(case_path))

            # Build matrix row
            row = {"case_id": case_def.case_id, "notes": case_def.notes}
            row.update(case_def.parameters)
            matrix_rows.append(row)

        # Write study matrix
        self._write_matrix(output_path, matrix_rows)

        return generated

    def _generate_case_definitions(self, study: StudyDefinition) -> list[CaseDefinition]:
        """Auto-generate case definitions from parameter variations."""
        cases = []

        # Get all parameter values
        param_values = []
        param_keys = []
        for param in study.parameters:
            param_keys.append(f"{param.file_path}:{param.key_path}")
            param_values.append(param.get_values())

        # Generate combinations
        if study.combination == "full":
            combinations = list(itertools.product(*param_values))
        else:  # zip
            combinations = list(zip(*param_values))

        # Create case definitions
        for i, combo in enumerate(combinations, start=1):
            case_id = f"case{i:03d}"
            params = {}
            for key, value in zip(param_keys, combo):
                params[key] = value

            cases.append(CaseDefinition(case_id=case_id, parameters=params))

        return cases

    def _apply_parameter(self, case_path: Path, key_path: str, value: Any) -> None:
        """Apply a parameter modification to a case.

        Args:
            case_path: Path to the case.
            key_path: Combined file:key path, e.g., "constant/transportProperties:water.nu"
            value: New value to set.
        """
        # Parse file:key format
        if ":" in key_path:
            file_path, dict_key = key_path.split(":", 1)
        else:
            # Assume the key_path contains the file path implicitly
            raise ValueError(f"Invalid key_path format: {key_path}. Expected 'file:key'")

        full_file_path = case_path / file_path

        if not full_file_path.exists():
            raise ValueError(f"File not found: {full_file_path}")

        # Parse the dictionary
        doc = self.parser.parse(full_file_path)

        # Set the value
        value_str = str(value)
        new_value = DictValue(raw=value_str)
        if not doc.set_value(dict_key, new_value):
            raise ValueError(f"Failed to set {dict_key} in {file_path}")

        # Write back
        self.parser.write(doc, full_file_path)

    def _write_matrix(self, output_path: Path, rows: list[dict]) -> None:
        """Write the study matrix CSV file."""
        if not rows:
            return

        matrix_path = output_path / "study_matrix.csv"

        # Get all column names
        columns = ["case_id"]
        for row in rows:
            for key in row.keys():
                if key not in columns:
                    columns.append(key)

        # Ensure notes is last
        if "notes" in columns:
            columns.remove("notes")
            columns.append("notes")

        with open(matrix_path, "w", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=columns)
            writer.writeheader()
            writer.writerows(rows)

    def add_custom_case(
        self,
        study: StudyDefinition,
        case_id: str,
        parameters: dict[str, Any],
        notes: str = ""
    ) -> None:
        """Add a custom case definition to a study.

        Args:
            study: The study to modify.
            case_id: Custom case ID (e.g., "REF_001").
            parameters: Parameter values for this case.
            notes: Optional notes about this case.
        """
        case_def = CaseDefinition(
            case_id=case_id,
            parameters=parameters,
            notes=notes
        )
        study.cases.append(case_def)
