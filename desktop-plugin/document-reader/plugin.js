/** Profile-aware Hermes Desktop and HUD extension for Document Reader. */

import {
  Badge,
  Button,
  COMPOSER_AREAS,
  PALETTE_AREA,
  ROUTES_AREA,
  SIDEBAR_NAV_AREA,
  host,
  queryClient,
  usePluginI18n,
  useQuery,
  useValue,
} from '@hermes/plugin-sdk'
import * as React from 'react'
import { jsx, jsxs } from 'react/jsx-runtime'

const ID = 'document-reader'
const VERSION = '0.1.0'
const MAX_FILES = 10
const MAX_FILE_BYTES = 100 * 1024 * 1024
const ACCEPT = '.pdf,.png,.jpg,.jpeg,.tiff,.bmp'
const TYPES = new Set(['pdf', 'png', 'jpg', 'jpeg', 'tiff', 'bmp'])
const MIME = {
  pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  tiff: 'image/tiff', bmp: 'image/bmp',
}

const EN = {
  title: 'Document Reader',
  navLabel: 'Document Reader',
  paletteLabel: 'Document Reader: Open',
  hudAttachLabel: 'Scan with Document Reader',
  notReady: name => `Document Reader is not ready for profile “${name}”`,
  notReadyHint: selector => `Run hermes ${selector}document-reader status, then configure, install, or recover as reported.`,
  loadingReader: 'Loading Document Reader…',
  identityUnavailable: 'profile identity is unavailable',
  changedBeforeUpload: 'profile changed before upload',
  changedDuringUpload: 'profile changed during upload',
  queuedFor: (count, name) => `${count} document${count === 1 ? '' : 's'} queued for ${name}`,
  uploadFailed: msg => `Document Reader upload failed: ${msg}`,
  dropOverlay: 'Drop up to 10 supported documents',
  dropTitle: 'Drop documents here',
  dropHint: 'Click or press Enter · PDF, PNG, JPEG, TIFF, or BMP · 100 MiB each · 10 at a time',
  scanDocuments: 'Scan documents',
  uploading: 'Uploading…',
  stop: 'Stop',
  stoppingDoc: 'Stopping the current document',
  stopFailed: msg => `Could not stop the document: ${msg}`,
  finishedFiles: 'Finished files',
  hideFinished: 'Hide finished',
  noCompleted: 'No completed documents yet',
  scannedPage: 'Scanned page',
  recognizedText: 'Recognized text',
  recognizedEmpty: 'Recognized text appears here',
  previewUnavailable: 'Page preview unavailable',
  loadingPreview: 'Loading page preview…',
  textUnavailable: 'Recognized text unavailable',
  loadingText: 'Loading recognized text…',
  notReadYet: 'Not read yet',
  reading: 'Reading…',
  pageError: msg => `Page could not be read: ${msg || 'unknown error'}`,
  downloadFailed: msg => `Download failed: ${msg}`,
  downloadKind: kind => `Download ${kind.toUpperCase()}`,
}

const REDESIGN_EN = {
  notReady: name => `Document Reader is not ready for agent “${name}”`,
  identityUnavailable: 'agent identity is unavailable',
  changedBeforeUpload: 'agent changed before upload',
  changedDuringUpload: 'agent changed during upload',
}

const LOCALES = { en: EN }
const REDESIGN_LOCALES = { en: REDESIGN_EN }

