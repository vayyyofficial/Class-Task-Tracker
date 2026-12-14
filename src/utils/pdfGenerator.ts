import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { MASTER_DATA, getActiveStudents } from '../config/masterData';
import type { TaskStatusRecord, TaskWithMetrics } from '../types';
import { formatDateId, formatShortDateTime } from './format';

function sanitizeFileSlug(text: string): string {
  return (
    text
      .replace(/[^a-zA-Z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .slice(0, 48) || 'Tugas'
  );
}

function addDocumentHeader(doc: jsPDF, title: string, subtitle: string) {
  const pageWidth = doc.internal.pageSize.getWidth();

  // Brand Top Accent Bar (#D71920)
  doc.setFillColor(215, 25, 32);
  doc.rect(0, 0, pageWidth, 6, 'F');

  doc.setTextColor(215, 25, 32);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('KAJENTER TASK', 14, 11);
  doc.text(
    `${MASTER_DATA.schoolName.toUpperCase()} · ${MASTER_DATA.className} · SEMESTER ${MASTER_DATA.semester.toUpperCase()} ${MASTER_DATA.academicYear}`,
    14,
    16
  );

  doc.setTextColor(23, 23, 23);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(title, 14, 24);

  doc.setTextColor(115, 115, 115);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(subtitle, 14, 30);

  doc.setDrawColor(229, 229, 229);
  doc.line(14, 34, pageWidth - 14, 34);
}

export function generateSingleTaskPdfBlob(
  task: TaskWithMetrics,
  statuses: TaskStatusRecord[]
): { blob: Blob; fileName: string } {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const activeStudents = getActiveStudents(MASTER_DATA);
  const statusMap = new Map(
    statuses.filter((s) => s.taskId === task.taskId).map((s) => [s.studentId, s])
  );

  addDocumentHeader(
    doc,
    'LAPORAN KETUNTASAN TUGAS SISWA',
    `Dicetak pada ${formatShortDateTime(new Date().toISOString())}`
  );

  // Task Summary Box
  doc.setFillColor(247, 247, 248);
  doc.roundedRect(14, 38, doc.internal.pageSize.getWidth() - 28, 30, 2, 2, 'F');

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(23, 23, 23);
  doc.text(task.title, 18, 45);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(80, 80, 80);
  doc.text(`Mata Pelajaran : ${task.subjectName} (${task.subjectCode})`, 18, 52);
  doc.text(`Guru / Pengajar : ${task.teacherName}`, 18, 57);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(23, 23, 23);
  doc.text(`Deadline        : ${formatDateId(task.deadline, true)} WIB`, 18, 62);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(215, 25, 32);
  doc.text(
    `Ketuntasan: ${task.completedCount}/${activeStudents.length} Siswa (${task.completionRate}%)`,
    132,
    62
  );

  const tableRows = activeStudents.map((student) => {
    const rec = statusMap.get(student.studentId);
    const done = rec?.completionStatus === 'Completed';
    return [
      String(student.studentNumber),
      student.fullName,
      done ? 'SELESAI' : 'BELUM SELESAI',
      done && rec?.completedAt ? formatShortDateTime(rec.completedAt) : '-',
      done && rec?.markedBy ? rec.markedBy : '-',
    ];
  });

  autoTable(doc, {
    startY: 73,
    head: [['No', 'Nama Lengkap Siswa', 'Status', 'Waktu Konfirmasi', 'Dicatat Oleh']],
    body: tableRows,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 2.5,
      textColor: [23, 23, 23],
      lineColor: [229, 229, 229],
    },
    headStyles: {
      fillColor: [23, 23, 23],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 12 },
      2: { halign: 'center', cellWidth: 30, fontStyle: 'bold' },
      3: { cellWidth: 42 },
      4: { cellWidth: 34 },
    },
    didParseCell(data) {
      if (data.section === 'body' && data.column.index === 2) {
        const text = String(data.cell.raw || '');
        if (text === 'SELESAI') {
          data.cell.styles.textColor = [5, 150, 105];
        } else {
          data.cell.styles.textColor = [215, 25, 32];
        }
      }
    },
  });

  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileName = `Laporan-${sanitizeFileSlug(task.subjectCode)}-${sanitizeFileSlug(task.title)}-${dateStamp}.pdf`;
  return { blob: doc.output('blob'), fileName };
}

