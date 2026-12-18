import apiService from '@/lib/apiService';

/**
 * AI Video Service - Handles video creation, status polling, and downloads.
 * Follows clean architecture principles and integrates with the centralized ApiService.
 */

export const generateVideo = async (projectId) => {
  return apiService.request('/ai-video/video', {
    method: 'POST',
    body: JSON.stringify({ projectId }),
  });
};

export const getJobStatus = async (jobId) => {
  return apiService.request(`/jobs/${jobId}/status`);
};

export const getGeneratedVideo = async (projectId) => {

  const response = await fetch(`${apiService.baseURL}/video/ai-generated/${projectId}`, {
      credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  // Expected empty state — project has never generated a video. Not an error.
  if (response.status === 404) {
    return { success: true, video: null };
  }

  // Unexpected failure — surface to caller for proper error handling.
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || `Server error: ${response.status}`);
  }

  return response.json();
};

export const downloadVideo = async (videoFileName) => {
  const response = await fetch(`${apiService.baseURL}/video/ai-generated/download/${videoFileName}`, {
      credentials: 'include',
    method: 'GET',
    headers: {
    },
  });
  
  if (!response.ok) {
    throw new Error('Failed to download video file');
  }
  
  return response.blob();
};

