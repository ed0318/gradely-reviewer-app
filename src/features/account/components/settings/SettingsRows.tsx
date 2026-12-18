import React from 'react';
import { Divider } from '@/components/Divider';
import { Icon, type IconName } from '@/components/Icon';
import { Row } from '@/components/Row';
import type { SegmentOption } from '@/components/Segmented';
import { color } from '@/theme/theme';
import { SettingsSegmentedRow } from './SettingsSegmentedRow';
import { SettingsSwitchRow } from './SettingsSwitchRow';

export type SettingRow = {
  icon: IconName;
  label: string;
  hint?: string;
  value?: string;
  valueColor?: string;
  /** What a screen reader says for the row, when the label and value read together are not enough. */
  spokenLabel?: string;
  onPress?: () => void;
  /** For a row shown but not tappable right now (no `onPress`): said as a dimmed button with this as its whole label. */
  disabledLabel?: string;
  /** Makes the row a switch: the whole row toggles it. */
  switch?: { isOn: boolean; onToggle: (isOn: boolean) => void };
  /** Makes the row a choice between a few options, drawn as a segmented control under the label. */
  segmented?: { options: SegmentOption[]; value: string; onChange: (key: string) => void };
};

/** gradely-app's settings rows: icon, label, value and chevron, ruled apart. */
export function SettingsRows({ rows }: { rows: SettingRow[] }) {
  return (
    <>
      {rows.map((row, index) => (
        <React.Fragment key={row.label}>
          {index > 0 && <Divider inset={49} />}
          {row.switch ? (
            <SettingsSwitchRow icon={row.icon} label={row.label} hint={row.hint} isOn={row.switch.isOn} onToggle={row.switch.onToggle} />
          ) : row.segmented ? (
            <SettingsSegmentedRow icon={row.icon} label={row.label} hint={row.hint} {...row.segmented} />
          ) : (
            <Row
              minHeight={52}
              leading={<Icon name={row.icon} size={19} color={color.inkMuted} />}
              title={row.label}
              subtitle={row.hint}
              trailingText={row.value}
              trailingTextColor={row.valueColor ?? color.inkMuted}
              accessibilityLabel={row.spokenLabel}
              disabledLabel={row.disabledLabel}
              showChevron={!!row.onPress}
              onPress={row.onPress}
            />
          )}
        </React.Fragment>
      ))}
    </>
  );
}