export function generateAllTasksPdfBlob(
  tasks: TaskWithMetrics[],
  statuses: TaskStatusRecord[]
): { blob: Blob; fileName: string } {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const activeStudents = getActiveStudents(MASTER_DATA);
  const visibleTasks = tasks.filter((t) => t.status !== 'Archived');

  addDocumentHeader(
    doc,
    'REKAPITULASI SELURUH TUGAS KELAS',
    `Total ${visibleTasks.length} tugas aktif · ${activeStudents.length} siswa · Dicetak ${formatShortDateTime(new Date().toISOString())}`
  );

  // Sheet 1: Ringkasan seluruh tugas
  const taskSummaryRows = visibleTasks.map((task, idx) => [
    String(idx + 1),
    `${task.subjectCode} — ${task.subjectName}`,
    task.title,
    task.teacherName,
    formatDateId(task.deadline),
    `${task.completedCount}/${task.totalStudents} (${task.completionRate}%)`,
    task.status === 'Completed' ? 'Tuntas' : 'Aktif',
  ]);

  autoTable(doc, {
    startY: 39,
    head: [['No', 'Mata Pelajaran', 'Judul Tugas', 'Guru / Pengajar', 'Deadline', 'Ketuntasan', 'Status']],
    body: taskSummaryRows.length > 0 ? taskSummaryRows : [['-', 'Belum ada tugas aktif', '-', '-', '-', '-', '-']],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 2.5,
      textColor: [23, 23, 23],
      lineColor: [229, 229, 229],
    },
    headStyles: {
      fillColor: [215, 25, 32],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      5: { halign: 'center', cellWidth: 28, fontStyle: 'bold' },
      6: { halign: 'center', cellWidth: 20 },
    },
  });

  // Halaman 2: Rekap per siswa
  doc.addPage('a4', 'portrait');
  addDocumentHeader(
    doc,
    'REKAP KETUNTASAN PER SISWA',
    `${MASTER_DATA.className} (${activeStudents.length} Siswa · ${visibleTasks.length} Tugas)`
  );

  const studentRows = activeStudents.map((student) => {
    let completed = 0;
    for (const task of visibleTasks) {
      const done = statuses.some(
        (s) =>
          s.taskId === task.taskId &&
          s.studentId === student.studentId &&
          s.completionStatus === 'Completed'
      );
      if (done) completed += 1;
    }
    const pending = Math.max(0, visibleTasks.length - completed);
    const pct = visibleTasks.length > 0 ? Math.round((completed / visibleTasks.length) * 100) : 0;
    return [
      String(student.studentNumber),
      student.fullName,
      String(completed),
      String(pending),
      `${pct}%`,
    ];
  });

  autoTable(doc, {
    startY: 39,
    head: [['No', 'Nama Siswa', 'Selesai', 'Belum', 'Persentase']],
    body: studentRows,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 2.3,
      textColor: [23, 23, 23],
      lineColor: [229, 229, 229],
    },
    headStyles: {
      fillColor: [23, 23, 23],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 12 },
      2: { halign: 'center', cellWidth: 20 },
      3: { halign: 'center', cellWidth: 20 },
      4: { halign: 'center', cellWidth: 25, fontStyle: 'bold' },
    },
  });

  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileName = `Rekap-Seluruh-Tugas-${MASTER_DATA.className.replace(/\s+/g, '-')}-${dateStamp}.pdf`;
  return { blob: doc.output('blob'), fileName };
}