// Disk plugins are not scanned by Tailwind. Keep all layout and Portal-bridged
// theme tokens scoped under .hdr-* and cleaned up on ctx.onDispose.
const CSS = `
.hdr-root {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  position: relative;
  font-size: 13px;
  color: var(--ui-text-primary);
  background: var(--portal-page-background, var(--portal-surface-stage, var(--ui-editor-surface-background, var(--ui-bg-primary))));
}
.hdr-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px;
  border-bottom: 1px solid var(--portal-stroke-hairline, var(--ui-stroke-tertiary));
  flex-wrap: wrap;
}
.hdr-title {
  color: var(--ui-text-primary);
  font-weight: 600;
  max-width: 30ch;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.hdr-quiet {
  color: var(--ui-text-tertiary);
}
.hdr-meta {
  color: var(--ui-text-quaternary);
  font-size: 12px;
}
.hdr-meter {
  flex: 1;
  min-width: 90px;
  height: 3px;
  border-radius: var(--portal-radius-round, 999px);
  overflow: hidden;
  background: var(--portal-stroke-hairline, var(--ui-stroke-tertiary));
}
.hdr-meter-fill {
  height: 100%;
  background: var(--portal-surface-brand, var(--ui-accent));
  transition: width 0.3s ease;
}
.hdr-queue {
  display: flex;
  align-items: center;
  gap: 8px;
  overflow-x: auto;
  padding: 6px 14px;
  border-bottom: 1px solid var(--portal-stroke-hairline, var(--ui-stroke-tertiary));
  color: var(--ui-text-tertiary);
  font-size: 12px;
}
.hdr-queue-item {
  padding: 1px 6px;
  border-radius: var(--portal-radius-chip, 2px);
  background: var(--portal-surface-control, var(--ui-bg-quaternary));
  color: var(--ui-text-secondary);
  white-space: nowrap;
}
.hdr-pages {
  display: flex;
  align-items: center;
  gap: 4px;
  overflow-x: auto;
  padding: 6px 14px;
  border-bottom: 1px solid var(--portal-stroke-hairline, var(--ui-stroke-tertiary));
}
.hdr-page-btn {
  min-width: 28px;
}
.hdr-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  min-height: 0;
  flex: 1;
}
.hdr-pane {
  position: relative;
  overflow: auto;
  min-width: 0;
}
.hdr-pane-right {
  position: relative;
  overflow: auto;
  min-width: 0;
  border-left: 1px solid var(--portal-stroke-hairline, var(--ui-stroke-tertiary));
}
.hdr-label {
  position: sticky;
  top: 0;
  z-index: 5;
  padding: 6px 12px;
  border-bottom: 1px solid var(--portal-stroke-hairline, var(--ui-stroke-tertiary));
  background: var(--portal-surface-card, var(--ui-bg-card, var(--ui-bg-primary)));
  color: var(--ui-text-quaternary);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.hdr-empty {
  height: 100%;
  min-height: 180px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 24px;
  text-align: center;
  color: var(--ui-text-secondary);
}
.hdr-drop-target {
  cursor: pointer;
  border-radius: var(--portal-radius-card, 4px);
}
.hdr-drop-target:focus-visible {
  outline: 2px solid var(--portal-focus-ring-color, var(--ui-accent));
  outline-offset: -4px;
}
.hdr-img {
  width: 100%;
  display: block;
}
.hdr-pre {
  margin: 0;
  padding: 16px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  color: var(--ui-text-secondary);
  font-family: var(--font-mono, Consolas, monospace);
  line-height: 1.5;
}
.hdr-history {
  max-height: 230px;
  overflow-y: auto;
  border-top: 1px solid var(--portal-stroke-hairline, var(--ui-stroke-tertiary));
  background: var(--portal-surface-card, var(--ui-bg-card, var(--ui-bg-primary)));
}
.hdr-row {
  padding: 8px 14px;
  border-bottom: 1px solid var(--portal-stroke-hairline, var(--ui-stroke-tertiary));
}
.hdr-row-meta {
  color: var(--ui-text-tertiary);
  font-size: 12px;
  margin: 3px 0 6px;
}
.hdr-row-actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.hdr-overlay {
  position: absolute;
  inset: 8px;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1.5px dashed var(--portal-surface-brand, var(--ui-accent));
  border-radius: var(--portal-radius-floating, 8px);
  background: color-mix(in srgb, var(--portal-surface-stage, var(--ui-editor-surface-background, var(--ui-bg-primary))) 88%, transparent);
  color: var(--ui-text-primary);
  font-weight: 600;
  pointer-events: none;
}
`

