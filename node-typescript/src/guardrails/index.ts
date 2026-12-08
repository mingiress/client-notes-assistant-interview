import { Message } from "../llm/client";
import { detectAndMask } from "./pii";

type InputGuardrail = (messages: Message[]) => Message[];

const maskPii: InputGuardrail = (messages) =>
  messages.map((message) => ({ ...message, content: detectAndMask(message.content).text }));

const INPUT_GUARDRAILS: InputGuardrail[] = [maskPii];

export function runInputGuardrails(messages: Message[]): Message[] {
  return INPUT_GUARDRAILS.reduce((current, guardrail) => guardrail(current), messages);
}
