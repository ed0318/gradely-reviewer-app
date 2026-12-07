import { useEffect } from 'react';
import { clearTopicExportFolder } from '../topicExportFolder';

/** Once per app start, removes the spreadsheet an earlier session shared and left in the cache. */
export function useClearTopicExportsOnStart() {
  useEffect(() => {
    try {
      clearTopicExportFolder();
    } catch (error) {
      console.warn('[reviewer] old exports not cleared', error);
    }
  }, []);
}