const OFFSCREEN_INPUT = {
  position: 'fixed', left: -10000, top: -10000, width: 1, height: 1, opacity: 0, pointerEvents: 'none',
}

function translateFallback(key, ...args) {
  const entry = EN[key]
  if (typeof entry === 'function') return entry(...args)
  return entry ?? key
}

function useStrings() {
  const translated = typeof usePluginI18n === 'function' ? usePluginI18n(ID) : null
  return React.useCallback((key, ...args) => {
    if (typeof translated === 'function') {
      const value = translated(key, ...args)
      if (value !== key) return value
    }
    return translateFallback(key, ...args)
  }, [translated])
}

function ctxTranslate(ctx, key, ...args) {
  if (typeof ctx?.i18n?.t === 'function') {
    const value = ctx.i18n.t(key, ...args)
    if (value !== key) return value
  }
  return translateFallback(key, ...args)
}

function extension(name) {
  const match = String(name || '').toLowerCase().match(/\.([a-z0-9]+)$/)
  return match ? match[1] : ''
}

function validateFiles(input) {
  const files = [...(input || [])]
  if (!files.length) return []
  if (files.length > MAX_FILES) throw new Error(`Choose at most ${MAX_FILES} files at once`)
  for (const file of files) {
    const ext = extension(file.name)
    if (!TYPES.has(ext)) throw new Error(`${file.name}: unsupported file type`)
    if (!Number.isFinite(file.size) || file.size <= 0) throw new Error(`${file.name}: file is empty`)
    if (file.size > MAX_FILE_BYTES) throw new Error(`${file.name}: exceeds the 100 MiB limit`)
  }
  return files
}

function isFileDrag(event) {
  return [...(event.dataTransfer?.types || [])].includes('Files')
}

function openFileInput(input) {
  if (!input) return
  try {
    if (typeof input.showPicker === 'function') input.showPicker()
    else input.click()
  } catch {
    input.click()
  }
}

function validIdentity(value) {
  return value && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(String(value.profile || ''))
    && /^[0-9a-f]{64}$/.test(String(value.profile_fingerprint || ''))
}

function humanJobState(value) {
  return ({
    loading: 'opening file',
    rendering: 'preparing pages',
    ocr: 'recognizing text',
    finished: 'complete',
    finished_with_errors: 'complete with review needed',
    failed: 'failed',
    cancelled: 'stopped',
    quarantined: 'quarantined',
  })[String(value || '')] || 'ready'
}

async function uploadFiles(ctx, input, expected = null) {
  const files = validateFiles(input)
  if (!files.length) return 0
  let identity = expected
  if (!validIdentity(identity)) identity = await ctx.rest('/state', { timeoutMs: 5000 })
  if (!validIdentity(identity)) throw new Error(ctxTranslate(ctx, 'identityUnavailable'))
  if (expected?.profile && String(identity.profile) !== String(expected.profile)) {
    throw new Error(ctxTranslate(ctx, 'changedBeforeUpload'))
  }
  const assertion = `expected_profile=${encodeURIComponent(identity.profile)}&expected_fingerprint=${encodeURIComponent(identity.profile_fingerprint)}`
  let accepted = 0
  for (const file of files) {
    const ext = extension(file.name)
    const bytes = await file.arrayBuffer()
    if (bytes.byteLength !== file.size || bytes.byteLength > MAX_FILE_BYTES) {
      throw new Error(`${file.name}: file changed while it was being read`)
    }
    const result = await ctx.rest(`/upload?${assertion}`, {
      method: 'POST',
      upload: { filename: file.name, contentType: MIME[ext], bytes },
      timeoutMs: 180000,
    })
    if (!result?.ok) throw new Error(`${file.name}: service did not accept the upload`)
    if (result.profile !== identity.profile || result.profile_fingerprint !== identity.profile_fingerprint) {
      throw new Error(ctxTranslate(ctx, 'changedDuringUpload'))
    }
    accepted += 1
  }
  return accepted
}

