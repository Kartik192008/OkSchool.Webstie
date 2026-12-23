export interface CreateReferenceNoteBody {
  title: string;
  content: string;
  description: string;
  subject: string;
  section: string;
  keywords?: string;
}

export interface UpdateReferenceNoteBody {
  title?: string;
  content?: string;
  description?: string;
  subject?: string;
  section?: string;
  keywords?: string;
}

export interface GetReferenceNoteParams {
  id: string;
}

export interface UpdateReferenceNoteParams {
  id: string;
}

export interface DeleteReferenceNoteParams {
  id: string;
}