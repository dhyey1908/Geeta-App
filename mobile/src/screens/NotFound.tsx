import { SearchX } from 'lucide-react-native';
import { useRootNav } from '../navigation/types.ts';
import { Button, EmptyState, Screen } from '../components/ui.tsx';

export default function NotFound({ message = 'That page does not exist.' }: { message?: string }) {
  const nav = useRootNav();
  return (
    <Screen>
      <EmptyState
        icon={SearchX}
        title="Not found"
        description={message}
        action={<Button onPress={() => nav.navigate('Tabs', { screen: 'Home' })}>Go home</Button>}
      />
    </Screen>
  );
}