const activePickers = new Set()

function chooseFiles() {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.multiple = true
    input.accept = ACCEPT
    input.style.cssText = 'position:fixed;left:-10000px;top:-10000px;width:1px;height:1px;opacity:0;pointer-events:none'
    let settled = false
    let focusTimer = null
    const cleanup = () => {
      activePickers.delete(abortPicker)
      if (focusTimer !== null) window.clearTimeout(focusTimer)
      window.removeEventListener('focus', onFocus)
      input.removeEventListener('change', onChange)
      input.removeEventListener('cancel', onCancel)
      input.remove()
    }
    const finish = files => {
      if (settled) return
      settled = true
      cleanup()
      resolve(files)
    }
    const fail = error => {
      if (settled) return
      settled = true
      cleanup()
      reject(error)
    }
    const abortPicker = () => finish([])
    const onChange = () => finish([...(input.files || [])])
    const onCancel = () => finish([])
    const onFocus = () => {
      focusTimer = window.setTimeout(() => {
        if (!input.files?.length) finish([])
      }, 400)
    }
    activePickers.add(abortPicker)
    input.addEventListener('change', onChange)
    input.addEventListener('cancel', onCancel)
    window.addEventListener('focus', onFocus)
    document.body.appendChild(input)
    try {
      if (typeof input.showPicker === 'function') input.showPicker()
      else input.click()
    } catch (firstError) {
      try { input.click() } catch { fail(firstError) }
    }
  })
}

async function hudUpload(ctx, insertText) {
  const files = await chooseFiles()
  if (!files.length) return
  try {
    const count = await uploadFiles(ctx, files)
    insertText(`\n[Document Reader queued ${count} file${count === 1 ? '' : 's'}]\n`)
    host.notify({ kind: 'info', message: `${count} document${count === 1 ? '' : 's'} queued` })
  } catch {
    host.notify({ kind: 'error', message: 'Document Reader could not finish the batch; check its queue' })
  }
}

function useProfileReset() {
  const profile = useValue(host.state.profile) || 'default'
  const previous = React.useRef(profile)
  React.useEffect(() => {
    if (previous.current !== profile) {
      queryClient.removeQueries({ queryKey: [ID, previous.current] })
      previous.current = profile
    }
  }, [profile])
  return profile
}

function useReaderState(ctx, profile) {
  return useQuery({
    queryKey: [ID, profile, 'state'],
    queryFn: () => ctx.rest('/state', { timeoutMs: 5000 }),
    refetchInterval: 850,
    retry: 1,
  })
}

function useAsset(ctx, profile, jobId, filename) {
  return useQuery({
    queryKey: [ID, profile, 'asset', jobId, filename],
    queryFn: () => ctx.rest(`/asset/${encodeURIComponent(jobId)}/${encodeURIComponent(filename)}`, { timeoutMs: 30000 }),
    enabled: Boolean(jobId && filename),
    staleTime: Infinity,
    gcTime: 15000,
    retry: 1,
  })
}

function decodeBase64(value) {
  const raw = atob(value)
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i)
  return bytes
}

function PageImage({ ctx, profile, jobId, page }) {
  const t = useStrings()
  const asset = useAsset(ctx, profile, jobId, `page_${page}.jpg`)
  if (asset.isError) return jsx('div', { className: 'hdr-empty', children: t('previewUnavailable') })
  if (!asset.data?.data) return jsx('div', { className: 'hdr-empty', children: t('loadingPreview') })
  const src = `data:${asset.data.content_type};base64,${asset.data.data}`
  return jsx('img', { src, alt: `Page ${page}`, className: 'hdr-img' })
}

