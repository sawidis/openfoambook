/**
 * Study builder component - define parameter variations and generate cases
 */

import { useState } from 'react';
import {
  Box,
  Typography,
  TextField,
  Button,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon,
  PlayArrow as GenerateIcon,
  Visibility as PreviewIcon,
} from '@mui/icons-material';
import type { CaseInfo, ParameterVariation, StudyDefinition, StudyPreview, CaseDefinition } from '../types';
import { previewStudy, createStudy } from '../api/client';

interface StudyBuilderProps {
  selectedCase: CaseInfo | null;
}

export function StudyBuilder({ selectedCase }: StudyBuilderProps) {
  const [studyName, setStudyName] = useState('');
  const [outputDir, setOutputDir] = useState('./studies');
  const [combination, setCombination] = useState<'full' | 'zip'>('full');
  const [parameters, setParameters] = useState<ParameterVariation[]>([]);
  const [customCases, setCustomCases] = useState<CaseDefinition[]>([]);
  const [preview, setPreview] = useState<StudyPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [editingCase, setEditingCase] = useState<CaseDefinition | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const addParameter = () => {
    setParameters([
      ...parameters,
      {
        file_path: '',
        key_path: '',
        values: [],
      },
    ]);
  };

  const updateParameter = (index: number, field: keyof ParameterVariation, value: unknown) => {
    const updated = [...parameters];
    const param = updated[index];
    if (field === 'file_path' || field === 'key_path') {
      (param as { [K in typeof field]: string })[field] = value as string;
    } else if (field === 'values') {
      param.values = value as unknown[];
    } else if (field === 'range_start' || field === 'range_end' || field === 'range_steps') {
      (param as { [K in typeof field]?: number })[field] = value as number;
    }
    setParameters(updated);
  };

  const removeParameter = (index: number) => {
    setParameters(parameters.filter((_, i) => i !== index));
  };

  const parseValues = (input: string): unknown[] => {
    // Parse comma-separated values
    return input.split(',').map((v) => {
      const trimmed = v.trim();
      const num = parseFloat(trimmed);
      return isNaN(num) ? trimmed : num;
    });
  };

  const buildStudyDefinition = (): StudyDefinition => ({
    name: studyName,
    template_case: selectedCase?.path || '',
    output_dir: `${outputDir}/${studyName}`,
    parameters,
    combination,
    cases: customCases,
  });

  const handlePreview = async () => {
    if (!selectedCase) return;

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const result = await previewStudy(buildStudyDefinition());
      setPreview(result);
    } catch (err) {
      setError('Failed to generate preview');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async () => {
    if (!selectedCase) return;

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const result = await createStudy(buildStudyDefinition());
      setSuccess(`Generated ${result.generated_cases.length} cases in ${result.output_dir}`);
      setPreview(null);
    } catch (err) {
      setError('Failed to generate study');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const addCustomCase = () => {
    setEditingCase({
      case_id: `case${String(customCases.length + 1).padStart(3, '0')}`,
      parameters: {},
      notes: '',
    });
    setDialogOpen(true);
  };

  const saveCustomCase = () => {
    if (editingCase) {
      const existing = customCases.findIndex((c) => c.case_id === editingCase.case_id);
      if (existing >= 0) {
        const updated = [...customCases];
        updated[existing] = editingCase;
        setCustomCases(updated);
      } else {
        setCustomCases([...customCases, editingCase]);
      }
    }
    setDialogOpen(false);
    setEditingCase(null);
  };

  const removeCustomCase = (caseId: string) => {
    setCustomCases(customCases.filter((c) => c.case_id !== caseId));
  };

  if (!selectedCase) {
    return (
      <Box sx={{ p: 3, display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
        <Typography color="text.secondary">Select a case to use as template</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 2, overflow: 'auto' }}>
      <Typography variant="h6" gutterBottom>
        Parameter Study Builder
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {success && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess(null)}>
          {success}
        </Alert>
      )}

      {/* Study Settings */}
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Typography variant="subtitle2" gutterBottom>
          Study Settings
        </Typography>

        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <TextField
            label="Study Name"
            value={studyName}
            onChange={(e) => setStudyName(e.target.value)}
            size="small"
            sx={{ minWidth: 200 }}
          />
          <TextField
            label="Output Directory"
            value={outputDir}
            onChange={(e) => setOutputDir(e.target.value)}
            size="small"
            sx={{ minWidth: 200 }}
          />
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <InputLabel>Combination</InputLabel>
            <Select
              value={combination}
              label="Combination"
              onChange={(e) => setCombination(e.target.value as 'full' | 'zip')}
            >
              <MenuItem value="full">Full (all combinations)</MenuItem>
              <MenuItem value="zip">Zip (paired)</MenuItem>
            </Select>
          </FormControl>
        </Box>

        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Template: <strong>{selectedCase.name}</strong>
        </Typography>
      </Paper>

      {/* Parameter Variations */}
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
          <Typography variant="subtitle2" sx={{ flexGrow: 1 }}>
            Parameter Variations
          </Typography>
          <Button startIcon={<AddIcon />} size="small" onClick={addParameter}>
            Add Parameter
          </Button>
        </Box>

        {parameters.length === 0 ? (
          <Typography color="text.secondary" variant="body2">
            No parameters defined. Add parameters to vary across cases.
          </Typography>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>File Path</TableCell>
                  <TableCell>Key Path</TableCell>
                  <TableCell>Values (comma-separated)</TableCell>
                  <TableCell width={50}></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {parameters.map((param, index) => (
                  <TableRow key={index}>
                    <TableCell>
                      <TextField
                        value={param.file_path}
                        onChange={(e) => updateParameter(index, 'file_path', e.target.value)}
                        size="small"
                        placeholder="constant/transportProperties"
                        fullWidth
                        sx={{ '& input': { fontFamily: 'monospace', fontSize: '0.875rem' } }}
                      />
                    </TableCell>
                    <TableCell>
                      <TextField
                        value={param.key_path}
                        onChange={(e) => updateParameter(index, 'key_path', e.target.value)}
                        size="small"
                        placeholder="water.nu"
                        fullWidth
                        sx={{ '& input': { fontFamily: 'monospace', fontSize: '0.875rem' } }}
                      />
                    </TableCell>
                    <TableCell>
                      <TextField
                        value={(param.values || []).join(', ')}
                        onChange={(e) => updateParameter(index, 'values', parseValues(e.target.value))}
                        size="small"
                        placeholder="1e-06, 5e-06, 1e-05"
                        fullWidth
                        sx={{ '& input': { fontFamily: 'monospace', fontSize: '0.875rem' } }}
                      />
                    </TableCell>
                    <TableCell>
                      <IconButton size="small" onClick={() => removeParameter(index)}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      {/* Custom Cases */}
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
          <Typography variant="subtitle2" sx={{ flexGrow: 1 }}>
            Custom Cases (Optional)
          </Typography>
          <Button startIcon={<AddIcon />} size="small" onClick={addCustomCase}>
            Add Custom Case
          </Button>
        </Box>

        {customCases.length === 0 ? (
          <Typography color="text.secondary" variant="body2">
            No custom cases. Cases will be auto-generated from parameter variations.
          </Typography>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Case ID</TableCell>
                  <TableCell>Parameters</TableCell>
                  <TableCell>Notes</TableCell>
                  <TableCell width={50}></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {customCases.map((c) => (
                  <TableRow key={c.case_id}>
                    <TableCell sx={{ fontFamily: 'monospace' }}>{c.case_id}</TableCell>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>
                      {Object.entries(c.parameters)
                        .map(([k, v]) => `${k}=${v}`)
                        .join(', ')}
                    </TableCell>
                    <TableCell>{c.notes}</TableCell>
                    <TableCell>
                      <IconButton size="small" onClick={() => removeCustomCase(c.case_id)}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      {/* Actions */}
      <Box sx={{ display: 'flex', gap: 2 }}>
        <Button
          variant="outlined"
          startIcon={<PreviewIcon />}
          onClick={handlePreview}
          disabled={loading || !studyName}
        >
          Preview
        </Button>
        <Button
          variant="contained"
          startIcon={<GenerateIcon />}
          onClick={handleGenerate}
          disabled={loading || !studyName}
        >
          Generate Study
        </Button>
      </Box>

      {/* Preview Results */}
      {preview && (
        <Paper variant="outlined" sx={{ p: 2, mt: 2 }}>
          <Typography variant="subtitle2" gutterBottom>
            Preview: {preview.case_count} cases will be generated
          </Typography>
          <TableContainer sx={{ maxHeight: 300 }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell>Case ID</TableCell>
                  <TableCell>Parameters</TableCell>
                  <TableCell>Notes</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {preview.cases.map((c) => (
                  <TableRow key={c.case_id}>
                    <TableCell sx={{ fontFamily: 'monospace' }}>{c.case_id}</TableCell>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>
                      {Object.entries(c.parameters)
                        .map(([k, v]) => `${k}=${v}`)
                        .join(', ')}
                    </TableCell>
                    <TableCell>{c.notes}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {/* Custom Case Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add Custom Case</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField
              label="Case ID"
              value={editingCase?.case_id || ''}
              onChange={(e) =>
                setEditingCase((prev) => (prev ? { ...prev, case_id: e.target.value } : null))
              }
              size="small"
              fullWidth
            />
            <TextField
              label="Notes"
              value={editingCase?.notes || ''}
              onChange={(e) =>
                setEditingCase((prev) => (prev ? { ...prev, notes: e.target.value } : null))
              }
              size="small"
              fullWidth
            />
            <Typography variant="caption" color="text.secondary">
              Set parameters using the parameter variations above, then customize here.
            </Typography>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button onClick={saveCustomCase} variant="contained">
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
