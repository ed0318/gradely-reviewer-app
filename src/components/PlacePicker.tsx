import React, { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View, type ViewStyle } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { findPlace, placeArea, placesSource, searchPlaces, type Place } from '@/data/places';
import { color, font, radius, space } from '@/theme/theme';
import { Divider } from './Divider';
import { Icon } from './Icon';
import { SearchField } from './SearchField';
import { SlideOver, useKeyboardInset, type SlidePane } from './SlideOver';

/** Every place, so the list can show the whole country before anything is typed. */
const ALL = Number.POSITIVE_INFINITY;

/**
 * On Android the sheet is a dialog window of its own, and a field that focuses
 * itself while that window is still arriving never gets the keyboard: it stays
 * tied to the field behind (on onboarding, a name field), so typing went nowhere.
 * Focus once the panel has slid in (280 ms) and the window is ready.
 */
const ANDROID_FOCUS_DELAY_MS = 320;

/**
 * The city or municipality the teacher teaches in, from the PSGC list bundled
 * with the app (`src/data/psgc-places.json`) — so it works offline, every
 * spelling is the official one, and nothing about it is in the database but
 * the code picked.
 *
 * The field opens a sheet that slides in from the right across the full width:
 * a search box, and under it every place, A–Z by city name, narrowing as
 * the teacher types ("san jose batangas" finds the one San Jose). A FlashList
 * draws only the rows on screen, so the whole list of ~1,600 costs nothing.
 *
 * Required in setup, and once picked it can be changed but not cleared. It
 * prints under the school on the teacher's reports, exams and lesson plans,
 * and the account keeps the code for a new phone and for counting where
 * teachers are.
 */
export function PlacePicker({
  value,
  onChange,
  label = 'CITY / MUNICIPALITY',
  style,
}: {
  value: string | null;
  onChange: (code: string) => void;
  label?: string;
  style?: ViewStyle;
}) {
  const [open, setOpen] = useState(false);
  const current = findPlace(value);

  const searchRef = useRef<TextInput>(null);

  const openSheet = useCallback(() => {
    // Let go of the field behind first, so the keyboard is free for the search box.
    if (Platform.OS === 'android') Keyboard.dismiss();
    setOpen(true);
  }, []);

  // Tied to `open`, so closing the sheet before it lands cancels the focus
  // rather than raising the keyboard over a sheet that is sliding away.
  useEffect(() => {
    if (!open || Platform.OS !== 'android') return;
    const timer = setTimeout(() => searchRef.current?.focus(), ANDROID_FOCUS_DELAY_MS);
    return () => clearTimeout(timer);
  }, [open]);

  const pick = useCallback(
    (code: string) => {
      setOpen(false);
      if (code !== value) onChange(code);
    },
    [onChange, value],
  );

  const panes: SlidePane[] = open
    ? [{ key: 'place', eyebrow: label, title: 'Where you live', content: <PlaceSheet value={value} onPick={pick} searchRef={searchRef} /> }]
    : [];

  return (
    <View style={style}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        style={styles.field}
        onPress={openSheet}
        accessibilityRole="button"
        accessibilityLabel={current ? `${label}: ${current.city}, ${placeArea(current)}. Change` : `${label}: not picked. Pick one`}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          {current ? (
            <>
              <Text style={styles.value} numberOfLines={1}>
                {current.city}
              </Text>
              <Text style={styles.area} numberOfLines={1}>
                {placeArea(current)}
              </Text>
            </>
          ) : (
            <Text style={[styles.value, styles.placeholder]}>Search your city or municipality</Text>
          )}
        </View>
        <Icon name="chevronRight" size={20} color={color.chevron} />
      </Pressable>

      <SlideOver panes={panes} onPop={() => setOpen(false)} onClose={() => setOpen(false)} />
    </View>
  );
}

/** The sheet's body: the search box, fixed, and the places under it in a FlashList. */
function PlaceSheet({ value, onPick, searchRef }: { value: string | null; onPick: (code: string) => void; searchRef: RefObject<TextInput | null> }) {
  const [query, setQuery] = useState('');
  // Searched in memory as each letter lands: the list is a bundled file, not a query.
  const places = useMemo(() => searchPlaces(query, ALL, { all: true }), [query]);
  const keyboard = useKeyboardInset();

  const renderItem = useCallback(
    ({ item }: { item: Place }) => <PlaceRow place={item} on={item.code === value} onPick={onPick} />,
    [value, onPick],
  );

  return (
    <View style={[styles.sheet, { paddingBottom: keyboard }]}>
      <SearchField
        ref={searchRef}
        value={query}
        onChangeText={setQuery}
        placeholder="Search a city or municipality"
        autoFocus={Platform.OS === 'ios'}
        style={styles.search}
      />
      <FlashList
        data={places}
        keyExtractor={(p) => p.code}
        renderItem={renderItem}
        extraData={value}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={
          <Text style={styles.empty}>{`No city or municipality matches "${query.trim()}". Try its name alone, e.g. Valenzuela or San Jose.`}</Text>
        }
        ListFooterComponent={places.length > 0 ? <Text style={styles.source}>{`From the ${placesSource()}.`}</Text> : null}
        contentContainerStyle={styles.list}
      />
    </View>
  );
}

const Separator = () => <Divider inset={space.gutter} />;

/** One city or municipality, with its province (or Metro Manila) under it. */
const PlaceRow = React.memo(function PlaceRow({ place, on, onPick }: { place: Place; on: boolean; onPick: (code: string) => void }) {
  return (
    <Pressable
      style={styles.row}
      onPress={() => onPick(place.code)}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={`${place.city}, ${placeArea(place)}`}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[styles.rowCity, on && { color: color.primary }]} numberOfLines={1}>
          {place.city}
        </Text>
        <Text style={styles.rowArea} numberOfLines={1}>
          {placeArea(place)}
        </Text>
      </View>
      {on && <Icon name="check" size={20} color={color.primary} />}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  label: { fontFamily: font.eyebrow, fontSize: 10.5, letterSpacing: 1.1, color: color.inkMuted, marginBottom: 8 },
  // The same box as the form's text fields around it.
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: color.fieldBorder,
    backgroundColor: color.surface,
  },
  value: { fontFamily: font.uiRegular, fontSize: 15, color: color.ink },
  placeholder: { color: color.inkMuted },
  area: { fontFamily: font.rowSubtitle, fontSize: 12, color: color.inkMuted, marginTop: 1 },
  sheet: { flex: 1 },
  search: { marginTop: 4 },
  list: { paddingBottom: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingHorizontal: space.gutter, paddingVertical: 8 },
  rowCity: { fontFamily: font.rowTitle, fontSize: 15, color: color.ink },
  rowArea: { fontFamily: font.rowSubtitle, fontSize: 12.5, color: color.inkMuted, marginTop: 2 },
  empty: { fontFamily: font.uiRegular, fontSize: 13, lineHeight: 19, color: color.inkMuted, paddingHorizontal: space.gutter, paddingTop: 16 },
  source: { fontFamily: font.mono, fontSize: 10.5, color: color.inkMuted, textAlign: 'center', paddingTop: 16, paddingHorizontal: space.gutter },
});