function PageText({ ctx, profile, job, page }) {
  const t = useStrings()
  const pageState = job?.pages?.[page - 1]
  const asset = useAsset(ctx, profile, job?.id, pageState?.state === 'done' ? `page_${page}.html` : '')
  if (pageState?.state === 'working') return jsx('pre', { className: 'hdr-pre', children: job.partial || t('reading') })
  if (pageState?.state === 'error') return jsx('div', { className: 'hdr-empty', children: t('pageError', pageState.error) })
  if (pageState?.state !== 'done') return jsx('div', { className: 'hdr-empty', children: t('notReadYet') })
  if (asset.isError) return jsx('div', { className: 'hdr-empty', children: t('textUnavailable') })
  if (!asset.data?.html) return jsx('div', { className: 'hdr-empty', children: t('loadingText') })
  const parsed = new DOMParser().parseFromString(asset.data.html, 'text/html')
  return jsx('pre', { className: 'hdr-pre', children: parsed.body.textContent || '' })
}

async function downloadAsset(ctx, jobId, filename) {
  try {
    const asset = await ctx.rest(`/asset/${encodeURIComponent(jobId)}/${encodeURIComponent(filename)}`, { timeoutMs: 60000 })
    if (asset?.kind !== 'binary' || asset.encoding !== 'base64') throw new Error('download response was invalid')
    const blob = new Blob([decodeBase64(asset.data)], { type: asset.content_type })
    const url = URL.createObjectURL(blob)
    try {
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = asset.name || filename
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
    } finally {
      const schedule = typeof ctx?.setTimeout === 'function' ? ctx.setTimeout : window.setTimeout
      schedule(() => URL.revokeObjectURL(url), 0)
    }
  } catch (error) {
    host.notify({ kind: 'error', message: ctxTranslate(ctx, 'downloadFailed', error?.message || error) })
  }
}

