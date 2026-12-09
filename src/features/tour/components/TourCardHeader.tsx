import React from 'react';
import { Text, View } from 'react-native';
import { dispatchTour } from '../store';
import { tourStyles as styles } from '../tourStyles';
import { TourIconButton } from './TourIconButton';

/** The card's top line: where the person is, and the three icons (all steps, put aside, skip). */
export function TourCardHeader({ label, isListOpen = false, onClose }: { label: string; isListOpen?: boolean; onClose: () => void }) {
  return (
    <View style={styles.headerRow}>
      <Text style={styles.eyebrow}>{label}</Text>
      <View style={styles.headerIcons}>
        <TourIconButton name={isListOpen ? 'close' : 'listView'} label={isListOpen ? 'Back to the step' : 'All steps'} onPress={() => dispatchTour({ type: 'list' })} />
        <TourIconButton name="expandMore" label="Put aside the tour" onPress={() => dispatchTour({ type: 'minimize' })} />
        {!isListOpen && <TourIconButton name="close" label="Skip the tour" onPress={onClose} />}
      </View>
    </View>
  );
}
