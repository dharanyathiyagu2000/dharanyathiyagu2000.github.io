/* The reply slip's delivery key.
 *
 * GitHub Pages is static hosting: it serves files and cannot send email. So the slip posts
 * to Web3Forms, which forwards the message to your inbox. The key below is a PUBLIC
 * submission key — it is safe in a public repository, it only permits posting to your own
 * form, and it is not a password.
 *
 * To turn the form on:
 *   1. Go to https://web3forms.com and enter dharanyathiyagarajan@gmail.com
 *   2. They email you an access key — paste it between the quotes below
 *   3. Commit and push
 *
 * While the key is empty the slip falls back to the old behaviour: it opens the reader's
 * own mail client with the letter pre-filled. That fallback also covers the case where the
 * network request fails, so a letter is never silently lost.
 *
 * Loaded by index.html (the app shell, for the mobile edition) and by chapters/contact.html
 * (the designed edition), so there is one place to change and the two cannot disagree. */
window.ISSUE_FORM_KEY = "38d8cc30-aaec-4ea3-a2df-3af37e39398d";
window.ISSUE_FORM_ENDPOINT = "https://api.web3forms.com/submit";
