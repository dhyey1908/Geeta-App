import { Image, View } from 'react-native';
import { useRootNav } from '../navigation/types.ts';
import { Button, Screen, Txt } from '../components/ui.tsx';

export default function NotFound({ message = 'That page does not exist.' }: { message?: string }) {
  const nav = useRootNav();
  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: 12, paddingTop: 32 }}>
        <Image source={require('../../assets/logo-full.png')} style={{ width: 120, height: 120, borderRadius: 28 }} accessibilityIgnoresInvertColors />
        <Txt variant="heading" center>
          We could not find that page
        </Txt>
        <Txt variant="muted" center style={{ maxWidth: 320 }}>
          {message}
        </Txt>
        <Button onPress={() => nav.navigate('Tabs', { screen: 'Home' })}>Go home</Button>
      </View>
    </Screen>
  );
}
