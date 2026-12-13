import React from 'react';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import { Eyebrow } from '@/components/Eyebrow';
import { Icon, type IconName } from '@/components/Icon';
import { Row } from '@/components/Row';
import { PRIVACY_URL, SUPPORT_EMAIL, TERMS_URL } from '@/config/site';
import { openExternal, type ExternalKind } from '@/features/help/openExternal';
import { color, space } from '@/theme/theme';

type LegalRow = { icon: IconName; title: string; url: string; kind: ExternalKind };

const LEGAL_ROWS: readonly LegalRow[] = [
  { icon: 'faq', title: 'Terms of service', url: TERMS_URL, kind: 'web' },
  { icon: 'lock', title: 'Privacy policy', url: PRIVACY_URL, kind: 'web' },
  { icon: 'chat', title: 'Contact support', url: `mailto:${SUPPORT_EMAIL}?subject=Gradely%20Reviewer%20support`, kind: 'mail' },
];

/** "The legal bits": the terms and the privacy policy on the website, and the mail app for support. */
export function FaqLegalCard() {
  return (
    <>
      <Eyebrow label="THE LEGAL BITS" />
      <Card style={{ marginBottom: space.section }}>
        {LEGAL_ROWS.map((row, index) => (
          <React.Fragment key={row.title}>
            {index > 0 && <Divider inset={49} />}
            <Row
              minHeight={52}
              leading={<Icon name={row.icon} size={19} color={color.inkMuted} />}
              title={row.title}
              showChevron
              onPress={() => void openExternal(row.url, row.kind)}
            />
          </React.Fragment>
        ))}
      </Card>
    </>
  );
}
