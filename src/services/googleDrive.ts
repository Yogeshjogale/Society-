import { MaintenanceRecord, Member, SocietyExpense, SocietySettings } from '../types/society';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3/files';

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
}

async function driveFetch(
  url: string,
  accessToken: string,
  options: RequestInit = {}
) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    let errMessage = `Google Drive API error (${res.status})`;
    try {
      const errJson = await res.json();
      if (errJson?.error?.message) {
        errMessage = errJson.error.message;
      }
    } catch {
      // ignore json parse failure
    }
    const err = new Error(errMessage) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  return res.json();
}

export async function findOrCreateSocietyFolder(
  accessToken: string,
  societyName: string
): Promise<DriveFileItem> {
  const folderName = `${societyName.trim() || 'Society'} - Maintenance Data`;
  const escapedName = folderName.replace(/'/g, "\\'");
  const query = `mimeType = 'application/vnd.google-apps.folder' and name = '${escapedName}' and trashed = false`;

  const existing = await driveFetch(
    `${DRIVE_API_BASE}?q=${encodeURIComponent(
      query
    )}&fields=files(id,name,mimeType,webViewLink,modifiedTime)&pageSize=5`,
    accessToken
  );

  if (Array.isArray(existing.files) && existing.files.length > 0) {
    const f = existing.files[0];
    return {
      id: f.id,
      name: f.name,
      mimeType: f.mimeType,
      modifiedTime: f.modifiedTime,
      webViewLink:
        f.webViewLink || `https://drive.google.com/drive/folders/${f.id}`,
    };
  }

  const created = await driveFetch(
    `${DRIVE_API_BASE}?fields=id,name,mimeType,webViewLink,modifiedTime`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: folderName,
        mimeType: 'application/vnd.google-apps.folder',
      }),
    }
  );

  return {
    id: created.id,
    name: created.name,
    mimeType: created.mimeType,
    modifiedTime: created.modifiedTime,
    webViewLink:
      created.webViewLink ||
      `https://drive.google.com/drive/folders/${created.id}`,
  };
}

export async function moveFileToFolder(
  accessToken: string,
  fileId: string,
  folderId: string
): Promise<void> {
  const fileMeta = await driveFetch(
    `${DRIVE_API_BASE}/${encodeURIComponent(fileId)}?fields=parents`,
    accessToken
  );
  const previousParents: string[] = Array.isArray(fileMeta.parents)
    ? fileMeta.parents
    : [];

  if (previousParents.includes(folderId)) {
    return;
  }

  const params = new URLSearchParams({
    addParents: folderId,
    fields: 'id,parents',
  });
  if (previousParents.length > 0) {
    params.set('removeParents', previousParents.join(','));
  }

  await driveFetch(
    `${DRIVE_API_BASE}/${encodeURIComponent(fileId)}?${params.toString()}`,
    accessToken,
    { method: 'PATCH' }
  );
}

export async function uploadBackupToDrive(
  accessToken: string,
  folderId: string,
  societyName: string,
  payload: {
    members: Member[];
    records: Record<string, MaintenanceRecord>;
    expenses: SocietyExpense[];
    settings: SocietySettings;
  }
): Promise<DriveFileItem> {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const safeName = (societyName.trim() || 'Society').replace(/[^\w\s-]/g, '');
  const fileName = `${safeName || 'Society'}-Backup-${dateStamp}.json`;

  const metadata = {
    name: fileName,
    mimeType: 'application/json',
    parents: [folderId],
  };

  const fileContent = JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      societyName,
      membersCount: payload.members.length,
      recordsCount: Object.keys(payload.records).length,
      expensesCount: payload.expenses.length,
      ...payload,
    },
    null,
    2
  );

  const boundary = 'society_drive_backup_boundary';
  const body =
    `--${boundary}\r\n` +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    'Content-Type: application/json\r\n\r\n' +
    `${fileContent}\r\n` +
    `--${boundary}--`;

  const created = await driveFetch(
    `${DRIVE_UPLOAD_BASE}?uploadType=multipart&fields=id,name,mimeType,webViewLink,modifiedTime`,
    accessToken,
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );

  return {
    id: created.id,
    name: created.name,
    mimeType: created.mimeType,
    modifiedTime: created.modifiedTime,
    webViewLink:
      created.webViewLink ||
      `https://drive.google.com/file/d/${created.id}/view`,
  };
}

export async function listAppDriveFiles(
  accessToken: string,
  folderId?: string
): Promise<DriveFileItem[]> {
  const query = folderId
    ? `'${folderId}' in parents and trashed = false`
    : 'trashed = false';
  const data = await driveFetch(
    `${DRIVE_API_BASE}?q=${encodeURIComponent(
      query
    )}&orderBy=modifiedTime desc&fields=files(id,name,mimeType,modifiedTime,webViewLink)&pageSize=20`,
    accessToken
  );

  const files: any[] = Array.isArray(data.files) ? data.files : [];
  return files.map((f) => ({
    id: f.id,
    name: f.name,
    mimeType: f.mimeType,
    modifiedTime: f.modifiedTime,
    webViewLink:
      f.webViewLink ||
      (f.mimeType === 'application/vnd.google-apps.folder'
        ? `https://drive.google.com/drive/folders/${f.id}`
        : `https://drive.google.com/file/d/${f.id}/view`),
  }));
}
