// The current clothing upload (the "Clothing Upload" table in the data model).
// It lives in sessionStorage: it survives a page refresh but is forgotten when
// the browser tab closes (A3: "uploaded a photo in the current session"), and
// only the optional recognizer uses the photo outside this local record.

import { KEYS, readJsonSafe, remove, writeJson } from './storage.js';
import { TOP_GARMENT_KINDS } from '../lib/recognitionResult.js';

/** Returns the current photo, optional second photo, and the user's item choices. */
export function getUpload() {
  const upload = readJsonSafe(KEYS.upload, null, 'session');
  return upload && upload.photo ? upload : null;
}

export function saveUpload({ photo, fileName, detectedType, detectedGarmentKind, secondPhoto }) {
  const upload = {
    uploadId: `up-${Date.now().toString(36)}`,
    photo,
    fileName,
    detectedType: detectedType || null,
    detectedGarmentKind: detectedGarmentKind || '',
    ...(secondPhoto && { secondPhoto }),
    confirmedType: null,
    dateUploaded: new Date().toISOString(),
  };
  writeJson(KEYS.upload, upload, 'session');
  return upload;
}

export function confirmClothingType(type, { garmentKind = '', secondGarmentKind = '' } = {}) {
  const upload = getUpload();
  if (!upload) return null;
  const refinedTop = type === 'Top' && TOP_GARMENT_KINDS.includes(garmentKind);
  const confirmedSecond = upload.secondPhoto && TOP_GARMENT_KINDS.includes(secondGarmentKind) ? secondGarmentKind : '';
  const next = {
    ...upload,
    confirmedType: type,
    garmentKind: refinedTop ? garmentKind : '',
    secondGarmentKind: confirmedSecond,
    hasCompanionGarment: Boolean(refinedTop && confirmedSecond && garmentKind !== confirmedSecond),
  };
  writeJson(KEYS.upload, next, 'session');
  return next;
}

export function clearUpload() {
  remove(KEYS.upload, 'session');
}
