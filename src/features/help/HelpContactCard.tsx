import React from 'react';
import { useRouter } from 'expo-router';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import { Eyebrow } from '@/components/Eyebrow';
import { Icon } from '@/components/Icon';
import { InfoNote } from '@/components/InfoNote';
import { Row } from '@/components/Row';
import { SUPPORT_EMAIL } from '@/config/site';
import { INSTALLED_APP_VERSION } from '@/features/account/hooks/useRequiredUpdate';
import { color, space } from '@/theme/theme';
import { openExternal } from './openExternal';

const MAIL_SUBJECT = encodeURIComponent(`Gradely Reviewer help (v${INSTALLED_APP_VERSION})`);

/** Where to go when none of the topics fit: a message from inside the app, or an email. */
export function HelpContactCard() {
  const router = useRouter();
  return (
    <>
      <Eyebrow label="STILL STUCK? WRITE TO US" />
      <Card style={{ marginBottom: 10 }}>
        <Row
          minHeight={52}
          leading={<Icon name="chat" size={19} color={color.inkMuted} />}
          title="Send feedback"
          subtitle="An idea, a problem or a question"
          showChevron
          onPress={() => router.push('/settings/feedback')}
        />
        <Divider inset={49} />
        <Row
          minHeight={52}
          leading={<Icon name="mail" size={19} color={color.inkMuted} />}
          title="Email support"
          subtitle={SUPPORT_EMAIL}
          showChevron
          onPress={() => void openExternal(`mailto:${SUPPORT_EMAIL}?subject=${MAIL_SUBJECT}`, 'mail')}
        />
      </Card>
      <InfoNote text="Tell us what you tapped and what you saw. We will write back to your email." style={{ marginBottom: space.section }} />
    </>
  );
}
