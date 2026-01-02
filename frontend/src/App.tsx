/**
 * Aggelos - OpenFOAM Case Management Dashboard
 */

import { useState } from 'react';
import {
  Box,
  CssBaseline,
  AppBar,
  Toolbar,
  Typography,
  Tabs,
  Tab,
  ThemeProvider,
  createTheme,
  Drawer,
} from '@mui/material';
import { CaseBrowser, DictEditor, StudyBuilder } from './components';
import type { CaseInfo, FileInfo } from './types';

const theme = createTheme({
  palette: {
    primary: {
      main: '#1976d2',
    },
    background: {
      default: '#f5f5f5',
    },
  },
});

const DRAWER_WIDTH = 280;

function App() {
  const [selectedCase, setSelectedCase] = useState<CaseInfo | null>(null);
  const [selectedFile, setSelectedFile] = useState<FileInfo | null>(null);
  const [activeTab, setActiveTab] = useState(0);

  const handleFileSelect = (_caseId: string, file: FileInfo) => {
    setSelectedFile(file);
    // Ensure we're on the Cases tab when selecting a file
    setActiveTab(0);
  };

  const handleCaseSelect = (caseInfo: CaseInfo) => {
    setSelectedCase(caseInfo);
  };

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ display: 'flex', height: '100vh' }}>
        {/* App Bar */}
        <AppBar position="fixed" sx={{ zIndex: (theme) => theme.zIndex.drawer + 1 }}>
          <Toolbar>
            <Typography variant="h6" noWrap component="div" sx={{ flexGrow: 1 }}>
              Aggelos - OpenFOAM Dashboard
            </Typography>
          </Toolbar>
        </AppBar>

        {/* Side Drawer - Case Browser */}
        <Drawer
          variant="permanent"
          sx={{
            width: DRAWER_WIDTH,
            flexShrink: 0,
            '& .MuiDrawer-paper': {
              width: DRAWER_WIDTH,
              boxSizing: 'border-box',
            },
          }}
        >
          <Toolbar /> {/* Spacer for AppBar */}
          <CaseBrowser onFileSelect={handleFileSelect} onCaseSelect={handleCaseSelect} />
        </Drawer>

        {/* Main Content */}
        <Box
          component="main"
          sx={{
            flexGrow: 1,
            display: 'flex',
            flexDirection: 'column',
            height: '100vh',
            overflow: 'hidden',
          }}
        >
          <Toolbar /> {/* Spacer for AppBar */}

          {/* Tabs */}
          <Box sx={{ borderBottom: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
            <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)}>
              <Tab label="Dictionary Editor" />
              <Tab label="Parameter Studies" />
            </Tabs>
          </Box>

          {/* Tab Content */}
          <Box sx={{ flexGrow: 1, overflow: 'hidden' }}>
            {activeTab === 0 && (
              <DictEditor caseId={selectedCase?.id || ''} file={selectedFile} />
            )}
            {activeTab === 1 && <StudyBuilder selectedCase={selectedCase} />}
          </Box>
        </Box>
      </Box>
    </ThemeProvider>
  );
}

export default App;
