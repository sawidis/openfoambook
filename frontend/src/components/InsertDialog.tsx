/**
 * Insert dialog component - edit template fields before insertion
 */

import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Box,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Paper,
} from '@mui/material';
import type { Template, TemplateField } from '../templates/types';

interface InsertDialogProps {
  open: boolean;
  template: Template | null;
  onClose: () => void;
  onInsert: (template: Template, generatedContent: string) => void;
}

export function InsertDialog({ open, template, onClose, onInsert }: InsertDialogProps) {
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [preview, setPreview] = useState<string>('');

  // Initialize values from template defaults
  useEffect(() => {
    if (template) {
      const defaults: Record<string, unknown> = {};
      for (const field of template.fields) {
        defaults[field.key] = field.default;
      }
      setValues(defaults);
    }
  }, [template]);

  // Update preview when values change
  useEffect(() => {
    if (template && Object.keys(values).length > 0) {
      try {
        const generated = template.generate(values);
        setPreview(generated);
      } catch {
        setPreview('// Error generating preview');
      }
    }
  }, [template, values]);

  const handleValueChange = (key: string, value: unknown) => {
    setValues((prev) => ({ ...prev, [key]: value }));
  };

  const handleVectorChange = (key: string, index: number, value: string) => {
    const current = (values[key] as number[]) || [0, 0, 0];
    const updated = [...current];
    updated[index] = parseFloat(value) || 0;
    handleValueChange(key, updated);
  };

  const handleInsert = () => {
    if (template) {
      onInsert(template, preview);
    }
  };

  if (!template) return null;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Insert {template.label}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {template.description}
        </Typography>

        <Box sx={{ display: 'flex', gap: 3 }}>
          {/* Fields */}
          <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
            {template.fields.map((field) => (
              <FieldEditor
                key={field.key}
                field={field}
                value={values[field.key]}
                onChange={(value) => handleValueChange(field.key, value)}
                onVectorChange={(index, value) => handleVectorChange(field.key, index, value)}
              />
            ))}
          </Box>

          {/* Preview */}
          <Paper
            variant="outlined"
            sx={{
              flex: 1,
              p: 2,
              bgcolor: 'grey.50',
              fontFamily: 'monospace',
              fontSize: '0.875rem',
              whiteSpace: 'pre-wrap',
              overflow: 'auto',
              maxHeight: 400,
            }}
          >
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
              Preview:
            </Typography>
            {preview}
          </Paper>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button onClick={handleInsert} variant="contained">
          Insert
        </Button>
      </DialogActions>
    </Dialog>
  );
}

interface FieldEditorProps {
  field: TemplateField;
  value: unknown;
  onChange: (value: unknown) => void;
  onVectorChange: (index: number, value: string) => void;
}

function FieldEditor({ field, value, onChange, onVectorChange }: FieldEditorProps) {
  switch (field.type) {
    case 'string':
      return (
        <TextField
          label={field.label}
          value={(value as string) || ''}
          onChange={(e) => onChange(e.target.value)}
          size="small"
          fullWidth
          helperText={field.description}
        />
      );

    case 'number':
    case 'scalar':
      return (
        <TextField
          label={field.label}
          type="number"
          value={value ?? ''}
          onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
          size="small"
          fullWidth
          helperText={field.description}
          inputProps={{ step: 'any' }}
        />
      );

    case 'vector':
      const vec = (value as number[]) || [0, 0, 0];
      return (
        <Box>
          <Typography variant="body2" sx={{ mb: 0.5 }}>
            {field.label}
          </Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
            {['X', 'Y', 'Z'].map((label, i) => (
              <TextField
                key={label}
                label={label}
                type="number"
                value={vec[i] ?? 0}
                onChange={(e) => onVectorChange(i, e.target.value)}
                size="small"
                sx={{ flex: 1 }}
                inputProps={{ step: 'any' }}
              />
            ))}
          </Box>
          {field.description && (
            <Typography variant="caption" color="text.secondary">
              {field.description}
            </Typography>
          )}
        </Box>
      );

    case 'select':
      return (
        <FormControl fullWidth size="small">
          <InputLabel>{field.label}</InputLabel>
          <Select
            value={(value as string) || field.default}
            label={field.label}
            onChange={(e) => onChange(e.target.value)}
          >
            {field.options?.map((opt) => (
              <MenuItem key={opt} value={opt}>
                {opt}
              </MenuItem>
            ))}
          </Select>
          {field.description && (
            <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
              {field.description}
            </Typography>
          )}
        </FormControl>
      );

    default:
      return null;
  }
}
