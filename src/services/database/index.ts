import { spreadsheetRepository } from './spreadsheetRepository';

export type * from './database.types';
export { spreadsheetRepository };

export const databaseRepository = spreadsheetRepository;

export const getTasks = () => databaseRepository.getTasks();
export const getTaskDetail = (taskId: string) => databaseRepository.getTaskDetail(taskId);
export const createTask = (input: Parameters<typeof databaseRepository.createTask>[0]) =>
  databaseRepository.createTask(input);
export const updateTask = (
  taskId: string,
  input: Parameters<typeof databaseRepository.updateTask>[1]
) => databaseRepository.updateTask(taskId, input);
export const archiveTask = (taskId: string) => databaseRepository.archiveTask(taskId);
export const restoreTask = (taskId: string) => databaseRepository.restoreTask(taskId);
export const deleteTask = (taskId: string) => databaseRepository.deleteTask(taskId);
export const getStudents = () => databaseRepository.getStudents();
export const getTaskStatus = (
  taskId: string,
  allStatuses: Parameters<typeof databaseRepository.getTaskStatus>[1]
) => databaseRepository.getTaskStatus(taskId, allStatuses);
export const updateStudentStatus = (
  taskId: string,
  studentId: string,
  completionStatus: Parameters<typeof databaseRepository.updateStudentStatus>[2],
  notes?: string
) => databaseRepository.updateStudentStatus(taskId, studentId, completionStatus, notes);
export const bulkUpdateTaskStatus = (
  taskId: string,
  completionStatus: Parameters<typeof databaseRepository.bulkUpdateTaskStatus>[1]
) => databaseRepository.bulkUpdateTaskStatus(taskId, completionStatus);
export const getStudentSummary = (
  tasks: Parameters<typeof databaseRepository.getStudentSummary>[0],
  statuses: Parameters<typeof databaseRepository.getStudentSummary>[1]
) => databaseRepository.getStudentSummary(tasks, statuses);
export const generateReport = (
  params: Parameters<typeof databaseRepository.generateReport>[0]
) => databaseRepository.generateReport(params);
export const getConnectionStatus = () => databaseRepository.getConnectionStatus();
export const testWorkspaceConnection = () => databaseRepository.testWorkspaceConnection();
export const initializeWorkspaceDatabase = () => databaseRepository.initializeWorkspaceDatabase();
export const uploadAttachment = (file: File) => databaseRepository.uploadAttachment(file);
export const deleteAttachment = (fileId: string) => databaseRepository.deleteAttachment(fileId);
export const getReportExports = (limit?: number) => databaseRepository.getReportExports(limit);
export const deleteReportExport = (fileId: string) => databaseRepository.deleteReportExport(fileId);
export const createDatabaseBackup = () => databaseRepository.createDatabaseBackup();
export const getActivityLogs = (limit?: number) => databaseRepository.getActivityLogs(limit);
