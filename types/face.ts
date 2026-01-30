export type NormalizedLabel = {
  id: number;
  label: string;
  descriptors: number[][];
};

export type MatchResult = {
  id: number | null;
  label: string;
  distance: number;
  timestamp: string;
};

export type FaceApi = typeof import("@vladmandic/face-api");
export type FaceMatcherInstance = InstanceType<FaceApi["FaceMatcher"]>;

export interface User {
  id: number;
  name: string;
  role: string;
  nis?: string;
  kelas?: string;
  created_at?: string;
}

export interface FaceDescriptor {
  id: number;
  user_id: number;
  descriptor: number[];
  created_at?: string;
  users?: User;
}
