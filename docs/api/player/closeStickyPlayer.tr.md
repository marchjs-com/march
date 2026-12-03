`closeStickyPlayer(key?)`, yapışkan bir mini oynatıcıyı kapatır ve çalmasını durdurur. Yapışkan bir `AudioPlayer` sayfanın yollarının dışında yaşar; gezinirken çalmaya devam eder. Dışındaki kod (çıkış, bir "kapat" bağlantısı, sessizlik gereken bir yol) onu bu yolla kaldırır.

## Ne zaman kullanılır

- Çıkış yaparken ya da dock'un ait olmadığı bir bölümden ayrılırken.
- Oynatıcının içine konmayan özel bir kapat düğmesi.
- Oynatıcının kendi kapat düğmesi zaten aynısını yapar; onun için nadiren gerekir.

## Parametreler

- `key`: oynatıcının yerleştirildiği ad, varsayılan `"audio"` (`sticky` değeri, `true` için `"audio"`).

## Dönüş değeri

Yok. Anahtar altında yerleşik oynatıcı yoksa hiçbir şey olmaz. Varsa dock sayfadan kaldırılır, ortam durdurulur, oynatıcının kaynakları bırakılır ve oynatıcının `onClose` işlevi bir kez çalışır.

## Örnek

```tsx
import { closeStickyPlayer, hasStickyPlayer } from "march/player";

export function signOut() {
  if (hasStickyPlayer("radio")) closeStickyPlayer("radio");
  // ...clear the session
}
```

## Sık yapılan hatalar

- Yanlış anahtar kullanmak: `sticky="radio"` ile yerleşen oynatıcı, `closeStickyPlayer()` (varsayılan `"audio"`) ile kapanmaz.
- Daha sonrası için duraklatmasını beklemek: kapatır ve durdurur; yeni bir `AudioPlayer` baştan başlar.
