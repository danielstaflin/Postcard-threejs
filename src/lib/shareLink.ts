import { Share } from 'react-native';

import { config } from '@/config';
import { arrivalWords, service, type SealedCard } from '@/data';

/**
 * Opens the phone's share sheet (WhatsApp, Messages, Messenger, mail…) with
 * the card's link. Returns true if the person went through with it; the card
 * is then marked as shared so home stops reminding them.
 */
export async function shareCardLink(card: SealedCard): Promise<boolean> {
  const link = `${config.linkBase}/c/${card.code}`;
  const when = card.openWhen ? `Open it ${card.openWhen}` : `It lands ${arrivalWords(card.arrivesAt)}`;
  const res = await Share.share({
    message: `I sent you a letter on Postling. ${when}: ${link}`,
  });
  // iOS reports a cancelled sheet as dismissed; Android can't tell, so it counts as shared.
  if (res.action === Share.dismissedAction) return false;
  await service.markShared(card.code).catch(() => {});
  return true;
}
