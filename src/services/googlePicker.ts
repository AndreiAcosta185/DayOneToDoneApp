export interface PickedFolder {
  id: string;
  name: string;
}

let pickerLoaded = false;

function loadGapiPicker(): Promise<void> {
  return new Promise((resolve, reject) => {
    const w = window as unknown as {
      gapi?: { load: (api: string, cb: () => void) => void };
      google?: { picker?: unknown };
    };
    if (pickerLoaded && w.google?.picker) {
      resolve();
      return;
    }

    const onScriptReady = () => {
      if (!w.gapi) {
        reject(new Error('Google API client failed to initialize.'));
        return;
      }
      w.gapi.load('picker', () => {
        pickerLoaded = true;
        resolve();
      });
    };

    if (w.gapi) {
      onScriptReady();
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://apis.google.com/js/api.js"]'
    );
    if (existing) {
      existing.addEventListener('load', onScriptReady, { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('Failed to load Google Picker script.')),
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://apis.google.com/js/api.js';
    script.async = true;
    script.defer = true;
    script.onload = onScriptReady;
    script.onerror = () =>
      reject(new Error('Failed to load Google Picker script.'));
    document.head.appendChild(script);
  });
}

export async function openDriveFolderPicker(
  accessToken: string,
  title = 'Select a Google Drive folder'
): Promise<PickedFolder | null> {
  await loadGapiPicker();

  const w = window as unknown as {
    google: {
      picker: {
        PickerBuilder: new () => {
          addView: (view: unknown) => any;
          setOAuthToken: (token: string) => any;
          setCallback: (cb: (data: any) => void) => any;
          setOrigin: (origin: string) => any;
          setTitle: (t: string) => any;
          build: () => { setVisible: (v: boolean) => void };
        };
        DocsView: new (viewId: unknown) => {
          setIncludeFolders: (v: boolean) => any;
          setSelectFolderEnabled: (v: boolean) => any;
          setMimeTypes: (m: string) => any;
        };
        ViewId: { FOLDERS: unknown };
        Action: { PICKED: string; CANCEL: string };
      };
    };
  };

  const pickerOrigin =
    window.location.ancestorOrigins &&
    window.location.ancestorOrigins.length > 0
      ? window.location.ancestorOrigins[window.location.ancestorOrigins.length - 1]
      : window.location.origin;

  return new Promise<PickedFolder | null>((resolve) => {
    const view = new w.google.picker.DocsView(w.google.picker.ViewId.FOLDERS)
      .setIncludeFolders(true)
      .setSelectFolderEnabled(true)
      .setMimeTypes('application/vnd.google-apps.folder');

    const picker = new w.google.picker.PickerBuilder()
      .addView(view)
      .setOAuthToken(accessToken)
      .setOrigin(pickerOrigin)
      .setTitle(title)
      .setCallback((data: { action: string; docs?: Array<{ id: string; name: string }> }) => {
        if (data.action === w.google.picker.Action.PICKED && data.docs?.[0]) {
          resolve({
            id: data.docs[0].id,
            name: data.docs[0].name,
          });
        } else if (data.action === w.google.picker.Action.CANCEL) {
          resolve(null);
        }
      })
      .build();

    picker.setVisible(true);
  });
}
