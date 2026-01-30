export type Role = "siswa" | "guru";

export interface UserRow {
  id: number;
  name: string;
  role: Role;
  nis: string | null;
  kelas: string | null;
  created_at?: string | null;
}

export interface FaceDescriptorRow {
  id: number;
  user_id: number;
  descriptor: number[] | number[][]; // single atau multiple
  image_url?: string | null;
  public_id?: string | null;
  created_at?: string | null;
}

export interface FaceLabel {
  id: number;
  label: string; // human label (name atau name#id)
  descriptors: number[][];
}
