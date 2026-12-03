`PlayButton`, bir oynatıcının oynat ve duraklat düğmesidir. Simge, hareket motorunda üçgen ile iki çubuk arasında dönüşür (tek yol, nokta nokta), basış küçük bir yay verir ve oynatıcı veri beklerken çevresinde bir halka döner.

## Ne zaman kullanılır

- Kurduğunuz her oynatıcının ana düğmesi; liste satırında, kartta ya da araç çubuğunda.
- Tam oynatıcı olmadan tek bir ses efekti ya da önizleme için çal düğmesi.
- Kendi simgeleri ya da etiketleri olan düğme: `playIcon`, `pauseIcon` ya da `motion` verin.

## Nasıl çalışır

Ona bir `player` (`march/av`'dan) verin; `playing()` ve `waiting()` değerlerini okur ve `toggle()` çağırır. Oynatıcı yoksa `playing` ve `onToggle` ya da `bind:playing` ile sürün. `variant` ve `size` görünümü belirler (örneğin `glass` ve `xl`). Erişilebilir ad duruma göre "Oynat" ile "Duraklat" arasında değişir; gerçek bir düğmedir, Boşluk ve Enter çalışır. `motion` simge değişimidir: `"morph"` (varsayılan), `"fade"`, `false` (anında) ya da kendi işleviniz; azaltılmış hareket simgeyi anında değiştirir.

## Prop'lar

- `player`: Okunacak ve sürülecek oynatıcı (march/av). Yoksa `playing` / `onToggle` kullanılır.
- `playing`: Şu an çalıyor (oynatıcı yokken); `bind:playing` geri yazar.
- `waiting`: Veri bekleniyor (oynatıcı yokken): halkayı gösterir.
- `onToggle`: Basıştan sonra yeni durumla çağrılır (oynatıcılı ya da oynatıcısız).
- `variant`: solid (varsayılan), soft, ghost ya da glass.
- `size`: sm, md (varsayılan), lg ya da xl.
- `shape`: round (varsayılan) ya da square (yuvarlatılmış köşe).
- `color`: Dolgu için tema renk belirteci (varsayılan: vurgu rengi).
- `playIcon`: Kendi oynat ikonunuz (bir düğüm); `pauseIcon` ile ikisi biçim değiştirmek yerine yer değiştirir.
- `pauseIcon`: Kendi duraklat ikonunuz (bir düğüm).
- `ring`: Bekleme halkası: true (varsayılan), false ya da kendi düğümünüz.
- `motion`: İkon değişimi: "morph" (varsayılan), "fade", false (anında) ya da `(svg, playing) => void` (kendi animasyonunuz). Azaltılmış harekette anında.
- `labels`: Kendi metinleriniz: `play` ("Oynat"), `pause` ("Duraklat"), `buffering` ("Yükleniyor").
- `disabled`: Basılamaz.
- `class`: Düğmeye eklenen sınıflar.

## Örnek

```tsx
import { PlayButton } from "march/player";

export const Main = (p: { player: any }) => <PlayButton player={p.player} />;

// without a player: a controlled state
let $on = false;
export const Preview = () => <PlayButton bind:playing={$on} variant="glass" size="xl" />;
```

## Sık yapılan hatalar

- Hem `player` hem `playing` vermek: oynatıcı varsa karar oynatıcıdır.
- Simgeleri kendi metni olan bir görüntüyle değiştirmek: düğmenin zaten erişilebilir adı vardır; simgeleri süs olarak tutun.
