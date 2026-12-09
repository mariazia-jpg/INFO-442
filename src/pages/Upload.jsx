import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ActionBar, Alert, ProgressTracker, Spinner, StatusIcon, usePageTitle } from '../components/ui.jsx';
import { MAX_UPLOAD_BYTES, SUPPORTED_FILE_LABEL } from '../lib/constants.js';
import { isHeic, validatePhoto } from '../lib/validation.js';
import { convertHeic, processPhoto } from '../services/imageProcessing.js';
import { identifyGarment, preloadRecognizer } from '../services/recognition.js';
import { clearUpload, getUpload, saveUpload } from '../services/upload.js';
import { yourItem } from '../lib/wording.js';

const ACCEPT = 'image/jpeg,image/png,image/heic,image/heif,.jpg,.jpeg,.png,.heic';

const FILE_ERRORS = {
  missing: 'Choose a photo of your clothing item first.',
  unsupported: 'That file type isn’t supported. Choose a JPG, PNG or HEIC photo.',
  'too-large': `That photo is larger than ${MAX_UPLOAD_BYTES / (1024 * 1024)} MB. Choose a smaller photo.`,
};

// Keep the loading screen up long enough to read, so it doesn't just flash.
const MIN_LOADING_MS = 600;

/**
 * Clothing Upload (U1–U22). The page has three states:
 *   choose     — empty upload area, or a preview of the chosen photo
 *   processing — loading screen while the photo is processed and identified
 *   failed     — the image-processing error page with Try Again / Choose Another
 */
