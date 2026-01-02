/**
 * Dictionary editor component - form-based editing of OpenFOAM dictionaries
 */

import { useState, useEffect } from 'react';
import {
  Box,
  TextField,
  Typography,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Button,
  CircularProgress,
  Alert,
  Tabs,
  Tab,
  Paper,
  Snackbar,
} from '@mui/material';
import {
  ExpandMore as ExpandMoreIcon,
  Save as SaveIcon,
  Undo as RevertIcon,
} from '@mui/icons-material';
import type { FileInfo, FileContent } from '../types';
import { getFile, updateFile, insertContent } from '../api/client';
import { getTemplatesForFile, type Template, type TemplateCategory } from '../templates';
import { InsertMenu } from './InsertMenu';
import { InsertDialog } from './InsertDialog';

interface DictEditorProps {
  caseId: string;
  file: FileInfo | null;
}

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel({ children, value, index }: TabPanelProps) {
  return (
    <div hidden={value !== index} style={{ height: '100%' }}>
      {value === index && <Box sx={{ height: '100%' }}>{children}</Box>}
    </div>
  );
}

export function DictEditor({ caseId, file }: DictEditorProps) {
  const [content, setContent] = useState<FileContent | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [modified, setModified] = useState<Record<string, string>>({});
  const [tabValue, setTabValue] = useState(0);

  // Template insertion state
  const [templateCategories, setTemplateCategories] = useState<TemplateCategory[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');

  useEffect(() => {
    if (!file || !caseId) {
      setContent(null);
      setTemplateCategories([]);
      return;
    }

    const loadFile = async () => {
      setLoading(true);
      setError(null);
      setModified({});
      try {
        const data = await getFile(caseId, file.path);
        setContent(data);

        // Get templates for this file type
        const objectName = (data.content._header as Record<string, unknown>)?.object as string | undefined;
        const categories = getTemplatesForFile(file.path, objectName);
        setTemplateCategories(categories);
      } catch (err) {
        setError('Failed to load file');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    loadFile();
  }, [caseId, file]);

  const handleValueChange = (keyPath: string, value: string) => {
    setModified((prev) => ({ ...prev, [keyPath]: value }));
  };

  const handleSave = async () => {
    if (!file || !caseId || Object.keys(modified).length === 0) return;

    setSaving(true);
    setError(null);

    try {
      for (const [keyPath, value] of Object.entries(modified)) {
        await updateFile(caseId, file.path, keyPath, value);
      }
      // Reload the file
      const data = await getFile(caseId, file.path);
      setContent(data);
      setModified({});
      showSnackbar('Changes saved');
    } catch (err) {
      setError('Failed to save changes');
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleRevert = async () => {
    if (!file || !caseId) return;
    setModified({});
    // Reload from disk
    try {
      const data = await getFile(caseId, file.path);
      setContent(data);
      showSnackbar('Reverted to saved version');
    } catch (err) {
      setError('Failed to reload file');
    }
  };

  const handleTemplateSelect = (template: Template) => {
    setSelectedTemplate(template);
    setDialogOpen(true);
  };

  const handleInsert = async (template: Template, generatedContent: string) => {
    if (!file || !caseId) return;

    setDialogOpen(false);
    setSaving(true);

    try {
      await insertContent(caseId, file.path, template.targetBlock, generatedContent);
      // Reload the file
      const data = await getFile(caseId, file.path);
      setContent(data);
      showSnackbar(`Inserted ${template.label}`);
    } catch (err) {
      setError('Failed to insert content');
      console.error(err);
    } finally {
      setSaving(false);
      setSelectedTemplate(null);
    }
  };

  const showSnackbar = (message: string) => {
    setSnackbarMessage(message);
    setSnackbarOpen(true);
  };

  if (!file) {
    return (
      <Box sx={{ p: 3, display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
        <Typography color="text.secondary">Select a file to edit</Typography>
      </Box>
    );
  }

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ p: 2 }}>
        <Alert severity="error" onClose={() => setError(null)}>{error}</Alert>
      </Box>
    );
  }

  if (!content) {
    return null;
  }

  const hasModifications = Object.keys(modified).length > 0;
  const hasTemplates = templateCategories.length > 0;

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', p: 1, gap: 1, borderBottom: 1, borderColor: 'divider' }}>
        <Typography variant="subtitle1" sx={{ flexGrow: 1, fontFamily: 'monospace' }}>
          {file.path}
        </Typography>
        <Button
          variant="outlined"
          size="small"
          startIcon={<RevertIcon />}
          onClick={handleRevert}
          disabled={!hasModifications || saving}
        >
          Revert
        </Button>
        <Button
          variant="contained"
          size="small"
          startIcon={<SaveIcon />}
          onClick={handleSave}
          disabled={!hasModifications || saving}
        >
          {saving ? 'Saving...' : 'Save'}
        </Button>
      </Box>

      {/* Insert Toolbar - only shown for supported file types */}
      {hasTemplates && (
        <Box sx={{ display: 'flex', gap: 1, p: 1, borderBottom: 1, borderColor: 'divider', bgcolor: 'grey.50' }}>
          {templateCategories.map((category) => (
            <InsertMenu
              key={category.id}
              category={category}
              onSelect={handleTemplateSelect}
              disabled={saving}
            />
          ))}
        </Box>
      )}

      {/* Tabs */}
      <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Tabs value={tabValue} onChange={(_, v) => setTabValue(v)}>
          <Tab label="Form" />
          <Tab label="Raw" />
        </Tabs>
      </Box>

      {/* Form View */}
      <TabPanel value={tabValue} index={0}>
        <Box sx={{ overflow: 'auto', flexGrow: 1, p: 2 }}>
          <DictContent
            content={content.content}
            path=""
            modified={modified}
            onValueChange={handleValueChange}
          />
        </Box>
      </TabPanel>

      {/* Raw View */}
      <TabPanel value={tabValue} index={1}>
        <Paper
          variant="outlined"
          sx={{
            m: 2,
            p: 2,
            overflow: 'auto',
            flexGrow: 1,
            fontFamily: 'monospace',
            fontSize: '0.875rem',
            whiteSpace: 'pre-wrap',
            backgroundColor: 'grey.50',
          }}
        >
          {content.raw}
        </Paper>
      </TabPanel>

      {/* Insert Dialog */}
      <InsertDialog
        open={dialogOpen}
        template={selectedTemplate}
        onClose={() => {
          setDialogOpen(false);
          setSelectedTemplate(null);
        }}
        onInsert={handleInsert}
      />

      {/* Snackbar for feedback */}
      <Snackbar
        open={snackbarOpen}
        autoHideDuration={3000}
        onClose={() => setSnackbarOpen(false)}
        message={snackbarMessage}
      />
    </Box>
  );
}

interface DictContentProps {
  content: Record<string, unknown>;
  path: string;
  modified: Record<string, string>;
  onValueChange: (keyPath: string, value: string) => void;
  depth?: number;
}

function DictContent({ content, path, modified, onValueChange, depth = 0 }: DictContentProps) {
  // Skip header
  const entries = Object.entries(content).filter(([key]) => key !== '_header');

  // Separate blocks from values
  const blocks: [string, Record<string, unknown>][] = [];
  const values: [string, unknown][] = [];

  for (const [key, value] of entries) {
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      blocks.push([key, value as Record<string, unknown>]);
    } else {
      values.push([key, value]);
    }
  }

  const getFullPath = (key: string) => (path ? `${path}.${key}` : key);

  return (
    <Box>
      {/* Render scalar values as text fields */}
      {values.length > 0 && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mb: 2 }}>
          {values.map(([key, value]) => {
            const fullPath = getFullPath(key);
            const currentValue = modified[fullPath] ?? String(value ?? '');

            return (
              <TextField
                key={key}
                label={key}
                value={currentValue}
                onChange={(e) => onValueChange(fullPath, e.target.value)}
                size="small"
                fullWidth
                sx={{
                  '& .MuiInputBase-input': {
                    fontFamily: 'monospace',
                  },
                }}
                InputLabelProps={{ shrink: true }}
              />
            );
          })}
        </Box>
      )}

      {/* Render blocks as accordions */}
      {blocks.map(([key, blockContent]) => (
        <Accordion key={key} defaultExpanded={depth < 1}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography sx={{ fontWeight: 'medium' }}>{key}</Typography>
          </AccordionSummary>
          <AccordionDetails>
            <DictContent
              content={blockContent}
              path={getFullPath(key)}
              modified={modified}
              onValueChange={onValueChange}
              depth={depth + 1}
            />
          </AccordionDetails>
        </Accordion>
      ))}
    </Box>
  );
}