function Reader({ ctx }) {
  const t = useStrings()
  const profile = useProfileReset()
  const query = useReaderState(ctx, profile)
  const [selected, setSelected] = React.useState(null)
  const [historyOpen, setHistoryOpen] = React.useState(false)
  const [dragging, setDragging] = React.useState(false)
  const [uploading, setUploading] = React.useState(false)
  const inputRef = React.useRef(null)
  const dragDepth = React.useRef(0)
  const inFlight = React.useRef(false)
  const previousJob = React.useRef(null)
  const state = query.data?.service
  const job = state?.job

  React.useEffect(() => {
    setSelected(null)
    setHistoryOpen(false)
    setDragging(false)
    dragDepth.current = 0
  }, [profile])
  React.useEffect(() => setSelected(null), [job?.id])
  React.useEffect(() => {
    if (previousJob.current && previousJob.current !== job?.id) {
      queryClient.removeQueries({ queryKey: [ID, profile, 'asset', previousJob.current] })
    }
    previousJob.current = job?.id || null
  }, [profile, job?.id])

  const send = React.useCallback(async input => {
    if (inFlight.current) return
    inFlight.current = true
    setUploading(true)
    try {
      const count = await uploadFiles(ctx, input, {
        profile,
        profile_fingerprint: query.data?.profile_fingerprint,
      })
      if (count) host.notify({ kind: 'info', message: t('queuedFor', count, profile) })
      await query.refetch()
    } catch (error) {
      host.notify({ kind: 'error', message: t('uploadFailed', error?.message || error) })
    } finally {
      inFlight.current = false
      setUploading(false)
    }
  }, [ctx, profile, query, t])

  const onDragEnter = event => {
    if (!isFileDrag(event)) return
    event.preventDefault(); event.stopPropagation(); dragDepth.current += 1; setDragging(true)
  }
  const onDragOver = event => {
    if (!isFileDrag(event)) return
    event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = 'copy'
  }
  const onDragLeave = event => {
    if (!isFileDrag(event) && dragDepth.current === 0) return
    event.preventDefault(); event.stopPropagation(); dragDepth.current = Math.max(0, dragDepth.current - 1)
    if (dragDepth.current === 0) setDragging(false)
  }
  const onDrop = event => {
    if (!isFileDrag(event)) return
    event.preventDefault(); event.stopPropagation(); dragDepth.current = 0; setDragging(false)
    const files = [...(event.dataTransfer?.files || [])]
    if (files.length) void send(files)
  }

  if (query.isError) {
    const selector = profile === 'default' ? '' : `-p ${profile} `
    return jsxs('div', {
      className: 'hdr-root h-full hdr-empty',
      children: [
        jsx('strong', { children: t('notReady', profile) }),
        jsx('span', { className: 'hdr-quiet', children: t('notReadyHint', selector) }),
      ],
    })
  }
  if (!state) return jsx('div', { className: 'hdr-root h-full hdr-empty', children: t('loadingReader') })

  const shown = selected ?? (job ? Math.max(1, job.state === 'finished' ? job.total : job.current || 1) : 0)
  const progress = job?.total ? `${Math.min(100, (100 * job.done) / job.total)}%` : '0%'
  const queue = state.queue || []
  const active = Boolean(job && !['finished', 'finished_with_errors', 'failed', 'cancelled', 'quarantined'].includes(job.state))

  const cancel = async () => {
    try {
      await ctx.rest('/cancel', { method: 'POST', timeoutMs: 5000 })
      host.notify({ kind: 'info', message: t('stoppingDoc') })
    } catch (error) {
      host.notify({ kind: 'error', message: t('stopFailed', error?.message || error) })
    }
  }

  const history = historyOpen ? jsx('div', {
    className: 'hdr-history',
    children: (state.history || []).length
      ? state.history.map(item => jsxs('div', {
          className: 'hdr-row',
          children: [
            jsx('div', { className: 'hdr-title', children: item.name }),
            jsx('div', {
              className: 'hdr-row-meta',
              children: `${item.when} · ${item.pages} page${item.pages === 1 ? '' : 's'} · ${Math.round(item.secs)}s`,
            }),
            jsxs('div', {
              className: 'hdr-row-actions',
              children: Object.entries(item.files || {}).map(([kind, name]) => jsx(Button, {
                type: 'button',
                variant: 'secondary',
                size: 'xs',
                onClick: () => void downloadAsset(ctx, item.id, name),
                children: t('downloadKind', kind),
              }, `${kind}:${name}`)),
            }),
          ],
        }, item.id))
      : jsx('div', { className: 'hdr-row hdr-quiet', children: t('noCompleted') }),
  }) : null

  return jsxs('div', {
    className: 'hdr-root h-full',
    onDragEnterCapture: onDragEnter,
    onDragOverCapture: onDragOver,
    onDragLeaveCapture: onDragLeave,
    onDropCapture: onDrop,
    children: [
      dragging ? jsx('div', { className: 'hdr-overlay', children: t('dropOverlay') }) : null,
      jsxs('div', {
        className: 'hdr-toolbar',
        children: [
          jsx('span', { className: 'hdr-title', children: job?.current_file || t('title') }),
          jsx('span', { className: 'hdr-meta', children: `${profile} · ${humanJobState(job?.state)}` }),
          jsx('div', {
            className: 'hdr-meter',
            children: jsx('div', { className: 'hdr-meter-fill', style: { width: progress } }),
          }),
          jsx(Button, {
            type: 'button',
            variant: 'default',
            size: 'sm',
            disabled: uploading,
            onClick: () => openFileInput(inputRef.current),
            children: uploading ? t('uploading') : t('scanDocuments'),
          }),
          active
            ? jsx(Button, {
                type: 'button',
                variant: 'secondary',
                size: 'sm',
                onClick: () => void cancel(),
                children: t('stop'),
              })
            : null,
          jsx(Button, {
            type: 'button',
            variant: 'secondary',
            size: 'sm',
            onClick: () => setHistoryOpen(value => !value),
            children: historyOpen ? t('hideFinished') : t('finishedFiles'),
          }),
          jsx('input', {
            ref: inputRef,
            type: 'file',
            accept: ACCEPT,
            multiple: true,
            style: OFFSCREEN_INPUT,
            tabIndex: -1,
            onChange: event => {
              const files = [...(event.target.files || [])]; event.target.value = ''; if (files.length) void send(files)
            },
          }),
        ],
      }),
      jsxs('div', {
        className: 'hdr-queue',
        children: [
          jsx(Badge, {
            variant: active ? 'default' : 'secondary',
            children: `Queue · ${active ? '1 active' : 'clear'} · ${queue.length} waiting`,
          }),
          ...queue.slice(0, 12).map((item, index) => jsx('span', { className: 'hdr-queue-item', children: item.name }, `${index}:${item.name}`)),
          queue.length > 12 ? jsx('span', { className: 'hdr-quiet', children: `+${queue.length - 12} more` }) : null,
        ],
      }),
      job ? jsx('div', {
        className: 'hdr-pages',
        children: (job.pages || []).map(page => jsx(Button, {
          type: 'button',
          variant: page.n === shown ? 'secondary' : 'ghost',
          size: 'xs',
          className: 'hdr-page-btn',
          onClick: () => setSelected(page.n),
          children: String(page.n),
        }, page.n)),
      }) : null,
      jsxs('div', {
        className: 'hdr-grid',
        children: [
          jsxs('div', {
            className: 'hdr-pane',
            children: [
              jsx('div', { className: 'hdr-label', children: `${t('scannedPage')}${shown ? ` · ${shown}` : ''}` }),
              job && shown
                ? jsx(PageImage, { ctx, profile, jobId: job.id, page: shown })
                : jsxs('div', {
                    className: 'hdr-empty hdr-drop-target',
                    role: 'button',
                    tabIndex: 0,
                    onClick: () => openFileInput(inputRef.current),
                    onKeyDown: event => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault(); openFileInput(inputRef.current)
                      }
                    },
                    children: [
                      jsx('strong', { children: t('dropTitle') }),
                      jsx('span', { className: 'hdr-quiet', children: t('dropHint') }),
                    ],
                  }),
            ],
          }),
          jsxs('div', {
            className: 'hdr-pane-right',
            children: [
              jsx('div', { className: 'hdr-label', children: `${t('recognizedText')}${shown ? ` · ${shown}` : ''}` }),
              job && shown
                ? jsx(PageText, { ctx, profile, job, page: shown })
                : jsx('div', { className: 'hdr-empty hdr-quiet', children: t('recognizedEmpty') }),
            ],
          }),
        ],
      }),
      history,
    ],
  })
}

