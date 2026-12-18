// Client-side Google Picker service (strictly follows Google Workspace Picker API reference)
// Uses active in-memory OAuth access token only — no developer key.

export interface PickedDriveFile {
  id: string;
  name: string;
  mimeType: string;
  url?: string;
  iconUrl?: string;
  sizeBytes?: number;
}

let pickerApiLoaded = false;

function ensureGapiScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('Google Picker is only available in the browser.'));
      return;
    }

    if ((window as any).gapi) {
      resolve();
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>('script[src*="apis.google.com/js/api.js"]');
    if (existing) {
      const waitInterval = window.setInterval(() => {
        if ((window as any).gapi) {
          window.clearInterval(waitInterval);
          resolve();
        }
      }, 100);
      window.setTimeout(() => {
        window.clearInterval(waitInterval);
        if ((window as any).gapi) resolve();
        else reject(new Error('Google API script did not finish loading in time.'));
      }, 6000);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://apis.google.com/js/api.js';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Picker script.'));
    document.head.appendChild(script);
  });
}

async function loadPickerLibrary(): Promise<void> {
  if (pickerApiLoaded && (window as any).google?.picker) {
    return;
  }
  await ensureGapiScript();
  const gapi = (window as any).gapi;
  await new Promise<void>((resolve, reject) => {
    try {
      gapi.load('picker', {
        callback: () => {
          pickerApiLoaded = true;
          resolve();
        },
        onerror: () => reject(new Error('Failed to load Google Picker library.')),
        timeout: 8000,
        ontimeout: () => reject(new Error('Timed out loading Google Picker library.')),
      });
    } catch (err) {
      reject(err instanceof Error ? err : new Error('Failed to initialize Google Picker.'));
    }
  });
}

export async function openGoogleDrivePicker(accessToken: string): Promise<PickedDriveFile[]> {
  if (!accessToken) {
    throw new Error('Google Drive access token missing. Please connect Google Drive or Picker first.');
  }

  await loadPickerLibrary();
  const googleObj = (window as any).google;
  if (!googleObj?.picker) {
    throw new Error('Google Picker SDK is unavailable right now.');
  }

  const pickerOrigin =
    window.location.ancestorOrigins && window.location.ancestorOrigins.length > 0
      ? window.location.ancestorOrigins[window.location.ancestorOrigins.length - 1]
      : window.location.origin;

  return new Promise<PickedDriveFile[]>((resolve) => {
    const picker = new googleObj.picker.PickerBuilder()
      .addView(googleObj.picker.ViewId.DOCS)
      .setOAuthToken(accessToken)
      .setOrigin(pickerOrigin)
      .setCallback((data: any) => {
        if (data?.action === googleObj.picker.Action.PICKED && Array.isArray(data.docs)) {
          const picked: PickedDriveFile[] = data.docs.map((doc: any) => ({
            id: String(doc.id || ''),
            name: String(doc.name || 'Drive File'),
            mimeType: String(doc.mimeType || 'application/octet-stream'),
            url: doc.url ? String(doc.url) : undefined,
            iconUrl: doc.iconUrl ? String(doc.iconUrl) : undefined,
            sizeBytes: typeof doc.sizeBytes === 'number' ? doc.sizeBytes : undefined,
          }));
          resolve(picked);
        } else if (data?.action === googleObj.picker.Action.CANCEL) {
          resolve([]);
        }
      })
      .build();

    picker.setVisible(true);
  });
}
