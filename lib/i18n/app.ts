// Product (sign-in + dashboard) copy. Dashboard strings are ported from the
// prototype's COPY object as each screen is built.
const en = {
  langToggleLabel: "Switch language",
  themeToggleLabel: "Toggle dark mode",

  signInTitle: "Sign in to Tokup",
  signInSub: "We'll email you a sign-in link. No password needed — new accounts are created automatically.",
  emailLabel: "Work email",
  emailPlaceholder: "you@company.com",
  sendLink: "Email me a sign-in link",
  sending: "Sending…",
  checkInbox: "Check your inbox",
  checkInboxSub: "We sent a sign-in link to {email}. It expires in one hour.",
  useDifferentEmail: "Use a different email",
  errInvalidEmail: "Enter a valid email address.",
  errRateLimited: "Too many sign-in emails were sent recently. Wait a few minutes and try again.",
  errGeneric: "We couldn't send the link. Try again in a moment.",
  errLinkExpired: "That sign-in link is invalid or has expired. Request a new one below.",
  backHome: "← Back to home",

  signOut: "Sign out",
};

const fr: typeof en = {
  langToggleLabel: "Changer de langue",
  themeToggleLabel: "Basculer le mode sombre",

  signInTitle: "Se connecter à Tokup",
  signInSub: "Nous vous envoyons un lien de connexion par e-mail. Pas de mot de passe — les nouveaux comptes sont créés automatiquement.",
  emailLabel: "E-mail professionnel",
  emailPlaceholder: "vous@entreprise.com",
  sendLink: "Recevoir un lien de connexion",
  sending: "Envoi…",
  checkInbox: "Consultez votre boîte de réception",
  checkInboxSub: "Nous avons envoyé un lien de connexion à {email}. Il expire dans une heure.",
  useDifferentEmail: "Utiliser une autre adresse",
  errInvalidEmail: "Saisissez une adresse e-mail valide.",
  errRateLimited: "Trop d'e-mails de connexion ont été envoyés récemment. Patientez quelques minutes puis réessayez.",
  errGeneric: "Impossible d'envoyer le lien. Réessayez dans un instant.",
  errLinkExpired: "Ce lien de connexion est invalide ou a expiré. Demandez-en un nouveau ci-dessous.",
  backHome: "← Retour à l'accueil",

  signOut: "Se déconnecter",
};

export const app = { en, fr };
export type AppCopy = typeof en;
