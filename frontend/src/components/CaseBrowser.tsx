/**
 * Case browser component - tree view of cases and files
 */

import { useState, useEffect } from 'react';
import {
  Box,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Collapse,
  Typography,
  IconButton,
  Tooltip,
  CircularProgress,
} from '@mui/material';
import {
  Folder as FolderIcon,
  FolderOpen as FolderOpenIcon,
  InsertDriveFile as FileIcon,
  ExpandLess,
  ExpandMore,
  Refresh as RefreshIcon,
} from '@mui/icons-material';
import type { CaseInfo, FileInfo } from '../types';
import { getCases, rescanCases } from '../api/client';

interface CaseBrowserProps {
  onFileSelect: (caseId: string, file: FileInfo) => void;
  onCaseSelect: (caseInfo: CaseInfo) => void;
}

export function CaseBrowser({ onFileSelect, onCaseSelect }: CaseBrowserProps) {
  const [cases, setCases] = useState<CaseInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedCases, setExpandedCases] = useState<Set<string>>(new Set());
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const loadCases = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getCases();
      setCases(data);
    } catch (err) {
      setError('Failed to load cases');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCases();
  }, []);

  const handleRescan = async () => {
    setLoading(true);
    try {
      const data = await rescanCases();
      setCases(data);
    } catch (err) {
      setError('Failed to rescan cases');
    } finally {
      setLoading(false);
    }
  };

  const toggleCase = (caseId: string) => {
    setExpandedCases((prev) => {
      const next = new Set(prev);
      if (next.has(caseId)) {
        next.delete(caseId);
      } else {
        next.add(caseId);
      }
      return next;
    });
  };

  const toggleCategory = (key: string) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const groupFilesByCategory = (files: FileInfo[]) => {
    const groups: Record<string, FileInfo[]> = {
      '0': [],
      'constant': [],
      'system': [],
      'root': [],
    };

    for (const file of files) {
      const category = file.category || 'root';
      if (!groups[category]) {
        groups[category] = [];
      }
      groups[category].push(file);
    }

    return groups;
  };

  const categoryLabels: Record<string, string> = {
    '0': '0/ (Initial Conditions)',
    'constant': 'constant/ (Properties)',
    'system': 'system/ (Solver Settings)',
    'root': 'Scripts',
  };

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
        <Typography color="error">{error}</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', p: 1, borderBottom: 1, borderColor: 'divider' }}>
        <Typography variant="subtitle1" sx={{ flexGrow: 1, fontWeight: 'bold' }}>
          Cases
        </Typography>
        <Tooltip title="Rescan cases">
          <IconButton size="small" onClick={handleRescan}>
            <RefreshIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>

      {cases.length === 0 ? (
        <Box sx={{ p: 2 }}>
          <Typography color="text.secondary">No cases found</Typography>
        </Box>
      ) : (
        <List dense sx={{ overflow: 'auto', flexGrow: 1 }}>
          {cases.map((caseInfo) => {
            const isExpanded = expandedCases.has(caseInfo.id);
            const fileGroups = groupFilesByCategory(caseInfo.files);

            return (
              <Box key={caseInfo.id}>
                <ListItemButton
                  onClick={() => {
                    toggleCase(caseInfo.id);
                    onCaseSelect(caseInfo);
                  }}
                >
                  <ListItemIcon>
                    {isExpanded ? <FolderOpenIcon color="primary" /> : <FolderIcon />}
                  </ListItemIcon>
                  <ListItemText primary={caseInfo.name} />
                  {isExpanded ? <ExpandLess /> : <ExpandMore />}
                </ListItemButton>

                <Collapse in={isExpanded} timeout="auto" unmountOnExit>
                  <List dense disablePadding>
                    {Object.entries(fileGroups).map(([category, files]) => {
                      if (files.length === 0) return null;

                      const categoryKey = `${caseInfo.id}-${category}`;
                      const isCategoryExpanded = expandedCategories.has(categoryKey);

                      return (
                        <Box key={categoryKey}>
                          <ListItemButton
                            sx={{ pl: 4 }}
                            onClick={() => toggleCategory(categoryKey)}
                          >
                            <ListItemIcon>
                              {isCategoryExpanded ? (
                                <FolderOpenIcon fontSize="small" />
                              ) : (
                                <FolderIcon fontSize="small" />
                              )}
                            </ListItemIcon>
                            <ListItemText
                              primary={categoryLabels[category] || category}
                              primaryTypographyProps={{ variant: 'body2' }}
                            />
                            {isCategoryExpanded ? <ExpandLess /> : <ExpandMore />}
                          </ListItemButton>

                          <Collapse in={isCategoryExpanded} timeout="auto" unmountOnExit>
                            <List dense disablePadding>
                              {files.map((file) => (
                                <ListItemButton
                                  key={file.path}
                                  sx={{ pl: 8 }}
                                  onClick={() => onFileSelect(caseInfo.id, file)}
                                >
                                  <ListItemIcon>
                                    <FileIcon fontSize="small" />
                                  </ListItemIcon>
                                  <ListItemText
                                    primary={file.name}
                                    primaryTypographyProps={{
                                      variant: 'body2',
                                      sx: {
                                        fontFamily: 'monospace',
                                        color: file.is_dictionary ? 'inherit' : 'text.secondary',
                                      },
                                    }}
                                  />
                                </ListItemButton>
                              ))}
                            </List>
                          </Collapse>
                        </Box>
                      );
                    })}
                  </List>
                </Collapse>
              </Box>
            );
          })}
        </List>
      )}
    </Box>
  );
}
