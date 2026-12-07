/**
 * The label of a role in the language of the interface (`specs/01-rbac.md` §3.8).
 * The labels are stored per role in German and English, like the other keyed
 * records of the installation; English is used for every `en*` language.
 */
export function roleLabel(role: { labelDe: string; labelEn: string }, language: string): string {
  return language.startsWith('en') ? role.labelEn : role.labelDe
}
