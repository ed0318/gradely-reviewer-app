import { File } from 'expo-file-system';
import type { FilePickerPorts } from './pickQuestionFile';

/** The real picker and file reader. The picker is loaded here, when a file is asked for, not when the app starts. */
export const devicePickerPorts: FilePickerPorts = {
  loadPicker: () => import('expo-document-picker'),
  readBytes: (uri) => new File(uri).bytes(),
};