export default function Upload() {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [phase, setPhase] = useState('choose');
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewBroken, setPreviewBroken] = useState(false);
  const [fileError, setFileError] = useState(null);
  const triedHeicPreview = useRef(false);
  const secondInputRef = useRef(null);
  const secondRevision = useRef(0);
  const [secondPhoto, setSecondPhoto] = useState(null);
  // #49: an item from earlier in this session that the user can go back to.
  const [savedUpload, setSavedUpload] = useState(getUpload);

  usePageTitle(phase === 'failed' ? 'We couldn’t process your image' : phase === 'processing' ? 'Identifying your item' : 'Add your clothing item');

  // Free the preview's memory when it's replaced or the page closes.
  useEffect(() => () => previewUrl && URL.revokeObjectURL(previewUrl), [previewUrl]);

  function reset() {
    setFile(null);
    setPreviewUrl(null);
    setPreviewBroken(false);
    setFileError(null);
    setPhase('choose');
    removeSecondPhoto();
  }

  function handleChange(event) {
    const chosen = event.target.files && event.target.files[0];
    event.target.value = ''; // so choosing the same file again still fires change
    if (!chosen) return; // U16: picker closed without choosing anything

    const problem = validatePhoto(chosen);
    if (problem) {
      // U13, U14, U15: show the error and clear the selection.
      setFile(null);
      setPreviewUrl(null);
      setFileError(problem);
      return;
    }
    setFileError(null);
    setFile(chosen);
    setPreviewBroken(false);
    triedHeicPreview.current = false;
    setPreviewUrl(URL.createObjectURL(chosen));
    preloadRecognizer();
  }

  async function handlePreviewError() {
    // Chrome and Edge can't display HEIC; convert it so the preview still shows (U5).
    if (file && isHeic(file) && !triedHeicPreview.current) {
      triedHeicPreview.current = true;
      try {
        const jpeg = await convertHeic(file);
        setPreviewUrl(URL.createObjectURL(jpeg));
        return;
      } catch {
        // fall through to the placeholder
      }
    }
    setPreviewBroken(true);
  }

  function startOver() {
    clearUpload();
    setSavedUpload(null);
  }

  function openPicker() {
    inputRef.current?.click();
  }

  function removeSecondPhoto() {
    secondRevision.current += 1;
    setSecondPhoto(null);
  }

  async function handleSecondPhoto(event) {
    const chosen = event.target.files?.[0];
    event.target.value = '';
    if (!chosen) return;
    const revision = ++secondRevision.current;
    const problem = validatePhoto(chosen);
    if (problem) {
      setSecondPhoto({ status: 'error', message: FILE_ERRORS[problem] });
      return;
    }
    setSecondPhoto({ status: 'loading' });
    try {
      const { photo } = await processPhoto(chosen);
      if (revision === secondRevision.current) {
        setSecondPhoto({ status: 'ready', photo, fileName: chosen.name });
      }
    } catch {
      if (revision === secondRevision.current) {
        setSecondPhoto({ status: 'error', message: 'We couldn’t process the second photo. Replace or remove it to continue.' });
      }
    }
  }

  const secondPhotoPending = Boolean(secondPhoto && secondPhoto.status !== 'ready');

  async function processAndIdentify() {
    // Continue stays enabled so pressing it with no photo can say why it
    // can't go on (#16). A file-type or size error already explains, so keep it.
    if (!file) {
      if (!fileError) setFileError('missing');
      return;
    }
    if (secondPhotoPending) return;
    setPhase('processing');
    const started = Date.now();
    try {
      const { photo } = await processPhoto(file);
      const [primary, secondary] = await Promise.all([
        identifyGarment({ photo, fileName: file.name }),
        secondPhoto ? identifyGarment(secondPhoto) : null,
      ]);
      saveUpload({
        photo,
        fileName: file.name,
        detectedType: primary?.clothingType,
        detectedGarmentKind: primary?.garmentKind,
        secondPhoto: secondPhoto && { photo: secondPhoto.photo, detectedGarmentKind: secondary?.garmentKind },
      });
      const wait = MIN_LOADING_MS - (Date.now() - started);
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      navigate('/identify');
    } catch (error) {
      console.warn('Image processing failed:', error);
      setPhase('failed');
    }
  }

  if (phase === 'processing') {
    return (
      <>
        <ProgressTracker current="Identify" />
        <div className="centered" role="status" aria-live="polite">
          <PhotoThumb url={previewUrl} broken={previewBroken} />
          <Spinner label="Processing" />
          <h1>Identifying your item…</h1>
          <p className="lead">We&rsquo;re looking at its shape and details. This should only take a moment.</p>
        </div>
      </>
    );
  }

  if (phase === 'failed') {
    return (
      <>
        <ProgressTracker current="Identify" />
        <div className="centered">
          <StatusIcon>!</StatusIcon>
          <p className="eyebrow">Something went wrong</p>
          <h1>We couldn&rsquo;t process your image.</h1>
          <Alert>Check your connection and try again, or choose a different photo.</Alert>
        </div>
        <ActionBar>
          <button type="button" className="btn btn-primary" onClick={processAndIdentify}>Try Again</button>
          <button type="button" className="btn btn-secondary" onClick={reset}>Choose Another</button>
        </ActionBar>
      </>
    );
  }

  const hasPhoto = Boolean(file);
  const hasSecondPreview = secondPhoto?.status === 'ready';

  return (
    <>
      <ProgressTracker current="Upload" />
      {hasPhoto ? (
        <>
          <p className="eyebrow">Photo preview</p>
          <h1>Looking good?</h1>
          <p className="lead">Make sure the full item is visible before continuing.</p>
        </>
      ) : (
        <>
          <p className="eyebrow">Step 1 of 4</p>
          <h1>Add your clothing item</h1>
          <p className="lead">Lay it flat in good light so we can see the whole piece.</p>
        </>
      )}

      {!hasPhoto && savedUpload && <ResumeCard upload={savedUpload} onStartOver={startOver} />}

      {fileError && <Alert id="upload-error">{FILE_ERRORS[fileError]}</Alert>}

      {/* No `capture` attribute: phones offer both the camera and the photo library (U3). */}
      <input
        ref={inputRef}
        id="photo-input"
        className="visually-hidden"
        type="file"
        accept={ACCEPT}
        onChange={handleChange}
        aria-describedby={fileError ? 'upload-error' : 'upload-formats'}
        tabIndex={hasPhoto ? -1 : 0}
      />

      {hasPhoto ? (
        <div className={hasSecondPreview ? 'upload-previews upload-previews-paired' : 'upload-previews'}>
          <div className="preview">
            {hasSecondPreview && <h2 className="upload-preview-label">First photo</h2>}
            {previewBroken ? (
              <div className="preview-placeholder">Preview not available for this photo</div>
            ) : (
              <img src={previewUrl} alt="Preview of your clothing photo" onError={handlePreviewError} />
            )}
            <div className="preview-actions">
              <button type="button" className="text-link" onClick={openPicker}>Replace</button>
              <span aria-hidden="true" className="divider">|</span>
              <button type="button" className="text-link" onClick={reset}>Remove</button>
            </div>
          </div>
          <section className="second-upload" aria-label="Second garment photo">
            <input
              ref={secondInputRef}
              id="second-photo-input"
              className="visually-hidden"
              type="file"
              accept={ACCEPT}
              tabIndex={-1}
              aria-label="Second garment photo"
              onChange={handleSecondPhoto}
            />
            {hasSecondPreview && (
              <>
                <h2 className="upload-preview-label">Second photo</h2>
                <img className="second-photo-preview" src={secondPhoto.photo} alt="Preview of your second clothing photo" />
              </>
            )}
            {secondPhoto?.status === 'loading' && <Spinner label="Preparing second photo" />}
            {secondPhoto?.status === 'error' && <Alert>{secondPhoto.message}</Alert>}
            <div className="preview-actions">
              <button
                type="button"
                className={hasSecondPreview ? 'text-link' : 'btn btn-secondary'}
                onClick={() => secondInputRef.current?.click()}
              >
                {secondPhoto ? 'Replace second photo' : 'Add a second garment photo'}
              </button>
              {hasSecondPreview && <span aria-hidden="true" className="divider">|</span>}
              {secondPhoto && <button type="button" className="text-link" onClick={removeSecondPhoto}>Remove second photo</button>}
            </div>
          </section>
        </div>
      ) : (
        <>
          <label htmlFor="photo-input" className="dropzone">
            <span className="dropzone-plus" aria-hidden="true">+</span>
            <span className="dropzone-title">Tap to take or choose a photo</span>
            <span className="dropzone-formats" id="upload-formats">{SUPPORTED_FILE_LABEL}</span>
          </label>
          <aside className="tip">
            <strong>Photo tip</strong>
            <p>Use a plain background and avoid shadows.</p>
          </aside>
        </>
      )}

      <ActionBar>
        <button type="button" className="btn btn-primary" onClick={processAndIdentify}>
          Continue
        </button>
      </ActionBar>
    </>
  );
}

