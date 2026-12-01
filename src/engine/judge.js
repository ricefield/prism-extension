// Decides whether a post is worth a reply. 0.80 separated 27 Prism posts (all >= 0.82)
// from 35 ordinary pages (all <= 0.78) on 2026-12-01.
export const CUTOFF = 0.8;
export const QUESTION = {
  worth: {
    type: 'noul',
    instructions: 'Would a reader of this post or article see the issue differently if they knew the context it leaves out?',
    criteria: {
      true: 'It pushes a conclusion about a contested public issue (politics, policy, economics, health, crime, war, culture, business or society): a cause, a villain, a fix, a prediction, or a claim of wrongdoing, presented with some certainty or aimed at making readers feel a certain way. Serious accusations and investigations count even when they are right. Opinion presented as obvious counts.',
      false: 'A recipe, how-to, product or release note, sports item, entertainment or personal update, joke, obituary, announcement, quiz, science or technical explainer, or straight news that reports what happened without pushing a conclusion about a contested issue.',
    },
  },
};
export async function worthReply(api, page) {
  const p = (await api.decide({ page: page.slice(0, 8000) }, QUESTION))?.worth?.noul;
  if (typeof p !== 'number') throw new Error('no decision came back');
  return { yes: p >= CUTOFF, p };
}