export default {
  id: ID,
  version: VERSION,
  name: 'Document Reader',
  description: `Profile-scoped Document Reader (${VERSION}) with Desktop and HUD uploads`,
  defaultEnabled: false,
  register(ctx) {
    ctx.i18n?.register(LOCALES, { redesign: REDESIGN_LOCALES })
    const style = document.createElement('style')
    style.dataset.hermesPlugin = ID
    style.textContent = CSS
    document.head.appendChild(style)
    ctx.onDispose(() => {
      style.remove()
      for (const abort of [...activePickers]) abort()
      activePickers.clear()
    })
    ctx.register({ id: 'page', area: ROUTES_AREA, data: { path: '/document-reader' }, render: () => jsx(Reader, { ctx }) })
    ctx.register({ id: 'nav', area: SIDEBAR_NAV_AREA, data: { path: '/document-reader', label: 'Document Reader', codicon: 'file-pdf' } })
    ctx.register({ id: 'open', area: PALETTE_AREA, data: { id: 'document-reader.open', label: 'Document Reader: Open', keywords: ['ocr', 'scan', 'pdf', 'document'], run: () => host.navigate('/document-reader') } })
    ctx.register({
      id: 'hud-attachment',
      area: COMPOSER_AREAS.attachments,
      data: { label: 'Scan with Document Reader', icon: 'file-pdf', run: ({ insertText }) => hudUpload(ctx, insertText) },
    })
  },
}
