import { Directory, Paths } from 'expo-file-system';

const TOPIC_EXPORTS_FOLDER = 'topic-exports';

const topicExportDirectory = (): Directory => new Directory(Paths.cache, TOPIC_EXPORTS_FOLDER);

/**
 * Removes every file an earlier export left behind. Exports are not deleted right after the share sheet
 * closes, because on Android the receiving app may still be reading the file; they are cleared at the start
 * of the next export and when the app starts.
 */
export function clearTopicExportFolder(): void {
  const directory = topicExportDirectory();
  if (directory.exists) directory.delete();
}

/** The export folder, empty and ready to hold the one file about to be shared. */
export function prepareTopicExportFolder(): Directory {
  clearTopicExportFolder();
  const directory = topicExportDirectory();
  directory.create();
  return directory;
}
