// Marketing → Videos (CMS API: VideosController, /api/v1/marketing/videos, script 62).

export type VideoStatus = 'uploading' | 'uploaded' | 'transcribing' | 'ready' | 'rendering' | 'review' | 'approved' | 'failed';
export type Brand = 'nexeagle' | 'doctordekho';
export type Lang = 'hi' | 'hinglish' | 'en';
export type Shape = '9x16' | '16x9' | '1x1';

export interface VideoCut { from: number; to: number }
export interface VideoLine { from: number; to: number; text: string }

export interface VideoPlan {
  keep: VideoCut[];
  captions: { on: boolean; style: string; position: string; maxWords: number; lines: VideoLine[]; fix: Record<string, string> };
  hook?: { text: string; seconds: number } | null;
  nameStrip?: { name: string; title: string; at: number; seconds: number } | null;
  ending?: { lines: string[]; seconds: number } | null;
  logo: boolean;
  music?: { assetId?: string | null; volume: number } | null;
  shapes: Shape[];
  fit: Record<string, string>;
  focusX: number;
  focusY: number;
  cleanVoice: boolean;
  notes?: string | null;
}

export interface VideoVersion { n: number; planVersion: number; shape: Shape; key: string; posterKey?: string | null; seconds: number; bytes: number; width: number; height: number; at: string }
export interface VideoFeedback { by: string; at: string; text: string; version?: number | null; done: boolean }
export interface VideoTexts { youtubeTitle?: string | null; youtubeDescription?: string | null; caption?: string | null; tags: string[] }

export interface VideoListItem {
  videoId: string; title: string; brand: Brand; lang: Lang; status: VideoStatus; seconds: number;
  contentId?: string | null; pieceTitle?: string | null; versions: number; approvedVersion?: number | null;
  posterKey?: string | null; error?: string | null; createdByName?: string | null; createdAt: string; updatedAt: string;
}

export interface VideoList {
  videos: VideoListItem[];
  workerSeenAt?: string | null;
  workerInfo?: string | null;
  storageReady: boolean;
  partBytes: number;
  maxBytes: number;
}

export interface VideoDetail {
  videoId: string; title: string; brand: Brand; lang: Lang; people?: string | null; status: VideoStatus;
  sourceName: string; sourceBytes: number; seconds: number; width: number; height: number;
  contentId?: string | null; pieceTitle?: string | null;
  sentences: VideoLine[]; plan?: VideoPlan | null; planVersion: number; planSeconds?: number | null;
  versions: VideoVersion[]; feedback: VideoFeedback[]; texts: VideoTexts;
  approvedVersion?: number | null; approvedByName?: string | null; approvedAt?: string | null;
  must: string[]; should: string[];
  error?: string | null; createdByName?: string | null; createdAt: string; updatedAt: string;
}

export interface VideoCreate { title: string; brand: Brand; lang: Lang; people?: string; contentId?: string | null; fileName: string; bytes: number }
export interface VideoMetaSave { title?: string; lang?: Lang; people?: string; contentId?: string | null; clearContent?: boolean }
export interface VideoAsset { assetId: string; kind: 'logo' | 'music'; brand?: Brand | null; name: string; bytes: number; createdAt: string }
