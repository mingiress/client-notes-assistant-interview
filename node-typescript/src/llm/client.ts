export interface Message {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface CompletionRequest {
  messages: Message[];
}

export interface Usage {
  inputTokens: number;
  outputTokens: number;
}

export interface Completion {
  content: string;
  usage: Usage;
  latencyMs: number;
}

export interface LLMClient {
  complete(request: CompletionRequest): Promise<Completion>;
}
