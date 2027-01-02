import { Alert } from 'react-native';

import { service, type SealedCard } from '@/data';
import { Button } from './Button';

/**
 * For your own card, once someone has taken it: the link works for one person,
 * so if it was the wrong one, or they lost it, let it work once more.
 */
export function LinkAgain({ card, onDone }: { card: SealedCard; onDone: () => void }) {
  const ask = () =>
    Alert.alert(
      'Let the link work again?',
      `The next person to open it gets the letter, and whoever has it now can’t read it any more. Then send ${card.recipientLabel} the link again.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Let it work again',
          onPress: () => service.release(card.code).then(onDone, () => Alert.alert('That didn’t go through', 'Check your connection and try again.')),
        },
      ],
    );
  return <Button label="They can’t open it?" tone="ghost" onPress={ask} />;
}
