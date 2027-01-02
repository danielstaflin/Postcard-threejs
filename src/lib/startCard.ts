import { router } from 'expo-router';
import { Alert } from 'react-native';

import type { OpenCard } from '@/data';
import { useDraft } from '@/state/draft';

/** Opens the table for a new card, for someone, or to answer one. An unfinished card is never thrown away without asking. */
export function useStartCard() {
  const { draft, started, reset, answer } = useDraft();
  return (o: { to?: string; answer?: OpenCard } = {}) => {
    const fresh = () => {
      if (o.answer) answer(o.answer);
      else reset(o.to);
      router.push('/write');
    };
    if (!started) return fresh();
    const to = draft.recipientLabel.trim();
    Alert.alert(to ? `You have a card to ${to} on the table` : 'You have a card on the table', 'It isn’t sent yet.', [
      { text: 'Go on with it', onPress: () => router.push('/write') },
      { text: 'Start a new one', style: 'destructive', onPress: fresh },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };
}
