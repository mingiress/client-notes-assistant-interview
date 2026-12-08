export type Status = "answered" | "refused" | "unknown" | "blocked";

export interface AssistantResponse {
  status: Status;
  text: string;
  citations: string[];
  traceId: string;
}

export interface Client {
  id: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  suburb: string;
  state: string;
}

export interface FileNote {
  id: string;
  clientId: string;
  date: string;
  author: string;
  type: string;
  text: string;
}