/**
 * #49: leaving the flow (Home, the logo, Start Upcycling) used to look like it
 * lost the item, because Upload always opened empty. The item is still saved
 * for this tab, so offer to go back to it.
 */
function ResumeCard({ upload, onStartOver }) {
  const type = upload.confirmedType || upload.detectedType;
  const itemName = type ? `Your ${yourItem(type).slice('your '.length)}` : 'Your earlier photo';
  const next = upload.confirmedType ? '/ideas' : '/identify';
  const nextStep = upload.confirmedType ? 'see project ideas' : 'confirm the item type';
  return (
    <section className="card resume-card" aria-labelledby="resume-heading">
      <img className="resume-thumb" src={upload.photo} alt="Your earlier clothing photo" />
      <div className="resume-text">
        <h2 id="resume-heading">Pick up where you left off</h2>
        <p>{itemName} · Next: {nextStep}</p>
        <div className="resume-actions">
          <Link to={next} className="btn btn-secondary">Resume</Link>
          <button type="button" className="text-link" onClick={onStartOver}>Start over</button>
        </div>
      </div>
    </section>
  );
}

function PhotoThumb({ url, broken }) {
  if (!url || broken) return <div className="thumb thumb-placeholder" aria-hidden="true" />;
  return <img className="thumb" src={url} alt="Your clothing photo" />;
}
