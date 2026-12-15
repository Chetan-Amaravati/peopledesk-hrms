import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import { Badge, Button, Modal } from './ui/index.js';
import {
  buildEmployeeMasterWorkbook,
  parseCsvText,
  parseEmployeeImportFile,
  validateBulkEmployeeRows,
} from '../lib/orgChart.js';
import { formatCurrency } from '../lib/formatters.js';

function saveBufferAsFile(buffer, filename, mimeType) {
  const blob = new Blob([buffer], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function BulkEmployeeImportModal({ open, onClose, state, onConfirmImport }) {
  const fileInputRef = useRef(null);
  const [fileName, setFileName] = useState('');
  const [rawRows, setRawRows] = useState([]);
  const [parseError, setParseError] = useState('');
  const [loadingFile, setLoadingFile] = useState(false);

  const preview = useMemo(
    () =>
      rawRows.length > 0
        ? validateBulkEmployeeRows(rawRows, state.employees, state.departments)
        : null,
    [rawRows, state.employees, state.departments]
  );

  const resetState = () => {
    setFileName('');
    setRawRows([]);
    setParseError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    resetState();
    onClose?.();
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoadingFile(true);
    setParseError('');
    setFileName(file.name);
    const result = await parseEmployeeImportFile(file);
    setLoadingFile(false);
    if (result.error) {
      setRawRows([]);
      setParseError(result.error);
    } else {
      setRawRows(result.rawRows);
    }
  };

  const handleDownloadTemplate = async () => {
    const buf = await buildEmployeeMasterWorkbook(state.employees, state.salaryStructures, {
      companyName: state.company,
      templateOnly: true,
    });
    saveBufferAsFile(
      buf,
      `${state.shortCode || 'PeopleDesk'}_Employee_Import_Template.xlsx`,
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
  };

  const handlePreviewSampleCsv = () => {
    const firstMgr =
      state.employees.find((e) => e.level === 3 || e.level === 2)?.name || state.employees[0]?.name || '';
    const sampleCsv = [
      'Name,Designation,Department,Email,Mobile,Joining Date,Location,Manager,Basic Salary',
      `Riya Deshpande,Product Analyst,${state.departments?.[1] || 'IT'},riya.deshpande@${state.shortCode?.toLowerCase() || 'demo'}.demo,9876543101,2026-12-15,${state.employees[0]?.location || 'Bengaluru'},${firstMgr},28000`,
      `Aarav Mehta,Associate Consultant,${state.departments?.[2] || 'Sales'},aarav.m@${state.shortCode?.toLowerCase() || 'demo'}.demo,9876543102,2026-12-15,${state.employees[0]?.location || 'Bengaluru'},${firstMgr},24000`,
      `,QA Intern,IT,${state.employees[0]?.email || 'dup@example.com'},1234,15-12-2026,Mumbai,NonExistentMgr,2000`,
    ].join('\n');
    setFileName('sample_new_hires_with_validation_check.csv');
    setParseError('');
    setRawRows(parseCsvText(sampleCsv));
  };

  const handleImportCommit = () => {
    if (!preview || preview.validCount === 0) return;
    onConfirmImport?.(preview.validRows);
    handleClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      maxWidthClass="max-w-4xl"
      title="Bulk Import Employees (Excel / CSV)"
      subtitle={`Row-by-row validation preview · Auto-initializes leave balances & salary structures for ${state.company}`}
      footer={
        <>
          <Button variant="secondary" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            disabled={!preview || preview.validCount === 0}
            onClick={handleImportCommit}
          >
            <CheckCircle2 className="h-4 w-4" />
            Import {preview?.validCount || 0} Valid Employee(s)
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Upload & Template Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 p-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-[#0F8B8D] dark:text-teal-300 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {fileName || 'Upload a .xlsx or .csv file to preview rows'}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Required columns: Name, Designation, Email, Mobile · Optional: Dept, DOJ (YYYY-MM-DD), Manager, Basic Salary
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleFileChange}
              className="hidden"
            />
            <Button variant="secondary" size="sm" onClick={handleDownloadTemplate}>
              <Download className="h-3.5 w-3.5" />
              Template (.xlsx)
            </Button>
            <Button variant="secondary" size="sm" onClick={handlePreviewSampleCsv}>
              Preview Sample CSV
            </Button>
            <Button size="sm" onClick={() => fileInputRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" />
              {loadingFile ? 'Reading...' : 'Select File'}
            </Button>
          </div>
        </div>

        {parseError && (
          <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {parseError}
          </div>
        )}

        {/* Row-by-Row Validation Preview */}
        {preview && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Badge tone="green">{preview.validCount} Valid & Ready</Badge>
                {preview.errorCount > 0 && (
                  <Badge tone="red">{preview.errorCount} Row Error(s)</Badge>
                )}
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Invalid rows are skipped automatically; only valid rows are imported.
              </span>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="px-3 py-2.5">Row</th>
                    <th className="px-3 py-2.5">Emp ID</th>
                    <th className="px-3 py-2.5">Name & Role</th>
                    <th className="px-3 py-2.5">Email</th>
                    <th className="px-3 py-2.5">Manager</th>
                    <th className="px-3 py-2.5 text-right">Basic</th>
                    <th className="px-3 py-2.5">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                  {preview.rows.map((r) => (
                    <tr
                      key={r.rowNumber}
                      className={
                        r.valid
                          ? ''
                          : 'bg-red-50/40 dark:bg-red-950/20'
                      }
                    >
                      <td className="px-3 py-2.5 font-mono text-slate-500">#{r.rowNumber}</td>
                      <td className="px-3 py-2.5 font-mono font-semibold text-[#1F3A5F] dark:text-teal-300">
                        {r.assignedId}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {r.raw.name || <span className="text-red-500 italic">Missing name</span>}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {r.raw.designation || '-'} · {r.raw.department}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                        {r.raw.email || '-'}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                        {r.raw.manager}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-700 dark:text-slate-200">
                        {formatCurrency(r.raw.basic)}
                      </td>
                      <td className="px-3 py-2.5 max-w-[260px]">
                        {r.valid ? (
                          <Badge tone="green" dot>
                            Valid
                          </Badge>
                        ) : (
                          <div className="text-[11px] text-red-600 dark:text-red-400 font-medium">
                            {r.errors.join(' · ')}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
