/**
 * API client for Aggelos backend
 */

import axios from 'axios';
import type {
  CaseInfo,
  FileContent,
  StudyDefinition,
  StudyPreview,
  StudyResult,
} from '../types';

const API_BASE = 'http://localhost:8000/api';

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Cases API
export async function getCases(): Promise<CaseInfo[]> {
  const response = await api.get<CaseInfo[]>('/cases');
  return response.data;
}

export async function getCase(caseId: string): Promise<CaseInfo> {
  const response = await api.get<CaseInfo>(`/cases/${caseId}`);
  return response.data;
}

export async function getFile(caseId: string, filePath: string): Promise<FileContent> {
  const response = await api.get<FileContent>(`/cases/${caseId}/files/${filePath}`);
  return response.data;
}

export async function updateFile(
  caseId: string,
  filePath: string,
  keyPath: string,
  value: string
): Promise<FileContent> {
  const response = await api.put<FileContent>(`/cases/${caseId}/files/${filePath}`, {
    key_path: keyPath,
    value,
  });
  return response.data;
}

export async function createCase(
  templateId: string,
  name: string,
  destPath?: string
): Promise<CaseInfo> {
  const response = await api.post<CaseInfo>('/cases', {
    template_id: templateId,
    name,
    dest_path: destPath,
  });
  return response.data;
}

export async function rescanCases(): Promise<CaseInfo[]> {
  const response = await api.post<CaseInfo[]>('/cases/rescan');
  return response.data;
}

// Studies API
export async function previewStudy(study: StudyDefinition): Promise<StudyPreview> {
  const response = await api.post<StudyPreview>('/studies/preview', study);
  return response.data;
}

export async function createStudy(study: StudyDefinition): Promise<StudyResult> {
  const response = await api.post<StudyResult>('/studies', study);
  return response.data;
}

// Insert content into a dictionary file
export async function insertContent(
  caseId: string,
  filePath: string,
  targetBlock: string,
  content: string
): Promise<FileContent> {
  const response = await api.post<FileContent>(`/cases/${caseId}/files/${filePath}/insert`, {
    target_block: targetBlock,
    content,
  });
  return response.data;
}
