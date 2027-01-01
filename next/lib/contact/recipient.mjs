const DEFAULT_CONTACT_RECIPIENT = "support@onlinedoc.co.ke";

/**
 * @param {Record<string, string | undefined>} [environment]
 */
export function getContactRecipient(environment = process.env) {
  return environment.CONTACT_EMAIL?.trim() || DEFAULT_CONTACT_RECIPIENT;
}
