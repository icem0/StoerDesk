import { useTranslation } from 'react-i18next'
import type { ObjectContact } from '@stoerdesk/shared'

/**
 * The stored contacts of an object, offered by the report forms (ADR-0076 §3,
 * WP-M51-03). A choice fills the contact fields of the form; the fields stay
 * editable. Without a stored contact the picker renders nothing.
 */
export function ContactPicker({
  contacts,
  id,
  onPick,
}: {
  contacts: ObjectContact[]
  id: string
  onPick: (contact: ObjectContact) => void
}) {
  const { t } = useTranslation('ticket')

  if (contacts.length === 0) {
    return null
  }

  return (
    <div className="flex flex-col gap-1" data-testid="contact-picker">
      <label className="text-sm font-medium text-slate-200" htmlFor={id}>
        {t('report.contact.stored')}
      </label>
      <select
        className="min-h-11 rounded bg-slate-900 p-2 text-slate-100"
        defaultValue=""
        id={id}
        onChange={(event) => {
          const picked = contacts.find((contact) => contact.id === event.target.value)

          if (picked !== undefined) {
            onPick(picked)
          }
        }}
      >
        <option value="">{t('report.contact.storedPlaceholder')}</option>
        {contacts.map((contact) => (
          <option key={contact.id} value={contact.id}>
            {[contact.name, contact.role, contact.email, contact.phone]
              .filter((value) => value !== null && value !== '')
              .join(' · ')}
          </option>
        ))}
      </select>
    </div>
  )
}
