export interface LrcGenerationResult {
  lrcContent: string;
  songTitle?: string;
  artist?: string;
}

export enum AppStatus {
  IDLE = 'IDLE',
  UPLOADING = 'UPLOADING',
  PROCESSING = 'PROCESSING',
  SUCCESS = 'SUCCESS',
  ERROR = 'ERROR',
}

export interface AudioFile {
  file: File;
  previewUrl: string;
  base64: string;
}
