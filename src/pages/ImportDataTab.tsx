import React, { useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, CloudUpload, FileSpreadsheet, Undo2, Upload, XCircle } from 'lucide-react';
import { useFest } from '../context/FestContext';
import { commitRegistrationImport, commitScheduleImport, undoImportBatch } from '../lib/festRepository';
import {
  detectRegistrationColumns,
  detectScheduleColumns,
  parseTabularFile,
  REGISTRATION_FIELDS,
  SCHEDULE_FIELDS,
  validateRegistrations,
  validateSchedule,
  type RegistrationFieldKey,
  type ScheduleFieldKey,
  type TabularSheet,
} from '../lib/tabularImport';

export const ImportDataTab: React.FC = () => {
  const { eventsState, venuesState, contingentsState, participantsList, importBatches, showMessage } = useFest();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [mode, setMode] = useState<'registrations' | 'schedule'>('registrations');
  const [fileName, setFileName] = useState('');
  const [sheet, setSheet] = useState<TabularSheet | null>(null);
  const [regMapping, setRegMapping] = useState<Record<RegistrationFieldKey, number | null>>({
    name: null,
    university: null,
    event: null,
    category: null,
    phone: null,
    email: null,
    teamSize: null,
  });
  const [schedMapping, setSchedMapping] = useState<Record<ScheduleFieldKey, number | null>>({
    event: null,
    day: null,
    date: null,
    startTime: null,
    endTime: null,
    venue: null,
    order: null,
    performerName: null,
    university: null,
  });
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const regPreview = useMemo(() => {
    if (!sheet || mode !== 'registrations') return null;
    return validateRegistrations(fileName, sheet, regMapping, participantsList, eventsState.data);
  }, [sheet, mode, fileName, regMapping, participantsList, eventsState.data]);

  const schedPreview = useMemo(() => {
    if (!sheet || mode !== 'schedule') return null;
    return validateSchedule(fileName, sheet, schedMapping, venuesState.data);
  }, [sheet, mode, fileName, schedMapping, venuesState.data]);

  const handlePickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const parsed = await parseTabularFile(file);
      setFileName(file.name);
      setSheet(parsed);
      setRegMapping(detectRegistrationColumns(parsed.headers));
      setSchedMapping(detectScheduleColumns(parsed.headers));
    } catch (err) {
      setStatusMsg((err as Error).message || 'Failed to parse file.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleCommit = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      if (mode === 'registrations' && regPreview) {
        await commitRegistrationImport(regPreview, contingentsState.data);
        setStatusMsg(`Committed ${regPreview.validCount} registration records.`);
        showMessage(`Imported ${regPreview.validCount} registrations.`);
      } else if (mode === 'schedule' && schedPreview) {
        await commitScheduleImport(schedPreview, eventsState.data, venuesState.data);
        setStatusMsg(`Committed ${schedPreview.validCount} schedule slots.`);
        showMessage(`Imported ${schedPreview.validCount} schedule slots.`);
      }
      setSheet(null);
      setFileName('');
    } catch (err) {
      setStatusMsg((err as Error).message || 'Commit failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleUndo = async () => {
    const latest = importBatches[0];
    if (!latest) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      await undoImportBatch(latest);
      setStatusMsg(`Reverted import batch '${latest.fileName}'.`);
      showMessage(`Reverted ${latest.fileName}`);
    } catch (err) {
      setStatusMsg((err as Error).message || 'Undo failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack-md">
      <div className="fest-card fest-card-pad stack-sm">
        <h3 style={{ margin: 0 }}>Import Dataset</h3>
        <p className="muted-text" style={{ margin: 0, fontSize: '0.88rem' }}>
          Select CSV (UTF-8) or Excel (.xlsx) up to 5,000 rows. Registrations stay private; schedules update public events and performer slots.
        </p>

        <div className="chip-row">
          <button
            type="button"
            className={`chip ${mode === 'registrations' ? 'active' : ''}`}
            onClick={() => setMode('registrations')}
          >
            Registrations
          </button>
          <button
            type="button"
            className={`chip ${mode === 'schedule' ? 'active' : ''}`}
            onClick={() => setMode('schedule')}
          >
            Schedule
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          style={{ display: 'none' }}
          onChange={handlePickFile}
        />

        <div className="row-center" style={{ flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={16} />
            {fileName ? 'Change File' : 'Choose CSV / XLSX'}
          </button>

          {importBatches.length > 0 && (
            <button type="button" className="btn btn-outline" disabled={busy} onClick={handleUndo}>
              <Undo2 size={16} />
              Undo last
            </button>
          )}
        </div>

        {fileName && sheet && (
          <div className="row-center" style={{ fontWeight: 600, fontSize: '0.88rem' }}>
            <FileSpreadsheet size={16} />
            <span>
              Loaded: {fileName} ({sheet.rows.length} rows)
            </span>
          </div>
        )}

        {statusMsg && (
          <div className="fest-card fest-card-secondary fest-card-pad" style={{ fontSize: '0.88rem' }}>
            {statusMsg}
          </div>
        )}
      </div>

      {sheet && sheet.headers.length > 0 && (
        <div className="fest-card fest-card-pad stack-sm">
          <h4 style={{ margin: 0 }}>Column Mapping</h4>
          <div className="grid-2">
            {mode === 'registrations'
              ? REGISTRATION_FIELDS.map((f) => (
                  <div key={f.key}>
                    <label className="field-label">{f.required ? `${f.label} *` : f.label}</label>
                    <select
                      className="select-field"
                      value={regMapping[f.key] ?? ''}
                      onChange={(e) =>
                        setRegMapping((prev) => ({
                          ...prev,
                          [f.key]: e.target.value === '' ? null : Number(e.target.value),
                        }))
                      }
                    >
                      <option value="">Unmapped</option>
                      {sheet.headers.map((h, idx) => (
                        <option key={idx} value={idx}>
                          {idx + 1}. {h}
                        </option>
                      ))}
                    </select>
                  </div>
                ))
              : SCHEDULE_FIELDS.map((f) => (
                  <div key={f.key}>
                    <label className="field-label">{f.required ? `${f.label} *` : f.label}</label>
                    <select
                      className="select-field"
                      value={schedMapping[f.key] ?? ''}
                      onChange={(e) =>
                        setSchedMapping((prev) => ({
                          ...prev,
                          [f.key]: e.target.value === '' ? null : Number(e.target.value),
                        }))
                      }
                    >
                      <option value="">Unmapped</option>
                      {sheet.headers.map((h, idx) => (
                        <option key={idx} value={idx}>
                          {idx + 1}. {h}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
          </div>
        </div>
      )}

      {(regPreview || schedPreview) && (
        <div className="fest-card fest-card-pad stack-sm">
          {(() => {
            const total = regPreview?.totalRows ?? schedPreview?.totalRows ?? 0;
            const valid = regPreview?.validCount ?? schedPreview?.validCount ?? 0;
            const dup = regPreview?.duplicateCount ?? schedPreview?.duplicateCount ?? 0;
            const invalid = regPreview?.invalidCount ?? schedPreview?.invalidCount ?? 0;
            const extraWarning =
              regPreview && regPreview.unknownEventCount > 0
                ? `${regPreview.unknownEventCount} rows reference an event title not yet created in Events.`
                : schedPreview && schedPreview.unmatchedVenues.length > 0
                  ? `Unmatched venues (will use fallback campus venue): ${schedPreview.unmatchedVenues.join(', ')}`
                  : null;
            return (
              <>
                <h4 style={{ margin: 0 }}>Validation Preview (first 20 of {total} rows)</h4>
                <div className="chip-row">
                  <span className="pill" style={{ color: 'var(--status-open)', background: 'color-mix(in srgb, var(--status-open) 14%, transparent)' }}>
                    Valid: {valid}
                  </span>
                  <span className="pill" style={{ color: 'var(--status-crowded)', background: 'color-mix(in srgb, var(--status-crowded) 14%, transparent)' }}>
                    Duplicate: {dup}
                  </span>
                  <span className="pill" style={{ color: 'var(--alert-crimson)', background: 'color-mix(in srgb, var(--alert-crimson) 14%, transparent)' }}>
                    Invalid: {invalid}
                  </span>
                </div>
                {extraWarning && (
                  <div className="fest-card fest-card-secondary fest-card-pad row-center" style={{ fontSize: '0.84rem' }}>
                    <AlertTriangle size={16} />
                    <span>{extraWarning}</span>
                  </div>
                )}
                <button
                  type="button"
                  className="btn btn-primary btn-full"
                  disabled={valid === 0 || busy}
                  onClick={handleCommit}
                >
                  <CloudUpload size={17} />
                  Commit {valid} Valid Records
                </button>
              </>
            );
          })()}

          <div className="stack-sm">
            {regPreview?.rows.slice(0, 20).map((r) => (
              <div key={r.rowNumber} className="fest-card fest-card-muted fest-card-pad row-between">
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                    Row {r.rowNumber}: {r.name || '(No name)'} • {r.university || '(No university)'}
                  </div>
                  <div className="muted-text" style={{ fontSize: '0.82rem' }}>
                    {r.event} • Team: {r.teamSize}
                  </div>
                  {r.warningOrError && (
                    <div style={{ fontSize: '0.78rem', color: r.status === 'INVALID' ? 'var(--alert-crimson)' : 'var(--status-crowded)' }}>
                      {r.warningOrError}
                    </div>
                  )}
                </div>
                {r.status === 'VALID' ? (
                  <CheckCircle2 size={18} style={{ color: 'var(--status-open)', flexShrink: 0 }} />
                ) : r.status === 'DUPLICATE' ? (
                  <AlertTriangle size={18} style={{ color: 'var(--status-crowded)', flexShrink: 0 }} />
                ) : (
                  <XCircle size={18} style={{ color: 'var(--alert-crimson)', flexShrink: 0 }} />
                )}
              </div>
            ))}

            {schedPreview?.rows.slice(0, 20).map((r) => (
              <div key={r.rowNumber} className="fest-card fest-card-muted fest-card-pad row-between">
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                    Row {r.rowNumber}: #{r.order} {r.performerName || '(No performer)'} • {r.university}
                  </div>
                  <div className="muted-text" style={{ fontSize: '0.82rem' }}>
                    {r.eventTitle} (Day {r.day}) • {r.startTime}–{r.endTime} @ {r.venueName}
                  </div>
                  {r.warningOrError && (
                    <div style={{ fontSize: '0.78rem', color: r.status === 'INVALID' ? 'var(--alert-crimson)' : 'var(--status-crowded)' }}>
                      {r.warningOrError}
                    </div>
                  )}
                </div>
                {r.status === 'VALID' ? (
                  <CheckCircle2 size={18} style={{ color: 'var(--status-open)', flexShrink: 0 }} />
                ) : r.status === 'DUPLICATE' ? (
                  <AlertTriangle size={18} style={{ color: 'var(--status-crowded)', flexShrink: 0 }} />
                ) : (
                  <XCircle size={18} style={{ color: 'var(--alert-crimson)', flexShrink: 0 }} />
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {importBatches.length > 0 && (
        <div className="stack-sm">
          <h4 style={{ margin: 0 }}>Recent Import Batches</h4>
          {importBatches.map((b) => (
            <div key={b.id} className="fest-card fest-card-pad">
              <div style={{ fontWeight: 700 }}>
                {b.importType.toUpperCase()} • {b.fileName}
              </div>
              <div className="muted-text" style={{ fontSize: '0.82rem' }}>
                {b.createdCount} records created • ID: {b.id}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
