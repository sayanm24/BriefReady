/** Where the links in verification and password-reset emails bring the user back to. */
export function verifyLinkSettings() {
  return { url: `${window.location.origin}/` };
}
