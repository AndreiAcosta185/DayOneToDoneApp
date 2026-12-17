import firebaseConfig from '../../firebase-applet-config.json';

// Google OAuth Client ID (public client identifier, no API secrets)
export const GOOGLE_CLIENT_ID =
  firebaseConfig.oAuthClientId ||
  '857233001670-0op7o5amfhk9uqnv4bimec423kqn7gu3.apps.googleusercontent.com';

export const GOOGLE_DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
] as const;

export const FIREBASE_APP_CONFIG = firebaseConfig;
