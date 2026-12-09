import type { ColorKey, Sentence, SentenceType } from '../types';

/** A sentence with no override takes the colour of its type, so editing a type recolours every sentence of that type. */
export function resolveSentenceColor(sentence: Sentence, types: SentenceType[]): ColorKey {
  if (sentence.colorOverride) return sentence.colorOverride;
  if (sentence.typeId) {
    const type = types.find((t) => t.id === sentence.typeId);
    if (type) return type.color;
  }
  return sentence.color;
}

export function typeLabel(sentence: Sentence, types: SentenceType[]): string | null {
  if (!sentence.typeId) return null;
  return types.find((t) => t.id === sentence.typeId)?.name ?? null;
}
