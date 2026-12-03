`hasStickyPlayer(key?)`, bir anahtar altında yapışkan bir mini oynatıcının açık olup olmadığını söyler. Yapışkan bir `AudioPlayer`, yollarınızın dışında sayfanın altına yerleşir ve kullanıcı gezinirken çalmaya devam eder; bu işlev uygulamanın diğer kısımlarının buna tepki vermesini sağlar.

## Ne zaman kullanılır

- Dock açıkken sayfa yerleşimine alttan boşluk eklemek.
- Dock'u başlatan ya da zaten açıksa başka bir şey yapmayan bir "Çal" düğmesi.
- Yeniden kapatmak için: bkz. `closeStickyPlayer()`.

## Parametreler

- `key`: oynatıcının yerleştirildiği ad, varsayılan `"audio"`. `sticky`'ye verdiğiniz metin (`sticky="radio"`), `sticky` `true` ise `"audio"`.

## Dönüş değeri

O anahtar altında yapışkan bir mini oynatıcı yerleşikken `true`, değilse `false`. Düz bir okumadır, sinyal değil: oynatıcı açılıp kapanınca bir etkinin yeniden çalışmasını sağlamaz. Değişimlere tepki vermek için oynatıcının `onClose` değerini ya da kendi sinyalinizi kullanın.

## Örnek

```tsx
import { AudioPlayer, hasStickyPlayer } from "march/player";

// a sticky mini player docks itself at the bottom and keeps playing across route changes;
// a second one with the same key leaves the playing one in place
export const PlayEpisode = (p: { src: string }) =>
  hasStickyPlayer("radio") ? <span>Already playing</span> : <AudioPlayer src={p.src} variant="mini" sticky="radio" />;
```

## Sık yapılan hatalar

- Bir etki içinde kullanıp güncelleme beklemek: reaktif değildir.
- Mini olmayan bir oynatıcıyı aramak: yalnız `sticky` ile `variant="mini"` yerleşir.
